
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* =====================================================
   IDEABULB SECURE ADMINISTRATIVE REVIEW API
   ===================================================== */

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_REQUEST_SIZE = 32768;

const FINDING_ACTIONS = [
  "approve",
  "reject",
  "correct",
  "request_more_evidence",
] as const;

const VERIFICATION_ACTIONS = [
  "approve",
  "reject",
  "request_more_evidence",
] as const;

type FindingAction =
  (typeof FINDING_ACTIONS)[number];

type VerificationAction =
  (typeof VERIFICATION_ACTIONS)[number];

type ReviewRequest = {
  scope: "finding" | "verification";
  findingId?: string;
  verificationRunId?: string;
  action: FindingAction | VerificationAction;
  reviewNotes: string;
  expectedUpdatedAt: string;
  correctedValue?: string;
};

type ValidationResult =
  | {
      valid: true;
      data: ReviewRequest;
    }
  | {
      valid: false;
      error: string;
    };

/* =====================================================
   RESPONSE UTILITIES
   ===================================================== */

function respond(
  body: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function failure(
  error: string,
  status = 400
) {
  return respond(
    {
      success: false,
      error,
    },
    status
  );
}

/* =====================================================
   REQUEST ORIGIN PROTECTION
   ===================================================== */

function isTrustedOrigin(
  request: NextRequest
): boolean {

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

    const trustedUrl = new URL(
      configuredOrigin
    );

    if (
      trustedUrl.protocol !== "https:" ||
      trustedUrl.username ||
      trustedUrl.password
    ) {
      return false;
    }

    return origin === trustedUrl.origin;

  } catch {

    return false;

  }
}

/* =====================================================
   VALIDATION UTILITIES
   ===================================================== */

function isUuid(
  value: unknown
): value is string {

  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value)
  );

}

function isValidTimestamp(
  value: unknown
): value is string {

  if (
    typeof value !== "string" ||
    value.length > 64
  ) {
    return false;
  }

  const timestampPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!timestampPattern.test(value)) {
    return false;
  }

  return Number.isFinite(
    Date.parse(value)
  );

}

/* =====================================================
   VALIDATE ADMINISTRATIVE REVIEW REQUEST
   ===================================================== */

