
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

/* =====================================================
   IDEABULB — ORGANIZATION DIRECTORY MANAGEMENT
   ===================================================== */

const PAGE_SIZE = 25;

const MAX_PAGE = 10000;

const MAX_SEARCH_LENGTH = 100;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* =====================================================
   ORGANIZATION CLASSIFICATIONS
   ===================================================== */

export const ORGANIZATION_TRADITIONS = [
  "AME",
  "AME Zion",
  "Anglican",
  "Baptist",
  "Catholic",
  "COGIC",
  "Church of Christ",
  "Episcopal",
  "Lutheran",
  "Methodist",
  "Metropolitan Community Church",
  "Nondenominational",
  "Orthodox Christianity",
  "Pentecostal",
  "Presbyterian",
  "Seventh-day Adventist",
  "United Church of Christ",
  "Other Christian Traditions",
  "Not Verified",
] as const;

export const ORGANIZATION_INTERESTS = [
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
] as const;

export const ORGANIZATION_EXPERIENCES = [
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
] as const;

export const ORGANIZATION_TYPE_LABELS = {
  church: "Church",
  ministry: "Ministry",
  faith_community: "Faith Community",
  educational_organization: "Educational Organization",
  nonprofit: "Nonprofit Organization",
  podcast: "Podcast",
  digital_resource: "Digital Resource",
  other: "Other Organization",
} as const;

export const VERIFICATION_STATUS_LABELS = {
  pending: "Pending Research",
  researched: "Researched",
  verified: "Verified",
  needs_review: "Needs Review",
} as const;

export const AFFIRMATION_STATUS_LABELS = {
  affirming: "Affirming",
  non_affirming: "Non-Affirming",
  mixed: "Mixed",
  unverified: "Not Verified",
} as const;

export const ACTIVITY_STATUS_LABELS = {
  active: "Active",
  inactive: "Inactive",
  unknown: "Not Verified",
} as const;

/* =====================================================
   TYPES
   ===================================================== */

export type OrganizationType =
  keyof typeof ORGANIZATION_TYPE_LABELS;

export type OrganizationVerificationStatus =
  keyof typeof VERIFICATION_STATUS_LABELS;

export type OrganizationAffirmationStatus =
  keyof typeof AFFIRMATION_STATUS_LABELS;

export type OrganizationActivityStatus =
  keyof typeof ACTIVITY_STATUS_LABELS;

export type AdminOrganization = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string;
  domain: string | null;
  logo_url: string | null;
  denomination: string;
  ministry_interests: string[];
  online_experiences: string[];
  keywords: string[];
  affirmation_status: OrganizationAffirmationStatus;
  affirmation_details: string | null;
  organization_type: OrganizationType;
  activity_status: OrganizationActivityStatus;
  verification_status: OrganizationVerificationStatus;
  is_published: boolean;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminOrganizationProgram = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  program_type: string;
  ministry_interests: string[];
  participation_url: string | null;
  platform: string | null;
  schedule: string | null;
  timezone: string | null;
  access_type: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminOrganizationSource = {
  id: string;
  organization_id: string;
  source_url: string;
  source_title: string | null;
  source_type: string;
  evidence_summary: string | null;
  supported_fields: string[];
  is_official_source: boolean;
  reviewed_at: string | null;
  created_at: string;
};

