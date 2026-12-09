
import { NextRequest, NextResponse } from "next/server";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  ORGANIZATION_UPDATE_LIMITS,
  validateOrganizationUpdateRequest,
  validateOrganizationUpdateResponse,
  formatOrganizationValidationErrors,
} from "@/lib/admin-organization-validation";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export const maxDuration = 30;

/* =====================================================
   IDEABULB
   PROTECTED ORGANIZATION UPDATE API
   ===================================================== */

const MAX_BODY_BYTES =
  ORGANIZATION_UPDATE_LIMITS.payloadBytes;

/* =====================================================
   STANDARD API RESPONSES
   ===================================================== */

function respond(
  body: Record<string, unknown>,
  status = 200
) {

  return NextResponse.json(body, {

    status,

    headers: {

      "Cache-Control": "no-store, max-age=0",

      "X-Content-Type-Options": "nosniff",

    },

  });

}

function fail(
  error: string,
  status: number,
  additional: Record<string, unknown> = {}
) {

  return respond({

    ...additional,

    success: false,

    error,

  }, status);

}

/* =====================================================
   TRUSTED ADMINISTRATIVE ORIGIN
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

      url.username ||

      url.password ||

      url.pathname !== "/" ||

      url.search ||

      url.hash

    ) {

      return null;

    }

    if (

      process.env.NODE_ENV !== "development" &&

      url.protocol !== "https:"

    ) {

      return null;

    }

    if (

      !["http:", "https:"].includes(url.protocol)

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

type BodyResult =

  | {

      success: true;

      data: unknown;

    }

  | {

      success: false;

      status: number;

      error: string;

    };

async function readRequestBody(
  request: NextRequest
): Promise<BodyResult> {

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {

    return {

      success: false,

      status: 415,

      error: "Content type must be application/json.",

    };

  }

  const contentLength =
    request.headers.get("content-length");

  if (contentLength !== null) {

    if (!/^\d+$/.test(contentLength)) {

      return {

        success: false,

        status: 400,

        error: "Invalid request content length.",

      };

    }

    if (Number(contentLength) > MAX_BODY_BYTES) {

      return {

        success: false,

        status: 413,

        error: "Organization update request is too large.",

      };

    }

  }

  if (!request.body) {

    return {

      success: false,

      status: 400,

      error: "Organization update request is required.",

    };

  }

  const reader = request.body.getReader();

  const decoder = new TextDecoder(
    "utf-8",
    { fatal: true }
  );

  let totalBytes = 0;

  let body = "";

  try {

    while (true) {

      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > MAX_BODY_BYTES) {

        await reader.cancel().catch(() => undefined);

        return {

          success: false,

          status: 413,

          error: "Organization update request is too large.",

        };

      }

      body += decoder.decode(value, {

        stream: true,

      });

    }

    body += decoder.decode();

    if (!body.trim()) {

      return {

        success: false,

        status: 400,

        error: "Organization update request is empty.",

      };

    }

    return {

      success: true,

      data: JSON.parse(body),

    };

  } catch {

    return {

      success: false,

      status: 400,

      error: "Organization update request contains invalid JSON.",

    };

  } finally {

    reader.releaseLock();

  }

}

/* =====================================================
   DATABASE ERROR HANDLING
   ===================================================== */

type DatabaseError = {

  code?: string;

  message?: string;

};

function handleDatabaseError(
  error: DatabaseError
) {

  const code = error.code ?? "";

  const message = error.message ?? "";

  if (code === "42501") {

    return fail(

      "You are not authorized to modify this organization.",

      403

    );

  }

  if (

    code === "40001" ||

    code === "40P01"

  ) {

    return fail(

      "The organization record may have changed. Refresh the page before continuing.",

      409,

      {

        refreshRequired: true,

      }

    );

  }

  if (code === "P0001") {

    if (message === "Organization not found.") {

      return fail(message, 404);

    }

    const conflictMessages = [

      "Organization research is currently underway.",

      "Published organizations must be unpublished before general profile editing.",

      "Verified organization profiles require a separate review workflow.",

    ];

    if (conflictMessages.includes(message)) {

      return fail(message, 409, {

        refreshRequired: true,

      });

    }

    const validationMessages = [

      "Organization identifier is required.",

      "Organization update timestamp is required.",

      "Change reason must contain between 10 and 5000 characters.",

      "Organization changes must be a JSON object.",

      "At least one organization change is required.",

      "Organization change payload exceeds the permitted size.",

      "Organization description must be text or null.",

      "Organization description cannot exceed 3000 characters.",

      "Logo URL must be text or null.",

      "Logo URL exceeds the permitted length.",

      "Logo URL must be a valid HTTPS address without credentials.",

      "Discovery keywords must be an array.",

      "A maximum of 30 discovery keywords is permitted.",

      "Every discovery keyword must be text.",

      "Discovery keywords must contain between 1 and 80 characters.",

      "Discovery keywords cannot contain control characters.",

      "No organization profile changes were detected.",

    ];

    if (validationMessages.includes(message)) {

      return fail(message, 422);

    }

  }

  // Do not expose database internals or submitted
  // organization information in production logs.

  console.error(

    "[Organization Update] Database operation failed.",

    { code }

  );

  return fail(

    "The organization update could not be confirmed. Refresh the record before attempting another update.",

    503,

    {

      refreshRequired: true,

    }

  );

}

