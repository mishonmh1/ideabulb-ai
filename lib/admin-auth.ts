
import "server-only";

import {
  createClient,
} from "@/lib/supabase/server";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

/* =========================================================
   IDEABULB ADMINISTRATOR AUTHORIZATION ENGINE

   Authentication
   Role-based permissions
   Server-side access control
   ========================================================= */

export type AdminRole =
  | "super_admin"
  | "admin"
  | "reviewer";

export type AdminPermission =
  | "dashboard.view"
  | "research.view"
  | "research.run"
  | "verification.view"
  | "verification.review"
  | "organizations.view"
  | "organizations.edit"
  | "organizations.publish"
  | "organizations.unpublish"
  | "programs.view"
  | "programs.edit"
  | "sources.view"
  | "sources.edit"
  | "history.view"
  | "settings.view"
  | "settings.edit"
  | "admins.view"
  | "admins.manage";

export type AdminIdentity = {
  userId: string;
  email: string | null;
  displayName: string;
  role: AdminRole;
  isActive: true;
  permissions: readonly AdminPermission[];
};

export type AdminAuthorizationResult =
  | {
      authorized: true;
      admin: AdminIdentity;
    }
  | {
      authorized: false;
      status: 401 | 403 | 503;
      reason: string;
    };

/* =========================================================
   1. ROLE-BASED PERMISSIONS
   ========================================================= */

const ROLE_PERMISSIONS: Record<
  AdminRole,
  readonly AdminPermission[]
> = {

  super_admin: [

    "dashboard.view",

    "research.view",
    "research.run",

    "verification.view",
    "verification.review",

    "organizations.view",
    "organizations.edit",
    "organizations.publish",
    "organizations.unpublish",

    "programs.view",
    "programs.edit",

    "sources.view",
    "sources.edit",

    "history.view",

    "settings.view",
    "settings.edit",

    "admins.view",
    "admins.manage",

  ],

  admin: [

    "dashboard.view",

    "research.view",
    "research.run",

    "verification.view",
    "verification.review",

    "organizations.view",
    "organizations.edit",
    "organizations.publish",
    "organizations.unpublish",

    "programs.view",
    "programs.edit",

    "sources.view",
    "sources.edit",

    "history.view",

    "settings.view",

  ],

  reviewer: [

    "dashboard.view",

    "research.view",

    "verification.view",
    "verification.review",

    "organizations.view",

    "programs.view",

    "sources.view",

    "history.view",

  ],

};

/* =========================================================
   2. VALIDATE ADMINISTRATOR ROLE
   ========================================================= */

function isAdminRole(
  role: unknown
): role is AdminRole {

  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "reviewer"
  );

}

/* =========================================================
   3. CHECK INDIVIDUAL PERMISSION
   ========================================================= */

export function hasAdminPermission(
  admin: AdminIdentity,
  permission: AdminPermission
): boolean {

  if (
    !admin.isActive ||
    !isAdminRole(admin.role)
  ) {
    return false;
  }

  return ROLE_PERMISSIONS[
    admin.role
  ].includes(permission);

}

/* =========================================================
   4. CHECK MULTIPLE PERMISSIONS
   ========================================================= */

export function hasAllAdminPermissions(
  admin: AdminIdentity,
  permissions: readonly AdminPermission[]
): boolean {

  return permissions.every(
    (permission) =>
      hasAdminPermission(
        admin,
        permission
      )
  );

}

/* =========================================================
   5. VERIFY CURRENT ADMINISTRATOR

   Validate the authenticated user with Supabase.
   Never trust a role supplied by the browser.
   ========================================================= */

