
import "server-only";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  requireAdminPermissions,
} from "@/lib/admin-auth";

/* =====================================================
   IDEABULB ADMINISTRATIVE VERIFICATION CENTER
   ===================================================== */

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PAGE_SIZE = 25;

/* =====================================================
   1. VERIFICATION TYPES
   ===================================================== */

export type VerificationRun = {
  id: string;
  organization_id: string;
  organization_name: string;
  website: string;
  model: string | null;
  processing_status: string;
  review_status: string;
  recommendation: string | null;
  analysis_available: boolean;
  pages_retrieved: number;
  duration_seconds: number | null;
  supported_fields: string[];
  unresolved_fields: string[];
  conflicting_fields: string[];
  warnings: string[];
  platform_links: unknown[];
  research_failures: unknown[];
  requires_human_review: boolean;
  can_auto_publish: boolean;
  reviewed_by: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type VerificationEvidence = {
  id: string;
  verification_run_id: string;
  evidence_key: string;
  source_url: string;
  source_title: string | null;
  extracted_content: string;
  retrieved_at: string;
  created_at: string;
};

export type VerificationFinding = {
  id: string;
  verification_run_id: string;
  field_name: string;
  proposed_value: string;
  evidence_status: string;
  evidence_keys: string[];
  evidence_quote: string | null;
  explanation: string | null;
  review_status: string;
  approved_value: string | null;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type VerificationOrganization = {
  id: string;
  name: string;
  website: string;
  description: string | null;
  denomination: string;
  organization_type: string;
  ministry_interests: string[];
  online_experiences: string[];
  affirmation_status: string;
  affirmation_details: string | null;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
  last_reviewed_at: string | null;
};

/* =====================================================
   2. VERIFICATION STATISTICS
   ===================================================== */

export type VerificationStatistics = {
  totalRuns: number;
  awaitingReview: number;
  inReview: number;
  approvedRuns: number;
  rejectedRuns: number;
  needsMoreEvidence: number;
  failedRuns: number;
  totalFindings: number;
  pendingFindings: number;
  approvedFindings: number;
  rejectedFindings: number;
  findingsNeedingEvidence: number;
  conflictingFindings: number;
  totalEvidencePages: number;
};

export type FindingStatistics = {
  total: number;
  supported: number;
  partiallySupported: number;
  conflicting: number;
  unverified: number;
  pending: number;
  approved: number;
  rejected: number;
  needsMoreEvidence: number;
};

export type VerificationRunSummary = {
  id: string;
  organization_id: string;
  organization_name: string;
  website: string;
  model: string | null;
  processing_status: string;
  review_status: string;
  recommendation: string | null;
  analysis_available: boolean;
  pages_retrieved: number;
  duration_seconds: number | null;
  supported_fields: string[];
  unresolved_fields: string[];
  conflicting_fields: string[];
  requires_human_review: boolean;
  can_auto_publish: boolean;
  created_at: string;
  completed_at: string | null;
  reviewed_at: string | null;
};

export type VerificationCenterData = {
  statistics: VerificationStatistics;
  runs: VerificationRunSummary[];
  pagination: {
    page: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  generatedAt: string;
};

export type FindingWithEvidence =
  VerificationFinding & {
    supportingEvidence: VerificationEvidence[];
    missingEvidenceKeys: string[];
  };

export type VerificationDetailData = {
  run: VerificationRun;
  organization: VerificationOrganization;
  evidence: VerificationEvidence[];
  findings: FindingWithEvidence[];
  statistics: FindingStatistics;
  generatedAt: string;
};

type VerificationError = {
  success: false;
  status: 400 | 401 | 403 | 404 | 503;
  error: string;
};

export type VerificationCenterResult =
  | {
      success: true;
      data: VerificationCenterData;
    }
  | VerificationError;

export type VerificationDetailResult =
  | {
      success: true;
      data: VerificationDetailData;
    }
  | VerificationError;

/* =====================================================
   3. REVIEW FILTERS
   ===================================================== */

export type VerificationReviewFilter =
  | "all"
  | "pending"
  | "in_review"
  | "approved"
  | "rejected"
  | "needs_more_evidence";

export type VerificationCenterOptions = {
  page?: number;
  reviewStatus?: VerificationReviewFilter;
};

const ALLOWED_REVIEW_FILTERS = [
  "all",
  "pending",
  "in_review",
  "approved",
  "rejected",
  "needs_more_evidence",
];

/* =====================================================
   4. VERIFICATION FIELD LABELS
   ===================================================== */

export const VERIFICATION_FIELD_LABELS:
  Record<string, string> = {

    organization_identity:
      "Organization Identity",

    official_website:
      "Official Website",

    denomination:
      "Christian Tradition / Denomination",

    ministry_interests:
      "Ministry Interests",

    online_experiences:
      "Online Experiences",

    affirmation_status:
      "LGBTQ+ Affirmation Status",

    activity_status:
      "Organization Activity Status",

    participation_url:
      "Participation Link",

    platform_affiliation:
      "Digital Platform Affiliation",

    schedule:
      "Program Schedule",

  };

const FIELD_ORDER = [
  "organization_identity",
  "official_website",
  "denomination",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "activity_status",
  "participation_url",
  "platform_affiliation",
  "schedule",
];

/* =====================================================
   5. DATABASE COUNT VALIDATION
   ===================================================== */

function validateCount(
  result: {
    count: number | null;
    error: unknown;
  },
  label: string
): number {

  if (
    result.error ||
    result.count === null ||
    !Number.isFinite(result.count)
  ) {
    throw new Error(
      `Unable to retrieve ${label}.`
    );
  }

  return result.count;
}

/* =====================================================
   6. RETRIEVE VERIFICATION CENTER OVERVIEW
   ===================================================== */

export async function getAdminVerificationCenter(
  options: VerificationCenterOptions = {}
): Promise<VerificationCenterResult> {

  /* -------------------------------------------------
     ADMINISTRATIVE AUTHORIZATION
     ------------------------------------------------- */

  const authorization =
    await requireAdminPermissions([
      "verification.view",
      "organizations.view",
      "history.view",
    ]);

  if (!authorization.authorized) {
    return {
      success: false,
      status: authorization.status,
      error: authorization.reason,
    };
  }

  const page = options.page ?? 1;

  const reviewStatus =
    options.reviewStatus ?? "all";

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000
  ) {
    return {
      success: false,
      status: 400,
      error: "Invalid verification page.",
    };
  }

  if (
    !ALLOWED_REVIEW_FILTERS.includes(
      reviewStatus
    )
  ) {
    return {
      success: false,
      status: 400,
      error: "Invalid verification review filter.",
    };
  }

  try {

    const admin = createAdminClient();

    const offset =
      (page - 1) * PAGE_SIZE;

    /* ===============================================
       BUILD VERIFICATION RUN QUERY
       =============================================== */

    let runsQuery = admin
      .from("digital_verification_runs")
      .select(
        `
          id,
          organization_id,
          organization_name,
          website,
          model,
          processing_status,
          review_status,
          recommendation,
          analysis_available,
          pages_retrieved,
          duration_seconds,
          supported_fields,
          unresolved_fields,
          conflicting_fields,
          requires_human_review,
          can_auto_publish,
          created_at,
          completed_at,
          reviewed_at
        `,
        {
          count: "exact",
        }
      );

    if (reviewStatus !== "all") {

      runsQuery = runsQuery.eq(
        "review_status",
        reviewStatus
      );

    }

    /* ===============================================
       LOAD LIVE VERIFICATION STATISTICS
       =============================================== */

    const [
      totalRunsResult,
      awaitingReviewResult,
      inReviewResult,
      approvedRunsResult,
      rejectedRunsResult,
      needsMoreEvidenceResult,
      failedRunsResult,
      totalFindingsResult,
      pendingFindingsResult,
      approvedFindingsResult,
      rejectedFindingsResult,
      findingsNeedingEvidenceResult,
      conflictingFindingsResult,
      totalEvidencePagesResult,
      runsResult,
    ] = await Promise.all([

      // Total verification runs

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        }),

      // Awaiting human review

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "pending")
        .in("processing_status", [
          "completed",
          "partial",
        ]),

      // Review in progress

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "in_review"),

      // Approved verification runs

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "approved"),

      // Rejected verification runs

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "rejected"),

      // Runs requiring more evidence

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq(
          "review_status",
          "needs_more_evidence"
        ),

      // Failed or unavailable research

      admin
        .from("digital_verification_runs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .in("processing_status", [
          "failed",
          "unavailable",
        ]),

      // Total individual AI findings

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        }),

      // Pending individual findings

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "pending"),

      // Approved individual findings

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "approved"),

      // Rejected individual findings

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("review_status", "rejected"),

      // Findings requiring more evidence

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq(
          "review_status",
          "needs_more_evidence"
        ),

      // Conflicting AI findings

      admin
        .from("digital_verification_findings")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq(
          "evidence_status",
          "conflicting"
        ),

      // Total collected evidence pages

      admin
        .from("digital_verification_evidence")
        .select("id", {
          count: "exact",
          head: true,
        }),

      // Paginated verification runs

      runsQuery
        .order("created_at", {
          ascending: false,
        })
        .order("id", {
          ascending: false,
        })
        .range(
          offset,
          offset + PAGE_SIZE - 1
        ),

    ]);

    /* ===============================================
       VALIDATE VERIFICATION RUN RESULTS
       =============================================== */

    if (
      runsResult.error ||
      !runsResult.data ||
      runsResult.count === null
    ) {
      throw new Error(
        "Unable to retrieve verification runs."
      );
    }

    /* ===============================================
       PREPARE VERIFICATION STATISTICS
       =============================================== */

    const statistics: VerificationStatistics = {

      totalRuns: validateCount(
        totalRunsResult,
        "total verification runs"
      ),

      awaitingReview: validateCount(
        awaitingReviewResult,
        "pending verification reviews"
      ),

      inReview: validateCount(
        inReviewResult,
        "active verification reviews"
      ),

      approvedRuns: validateCount(
        approvedRunsResult,
        "approved verification runs"
      ),

      rejectedRuns: validateCount(
        rejectedRunsResult,
        "rejected verification runs"
      ),

      needsMoreEvidence: validateCount(
        needsMoreEvidenceResult,
        "verification runs needing evidence"
      ),

      failedRuns: validateCount(
        failedRunsResult,
        "failed verification runs"
      ),

      totalFindings: validateCount(
        totalFindingsResult,
        "total AI findings"
      ),

      pendingFindings: validateCount(
        pendingFindingsResult,
        "pending AI findings"
      ),

      approvedFindings: validateCount(
        approvedFindingsResult,
        "approved AI findings"
      ),

      rejectedFindings: validateCount(
        rejectedFindingsResult,
        "rejected AI findings"
      ),

      findingsNeedingEvidence: validateCount(
        findingsNeedingEvidenceResult,
        "findings requiring evidence"
      ),

      conflictingFindings: validateCount(
        conflictingFindingsResult,
        "conflicting AI findings"
      ),

      totalEvidencePages: validateCount(
        totalEvidencePagesResult,
        "collected evidence pages"
      ),

    };

    const totalRecords = runsResult.count;

    const totalPages = Math.ceil(
      totalRecords / PAGE_SIZE
    );

    return {
      success: true,
      data: {
        statistics,
        runs: runsResult.data,
        pagination: {
          page,
          pageSize: PAGE_SIZE,
          totalRecords,
          totalPages,
          hasNextPage:
            page < totalPages,
          hasPreviousPage:
            page > 1,
        },
        generatedAt:
          new Date().toISOString(),
      },
    };

  } catch (error) {

    console.error(
      "IdeaBulb Verification Center:",
      error instanceof Error
        ? error.message
        : "Unexpected verification retrieval failure."
    );

    return {
      success: false,
      status: 503,
      error:
        "The Verification Center is temporarily unavailable.",
    };

  }

}

