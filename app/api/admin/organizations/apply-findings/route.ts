
import "server-only";

import { NextRequest, NextResponse } from "next/server";

import { requireAdminPermission } from "@/lib/admin-auth";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  APPLY_FINDINGS_LIMITS,
  validateApplyFindingsRequest,
  validateApplyFindingsResponse,
  formatApplyFindingsErrors,
} from "@/lib/admin-apply-findings-validation";

/* =====================================================
   IDEABULB — PROTECTED APPLY APPROVED FINDINGS API
   ===================================================== */

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 30;

/* =====================================================
   RESPONSE HELPERS
   ===================================================== */

function respond(
  body: Record<string, unknown>,
  status: number
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function errorResponse(
  message: string,
  status: number,
  refreshRequired = false
) {
  return respond(
    {
      success: false,
      error: message,
      refreshRequired,
      canAutoPublish: false,
    },
    status
  );
}

/* =====================================================
   ORIGIN PROTECTION
   ===================================================== */

function getAllowedOrigin(): string | null {
  const configuredOrigin =
    process.env.IDEABULB_ADMIN_ORIGIN?.trim();

  if (!configuredOrigin) {
    return process.env.NODE_ENV === "development"
      ? "http://localhost:3000"
      : null;
  }

  try {
    const url = new URL(configuredOrigin);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    if (
      process.env.NODE_ENV === "production" &&
      url.protocol !== "https:"
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

/* =====================================================
   SAFE REQUEST BODY READING
   ===================================================== */

class RequestBodyError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "RequestBodyError";
  }
}

async function readRequestBody(
  request: NextRequest
): Promise<unknown> {
  const contentType =
    request.headers.get("content-type") ?? "";

  if (
    contentType.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    throw new RequestBodyError(
      "Content type must be application/json.",
      415
    );
  }

  const maximumBytes =
    APPLY_FINDINGS_LIMITS.payloadBytes;

  const contentLength =
    request.headers.get("content-length");

  if (contentLength !== null) {
    const declaredLength = Number(contentLength);

    if (
      !Number.isSafeInteger(declaredLength) ||
      declaredLength < 0
    ) {
      throw new RequestBodyError(
        "Invalid content length.",
        400
      );
    }

    if (declaredLength > maximumBytes) {
      throw new RequestBodyError(
        "Request exceeds the allowed size.",
        413
      );
    }
  }

  if (!request.body) {
    throw new RequestBodyError(
      "Request body is required.",
      400
    );
  }

  const reader = request.body.getReader();

  const chunks: Uint8Array[] = [];

  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > maximumBytes) {
        await reader.cancel().catch(() => {});

        throw new RequestBodyError(
          "Request exceeds the allowed size.",
          413
        );
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);

  let offset = 0;

  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(combined);

    return JSON.parse(text);
  } catch {
    throw new RequestBodyError(
      "Request contains invalid JSON.",
      400
    );
  }
}

/* =====================================================
   DATABASE ERROR HANDLING
   ===================================================== */

function handleDatabaseError(error: {
  code?: string;
  message?: string;
}) {
  const code = error.code ?? "";

  const message = error.message ?? "";

  if (code === "42501") {
    return errorResponse(
      "You are not authorized to apply verification findings.",
      403
    );
  }

  if (
    code === "40001" ||
    code === "40P01" ||
    code === "55P03"
  ) {
    return errorResponse(
      "The organization changed or is currently being updated. Refresh before continuing.",
      409,
      true
    );
  }

  if (code === "P0001") {
    const notFoundMessages = [
      "Organization not found.",
      "Verification run does not belong to this organization.",
    ];

    if (notFoundMessages.includes(message)) {
      return errorResponse(
        "Organization or verification record was not found.",
        404,
        true
      );
    }

    const conflictMessages = [
      "Published organizations must be unpublished before applying findings.",
      "Inactive organizations require a separate reactivation workflow.",
      "Organization research is currently underway.",
      "Only the latest verification run may be applied.",
      "Verification requires final human approval before findings can be applied.",
      "Organization website has changed since verification.",
      "This verification run has already been applied.",
      "All verification findings must be resolved before application.",
      "Conflicting approved verification values require resolution.",
      "Inactive organizations require a separate administrative workflow.",
    ];

    if (conflictMessages.includes(message)) {
      return errorResponse(
        message,
        409,
        true
      );
    }

    const validationMessages = [
      "Organization, verification run and update timestamp are required.",
      "Change reason must contain between 10 and 5000 characters.",
      "Verification run does not satisfy required safety conditions.",
      "An approved finding does not satisfy evidence requirements.",
      "An approved finding references missing verification evidence.",
      "An approved finding quotation could not be confirmed.",
      "Approved identity does not match the existing organization name.",
      "Approved website does not match the existing organization website.",
      "Approved Christian tradition is not a recognized directory classification.",
      "Approved ministry interest is not recognized.",
      "Approved online experience is not recognized.",
      "Approved affirmation classification is invalid.",
      "Unrecognized verification finding field.",
      "Approved organization identity and official website are required.",
    ];

    if (validationMessages.includes(message)) {
      return errorResponse(
        message,
        422,
        true
      );
    }
  }

  // Do not expose raw database errors to the browser.

  console.error(
    "[IdeaBulb Apply Findings] Database operation failed.",
    { code }
  );

  return errorResponse(
    "The application result could not be confirmed. Refresh the organization before attempting another update.",
    503,
    true
  );
}