export async function getCurrentAdmin():
  Promise<AdminAuthorizationResult> {

  try {

    const supabase =
      await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    /* -----------------------------------------------
       Confirm authenticated user.
       ----------------------------------------------- */

    if (authError) {

      if (
        authError.name ===
          "AuthSessionMissingError" ||
        authError.status === 401 ||
        authError.status === 403
      ) {

        return {
          authorized: false,
          status: 401,
          reason:
            "Authentication required.",
        };

      }

      return {
        authorized: false,
        status: 503,
        reason:
          "Authentication service unavailable.",
      };

    }

    if (!user) {

      return {
        authorized: false,
        status: 401,
        reason:
          "Authentication required.",
      };

    }

    /* -----------------------------------------------
       Require confirmed email.
       ----------------------------------------------- */

    if (!user.email_confirmed_at) {

      return {
        authorized: false,
        status: 403,
        reason:
          "Confirmed email required.",
      };

    }

    /* -----------------------------------------------
       Look up administrator using verified user ID.

       Administrative credentials remain server-side.
       ----------------------------------------------- */

    const adminClient =
      createAdminClient();

    const {
      data: adminRecord,
      error: adminError,
    } = await adminClient
      .from("ideabulb_admins")
      .select(`
        user_id,
        display_name,
        role,
        is_active
      `)
      .eq("user_id", user.id)
      .maybeSingle();

    /* -----------------------------------------------
       Fail closed if database lookup fails.
       ----------------------------------------------- */

    if (adminError) {

      console.error(
        "IdeaBulb Admin Authorization:",
        {
          code: adminError.code,
        }
      );

      return {
        authorized: false,
        status: 503,
        reason:
          "Administrator authorization unavailable.",
      };

    }

    /* -----------------------------------------------
       Reject regular or inactive users.
       ----------------------------------------------- */

    if (
      !adminRecord ||
      adminRecord.is_active !== true
    ) {

      return {
        authorized: false,
        status: 403,
        reason:
          "Administrator access required.",
      };

    }

    /* -----------------------------------------------
       Reject invalid or unknown roles.
       ----------------------------------------------- */

    if (!isAdminRole(adminRecord.role)) {

      return {
        authorized: false,
        status: 403,
        reason:
          "Invalid administrator role.",
      };

    }

    /* -----------------------------------------------
       Return verified administrator identity.
       ----------------------------------------------- */

    const role = adminRecord.role;

    return {

      authorized: true,

      admin: {

        userId:
          user.id,

        email:
          user.email || null,

        displayName:
          adminRecord.display_name ||
          "IdeaBulb Administrator",

        role,

        isActive: true,

        permissions: [
          ...ROLE_PERMISSIONS[role],
        ],

      },

    };

  } catch {

    console.error(
      "IdeaBulb administrator authorization failed."
    );

    return {
      authorized: false,
      status: 503,
      reason:
        "Administrator authorization unavailable.",
    };

  }

}

/* =========================================================
   6. REQUIRE SPECIFIC ADMINISTRATIVE PERMISSION

   Use this before every protected administrative
   operation, including database reads and writes.
   ========================================================= */

export async function requireAdminPermission(
  permission: AdminPermission
): Promise<AdminAuthorizationResult> {

  const authorization =
    await getCurrentAdmin();

  if (!authorization.authorized) {
    return authorization;
  }

  if (
    !hasAdminPermission(
      authorization.admin,
      permission
    )
  ) {

    return {
      authorized: false,
      status: 403,
      reason:
        "Insufficient administrative permissions.",
    };

  }

  return authorization;

}

/* =========================================================
   7. REQUIRE MULTIPLE ADMINISTRATIVE PERMISSIONS
   ========================================================= */

export async function requireAdminPermissions(
  permissions: readonly AdminPermission[]
): Promise<AdminAuthorizationResult> {

  const authorization =
    await getCurrentAdmin();

  if (!authorization.authorized) {
    return authorization;
  }

  if (
    !hasAllAdminPermissions(
      authorization.admin,
      permissions
    )
  ) {

    return {
      authorized: false,
      status: 403,
      reason:
        "Insufficient administrative permissions.",
    };

  }

  return authorization;

}

/* =========================================================
   8. REQUIRE SUPER ADMINISTRATOR

   Reserved for administrator management and
   sensitive system configuration.
   ========================================================= */

export async function requireSuperAdmin():
  Promise<AdminAuthorizationResult> {

  const authorization =
    await getCurrentAdmin();

  if (!authorization.authorized) {
    return authorization;
  }

  if (
    authorization.admin.role !==
    "super_admin"
  ) {

    return {
      authorized: false,
      status: 403,
      reason:
        "Super administrator access required.",
    };

  }

  return authorization;

}
