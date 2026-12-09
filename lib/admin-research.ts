
import "server-only";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  requireAdminPermissions,
} from "@/lib/admin-auth";

/* =====================================================
   IDEABULB ADMINISTRATIVE RESEARCH QUEUE
   ===================================================== */

export type ResearchQueueSource = {
  id: string;
  source_url: string;
  source_title: string | null;
  source_type: string;
  evidence_summary: string | null;
  is_official_source: boolean;
  reviewed_at: string | null;
  created_at: string;
};

export type ResearchQueueVerification = {
  id: string;
  processing_status: string;
  review_status: string;
  recommendation: string | null;
  pages_retrieved: number;
  analysis_available: boolean;
  created_at: string;
  completed_at: string | null;
};

export type ResearchQueueOrganization = {
  id: string;
  name: string;
  website: string;
  domain: string | null;
  description: string | null;
  denomination: string;
  organization_type: string;
  ministry_interests: string[];
  online_experiences: string[];
  affirmation_status: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ResearchQueueItem =
  ResearchQueueOrganization & {
    sources: ResearchQueueSource[];
    verificationHistory: ResearchQueueVerification[];
    latestVerification: ResearchQueueVerification | null;
    queueStatus:
      | "awaiting_research"
      | "research_in_progress"
      | "awaiting_review"
      | "needs_more_evidence"
      | "research_failed"
      | "review_completed";
  };

export type ResearchQueueStatistics = {
  totalCandidates: number;
  awaitingResearch: number;
  researchInProgress: number;
  awaitingReview: number;
  needsMoreEvidence: number;
  researchFailed: number;
  reviewCompleted: number;
};

export type ResearchQueueData = {
  organizations: ResearchQueueItem[];
  statistics: ResearchQueueStatistics;
  generatedAt: string;
  totalCandidates: number;
  hasMore: boolean;
};

export type ResearchQueueResult =
  | {
      success: true;
      data: ResearchQueueData;
    }
  | {
      success: false;
      status: 401 | 403 | 503;
      error: string;
    };

/* =====================================================
   1. RESEARCH QUEUE STATUS
   ===================================================== */

function determineQueueStatus(
  latestVerification: ResearchQueueVerification | null
): ResearchQueueItem["queueStatus"] {

  if (!latestVerification) {
    return "awaiting_research";
  }

  const {
    processing_status,
    review_status,
  } = latestVerification;

  if (
    processing_status === "pending" ||
    processing_status === "running"
  ) {
    return "research_in_progress";
  }

  if (
    processing_status === "failed" ||
    processing_status === "unavailable"
  ) {
    return "research_failed";
  }

  if (
    review_status === "approved" ||
    review_status === "rejected"
  ) {
    return "review_completed";
  }

  if (review_status === "needs_more_evidence") {
    return "needs_more_evidence";
  }

  if (
    review_status === "pending" ||
    review_status === "in_review"
  ) {
    return "awaiting_review";
  }

  return "needs_more_evidence";
}

/* =====================================================
   2. RETRIEVE AUTHORIZED RESEARCH QUEUE
   ===================================================== */

export async function getAdminResearchQueue():
  Promise<ResearchQueueResult> {

  const authorization =
    await requireAdminPermissions([
      "research.view",
      "organizations.view",
      "sources.view",
      "verification.view",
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

    const admin = createAdminClient();

    /* ===============================================
       3. LOAD ORGANIZATIONS REQUIRING RESEARCH
       =============================================== */

    const {
      data: organizations,
      error: organizationsError,
      count,
    } = await admin
      .from("digital_organizations")
      .select(
        `
          id,
          name,
          website,
          domain,
          description,
          denomination,
          organization_type,
          ministry_interests,
          online_experiences,
          affirmation_status,
          activity_status,
          verification_status,
          is_published,
          last_reviewed_at,
          created_at,
          updated_at
        `,
        {
          count: "exact",
        }
      )
      .in("verification_status", [
        "pending",
        "needs_review",
      ])
      .order("created_at", {
        ascending: false,
      })
      .limit(100);

    if (
      organizationsError ||
      !organizations ||
      count === null
    ) {
      throw new Error(
        "Unable to retrieve research organizations."
      );
    }

    const statistics: ResearchQueueStatistics = {
      totalCandidates: count,
      awaitingResearch: 0,
      researchInProgress: 0,
      awaitingReview: 0,
      needsMoreEvidence: 0,
      researchFailed: 0,
      reviewCompleted: 0,
    };

    if (organizations.length === 0) {

      return {
        success: true,
        data: {
          organizations: [],
          statistics,
          generatedAt: new Date().toISOString(),
          totalCandidates: count,
          hasMore: false,
        },
      };

    }

    /* ===============================================
       4. LOAD SOURCES AND VERIFICATION HISTORY
       =============================================== */

    const organizationIds =
      organizations.map(
        (organization) => organization.id
      );

    const [
      sourcesResult,
      verificationResult,
    ] = await Promise.all([

      admin
        .from("digital_sources")
        .select(`
          id,
          organization_id,
          source_url,
          source_title,
          source_type,
          evidence_summary,
          is_official_source,
          reviewed_at,
          created_at
        `)
        .in("organization_id", organizationIds)
        .order("created_at", {
          ascending: false,
        })
        .limit(1000),

      admin
        .from("digital_verification_runs")
        .select(`
          id,
          organization_id,
          processing_status,
          review_status,
          recommendation,
          pages_retrieved,
          analysis_available,
          created_at,
          completed_at
        `)
        .in("organization_id", organizationIds)
        .order("created_at", {
          ascending: false,
        })
        .limit(1000),

    ]);

    if (
      sourcesResult.error ||
      !sourcesResult.data
    ) {
      throw new Error(
        "Unable to retrieve research sources."
      );
    }

    if (
      verificationResult.error ||
      !verificationResult.data
    ) {
      throw new Error(
        "Unable to retrieve verification history."
      );
    }

    // Do not infer missing history when a query
    // may have reached its retrieval limit.

    if (
      sourcesResult.data.length >= 1000 ||
      verificationResult.data.length >= 1000
    ) {
      throw new Error(
        "Research history requires pagination."
      );
    }

    /* ===============================================
       5. GROUP SOURCES BY ORGANIZATION
       =============================================== */

    const sourcesByOrganization =
      new Map<string, ResearchQueueSource[]>();

    for (const source of sourcesResult.data) {

      const {
        organization_id,
        ...sourceDetails
      } = source;

      const existing =
        sourcesByOrganization.get(
          organization_id
        ) ?? [];

      existing.push(sourceDetails);

      sourcesByOrganization.set(
        organization_id,
        existing
      );

    }

    /* ===============================================
       6. GROUP VERIFICATION HISTORY
       =============================================== */

    const verificationByOrganization =
      new Map<string, ResearchQueueVerification[]>();

    for (const verification of verificationResult.data) {

      const {
        organization_id,
        ...verificationDetails
      } = verification;

      const existing =
        verificationByOrganization.get(
          organization_id
        ) ?? [];

      existing.push(verificationDetails);

      verificationByOrganization.set(
        organization_id,
        existing
      );

    }

    /* ===============================================
       7. PREPARE RESEARCH QUEUE
       =============================================== */

    const queue: ResearchQueueItem[] =
      organizations.map((organization) => {

        const sources =
          sourcesByOrganization.get(
            organization.id
          ) ?? [];

        const verificationHistory =
          verificationByOrganization.get(
            organization.id
          ) ?? [];

        const latestVerification =
          verificationHistory[0] ?? null;

        const queueStatus =
          determineQueueStatus(
            latestVerification
          );

        switch (queueStatus) {

          case "awaiting_research":
            statistics.awaitingResearch++;
            break;

          case "research_in_progress":
            statistics.researchInProgress++;
            break;

          case "awaiting_review":
            statistics.awaitingReview++;
            break;

          case "needs_more_evidence":
            statistics.needsMoreEvidence++;
            break;

          case "research_failed":
            statistics.researchFailed++;
            break;

          case "review_completed":
            statistics.reviewCompleted++;
            break;

        }

        return {
          ...organization,
          sources,
          verificationHistory,
          latestVerification,
          queueStatus,
        };

      });

    /* ===============================================
       8. PRIORITIZE RESEARCH CANDIDATES
       =============================================== */

    const priority: Record<
      ResearchQueueItem["queueStatus"],
      number
    > = {
      awaiting_research: 1,
      research_failed: 2,
      needs_more_evidence: 3,
      awaiting_review: 4,
      research_in_progress: 5,
      review_completed: 6,
    };

    queue.sort((first, second) => {

      const priorityDifference =
        priority[first.queueStatus] -
        priority[second.queueStatus];

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      return (
        new Date(second.created_at).getTime() -
        new Date(first.created_at).getTime()
      );

    });

    /* ===============================================
       9. RETURN RESEARCH QUEUE
       =============================================== */

    return {
      success: true,
      data: {
        organizations: queue,
        statistics,
        generatedAt: new Date().toISOString(),
        totalCandidates: count,
        hasMore: count > queue.length,
      },
    };

  } catch (error) {

    console.error(
      "IdeaBulb Research Queue:",
      error instanceof Error
        ? error.message
        : "Unexpected research queue failure."
    );

    return {
      success: false,
      status: 503,
      error:
        "The research queue is temporarily unavailable.",
    };

  }

}