export type AdminOrganizationVerification = {
  id: string;
  organization_id: string;
  organization_name: string;
  website: string;
  processing_status: string;
  review_status: string;
  recommendation: string | null;
  analysis_available: boolean;
  pages_retrieved: number;
  supported_fields: string[];
  unresolved_fields: string[];
  conflicting_fields: string[];
  requires_human_review: boolean;
  can_auto_publish: boolean;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type AdminOrganizationFinding = {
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
  reviewed_at: string | null;
  updated_at: string;
};

export type OrganizationFilters = {
  search?: string;
  tradition?: string;
  interest?: string;
  experience?: string;
  organizationType?: string;
  verificationStatus?: string;
  publicationStatus?: string;
  affirmationStatus?: string;
  activityStatus?: string;
  sort?: string;
  page?: string | number;
};

export type NormalizedOrganizationFilters = {
  search: string;
  tradition: string;
  interest: string;
  experience: string;
  organizationType: OrganizationType | "all";
  verificationStatus:
    OrganizationVerificationStatus | "all";
  publicationStatus:
    "all" | "published" | "unpublished";
  affirmationStatus:
    OrganizationAffirmationStatus | "all";
  activityStatus:
    OrganizationActivityStatus | "all";
  sort:
    "newest" | "oldest" | "name" | "updated";
  page: number;
};

export type OrganizationStatistics = {
  totalOrganizations: number;
  publishedOrganizations: number;
  unpublishedOrganizations: number;
  verifiedOrganizations: number;
  researchedOrganizations: number;
  pendingOrganizations: number;
  organizationsNeedingReview: number;
  activeOrganizations: number;
  inactiveOrganizations: number;
  affirmingOrganizations: number;
  unverifiedAffirmationOrganizations: number;
};

export type OrganizationPagination = {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type OrganizationDirectoryData = {
  organizations: AdminOrganization[];
  statistics: OrganizationStatistics;
  filters: NormalizedOrganizationFilters;
  pagination: OrganizationPagination;
  generatedAt: string;
};

export type OrganizationPublicationReadiness = {
  latestVerificationExists: boolean;
  latestVerificationApproved: boolean;
  researchWebsiteMatches: boolean;
  researchAnalysisAvailable: boolean;
  identityApproved: boolean;
  websiteApproved: boolean;
  allFindingsReviewed: boolean;
  noOutstandingEvidenceRequests: boolean;
  noConflictingApprovedValues: boolean;
  organizationNotInactive: boolean;
  noApprovedInactiveFinding: boolean;
  humanReviewSafeguardsIntact: boolean;
  activeResearchInProgress: boolean;
  researchReviewComplete: boolean;
  directoryProfileVerified: boolean;
  readyForPublicationReview: boolean;
  blockers: string[];
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

export type OrganizationDetailData = {
  organization: AdminOrganization;
  programs: AdminOrganizationProgram[];
  sources: AdminOrganizationSource[];
  verificationRuns: AdminOrganizationVerification[];
  latestVerification: AdminOrganizationVerification | null;
  latestFindings: AdminOrganizationFinding[];
  approvedFindings: AdminOrganizationFinding[];
  publicationReadiness: OrganizationPublicationReadiness;
  statistics: {
    totalPrograms: number;
    publishedPrograms: number;
    totalSources: number;
    officialSources: number;
    totalVerificationRuns: number;
    totalHistoryRecords: number;
  };
  generatedAt: string;
};

type OrganizationError = {
  success: false;
  status: 400 | 401 | 403 | 404 | 503;
  error: string;
};

export type OrganizationDirectoryResult =
  | {
      success: true;
      data: OrganizationDirectoryData;
    }
  | OrganizationError;

export type OrganizationDetailResult =
  | {
      success: true;
      data: OrganizationDetailData;
    }
  | OrganizationError;

/* =====================================================
   DATABASE FIELD SELECTION
   ===================================================== */

const ORGANIZATION_FIELDS = [
  "id",
  "name",
  "slug",
  "description",
  "website",
  "domain",
  "logo_url",
  "denomination",
  "ministry_interests",
  "online_experiences",
  "keywords",
  "affirmation_status",
  "affirmation_details",
  "organization_type",
  "activity_status",
  "verification_status",
  "is_published",
  "last_reviewed_at",
  "created_at",
  "updated_at",
].join(",");

const PROGRAM_FIELDS = [
  "id",
  "organization_id",
  "name",
  "description",
  "program_type",
  "ministry_interests",
  "participation_url",
  "platform",
  "schedule",
  "timezone",
  "access_type",
  "activity_status",
  "verification_status",
  "is_published",
  "last_reviewed_at",
  "created_at",
  "updated_at",
].join(",");

const SOURCE_FIELDS = [
  "id",
  "organization_id",
  "source_url",
  "source_title",
  "source_type",
  "evidence_summary",
  "supported_fields",
  "is_official_source",
  "reviewed_at",
  "created_at",
].join(",");

const VERIFICATION_FIELDS = [
  "id",
  "organization_id",
  "organization_name",
  "website",
  "processing_status",
  "review_status",
  "recommendation",
  "analysis_available",
  "pages_retrieved",
  "supported_fields",
  "unresolved_fields",
  "conflicting_fields",
  "requires_human_review",
  "can_auto_publish",
  "reviewed_at",
  "created_at",
  "updated_at",
  "completed_at",
].join(",");

const FINDING_FIELDS = [
  "id",
  "verification_run_id",
  "field_name",
  "proposed_value",
  "evidence_status",
  "evidence_keys",
  "evidence_quote",
  "explanation",
  "review_status",
  "approved_value",
  "review_notes",
  "reviewed_at",
  "updated_at",
].join(",");

/* =====================================================
   VALIDATION HELPERS
   ===================================================== */

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value)
  );
}