/* =====================================================
   POST — APPLY APPROVED VERIFICATION FINDINGS
   ===================================================== */

export async function POST(request: NextRequest) {
  try {
    /* ===============================================
       1. VERIFY REQUEST ORIGIN
       =============================================== */

    const allowedOrigin = getAllowedOrigin();

    if (!allowedOrigin) {
      return errorResponse(
        "Administrative origin configuration is unavailable.",
        503
      );
    }

    const requestOrigin =
      request.headers.get("origin");

    if (requestOrigin !== allowedOrigin) {
      return errorResponse(
        "Request origin is not authorized.",
        403
      );
    }

    /* ===============================================
       2. VERIFY ADMINISTRATIVE PERMISSION
       =============================================== */

    const authorization =
      await requireAdminPermission(
        "organizations.edit"
      );

    if (!authorization.authorized) {
      return errorResponse(
        authorization.status === 401
          ? "Sign in to continue."
          : authorization.status === 403
            ? "You do not have permission to apply findings."
            : "Administrative authorization is unavailable.",
        authorization.status
      );
    }

    const admin = authorization.admin;

    if (
      admin.role !== "super_admin" &&
      admin.role !== "admin"
    ) {
      return errorResponse(
        "Only administrators may apply approved findings.",
        403
      );
    }

    /* ===============================================
       3. READ AND VALIDATE REQUEST
       =============================================== */

    let body: unknown;

    try {
      body = await readRequestBody(request);
    } catch (error) {
      if (error instanceof RequestBodyError) {
        return errorResponse(
          error.message,
          error.status
        );
      }

      return errorResponse(
        "Request body could not be read.",
        400
      );
    }

    const validation =
      validateApplyFindingsRequest(body);

    if (!validation.success) {
      return errorResponse(
        formatApplyFindingsErrors(
          validation.errors
        ),
        422
      );
    }

    const {
      organizationId,
      verificationRunId,
      expectedUpdatedAt,
      changeReason,
    } = validation.data;

    /* ===============================================
       4. EXECUTE PROTECTED DATABASE FUNCTION
       =============================================== */

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc(
      "apply_digital_approved_findings",
      {
        p_organization_id: organizationId,

        p_verification_run_id: verificationRunId,

        // Administrator identity comes exclusively
        // from verified server-side authentication.

        p_admin_id: admin.userId,

        p_change_reason: changeReason,

        p_expected_updated_at: expectedUpdatedAt,
      }
    );

    if (error) {
      return handleDatabaseError(error);
    }

    /* ===============================================
       5. VALIDATE DATABASE RESPONSE
       =============================================== */

    const responseValidation =
      validateApplyFindingsResponse(data);

    if (!responseValidation.success) {
      console.error(
        "[IdeaBulb Apply Findings] Unexpected database response."
      );

      return errorResponse(
        "The database response could not be confirmed. Refresh the organization before attempting another update.",
        503,
        true
      );
    }

    const result = responseValidation.data;

    if (
      result.organizationId.toLowerCase() !==
        organizationId.toLowerCase() ||
      result.verificationRunId.toLowerCase() !==
        verificationRunId.toLowerCase()
    ) {
      console.error(
        "[IdeaBulb Apply Findings] Response identity mismatch."
      );

      return errorResponse(
        "The application result could not be verified. Refresh the organization before continuing.",
        503,
        true
      );
    }

    /* ===============================================
       6. RETURN CONFIRMED APPLICATION
       =============================================== */

    return respond(
      {
        ...result,

        message:
          "Approved verification findings were applied successfully. The organization remains unpublished.",
      },
      200
    );
  } catch {
    console.error(
      "[IdeaBulb Apply Findings] Unexpected administrative error."
    );

    return errorResponse(
      "The operation could not be confirmed. Refresh the organization before attempting another update.",
      503,
      true
    );
  }
}

/* =====================================================
   REJECT UNSUPPORTED HTTP METHODS
   ===================================================== */

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed. Use POST.",
      canAutoPublish: false,
    },
    {
      status: 405,
      headers: {
        Allow: "POST",
        "Cache-Control": "no-store, private",
      },
    }
  );
}
