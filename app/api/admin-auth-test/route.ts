
import { NextResponse } from "next/server";

import {
  getCurrentAdmin,
  hasAdminPermission,
  type AdminPermission,
} from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* =========================================================
   IDEABULB ADMINISTRATOR AUTHORIZATION TEST

   Development only.
   Read-only authorization testing.
   No database modifications.
   ========================================================= */

export async function GET() {

  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, {
      status: 404,
    });
  }

  const headers = {
    "Cache-Control": "private, no-store",
  };

  try {

    /* -------------------------------------------------
       STEP 1: Verify current administrator.
       ------------------------------------------------- */

    const authorization =
      await getCurrentAdmin();

    /* -------------------------------------------------
       STEP 2: Reject unauthorized visitors.
       ------------------------------------------------- */

    if (!authorization.authorized) {

      return NextResponse.json(
        {
          success: false,

          authorized: false,

          status:
            authorization.status,

          reason:
            authorization.reason,

          administrativeAccess:
            "Denied",

          databaseModified:
            false,
        },
        {
          status:
            authorization.status,

          headers,
        }
      );

    }

    /* -------------------------------------------------
       STEP 3: Retrieve verified administrator.
       ------------------------------------------------- */

    const admin =
      authorization.admin;

    /* -------------------------------------------------
       STEP 4: Test individual permissions.
       ------------------------------------------------- */

    const permissions: AdminPermission[] = [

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

    ];

    const permissionChecks =
      Object.fromEntries(

        permissions.map(
          (permission) => [

            permission,

            hasAdminPermission(
              admin,
              permission
            ),

          ]
        )

      );

    /* -------------------------------------------------
       STEP 5: Count authorized permissions.
       ------------------------------------------------- */

    const grantedPermissions =
      Object.values(
        permissionChecks
      ).filter(Boolean).length;

    const deniedPermissions =
      permissions.length -
      grantedPermissions;

    /* -------------------------------------------------
       STEP 6: Confirm dashboard access.
       ------------------------------------------------- */

    const dashboardAccess =
      hasAdminPermission(
        admin,
        "dashboard.view"
      );

    /* -------------------------------------------------
       STEP 7: Return authorization results.
       ------------------------------------------------- */

    return NextResponse.json(

      {
        success:
          dashboardAccess,

        authorized:
          true,

        administrativeAccess:
          dashboardAccess
            ? "Granted"
            : "Denied",

        administrator: {

          displayName:
            admin.displayName,

          role:
            admin.role,

          isActive:
            admin.isActive,

        },

        permissionSummary: {

          total:
            permissions.length,

          granted:
            grantedPermissions,

          denied:
            deniedPermissions,

        },

        permissionChecks,

        securityChecks: {

          authenticatedUser:
            true,

          confirmedEmail:
            true,

          administratorRecordFound:
            true,

          activeAdministrator:
            true,

          validRole:
            true,

          dashboardAccess,

        },

        databaseModified:
          false,

      },

      {
        status:
          dashboardAccess ? 200 : 403,

        headers,
      }

    );

  } catch {

    console.error(
      "IdeaBulb Admin Authorization Test Failed."
    );

    return NextResponse.json(

      {
        success: false,

        authorized: false,

        error:
          "Authorization test unavailable.",

        databaseModified:
          false,
      },

      {
        status: 503,
        headers,
      }

    );

  }

}