function validateReviewRequest(
  input: unknown
): ValidationResult {

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {

    return {
      valid: false,
      error: "Invalid review request.",
    };

  }

  const body = input as Record<
    string,
    unknown
  >;

  const allowedFields = new Set([
    "scope",
    "findingId",
    "verificationRunId",
    "action",
    "reviewNotes",
    "expectedUpdatedAt",
    "correctedValue",
  ]);

  if (
    Object.keys(body).some(
      (key) => !allowedFields.has(key)
    )
  ) {

    return {
      valid: false,
      error:
        "The request contains unsupported fields.",
    };

  }

  /* VALIDATE REVIEW SCOPE */

  if (
    body.scope !== "finding" &&
    body.scope !== "verification"
  ) {

    return {
      valid: false,
      error: "Invalid review scope.",
    };

  }

  /* VALIDATE REVIEW ACTION */

  if (typeof body.action !== "string") {

    return {
      valid: false,
      error: "A review action is required.",
    };

  }

  const allowedActions: readonly string[] =
    body.scope === "finding"
      ? FINDING_ACTIONS
      : VERIFICATION_ACTIONS;

  if (!allowedActions.includes(body.action)) {

    return {
      valid: false,
      error:
        "This action is not permitted for the selected review scope.",
    };

  }

  /* VALIDATE ADMINISTRATIVE NOTES */

  if (typeof body.reviewNotes !== "string") {

    return {
      valid: false,
      error: "Review notes are required.",
    };

  }

  const reviewNotes =
    body.reviewNotes.trim();

  if (
    reviewNotes.length < 10 ||
    reviewNotes.length > 5000
  ) {

    return {
      valid: false,
      error:
        "Review notes must contain between 10 and 5000 characters.",
    };

  }

  /* VALIDATE CONCURRENCY TIMESTAMP */

  if (
    !isValidTimestamp(
      body.expectedUpdatedAt
    )
  ) {

    return {
      valid: false,
      error:
        "A valid record modification timestamp is required. Refresh the page and try again.",
    };

  }

  /* VALIDATE FINDING IDENTIFIER */

  if (
    body.scope === "finding" &&
    !isUuid(body.findingId)
  ) {

    return {
      valid: false,
      error:
        "A valid verification finding ID is required.",
    };

  }

  /* VALIDATE VERIFICATION IDENTIFIER */

  if (
    body.scope === "verification" &&
    !isUuid(body.verificationRunId)
  ) {

    return {
      valid: false,
      error:
        "A valid verification record ID is required.",
    };

  }

  /* PREVENT AMBIGUOUS IDENTIFIERS */

  if (
    body.scope === "finding" &&
    body.verificationRunId !== undefined
  ) {

    return {
      valid: false,
      error:
        "Individual reviews must identify only the finding.",
    };

  }

  if (
    body.scope === "verification" &&
    body.findingId !== undefined
  ) {

    return {
      valid: false,
      error:
        "Final reviews must identify only the verification record.",
    };

  }

  /* VALIDATE CORRECTED VALUE */

  let correctedValue: string | undefined;

  if (body.action === "correct") {

    if (
      typeof body.correctedValue !== "string"
    ) {

      return {
        valid: false,
        error:
          "A corrected value is required.",
      };

    }

    correctedValue =
      body.correctedValue.trim();

    if (
      correctedValue.length < 1 ||
      correctedValue.length > 500
    ) {

      return {
        valid: false,
        error:
          "Corrected values must contain between 1 and 500 characters.",
      };

    }

  } else if (
    body.correctedValue !== undefined
  ) {

    return {
      valid: false,
      error:
        "Corrected values are permitted only when correcting a finding.",
    };

  }

  return {

    valid: true,

    data: {

      scope: body.scope,

      findingId:
        body.scope === "finding"
          ? (body.findingId as string)
          : undefined,

      verificationRunId:
        body.scope === "verification"
          ? (body.verificationRunId as string)
          : undefined,

      action:
        body.action as ReviewRequest["action"],

      reviewNotes,

      // Preserve the original database timestamp.
      // Do not convert it into a JavaScript Date.
      expectedUpdatedAt:
        body.expectedUpdatedAt,

      correctedValue,

    },

  };

}

/* =====================================================
   SAFE DATABASE ERROR HANDLING
   ===================================================== */

function handleDatabaseError(
  error: {
    code?: string;
    message?: string;
  }
) {

  const message = error.message ?? "";

  /* ADMINISTRATIVE AUTHORITY */

  if (error.code === "42501") {

    return failure(
      "You do not have permission to perform this review.",
      403
    );

  }

  /* CONCURRENCY CONFLICT */

  if (
    error.code === "40001" ||
    error.code === "40P01"
  ) {

    return failure(
      "This record has changed or another review is underway. Refresh the page before trying again.",
      409
    );

  }

  /* EXPECTED DATABASE VALIDATION ERRORS */

  const knownErrors: Record<
    string,
    number
  > = {

    "Verification finding was not found.": 404,

    "Verification run was not found.": 404,

    "Verification record was not found.": 404,

    "Associated organization was not found.": 404,

    "Invalid administrative review action.": 400,

    "Invalid final verification action.": 400,

    "Review notes must contain between 10 and 5000 characters.": 400,

    "Research must be completed or partially completed before review.": 409,

    "This verification record is closed to further review.": 409,

    "Organization website has changed. New research is required.": 409,

    "Conflicting or unverified findings cannot be approved without additional research.": 422,

    "Supporting evidence is required before approval.": 422,

    "A supporting evidence quotation is required.": 422,

    "One or more supporting evidence references are missing.": 422,

    "The supporting quotation could not be located in the stored evidence.": 422,

    "The corrected value must differ from the original AI value.": 422,

    "Approved values must contain between 1 and 500 characters.": 422,

    "An unknown value cannot be approved as a verified factual finding.": 422,

    "Invalid affirmation status.": 422,

    "Invalid organization activity status.": 422,

    "Invalid ministry interest category.": 422,

    "Invalid online experience category.": 422,

    "A valid HTTPS URL is required.": 422,

    "This verification record has already been finalized.": 409,

    "Research must finish before final review.": 409,

    "A newer verification record exists. Review the latest research before approval.": 409,

    "Inactive organizations cannot receive final verification approval.": 422,

    "Unavailable or failed research cannot be approved.": 422,

    "AI research analysis is unavailable.": 422,

    "Verification safety requirements are not satisfied.": 422,

    "No verification findings are available.": 422,

    "All pending findings must be reviewed before final approval.": 422,

    "Findings requiring additional evidence must be resolved before final approval.": 422,

    "Organization identity must be approved before final verification.": 422,

    "The current official website must be approved before final verification.": 422,

    "Conflicting approved values must be resolved before final verification.": 422,

    "Approved evidence identifies this organization as inactive.": 422,

    "Active research is underway. Wait for research to finish before final approval.": 409,

    "A newer verification record exists. Final approval must use the latest research.": 409,

  };

  if (
    error.code === "P0001" &&
    Object.prototype.hasOwnProperty.call(
      knownErrors,
      message
    )
  ) {

    return failure(
      message,
      knownErrors[message]
    );

  }

  /* UNEXPECTED DATABASE ERROR */

  console.error(
    "IdeaBulb administrative review failed:",
    error.code ?? "unknown"
  );

  return failure(
    "The review could not be saved. Refresh the record before trying again.",
    503
  );

}