function validateOption(
  value: string | undefined,
  options: readonly string[],
  label: string
): string {
  const normalized = value || "all";

  if (
    normalized !== "all" &&
    !options.includes(normalized)
  ) {
    throw new Error(`Invalid ${label} filter.`);
  }

  return normalized;
}

function normalizeWebsite(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function normalizeFilters(
  filters: OrganizationFilters
): NormalizedOrganizationFilters {

  const page = Number(filters.page ?? 1);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > MAX_PAGE
  ) {
    throw new Error("Invalid page number.");
  }

  const search = (filters.search || "")
    .trim()
    .slice(0, MAX_SEARCH_LENGTH)
    .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tradition = validateOption(
    filters.tradition,
    ORGANIZATION_TRADITIONS,
    "Christian tradition"
  );

  const interest = validateOption(
    filters.interest,
    ORGANIZATION_INTERESTS,
    "ministry interest"
  );

  const experience = validateOption(
    filters.experience,
    ORGANIZATION_EXPERIENCES,
    "online experience"
  );

  const organizationType = validateOption(
    filters.organizationType,
    Object.keys(ORGANIZATION_TYPE_LABELS),
    "organization type"
  ) as OrganizationType | "all";

  const verificationStatus = validateOption(
    filters.verificationStatus,
    Object.keys(VERIFICATION_STATUS_LABELS),
    "verification status"
  ) as OrganizationVerificationStatus | "all";

  const publicationStatus = validateOption(
    filters.publicationStatus,
    ["published", "unpublished"],
    "publication status"
  ) as NormalizedOrganizationFilters["publicationStatus"];

  const affirmationStatus = validateOption(
    filters.affirmationStatus,
    Object.keys(AFFIRMATION_STATUS_LABELS),
    "affirmation status"
  ) as OrganizationAffirmationStatus | "all";

  const activityStatus = validateOption(
    filters.activityStatus,
    Object.keys(ACTIVITY_STATUS_LABELS),
    "activity status"
  ) as OrganizationActivityStatus | "all";

  const sort = filters.sort || "newest";

  if (
    !["newest", "oldest", "name", "updated"]
      .includes(sort)
  ) {
    throw new Error("Invalid sorting option.");
  }

  return {
    search,
    tradition,
    interest,
    experience,
    organizationType,
    verificationStatus,
    publicationStatus,
    affirmationStatus,
    activityStatus,
    sort: sort as NormalizedOrganizationFilters["sort"],
    page,
  };
}

/* =====================================================
   GLOBAL DIRECTORY STATISTICS
   ===================================================== */

