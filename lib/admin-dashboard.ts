
import "server-only";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  requireAdminPermissions,
} from "@/lib/admin-auth";

/* =========================================================
   IDEABULB ADMINISTRATIVE DASHBOARD DATA ENGINE
   ========================================================= */

export type DashboardStatistics = {
  totalOrganizations: number;
  publishedOrganizations: number;
  unpublishedOrganizations: number;
  pendingResearch: number;
  verifiedOrganizations: number;
  totalPrograms: number;
  publishedPrograms: number;
  totalSources: number;
  totalVerificationRuns: number;
  pendingVerificationRuns: number;
  approvedVerificationRuns: number;
  pendingFindings: number;
  approvedFindings: number;
  rejectedFindings: number;
  totalEvidencePages: number;
};

export type RecentOrganization = {
  id: string;
  name: string;
  website: string;
  denomination: string;
  organization_type: string;
  verification_status: string;
  affirmation_status: string;
  is_published: boolean;
  created_at: string;
};

export type RecentVerification = {
  id: string;
  organization_id: string;
  organization_name: string;
  processing_status: string;
  review_status: string;
  recommendation: string | null;
  pages_retrieved: number;
  analysis_available: boolean;
  created_at: string;
};

export type AdminDashboardData = {
  statistics: DashboardStatistics;
  recentOrganizations: RecentOrganization[];
  recentVerifications: RecentVerification[];
  generatedAt: string;
};

export type AdminDashboardResult =
  | {
      success: true;
      data: AdminDashboardData;
    }
  | {
      success: false;
      status: 401 | 403 | 503;
      error: string;
    };

/* =========================================================
   1. DATABASE COUNT VALIDATION

   A failed database query must never be
   displayed as a legitimate zero.
   ========================================================= */

type CountResult = {
  count: number | null;
  error: {
    message: string;
    code?: string;
  } | null;
};

function validateCount(
  result: CountResult,
  label: string
): number {

  if (
    result.error ||
    result.count === null
  ) {

    console.error(
      "IdeaBulb Dashboard Count Failed",
      {
        label,
        code: result.error?.code,
      }
    );

    throw new Error(
      `Unable to retrieve ${label}.`
    );

  }

  return result.count;

}

/* =========================================================
   2. LOAD ADMINISTRATIVE DASHBOARD DATA
   ========================================================= */

