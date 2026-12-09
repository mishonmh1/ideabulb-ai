
import "server-only";

import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  verifyAndStoreDigitalOrganization,
} from "@/lib/digital-verification-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/* =====================================================
   IDEABULB SECURE RESEARCH INITIATION API
   ===================================================== */

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const RESEARCH_COOLDOWN_MS =
  60 * 60 * 1000;

/* =====================================================
   RESPONSE HELPER
   ===================================================== */

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

/* =====================================================
   REQUEST ORIGIN PROTECTION
   ===================================================== */

function isAllowedOrigin(request: NextRequest) {

  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  if (process.env.NODE_ENV === "development") {
    return origin === "http://localhost:3000";
  }

  const configuredOrigin =
    process.env.IDEABULB_ADMIN_ORIGIN;

  if (!configuredOrigin) {
    return false;
  }

  try {
    return (
      origin === new URL(configuredOrigin).origin &&
      new URL(configuredOrigin).protocol === "https:"
    );
  } catch {
    return false;
  }

}

/* =====================================================
   POST: INITIATE ORGANIZATION RESEARCH
   ===================================================== */

export async function POST(request: NextRequest) {

  /* -------------------------------------------------
     1. VALIDATE REQUEST ORIGIN
     ------------------------------------------------- */

  if (!isAllowedOrigin(request)) {
    return respond(
      {
        success: false,
        error: "Request origin is not authorized.",
      },
      403
    );
  }

  /* -------------------------------------------------
     2. VERIFY ADMINISTRATIVE PERMISSION
     ------------------------------------------------- */

  const authorization =
    await requireAdminPermission("research.run");

  if (!authorization.authorized) {
    return respond(
      {
        success: false,
        error: authorization.reason,
      },
      authorization.status
    );
  }

  /* -------------------------------------------------
     3. VALIDATE REQUEST CONTENT
     ------------------------------------------------- */

  const contentType =
    request.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    return respond(
      {
        success: false,
        error: "JSON request required.",
      },
      415
    );
  }

  let organizationId: string;

  try {

    const rawBody = await request.text();

    if (rawBody.length > 2048) {
      return respond(
        {
          success: false,
          error: "Request is too large.",
        },
        413
      );
    }

    const body = JSON.parse(rawBody);

    if (
      !body ||
      typeof body.organizationId !== "string" ||
      !UUID_PATTERN.test(body.organizationId)
    ) {
      return respond(
        {
          success: false,
          error: "A valid organization ID is required.",
        },
        400
      );
    }

    organizationId = body.organizationId;

  } catch {

    return respond(
      {
        success: false,
        error: "Invalid research request.",
      },
      400
    );

  }

  /* -------------------------------------------------
     4. INITIALIZE DATABASE CONNECTION
     ------------------------------------------------- */

  let admin: ReturnType<typeof createAdminClient>;

  try {
    admin = createAdminClient();
  } catch {
    return respond(
      {
        success: false,
        error: "Research service is unavailable.",
      },
      503
    );
  }

  let lockToken: string | null = null;

  try {

    /* ===============================================
       5. CONFIRM ORGANIZATION EXISTS
       =============================================== */

    const {
      data: organization,
      error: organizationError,
    } = await admin
      .from("digital_organizations")
      .select(`
        id,
        name,
        website,
        verification_status,
        activity_status
      `)
      .eq("id", organizationId)
      .maybeSingle();

    if (organizationError) {
      throw new Error(
        "Unable to retrieve research organization."
      );
    }

    if (!organization) {
      return respond(
        {
          success: false,
          error: "Organization not found.",
        },
        404
      );
    }

    if (organization.activity_status === "inactive") {
      return respond(
        {
          success: false,
          error: "Inactive organizations cannot be researched through this queue.",
        },
        409
      );
    }

    if (
      !["pending", "needs_review"].includes(
        organization.verification_status
      )
    ) {
      return respond(
        {
          success: false,
          error: "This organization is not eligible for the current research queue.",
        },
        409
      );
    }

    /* ===============================================
       6. ACQUIRE DATABASE RESEARCH LOCK
       =============================================== */

    const {
      data: acquiredLock,
      error: lockError,
    } = await admin.rpc(
      "acquire_digital_research_lock",
      {
        p_organization_id: organizationId,
        p_admin_id: authorization.admin.userId,
      }
    );

    if (lockError) {
      throw new Error(
        "Unable to acquire research lock."
      );
    }

    if (!acquiredLock) {
      return respond(
        {
          success: false,
          error: "Research is already running for this organization.",
        },
        409
      );
    }

    if (
      typeof acquiredLock !== "string" ||
      !UUID_PATTERN.test(acquiredLock)
    ) {
      throw new Error(
        "Invalid research lock response."
      );
    }

    lockToken = acquiredLock;

    /* ===============================================
       7. CHECK PREVIOUS RESEARCH ACTIVITY

       Prevent unnecessary repeat research.
       =============================================== */

    const {
      data: latestRun,
      error: latestRunError,
    } = await admin
      .from("digital_verification_runs")
      .select(`
        id,
        processing_status,
        review_status,
        created_at
      `)
      .eq("organization_id", organizationId)
      .order("created_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle();

    if (latestRunError) {
      throw new Error(
        "Unable to retrieve previous research activity."
      );
    }

    if (latestRun) {

      const awaitingReview =
        ["completed", "partial"].includes(
          latestRun.processing_status
        ) &&
        ["pending", "in_review"].includes(
          latestRun.review_status
        );

      if (awaitingReview) {
        return respond(
          {
            success: false,
            error: "Existing research must be reviewed before starting another verification.",
            verificationRunId: latestRun.id,
          },
          409
        );
      }

      const elapsed =
        Date.now() -
        new Date(latestRun.created_at).getTime();

      if (
        !Number.isFinite(elapsed) ||
        elapsed < RESEARCH_COOLDOWN_MS
      ) {
        return respond(
          {
            success: false,
            error: "This organization was recently researched. Please wait before trying again.",
          },
          429
        );
      }

    }

    /* ===============================================
       8. RUN WEBSITE RESEARCH AND AI VERIFICATION
       =============================================== */

    const report =
      await verifyAndStoreDigitalOrganization(
        organizationId
      );

    if (!report.success) {
      return respond(
        {
          success: false,
          error: "Research could not be completed or saved.",
        },
        502
      );
    }

    /* ===============================================
       9. RETURN RESEARCH RESULTS
       =============================================== */

    return respond({
      success: true,

      organizationId:
        report.organizationId,

      organizationName:
        report.organizationName,

      verificationRunId:
        report.verificationRunId,

      processingStatus:
        report.processingStatus,

      reviewStatus:
        report.reviewStatus,

      evidenceSaved:
        report.evidenceSaved,

      findingsSaved:
        report.findingsSaved,

      durationSeconds:
        report.durationSeconds,

      warnings:
        report.warnings,

      requiresHumanReview: true,

      canAutoPublish: false,

      message:
        "Research record saved for administrative review.",
    });

  } catch (error) {

    console.error(
      "IdeaBulb Research Initiation:",
      error instanceof Error
        ? error.message
        : "Unexpected research failure."
    );

    return respond(
      {
        success: false,
        error: "The research service is temporarily unavailable.",
      },
      503
    );

  } finally {

    /* ===============================================
       10. RELEASE RESEARCH LOCK
       =============================================== */

    if (lockToken) {

      try {

        const {
          data: released,
          error: releaseError,
        } = await admin.rpc(
          "release_digital_research_lock",
          {
            p_organization_id: organizationId,
            p_lock_token: lockToken,
          }
        );

        if (releaseError || !released) {
          console.warn(
            "IdeaBulb Research: Lock release unsuccessful."
          );
        }

      } catch {

        console.warn(
          "IdeaBulb Research: Lock will expire automatically."
        );

      }

    }

  }

}

/* =====================================================
   PREVENT RESEARCH THROUGH GET REQUESTS
   ===================================================== */

export async function GET() {
  return respond(
    {
      success: false,
      error: "Research requires an authorized POST request.",
    },
    405
  );
}