async function getOrganizationStatistics(
  supabase: ReturnType<typeof createAdminClient>
): Promise<OrganizationStatistics> {

  const count = () =>
    supabase
      .from("digital_organizations")
      .select("id", {
        count: "exact",
        head: true,
      });

  const [
    total,
    published,
    unpublished,
    verified,
    researched,
    pending,
    needsReview,
    active,
    inactive,
    affirming,
    unverifiedAffirmation,
  ] = await Promise.all([
    count(),
    count().eq("is_published", true),
    count().eq("is_published", false),
    count().eq("verification_status", "verified"),
    count().eq("verification_status", "researched"),
    count().eq("verification_status", "pending"),
    count().eq("verification_status", "needs_review"),
    count().eq("activity_status", "active"),
    count().eq("activity_status", "inactive"),
    count().eq("affirmation_status", "affirming"),
    count().eq("affirmation_status", "unverified"),
  ]);

  const results = [
    total,
    published,
    unpublished,
    verified,
    researched,
    pending,
    needsReview,
    active,
    inactive,
    affirming,
    unverifiedAffirmation,
  ];

  if (
    results.some(
      (result) =>
        result.error ||
        result.count === null
    )
  ) {
    throw new Error(
      "Organization statistics unavailable."
    );
  }

  return {
    totalOrganizations: total.count ?? 0,
    publishedOrganizations: published.count ?? 0,
    unpublishedOrganizations: unpublished.count ?? 0,
    verifiedOrganizations: verified.count ?? 0,
    researchedOrganizations: researched.count ?? 0,
    pendingOrganizations: pending.count ?? 0,
    organizationsNeedingReview: needsReview.count ?? 0,
    activeOrganizations: active.count ?? 0,
    inactiveOrganizations: inactive.count ?? 0,
    affirmingOrganizations: affirming.count ?? 0,
    unverifiedAffirmationOrganizations:
      unverifiedAffirmation.count ?? 0,
  };
}

/* =====================================================
   ORGANIZATION DIRECTORY RETRIEVAL
   ===================================================== */

export async function getAdminOrganizations(
  filters: OrganizationFilters = {}
): Promise<OrganizationDirectoryResult> {

  const authorization =
    await requireAdminPermission(
      "organizations.view"
    );

  if (!authorization.authorized) {
    return {
      success: false,
      status: authorization.status,
      error: authorization.reason,
    };
  }

  let normalized: NormalizedOrganizationFilters;

  try {
    normalized = normalizeFilters(filters);
  } catch (error) {
    return {
      success: false,
      status: 400,
      error:
        error instanceof Error
          ? error.message
          : "Invalid organization filters.",
    };
  }

  try {

    const supabase = createAdminClient();

    let query = supabase
      .from("digital_organizations")
      .select(ORGANIZATION_FIELDS, {
        count: "exact",
      });

    /* SEARCH */

    if (normalized.search) {

      const pattern = `%${normalized.search}%`;

      query = query.or([
        `name.ilike.${pattern}`,
        `website.ilike.${pattern}`,
        `domain.ilike.${pattern}`,
        `denomination.ilike.${pattern}`,
        `description.ilike.${pattern}`,
      ].join(","));
    }

    /* FILTERS */

    if (normalized.tradition !== "all") {
      query = query.eq(
        "denomination",
        normalized.tradition
      );
    }

    if (normalized.interest !== "all") {
      query = query.contains(
        "ministry_interests",
        [normalized.interest]
      );
    }

    if (normalized.experience !== "all") {
      query = query.contains(
        "online_experiences",
        [normalized.experience]
      );
    }

    if (normalized.organizationType !== "all") {
      query = query.eq(
        "organization_type",
        normalized.organizationType
      );
    }

    if (normalized.verificationStatus !== "all") {
      query = query.eq(
        "verification_status",
        normalized.verificationStatus
      );
    }

    if (normalized.publicationStatus !== "all") {
      query = query.eq(
        "is_published",
        normalized.publicationStatus === "published"
      );
    }

    if (normalized.affirmationStatus !== "all") {
      query = query.eq(
        "affirmation_status",
        normalized.affirmationStatus
      );
    }

    if (normalized.activityStatus !== "all") {
      query = query.eq(
        "activity_status",
        normalized.activityStatus
      );
    }

    /* SORTING */

    switch (normalized.sort) {

      case "name":
        query = query.order("name", {
          ascending: true,
        });
        break;

      case "oldest":
        query = query.order("created_at", {
          ascending: true,
        });
        break;

      case "updated":
        query = query.order("updated_at", {
          ascending: false,
        });
        break;

      default:
        query = query.order("created_at", {
          ascending: false,
        });
    }

    /* PAGINATION */

    const from =
      (normalized.page - 1) * PAGE_SIZE;

    const to =
      from + PAGE_SIZE - 1;

    const [
      statistics,
      organizationsResult,
    ] = await Promise.all([

      getOrganizationStatistics(supabase),

      query
        .order("id", {
          ascending: true,
        })
        .range(from, to),

    ]);

    if (
      organizationsResult.error ||
      organizationsResult.count === null
    ) {
      throw new Error(
        "Organization directory unavailable."
      );
    }

    const organizations = (organizationsResult.data ?? []) as unknown as AdminOrganization[];

    const totalRecords =
      organizationsResult.count;

    const totalPages = Math.max(
      1,
      Math.ceil(totalRecords / PAGE_SIZE)
    );

    return {
      success: true,
      data: {
        organizations,
        statistics,
        filters: normalized,
        pagination: {
          page: normalized.page,
          pageSize: PAGE_SIZE,
          totalRecords,
          totalPages,
          hasNextPage:
            normalized.page < totalPages &&
            normalized.page < MAX_PAGE,
          hasPreviousPage:
            normalized.page > 1,
        },
        generatedAt:
          new Date().toISOString(),
      },
    };

  } catch {

    console.error(
      "[IdeaBulb] Organization directory retrieval failed."
    );

    return {
      success: false,
      status: 503,
      error:
        "The administrative organization directory is temporarily unavailable.",
    };
  }
}