/* =====================================================
   POST: EXECUTE ADMINISTRATIVE REVIEW
   ===================================================== */

export async function POST(
  request: NextRequest
) {

  try {

    /* 1. VALIDATE REQUEST ORIGIN */

    if (!isTrustedOrigin(request)) {

      return failure(
        "Untrusted administrative request origin.",
        403
      );

    }

    /* 2. AUTHENTICATE ADMINISTRATOR */

    const authorization =
      await requireAdminPermission(
        "verification.review"
      );

    if (!authorization.authorized) {

      return failure(
        authorization.reason,
        authorization.status
      );

    }

    /* 3. VALIDATE CONTENT TYPE */

    const contentType =
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase();

    if (
      contentType !== "application/json"
    ) {

      return failure(
        "Review requests must use JSON.",
        415
      );

    }

    /* 4. LIMIT REQUEST SIZE */

    const declaredLength =
      request.headers.get("content-length");

    if (
      declaredLength !== null &&
      (
        !/^\d+$/.test(declaredLength) ||
        Number(declaredLength) >
          MAX_REQUEST_SIZE
      )
    ) {

      return failure(
        "The review request is too large.",
        413
      );

    }

    if (!request.body) {

      return failure(
        "A review request body is required.",
        400
      );

    }

    const reader =
      request.body.getReader();

    const decoder =
      new TextDecoder("utf-8", {
        fatal: true,
      });

    let totalBytes = 0;
    let rawBody = "";

    try {

      while (true) {

        const { done, value } =
          await reader.read();

        if (done) {
          break;
        }

        totalBytes += value.byteLength;

        if (
          totalBytes > MAX_REQUEST_SIZE
        ) {

          await reader.cancel();

          return failure(
            "The review request is too large.",
            413
          );

        }

        rawBody += decoder.decode(
          value,
          { stream: true }
        );

      }

      rawBody += decoder.decode();

    } catch {

      return failure(
        "The review request could not be read.",
        400
      );

    } finally {

      reader.releaseLock();

    }

    /* 5. PARSE JSON REQUEST */

    let parsedBody: unknown;

    try {

      parsedBody = JSON.parse(rawBody);

    } catch {

      return failure(
        "Invalid JSON review request.",
        400
      );

    }

    /* 6. VALIDATE REVIEW PARAMETERS */

    const validation =
      validateReviewRequest(parsedBody);

    if (!validation.valid) {

      return failure(
        validation.error,
        400
      );

    }

    const review = validation.data;

    /* 7. VALIDATE FINAL APPROVAL AUTHORITY */

    if (
      review.scope === "verification" &&
      ![
        "super_admin",
        "admin",
      ].includes(
        authorization.admin.role
      )
    ) {

      return failure(
        "Only administrators may finalize verification records.",
        403
      );

    }

    /* 8. INITIALIZE SERVER DATABASE CLIENT */

    const supabase =
      createAdminClient();

    // Reviewer identity comes exclusively from
    // the authenticated administrative session.

    const adminId =
      authorization.admin.userId;

    /* 9. EXECUTE INDIVIDUAL FINDING REVIEW */

    if (review.scope === "finding") {

      const { data, error } =
        await supabase.rpc(
          "review_digital_finding",
          {

            p_finding_id:
              review.findingId,

            p_admin_id:
              adminId,

            p_action:
              review.action,

            p_review_notes:
              review.reviewNotes,

            p_expected_updated_at:
              review.expectedUpdatedAt,

            p_corrected_value:
              review.correctedValue ?? null,

          }
        );

      if (error) {

        return handleDatabaseError(error);

      }

      if (
        !data ||
        data.success !== true ||
        data.organizationModified !== false ||
        data.publicationModified !== false
      ) {

        console.error(
          "IdeaBulb: Unexpected finding review response."
        );

        return failure(
          "The review result could not be confirmed. Refresh the record before trying again.",
          503
        );

      }

      return respond({

        success: true,

        scope: "finding",

        findingId:
          data.findingId,

        verificationRunId:
          data.verificationRunId,

        historyId:
          data.historyId,

        action:
          data.action,

        reviewStatus:
          data.reviewStatus,

        approvedValue:
          data.approvedValue,

        reviewedAt:
          data.reviewedAt,

        updatedAt:
          data.updatedAt,

        organizationModified: false,

        publicationModified: false,

        requiresFinalReview: true,

        message:
          "Individual review decision saved successfully.",

      });

    }

    /* 10. EXECUTE FINAL VERIFICATION REVIEW */

    const { data, error } =
      await supabase.rpc(
        "finalize_digital_verification",
        {

          p_verification_run_id:
            review.verificationRunId,

          p_admin_id:
            adminId,

          p_action:
            review.action,

          p_review_notes:
            review.reviewNotes,

          p_expected_updated_at:
            review.expectedUpdatedAt,

        }
      );

    if (error) {

      return handleDatabaseError(error);

    }

    if (
      !data ||
      data.success !== true ||
      data.organizationModified !== false ||
      data.publicationModified !== false
    ) {

      console.error(
        "IdeaBulb: Unexpected final verification response."
      );

      return failure(
        "The final review result could not be confirmed. Refresh the record before trying again.",
        503
      );

    }

    /* 11. RETURN FINAL REVIEW RESULT */

    return respond({

      success: true,

      scope: "verification",

      verificationRunId:
        data.verificationRunId,

      organizationId:
        data.organizationId,

      historyId:
        data.historyId,

      action:
        data.action,

      reviewStatus:
        data.reviewStatus,

      reviewedAt:
        data.reviewedAt,

      updatedAt:
        data.updatedAt,

      findingStatistics:
        data.findingStatistics,

      identityApproved:
        data.identityApproved,

      websiteApproved:
        data.websiteApproved,

      organizationModified: false,

      publicationModified: false,

      requiresSeparatePublicationApproval:
        true,

      message:
        "Final verification decision saved successfully.",

    });

  } catch {

    console.error(
      "IdeaBulb administrative review API unavailable."
    );

    return failure(
      "The administrative review service is temporarily unavailable. Refresh the record before trying again.",
      503
    );

  }

}

/* =====================================================
   PREVENT REVIEW THROUGH GET REQUESTS
   ===================================================== */

export async function GET() {

  return NextResponse.json(

    {

      success: false,

      error:
        "Administrative reviews require an authorized POST request.",

    },

    {

      status: 405,

      headers: {

        Allow: "POST",

        "Cache-Control": "no-store",

        "X-Content-Type-Options": "nosniff",

      },

    }

  );

}