/* =====================================================
   7. CALCULATE INDIVIDUAL FINDING STATISTICS
   ===================================================== */

function calculateFindingStatistics(
  findings: VerificationFinding[]
): FindingStatistics {

  const statistics: FindingStatistics = {
    total: findings.length,
    supported: 0,
    partiallySupported: 0,
    conflicting: 0,
    unverified: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    needsMoreEvidence: 0,
  };

  for (const finding of findings) {

    switch (finding.evidence_status) {

      case "supported":
        statistics.supported++;
        break;

      case "partially_supported":
        statistics.partiallySupported++;
        break;

      case "conflicting":
        statistics.conflicting++;
        break;

      case "unverified":
        statistics.unverified++;
        break;

    }

    switch (finding.review_status) {

      case "pending":
        statistics.pending++;
        break;

      case "approved":
        statistics.approved++;
        break;

      case "rejected":
        statistics.rejected++;
        break;

      case "needs_more_evidence":
        statistics.needsMoreEvidence++;
        break;

    }

  }

  return statistics;
}

/* =====================================================
   8. RETRIEVE INDIVIDUAL VERIFICATION DETAILS
   ===================================================== */

export async function getAdminVerificationDetails(
  verificationRunId: string
): Promise<VerificationDetailResult> {

  /* -------------------------------------------------
     ADMINISTRATIVE AUTHORIZATION
     ------------------------------------------------- */

  const authorization =
    await requireAdminPermissions([
      "verification.view",
      "organizations.view",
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

  if (
    !UUID_PATTERN.test(verificationRunId)
  ) {
    return {
      success: false,
      status: 400,
      error:
        "A valid verification run ID is required.",
    };
  }

  try {

    const admin = createAdminClient();

    /* ===============================================
       LOAD VERIFICATION RUN
       =============================================== */

    const {
      data: run,
      error: runError,
    } = await admin
      .from("digital_verification_runs")
      .select(`
        id,
        organization_id,
        organization_name,
        website,
        model,
        processing_status,
        review_status,
        recommendation,
        analysis_available,
        pages_retrieved,
        duration_seconds,
        supported_fields,
        unresolved_fields,
        conflicting_fields,
        warnings,
        platform_links,
        research_failures,
        requires_human_review,
        can_auto_publish,
        reviewed_by,
        review_notes,
        reviewed_at,
        started_at,
        completed_at,
        created_at,
        updated_at
      `)
      .eq("id", verificationRunId)
      .maybeSingle();

    if (runError) {
      throw new Error(
        "Unable to retrieve verification run."
      );
    }

    if (!run) {
      return {
        success: false,
        status: 404,
        error:
          "Verification record not found.",
      };
    }

    /* ===============================================
       LOAD ORGANIZATION, EVIDENCE AND FINDINGS
       =============================================== */

    const [
      organizationResult,
      evidenceResult,
      findingsResult,
    ] = await Promise.all([

      admin
        .from("digital_organizations")
        .select(`
          id,
          name,
          website,
          description,
          denomination,
          organization_type,
          ministry_interests,
          online_experiences,
          affirmation_status,
          affirmation_details,
          activity_status,
          verification_status,
          is_published,
          last_reviewed_at
        `)
        .eq(
          "id",
          run.organization_id
        )
        .maybeSingle(),

      admin
        .from("digital_verification_evidence")
        .select(
          `
            id,
            verification_run_id,
            evidence_key,
            source_url,
            source_title,
            extracted_content,
            retrieved_at,
            created_at
          `,
          {
            count: "exact",
          }
        )
        .eq(
          "verification_run_id",
          verificationRunId
        )
        .order("created_at", {
          ascending: true,
        })
        .order("id", {
          ascending: true,
        })
        .limit(100),

      admin
        .from("digital_verification_findings")
        .select(
          `
            id,
            verification_run_id,
            field_name,
            proposed_value,
            evidence_status,
            evidence_keys,
            evidence_quote,
            explanation,
            review_status,
            approved_value,
            review_notes,
            reviewed_by,
            reviewed_at,
            created_at,
            updated_at
          `,
          {
            count: "exact",
          }
        )
        .eq(
          "verification_run_id",
          verificationRunId
        )
        .order("created_at", {
          ascending: true,
        })
        .order("id", {
          ascending: true,
        })
        .limit(200),

    ]);

    /* ===============================================
       VALIDATE DATABASE RESULTS
       =============================================== */

    if (
      organizationResult.error ||
      !organizationResult.data
    ) {
      throw new Error(
        "Unable to retrieve the associated organization."
      );
    }

    if (
      evidenceResult.error ||
      !evidenceResult.data ||
      evidenceResult.count === null
    ) {
      throw new Error(
        "Unable to retrieve verification evidence."
      );
    }

    if (
      findingsResult.error ||
      !findingsResult.data ||
      findingsResult.count === null
    ) {
      throw new Error(
        "Unable to retrieve AI findings."
      );
    }

    // Never present incomplete evidence or findings
    // as a complete verification record.

    if (
      evidenceResult.count !==
      evidenceResult.data.length
    ) {
      throw new Error(
        "Verification evidence requires pagination."
      );
    }

    if (
      findingsResult.count !==
      findingsResult.data.length
    ) {
      throw new Error(
        "Verification findings require pagination."
      );
    }

    const evidence: VerificationEvidence[] =
      evidenceResult.data;

    const findings: VerificationFinding[] =
      findingsResult.data;

    /* ===============================================
       CONNECT FINDINGS TO SUPPORTING EVIDENCE
       =============================================== */

    const evidenceMap =
      new Map<string, VerificationEvidence>();

    for (const source of evidence) {

      evidenceMap.set(
        source.evidence_key,
        source
      );

    }

    const findingsWithEvidence:
      FindingWithEvidence[] =
        findings.map((finding) => {

          const supportingEvidence:
            VerificationEvidence[] = [];

          const missingEvidenceKeys:
            string[] = [];

          const uniqueKeys =
            new Set(
              finding.evidence_keys ?? []
            );

          for (const evidenceKey of uniqueKeys) {

            const source =
              evidenceMap.get(evidenceKey);

            if (source) {

              supportingEvidence.push(
                source
              );

            } else {

              missingEvidenceKeys.push(
                evidenceKey
              );

            }

          }

          return {
            ...finding,
            supportingEvidence,
            missingEvidenceKeys,
          };

        });

    /* ===============================================
       ORGANIZE FINDINGS FOR HUMAN REVIEW
       =============================================== */

    findingsWithEvidence.sort(
      (first, second) => {

        const firstIndex =
          FIELD_ORDER.indexOf(
            first.field_name
          );

        const secondIndex =
          FIELD_ORDER.indexOf(
            second.field_name
          );

        const firstPosition =
          firstIndex === -1
            ? FIELD_ORDER.length
            : firstIndex;

        const secondPosition =
          secondIndex === -1
            ? FIELD_ORDER.length
            : secondIndex;

        if (
          firstPosition !== secondPosition
        ) {
          return (
            firstPosition -
            secondPosition
          );
        }

        const priority:
          Record<string, number> = {
            conflicting: 0,
            unverified: 1,
            partially_supported: 2,
            supported: 3,
          };

        return (
          (priority[first.evidence_status] ?? 4) -
          (priority[second.evidence_status] ?? 4)
        );

      }
    );

    /* ===============================================
       RETURN COMPLETE VERIFICATION RECORD
       =============================================== */

    return {
      success: true,
      data: {
        run,
        organization:
          organizationResult.data,
        evidence,
        findings:
          findingsWithEvidence,
        statistics:
          calculateFindingStatistics(
            findings
          ),
        generatedAt:
          new Date().toISOString(),
      },
    };

  } catch (error) {

    console.error(
      "IdeaBulb Verification Details:",
      error instanceof Error
        ? error.message
        : "Unexpected verification detail failure."
    );

    return {
      success: false,
      status: 503,
      error:
        "Verification details are temporarily unavailable.",
    };

  }

}