export async function getAdminDashboardData():
  Promise<AdminDashboardResult> {

  /* -------------------------------------------------
     Confirm all required administrative permissions
     before accessing private database records.
     ------------------------------------------------- */

  const authorization =
    await requireAdminPermissions([

      "dashboard.view",
      "organizations.view",
      "research.view",
      "verification.view",
      "programs.view",
      "sources.view",
      "history.view",

    ]);

  if (!authorization.authorized) {

    return {
      success: false,
      status: authorization.status,
      error: authorization.reason,
    };

  }

  try {

    const admin =
      createAdminClient();

    /* =================================================
       3. ORGANIZATION STATISTICS
       ================================================= */

    const [

      totalOrganizations,

      publishedOrganizations,

      unpublishedOrganizations,

      pendingResearch,

      verifiedOrganizations,

      totalPrograms,

      publishedPrograms,

      totalSources,

      totalVerificationRuns,

      pendingVerificationRuns,

      approvedVerificationRuns,

      pendingFindings,

      approvedFindings,

      rejectedFindings,

      totalEvidencePages,

      recentOrganizations,

      recentVerifications,

    ] = await Promise.all([

      /* Total organizations */

      admin
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        }),

      /* Published organizations */

      admin
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("is_published", true),

      /* Unpublished organizations */

      admin
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("is_published", false),

      /* Organizations requiring research */

      admin
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        })
        .in("verification_status", [
          "pending",
          "needs_review",
        ]),

      /* Verified organizations */

      admin
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("verification_status", "verified"),

      /* Total programs */

      admin
        .from("digital_programs")
        .select("id", {
          count: "exact",
          head: true,
        }),

      /* Published programs */

      admin
        .from("digital_programs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("is_published", true),

      /* Directory research sources */

      admin
        .from("digital_sources")
        .select("id", {
          count: "exact",
          head: true,
        }),

      /* Total verification runs */

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        }),

      /* Verification runs awaiting review */

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .in("review_status", [
          "pending",
          "in_review",
          "needs_more_evidence",
        ]),

      /* Approved verification runs */

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "approved"),

      /* Pending AI findings */

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "pending"),

      /* Approved findings */

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "approved"),

      /* Rejected findings */

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "rejected"),

      /* Total stored evidence pages */

      admin
        .from("digital_verification_evidence")
        .select("id", {
          count: "exact",
          head: true,
        }),

      /* Recently collected organizations */

      admin
        .from("digital_organizations")
        .select(`
          id,
          name,
          website,
          denomination,
          organization_type,
          verification_status,
          affirmation_status,
          is_published,
          created_at
        `)
        .order("created_at", {
          ascending: false,
        })
        .limit(10),

      /* Recent verification activity */

      admin
        .from("digital_verification_runs")
        .select(`
          id,
          organization_id,
          organization_name,
          processing_status,
          review_status,
          recommendation,
          pages_retrieved,
          analysis_available,
          created_at
        `)
        .order("created_at", {
          ascending: false,
        })
        .limit(10),

    ]);

    /* =================================================
       4. VALIDATE RECENT ACTIVITY
       ================================================= */

    if (
      recentOrganizations.error ||
      !recentOrganizations.data
    ) {

      throw new Error(
        "Unable to retrieve recent organizations."
      );

    }

    if (
      recentVerifications.error ||
      !recentVerifications.data
    ) {

      throw new Error(
        "Unable to retrieve recent verification activity."
      );

    }

    /* =================================================
       5. PREPARE DASHBOARD STATISTICS
       ================================================= */

    const statistics: DashboardStatistics = {

      totalOrganizations:
        validateCount(
          totalOrganizations,
          "total organizations"
        ),

      publishedOrganizations:
        validateCount(
          publishedOrganizations,
          "published organizations"
        ),

      unpublishedOrganizations:
        validateCount(
          unpublishedOrganizations,
          "unpublished organizations"
        ),

      pendingResearch:
        validateCount(
          pendingResearch,
          "pending research"
        ),

      verifiedOrganizations:
        validateCount(
          verifiedOrganizations,
          "verified organizations"
        ),

      totalPrograms:
        validateCount(
          totalPrograms,
          "total programs"
        ),

      publishedPrograms:
        validateCount(
          publishedPrograms,
          "published programs"
        ),

      totalSources:
        validateCount(
          totalSources,
          "directory sources"
        ),

      totalVerificationRuns:
        validateCount(
          totalVerificationRuns,
          "verification runs"
        ),

      pendingVerificationRuns:
        validateCount(
          pendingVerificationRuns,
          "pending verification runs"
        ),

      approvedVerificationRuns:
        validateCount(
          approvedVerificationRuns,
          "approved verification runs"
        ),

      pendingFindings:
        validateCount(
          pendingFindings,
          "pending findings"
        ),

      approvedFindings:
        validateCount(
          approvedFindings,
          "approved findings"
        ),

      rejectedFindings:
        validateCount(
          rejectedFindings,
          "rejected findings"
        ),

      totalEvidencePages:
        validateCount(
          totalEvidencePages,
          "stored evidence pages"
        ),

    };

    /* =================================================
       6. RETURN AUTHORIZED DASHBOARD DATA
       ================================================= */

    return {

      success: true,

      data: {

        statistics,

        recentOrganizations:
          recentOrganizations.data,

        recentVerifications:
          recentVerifications.data,

        generatedAt:
          new Date().toISOString(),

      },

    };

  } catch (error) {

    console.error(
      "IdeaBulb Administrative Dashboard:",
      error instanceof Error
        ? error.message
        : "Unexpected dashboard failure."
    );

    return {

      success: false,

      status: 503,

      error:
        "Dashboard information is temporarily unavailable.",

    };

  }

}
