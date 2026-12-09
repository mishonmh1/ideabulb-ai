
import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  PROGRAM_LIMITS,
  validateProgramCreateRequest,
  validateProgramCreateResponse,
  formatProgramValidationErrors,
} from "@/lib/admin-program-validation";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE CREATE PROGRAM API
   ===================================================== */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* =====================================================
   RESPONSE UTILITIES
   ===================================================== */

function jsonResponse(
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

function errorResponse(
  message: string,
  status: number
) {
  return jsonResponse(
    {
      success: false,
      error: message,
    },
    status
  );
}

/* =====================================================
   ADMINISTRATIVE ORIGIN PROTECTION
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
      process.env.NODE_ENV === "production" &&
      url.protocol !== "https:"
    ) {
      return null;
    }

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

function validateRequestOrigin(
  request: NextRequest
): {
  valid: boolean;
  status: number;
  error: string;
} {
  const allowedOrigin = getAllowedOrigin();

  if (!allowedOrigin) {
    return {
      valid: false,
      status: 503,
      error:
        "Administrative origin configuration is unavailable.",
    };
  }

  const requestOrigin =
    request.headers.get("origin");

  if (requestOrigin !== allowedOrigin) {
    return {
      valid: false,
      status: 403,
      error:
        "This administrative request origin is not permitted.",
    };
  }

  const fetchSite =
    request.headers.get("sec-fetch-site");

  if (
    fetchSite &&
    fetchSite !== "same-origin"
  ) {
    return {
      valid: false,
      status: 403,
      error:
        "Cross-origin administrative requests are not permitted.",
    };
  }

  return {
    valid: true,
    status: 200,
    error: "",
  };
}

/* =====================================================
   PROTECTED REQUEST BODY READER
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
  const contentType =
    request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

  if (contentType !== "application/json") {
    return {
      success: false,
      status: 415,
      error:
        "Program creation requests must use application/json.",
    };
  }

  const contentLength =
    request.headers.get("content-length");

  if (contentLength !== null) {
    const declaredLength =
      Number(contentLength);

    if (
      !/^\d+$/.test(contentLength) ||
      !Number.isSafeInteger(declaredLength) ||
      declaredLength < 0
    ) {
      return {
        success: false,
        status: 400,
        error: "Invalid request body length.",
      };
    }

    if (
      declaredLength >
      PROGRAM_LIMITS.payloadBytes
    ) {
      return {
        success: false,
        status: 413,
        error:
          "The program creation request is too large.",
      };
    }
  }

  if (!request.body) {
    return {
      success: false,
      status: 400,
      error:
        "Program creation information is required.",
    };
  }

  const reader = request.body.getReader();

  const decoder = new TextDecoder(
    "utf-8",
    {
      fatal: true,
    }
  );

  let totalBytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) {
        break;
      }

      if (!value) {
        continue;
      }

      totalBytes += value.byteLength;

      if (
        totalBytes >
        PROGRAM_LIMITS.payloadBytes
      ) {
        try {
          await reader.cancel();
        } catch {
          // Request cancellation is best effort.
        }

        return {
          success: false,
          status: 413,
          error:
            "The program creation request is too large.",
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
        error:
          "Program creation information is required.",
      };
    }

    try {
      return {
        success: true,
        data: JSON.parse(body),
      };
    } catch {
      return {
        success: false,
        status: 400,
        error:
          "The request contains invalid JSON.",
      };
    }
  } catch {
    return {
      success: false,
      status: 400,
      error:
        "The program creation request could not be read.",
    };
  } finally {
    reader.releaseLock();
  }
}

/* =====================================================
   SAFE DATABASE ERROR HANDLING
   ===================================================== */

type DatabaseError = {
  code?: string;
  message?: string;
};

function handleDatabaseError(
  error: DatabaseError
) {
  const code = error.code ?? "";

  const message =
    error.message ?? "";

  switch (code) {
    case "42501":
      return errorResponse(
        "Authorized program management access is required.",
        403
      );

    case "22023":
      return errorResponse(
        "The program information did not satisfy database validation requirements.",
        400
      );

    case "P0002":
      return errorResponse(
        "The parent organization could not be found.",
        404
      );

    case "23505":
      return errorResponse(
        "A program with this name already exists for this organization.",
        409
      );

    case "40001":
    case "40P01":
    case "55P03":
      return errorResponse(
        "The organization is currently being modified. Refresh the record before trying again.",
        409
      );

    case "P0001": {
      const permittedMessages = [
        "Programs cannot be created for inactive organizations.",
        "Organization research is currently in progress.",
      ];

      if (
        permittedMessages.includes(message)
      ) {
        return errorResponse(
          message,
          409
        );
      }

      return errorResponse(
        "The program could not be created because a database protection requirement was not satisfied.",
        409
      );
    }

    default:
      console.error(
        "[Admin Program Create] Database operation failed.",
        {
          code,
        }
      );

      return errorResponse(
        "Program creation is temporarily unavailable. Refresh the organization before trying again.",
        503
      );
  }
}

/* =====================================================
   POST: CREATE DIGITAL PROGRAM
   ===================================================== */

export async function POST(
  request: NextRequest
) {
  try {
    /* ===============================================
       1. VALIDATE REQUEST ORIGIN
       =============================================== */

    const originValidation =
      validateRequestOrigin(request);

    if (!originValidation.valid) {
      return errorResponse(
        originValidation.error,
        originValidation.status
      );
    }

    /* ===============================================
       2. AUTHENTICATE ADMINISTRATOR
       =============================================== */

    const authorization =
      await requireAdminPermission(
        "programs.edit"
      );

    if (!authorization.authorized) {
      const status =
        authorization.status;

      if (status === 401) {
        return errorResponse(
          "Sign in to continue.",
          401
        );
      }

      if (status === 403) {
        return errorResponse(
          "You do not have permission to create programs.",
          403
        );
      }

      return errorResponse(
        "Administrative authorization is temporarily unavailable.",
        503
      );
    }

    const admin =
      authorization.admin;

    /* ===============================================
       3. ENFORCE ADMINISTRATIVE ROLE
       =============================================== */

    if (
      admin.role !== "super_admin" &&
      admin.role !== "admin"
    ) {
      return errorResponse(
        "Only authorized administrators can create programs.",
        403
      );
    }

    if (
      !admin.permissions.includes(
        "organizations.view"
      ) ||
      !admin.permissions.includes(
        "programs.view"
      )
    ) {
      return errorResponse(
        "Required program management permissions are missing.",
        403
      );
    }

    /* ===============================================
       4. READ PROTECTED REQUEST BODY
       =============================================== */

    const body =
      await readRequestBody(request);

    if (!body.success) {
      return errorResponse(
        body.error,
        body.status
      );
    }

    /* ===============================================
       5. VALIDATE PROGRAM INFORMATION
       =============================================== */

    const validation =
      validateProgramCreateRequest(
        body.data
      );

    if (!validation.valid) {
      return jsonResponse(
        {
          success: false,

          error:
            formatProgramValidationErrors(
              validation.errors
            ),

          validationErrors:
            validation.errors,
        },
        400
      );
    }

    const {
      organizationId,
      program,
      changeReason,
    } = validation.data;

    /* ===============================================
       6. INITIALIZE SERVER-ONLY DATABASE CLIENT
       =============================================== */

    const supabase =
      createAdminClient();

    /* ===============================================
       7. EXECUTE SECURE DATABASE FUNCTION

       Administrator identity comes exclusively
       from the authenticated server session.

       The client cannot select the administrator
       identity, verification status or publication
       status.
       =============================================== */

    const {
      data,
      error,
    } = await supabase.rpc(
      "create_digital_program",
      {
        p_organization_id:
          organizationId,

        p_admin_id:
          admin.userId,

        p_program:
          program,

        p_change_reason:
          changeReason,
      }
    );

    if (error) {
      return handleDatabaseError(error);
    }

    /* ===============================================
       8. VALIDATE DATABASE RESPONSE
       =============================================== */

    const responseValidation =
      validateProgramCreateResponse(data);

    if (!responseValidation.valid) {
      console.error(
        "[Admin Program Create] Unexpected database response."
      );

      return errorResponse(
        "The creation outcome could not be confirmed. Refresh the organization before submitting another request.",
        503
      );
    }

    const result =
      responseValidation.data;

    /* ===============================================
       9. CONFIRM ORGANIZATION AND PROGRAM IDENTITY
       =============================================== */

    if (
      result.organizationId.toLowerCase() !==
        organizationId.toLowerCase() ||

      result.programName !==
        program.name ||

      result.programType !==
        program.program_type
    ) {
      console.error(
        "[Admin Program Create] Response identity mismatch."
      );

      return errorResponse(
        "The creation outcome could not be confirmed. Refresh the organization before submitting another request.",
        503
      );
    }

    /* ===============================================
       10. RETURN CONFIRMED CREATION RESULT
       =============================================== */

    return jsonResponse(
      {
        ...result,

        message:
          "Program created successfully. Human verification and separate publication approval are required.",
      },
      201
    );
  } catch {
    console.error(
      "[Admin Program Create] Unexpected administrative error."
    );

    return errorResponse(
      "Program creation could not be confirmed. Refresh the organization before submitting another request.",
      503
    );
  }
}

/* =====================================================
   GET: METHOD NOT ALLOWED
   ===================================================== */

export async function GET() {
  return NextResponse.json(
    {
      success: false,

      error:
        "This endpoint requires an authorized POST request.",
    },
    {
      status: 405,

      headers: {
        Allow: "POST",
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