/* =====================================================
   PUBLICATION READINESS ASSESSMENT

   Read-only assessment.

   This function does not publish organizations
   or authorize publication.
   ===================================================== */

function assessPublicationReadiness(
  organization: AdminOrganization,
  latestVerification: AdminOrganizationVerification | null,
  findings: AdminOrganizationFinding[],
  activeResearchInProgress: boolean
): OrganizationPublicationReadiness {

  const approvedFindings = findings.filter(
    (finding) =>
      finding.review_status === "approved" &&
      typeof finding.approved_value === "string" &&
      finding.approved_value.trim().length > 0
  );

  const evidenceSupportedApprovals =
    approvedFindings.filter(
      (finding) =>
        (
          finding.evidence_status === "supported" ||
          finding.evidence_status === "partially_supported"
        ) &&
        finding.evidence_keys.length > 0
    );

  const latestVerificationExists =
    latestVerification !== null;

  const latestVerificationApproved =
    latestVerification?.review_status === "approved";

  const researchWebsiteMatches =
    latestVerification !== null &&
    normalizeWebsite(latestVerification.website) ===
      normalizeWebsite(organization.website);

  const researchAnalysisAvailable =
    latestVerification?.analysis_available === true &&
    (
      latestVerification.processing_status === "completed" ||
      latestVerification.processing_status === "partial"
    );

  const identityApproved =
    evidenceSupportedApprovals.some(
      (finding) =>
        finding.field_name === "organization_identity"
    );

  const websiteApproved =
    evidenceSupportedApprovals.some(
      (finding) =>
        finding.field_name === "official_website" &&
        normalizeWebsite(finding.approved_value ?? "") ===
          normalizeWebsite(organization.website)
    );

  const allFindingsReviewed =
    findings.length > 0 &&
    findings.every(
      (finding) =>
        finding.review_status === "approved" ||
        finding.review_status === "rejected"
    );

  const noOutstandingEvidenceRequests =
    findings.every(
      (finding) =>
        finding.review_status !== "needs_more_evidence"
    );

  const singletonFields = [
    "organization_identity",
    "official_website",
    "denomination",
    "affirmation_status",
    "activity_status",
  ];

  const noConflictingApprovedValues =
    singletonFields.every((fieldName) => {

      const values = new Set(
        approvedFindings
          .filter(
            (finding) =>
              finding.field_name === fieldName
          )
          .map(
            (finding) =>
              (finding.approved_value ?? "")
                .trim()
                .toLowerCase()
          )
      );

      return values.size <= 1;
    });

  const organizationNotInactive =
    organization.activity_status !== "inactive";

  const noApprovedInactiveFinding =
    !approvedFindings.some(
      (finding) =>
        finding.field_name === "activity_status" &&
        finding.approved_value
          ?.trim()
          .toLowerCase() === "inactive"
    );

  const humanReviewSafeguardsIntact =
    latestVerification?.requires_human_review === true &&
    latestVerification?.can_auto_publish === false;

  const directoryProfileVerified =
    organization.verification_status === "verified";

  const blockers: string[] = [];

  if (!latestVerificationExists) {
    blockers.push(
      "No verification research record exists."
    );
  }

  if (!latestVerificationApproved) {
    blockers.push(
      "The latest verification record has not received final human approval."
    );
  }

  if (!researchWebsiteMatches) {
    blockers.push(
      "The research website does not match the current organization website."
    );
  }

  if (!researchAnalysisAvailable) {
    blockers.push(
      "Completed or partial AI research analysis is unavailable."
    );
  }

  if (!identityApproved) {
    blockers.push(
      "The organization identity has not been approved."
    );
  }

  if (!websiteApproved) {
    blockers.push(
      "The current official website has not been approved."
    );
  }

  if (!allFindingsReviewed) {
    blockers.push(
      "Individual verification findings remain unresolved."
    );
  }

  if (!noOutstandingEvidenceRequests) {
    blockers.push(
      "Additional evidence requests remain outstanding."
    );
  }

  if (!noConflictingApprovedValues) {
    blockers.push(
      "Conflicting approved values require resolution."
    );
  }

  if (!organizationNotInactive) {
    blockers.push(
      "The organization is marked inactive."
    );
  }

  if (!noApprovedInactiveFinding) {
    blockers.push(
      "An approved finding identifies the organization as inactive."
    );
  }

  if (!humanReviewSafeguardsIntact) {
    blockers.push(
      "Required human review safeguards are not established."
    );
  }

  if (activeResearchInProgress) {
    blockers.push(
      "Additional organization research is currently underway."
    );
  }

  const researchReviewComplete =
    blockers.length === 0;

  if (!directoryProfileVerified) {
    blockers.push(
      "The directory profile has not been verified through the separate organization management process."
    );
  }

  return {
    latestVerificationExists,
    latestVerificationApproved,
    researchWebsiteMatches,
    researchAnalysisAvailable,
    identityApproved,
    websiteApproved,
    allFindingsReviewed,
    noOutstandingEvidenceRequests,
    noConflictingApprovedValues,
    organizationNotInactive,
    noApprovedInactiveFinding,
    humanReviewSafeguardsIntact,
    activeResearchInProgress,
    researchReviewComplete,
    directoryProfileVerified,
    readyForPublicationReview:
      blockers.length === 0,
    blockers,
    requiresSeparatePublicationApproval: true,
    canAutoPublish: false,
  };
}