/* =====================================================
   POST — UPDATE ORGANIZATION
   ===================================================== */

export async function POST(
  request: NextRequest
) {

  try {

    // ===============================================
    // 1. VALIDATE REQUEST ORIGIN
    // ===============================================

    const allowedOrigin = getAllowedOrigin();

    if (!allowedOrigin) {

      return fail(

        "Administrative update service is not configured.",

        503

      );

    }

    const requestOrigin =
      request.headers.get("origin");

    if (requestOrigin !== allowedOrigin) {

      return fail(

        "Organization update request origin is not permitted.",

        403

      );

    }

    // ===============================================
    // 2. AUTHENTICATE ADMINISTRATOR
    // ===============================================

    const authorization =
      await requireAdminPermission(
        "organizations.edit"
      );

    if (!authorization.authorized) {

      const status = authorization.status;

      return fail(

        status === 401

          ? "Sign in to continue."

          : status === 403

            ? "You do not have permission to edit organizations."

            : "Administrative authorization is currently unavailable.",

        status

      );

    }

    const admin = authorization.admin;

    // Reviewers must never modify organization
    // profiles through this endpoint.

    if (

      admin.role !== "super_admin" &&

      admin.role !== "admin"

    ) {

      return fail(

        "Your administrative role cannot modify organization profiles.",

        403

      );

    }

    // ===============================================
    // 3. READ AND VALIDATE REQUEST BODY
    // ===============================================

    const bodyResult =
      await readRequestBody(request);

    if (!bodyResult.success) {

      return fail(

        bodyResult.error,

        bodyResult.status

      );

    }

    // ===============================================
    // 4. VALIDATE ORGANIZATION UPDATE
    // ===============================================

    const validation =
      validateOrganizationUpdateRequest(
        bodyResult.data
      );

    if (!validation.success) {

      return fail(

        formatOrganizationValidationErrors(
          validation.errors
        ),

        422,

        {

          validationErrors: validation.errors,

        }

      );

    }

    const update = validation.data;

    // ===============================================
    // 5. CREATE SERVER-ONLY SUPABASE CLIENT
    // ===============================================

    const supabase = createAdminClient();

    // ===============================================
    // 6. EXECUTE SECURE DATABASE FUNCTION
    // ===============================================

    const { data, error } = await supabase.rpc(

      "update_digital_organization",

      {

        p_organization_id:
          update.organizationId,

        // Administrator identity comes from the
        // authenticated server session, never
        // from the submitted request.

        p_admin_id:
          admin.userId,

        p_changes:
          update.changes,

        p_change_reason:
          update.changeReason,

        // Preserve the exact PostgreSQL timestamp.

        p_expected_updated_at:
          update.expectedUpdatedAt,

      }

    );

    if (error) {

      return handleDatabaseError(error);

    }

    // ===============================================
    // 7. VALIDATE DATABASE RESPONSE
    // ===============================================

    const confirmed =
      validateOrganizationUpdateResponse(data);

    if (!confirmed.success) {

      console.error(

        "[Organization Update] Unexpected database response."

      );

      return fail(

        "The update response could not be verified. Refresh the organization before trying again.",

        503,

        {

          refreshRequired: true,

        }

      );

    }

    const result = confirmed.data;

    // Ensure the database returned the requested
    // organization and only submitted fields.

    if (

      result.organizationId.toLowerCase() !==

        update.organizationId.toLowerCase() ||

      !result.changedFields.every(

        (field) =>

          Object.prototype.hasOwnProperty.call(

            update.changes,

            field

          )

      )

    ) {

      console.error(

        "[Organization Update] Response identity or field mismatch."

      );

      return fail(

        "The update could not be safely confirmed. Refresh the organization record.",

        503,

        {

          refreshRequired: true,

        }

      );

    }

    // ===============================================
    // 8. RETURN CONFIRMED ORGANIZATION UPDATE
    // ===============================================

    return respond({

      ...result,

      message:

        "Organization profile updated successfully. An administrative audit record has been created.",

    });

  } catch {

    console.error(

      "[Organization Update] Unexpected request failure."

    );

    return fail(

      "Organization update service is currently unavailable. Refresh the record before retrying.",

      503,

      {

        refreshRequired: true,

      }

    );

  }

}

/* =====================================================
   REJECT UNSUPPORTED REQUEST METHODS
   ===================================================== */

export async function GET() {

  return NextResponse.json({

    success: false,

    error: "Use POST to update an organization.",

  }, {

    status: 405,

    headers: {

      Allow: "POST",

      "Cache-Control": "no-store, max-age=0",

    },

  });

}