/* =====================================================
   INDIVIDUAL ORGANIZATION DETAILS
   ===================================================== */

export async function getAdminOrganizationDetails(
  organizationId: string
): Promise<OrganizationDetailResult> {

  const requiredPermissions = [
    "organizations.view",
    "programs.view",
    "sources.view",
    "verification.view",
    "history.view",
  ] as const;

  for (const permission of requiredPermissions) {

    const authorization =
      await requireAdminPermission(permission);

    if (!authorization.authorized) {
      return {
        success: false,
        status: authorization.status,
        error: authorization.reason,
      };
    }
  }

  if (!isUuid(organizationId)) {
    return {
      success: false,
      status: 400,
      error: "Invalid organization identifier.",
    };
  }

  try {

    const supabase = createAdminClient();

    /* ORGANIZATION PROFILE */

    const organizationResult = await supabase
      .from("digital_organizations")
      .select(ORGANIZATION_FIELDS)
      .eq("id", organizationId)
      .maybeSingle();

    if (organizationResult.error) {
      throw new Error(
        "Organization profile unavailable."
      );
    }

    if (!organizationResult.data) {
      return {
        success: false,
        status: 404,
        error: "Organization not found.",
      };
    }

    const organization = organizationResult.data as unknown as AdminOrganization;

    /* ASSOCIATED RECORDS */

    const [
      programsResult,
      sourcesResult,
      verificationResult,
      publishedProgramsResult,
      officialSourcesResult,
      historyResult,
      researchLockResult,
    ] = await Promise.all([

      supabase
        .from("digital_programs")
        .select(PROGRAM_FIELDS, {
          count: "exact",
        })
        .eq("organization_id", organizationId)
        .order("name", {
          ascending: true,
        })
        .limit(200),

      supabase
        .from("digital_sources")
        .select(SOURCE_FIELDS, {
          count: "exact",
        })
        .eq("organization_id", organizationId)
        .order("created_at", {
          ascending: false,
        })
        .limit(200),

      supabase
        .from("digital_verification_runs")
        .select(VERIFICATION_FIELDS, {
          count: "exact",
        })
        .eq("organization_id", organizationId)
        .order("created_at", {
          ascending: false,
        })
        .order("id", {
          ascending: false,
        })
        .limit(25),

      supabase
        .from("digital_programs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("organization_id", organizationId)
        .eq("is_published", true),

      supabase
        .from("digital_sources")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("organization_id", organizationId)
        .eq("is_official_source", true),

      supabase
        .from("digital_review_history")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("organization_id", organizationId),

      supabase
        .from("digital_research_locks")
        .select("organization_id")
        .eq("organization_id", organizationId)
        .gt(
          "expires_at",
          new Date().toISOString()
        )
        .maybeSingle(),

    ]);

    const countedResults = [
      programsResult,
      sourcesResult,
      verificationResult,
      publishedProgramsResult,
      officialSourcesResult,
      historyResult,
    ];

    if (
      countedResults.some(
        (result) =>
          result.error ||
          result.count === null
      ) ||
      researchLockResult.error
    ) {
      throw new Error(
        "Associated organization records unavailable."
      );
    }

    const programs = (programsResult.data ?? []) as unknown as AdminOrganizationProgram[];

    const sources = (sourcesResult.data ?? []) as unknown as AdminOrganizationSource[];

    const verificationRuns = (verificationResult.data ?? []) as unknown as AdminOrganizationVerification[];

    const latestVerification =
      verificationRuns[0] ?? null;

    let latestFindings: AdminOrganizationFinding[] = [];

    /* LATEST VERIFICATION FINDINGS */

    if (latestVerification) {

      const findingsResult = await supabase
        .from("digital_verification_findings")
        .select(FINDING_FIELDS, {
          count: "exact",
        })
        .eq(
          "verification_run_id",
          latestVerification.id
        )
        .order("field_name", {
          ascending: true,
        })
        .order("id", {
          ascending: true,
        })
        .limit(200);

      if (
        findingsResult.error ||
        findingsResult.count === null ||
        findingsResult.count !==
          (findingsResult.data ?? []).length
      ) {
        throw new Error(
          "Complete verification findings unavailable."
        );
      }

      latestFindings = (findingsResult.data ?? []) as unknown as AdminOrganizationFinding[];
    }

    const approvedFindings =
      latestFindings.filter(
        (finding) =>
          finding.review_status === "approved" &&
          typeof finding.approved_value === "string" &&
          finding.approved_value.trim().length > 0
      );

    const publicationReadiness =
      assessPublicationReadiness(
        organization,
        latestVerification,
        latestFindings,
        researchLockResult.data !== null
      );

    return {
      success: true,
      data: {
        organization,
        programs,
        sources,
        verificationRuns,
        latestVerification,
        latestFindings,
        approvedFindings,
        publicationReadiness,
        statistics: {
          totalPrograms:
            programsResult.count ?? 0,
          publishedPrograms:
            publishedProgramsResult.count ?? 0,
          totalSources:
            sourcesResult.count ?? 0,
          officialSources:
            officialSourcesResult.count ?? 0,
          totalVerificationRuns:
            verificationResult.count ?? 0,
          totalHistoryRecords:
            historyResult.count ?? 0,
        },
        generatedAt:
          new Date().toISOString(),
      },
    };

  } catch {

    console.error(
      "[IdeaBulb] Organization detail retrieval failed."
    );

    return {
      success: false,
      status: 503,
      error:
        "The organization management record is temporarily unavailable.",
    };
  }
}
