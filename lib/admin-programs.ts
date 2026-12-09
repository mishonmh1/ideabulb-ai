
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

import {
  PROGRAM_TYPES,
  PROGRAM_INTERESTS,
  PROGRAM_ACCESS_TYPES,
  PROGRAM_VERIFICATION_STATUSES,
  PROGRAM_ACTIVITY_STATUSES,
  getProgramEditingEligibility,
  getProgramCreationEligibility,
  isValidProgramId,
  type ProgramEligibility,
} from "@/lib/admin-program-validation";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE PROGRAM MANAGEMENT
   ===================================================== */

export const PROGRAM_PAGE_SIZE = 25;

export const PROGRAM_SORT_OPTIONS = [
  "newest",
  "oldest",
  "name",
  "updated",
] as const;

/* =====================================================
   DATABASE RECORD TYPES
   ===================================================== */

export type AdminProgram = {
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

export type ProgramOrganization = {
  id: string;
  name: string;
  website: string;
  denomination: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
  updated_at: string;
};

export type ProgramSource = {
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

export type ProgramHistoryRecord = {
  id: string;
  organization_id: string;
  organization_name: string;
  program_id: string;
  program_name: string;
  administrator_identity: string;
  administrator_name: string;
  administrator_role: string;
  action: string;
  verification_run_id: string | null;
  approved_finding_ids: string[];
  supporting_source_ids: string[];
  changed_fields: string[];
  previous_state: Record<string, unknown>;
  new_state: Record<string, unknown>;
  change_reason: string;
  previous_publication_status: boolean | null;
  new_publication_status: boolean;
  previous_verification_status: string | null;
  new_verification_status: string;
  previous_activity_status: string | null;
  new_activity_status: string;
  created_at: string;
};

export type AdminProgramWithOrganization =
  AdminProgram & {
    organization: ProgramOrganization;
  };

/* =====================================================
   FILTER TYPES
   ===================================================== */

export type ProgramFilters = {
  search?: string;
  organizationId?: string;
  programType?: string;
  interest?: string;
  accessType?: string;
  verificationStatus?: string;
  activityStatus?: string;
  publicationStatus?: string;
  sort?: string;
  page?: string | number;
};

export type NormalizedProgramFilters = {
  search: string;
  organizationId: string;
  programType: string;
  interest: string;
  accessType: string;
  verificationStatus: string;
  activityStatus: string;
  publicationStatus:
    | "all"
    | "published"
    | "unpublished";
  sort:
    | "newest"
    | "oldest"
    | "name"
    | "updated";
  page: number;
};

/* =====================================================
   DASHBOARD STATISTICS
   ===================================================== */

export type ProgramStatistics = {
  totalPrograms: number;
  publishedPrograms: number;
  unpublishedPrograms: number;
  verifiedPrograms: number;
  researchedPrograms: number;
  pendingPrograms: number;
  programsNeedingReview: number;
  activePrograms: number;
  inactivePrograms: number;
  unknownActivityPrograms: number;
  freePrograms: number;
  programsWithParticipationLinks: number;
};

export type ProgramPagination = {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

/* =====================================================
   DASHBOARD DATA
   ===================================================== */

export type AdminProgramsData = {
  programs: AdminProgramWithOrganization[];
  statistics: ProgramStatistics;
  filters: NormalizedProgramFilters;
  pagination: ProgramPagination;
  canEdit: boolean;
  generatedAt: string;
};

/* =====================================================
   PUBLICATION READINESS

   Advisory only.

   Publication must eventually be authorized through
   a separate protected database function.
   ===================================================== */

export type ProgramPublicationReadiness = {
  organizationPublished: boolean;
  organizationReviewed: boolean;
  organizationActive: boolean;
  programVerified: boolean;
  programActive: boolean;
  participationLinkAvailable: boolean;
  verificationEvidenceRecorded: boolean;
  activeResearchInProgress: boolean;
  readyForPublicationReview: boolean;
  blockers: string[];
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

/* =====================================================
   INDIVIDUAL PROGRAM DATA
   ===================================================== */

export type AdminProgramDetailData = {
  program: AdminProgram;
  organization: ProgramOrganization;

  sources: ProgramSource[];
  history: ProgramHistoryRecord[];

  statistics: {
    totalOrganizationSources: number;
    officialOrganizationSources: number;
    totalHistoryRecords: number;
  };

  activeResearchInProgress: boolean;

  canEdit: boolean;
  editingEligibility: ProgramEligibility;

  publicationReadiness:
    ProgramPublicationReadiness;

  generatedAt: string;
};

/* =====================================================
   CREATE PROGRAM PAGE DATA
   ===================================================== */

export type AdminProgramCreationData = {
  organization: ProgramOrganization;
  existingProgramCount: number;
  activeResearchInProgress: boolean;
  canCreate: boolean;
  creationEligibility: ProgramEligibility;
  generatedAt: string;
};

/* =====================================================
   RESULT TYPES
   ===================================================== */

type ProgramError = {
  success: false;
  status: 400 | 401 | 403 | 404 | 503;
  error: string;
};

export type AdminProgramsResult =
  | {
      success: true;
      data: AdminProgramsData;
    }
  | ProgramError;

export type AdminProgramDetailResult =
  | {
      success: true;
      data: AdminProgramDetailData;
    }
  | ProgramError;

export type AdminProgramCreationResult =
  | {
      success: true;
      data: AdminProgramCreationData;
    }
  | ProgramError;

/* =====================================================
   DATABASE SELECT FIELDS
   ===================================================== */

const PROGRAM_SELECT = `
  id,
  organization_id,
  name,
  description,
  program_type,
  ministry_interests,
  participation_url,
  platform,
  schedule,
  timezone,
  access_type,
  activity_status,
  verification_status,
  is_published,
  last_reviewed_at,
  created_at,
  updated_at
`;

const ORGANIZATION_SELECT = `
  id,
  name,
  website,
  denomination,
  activity_status,
  verification_status,
  is_published,
  updated_at
`;

const SOURCE_SELECT = `
  id,
  organization_id,
  source_url,
  source_title,
  source_type,
  evidence_summary,
  supported_fields,
  is_official_source,
  reviewed_at,
  created_at
`;

const HISTORY_SELECT = `
  id,
  organization_id,
  organization_name,
  program_id,
  program_name,
  administrator_identity,
  administrator_name,
  administrator_role,
  action,
  verification_run_id,
  approved_finding_ids,
  supporting_source_ids,
  changed_fields,
  previous_state,
  new_state,
  change_reason,
  previous_publication_status,
  new_publication_status,
  previous_verification_status,
  new_verification_status,
  previous_activity_status,
  new_activity_status,
  created_at
`;

/* =====================================================
   GENERAL UTILITIES
   ===================================================== */

function failure(
  status: ProgramError["status"],
  error: string
): ProgramError {
  return {
    success: false,
    status,
    error,
  };
}

function normalizeSearch(
  value: unknown
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
}

function normalizeOption(
  value: unknown,
  allowed: readonly string[]
): string {
  return (
    typeof value === "string" &&
    allowed.includes(value)
  )
    ? value
    : "all";
}

function normalizePage(
  value: unknown
): number {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return 1;
  }

  const page = Number(value);

  if (
    !Number.isSafeInteger(page) ||
    page < 1
  ) {
    return 1;
  }

  return Math.min(page, 10000);
}

function hasCount(
  result: {
    count: number | null;
    error: unknown;
  }
): boolean {
  return (
    !result.error &&
    typeof result.count === "number" &&
    Number.isSafeInteger(result.count) &&
    result.count >= 0
  );
}

function requireCount(
  result: {
    count: number | null;
    error: unknown;
  }
): number {
  if (!hasCount(result)) {
    throw new Error(
      "Program statistics could not be confirmed."
    );
  }

  return result.count as number;
}

/* =====================================================
   FILTER NORMALIZATION
   ===================================================== */

export function normalizeProgramFilters(
  input: ProgramFilters = {}
): NormalizedProgramFilters {
  const sort =
    normalizeOption(
      input.sort,
      PROGRAM_SORT_OPTIONS
    );

  const publicationStatus =
    normalizeOption(
      input.publicationStatus,
      ["published", "unpublished"]
    );

  return {
    search: normalizeSearch(input.search),

    organizationId:
      isValidProgramId(input.organizationId)
        ? input.organizationId
        : "",

    programType: normalizeOption(
      input.programType,
      PROGRAM_TYPES
    ),

    interest: normalizeOption(
      input.interest,
      PROGRAM_INTERESTS
    ),

    accessType: normalizeOption(
      input.accessType,
      PROGRAM_ACCESS_TYPES
    ),

    verificationStatus: normalizeOption(
      input.verificationStatus,
      PROGRAM_VERIFICATION_STATUSES
    ),

    activityStatus: normalizeOption(
      input.activityStatus,
      PROGRAM_ACTIVITY_STATUSES
    ),

    publicationStatus:
      publicationStatus as
        NormalizedProgramFilters["publicationStatus"],

    sort:
      sort === "all"
        ? "newest"
        : sort as NormalizedProgramFilters["sort"],

    page: normalizePage(input.page),
  };
}

/* =====================================================
   ADMINISTRATIVE AUTHORIZATION
   ===================================================== */

async function authorizeProgramAccess(
  includeEvidence = false
) {
  const authorization =
    await requireAdminPermission(
      "programs.view"
    );

  if (!authorization.authorized) {
    return {
      authorized: false as const,
      error: failure(
        authorization.status,
        authorization.status === 401
          ? "Sign in to continue."
          : authorization.status === 403
            ? "Program management access is required."
            : "Administrative authorization is unavailable."
      ),
    };
  }

  const admin = authorization.admin;

  if (
    !admin.permissions.includes(
      "organizations.view"
    )
  ) {
    return {
      authorized: false as const,
      error: failure(
        403,
        "Organization viewing permission is required."
      ),
    };
  }

  if (
    includeEvidence &&
    (
      !admin.permissions.includes(
        "sources.view"
      ) ||
      !admin.permissions.includes(
        "history.view"
      )
    )
  ) {
    return {
      authorized: false as const,
      error: failure(
        403,
        "Program evidence and history permissions are required."
      ),
    };
  }

  const canEdit =
    (
      admin.role === "super_admin" ||
      admin.role === "admin"
    ) &&
    admin.permissions.includes(
      "programs.edit"
    );

  return {
    authorized: true as const,
    admin,
    canEdit,
  };
}

/* =====================================================
   GLOBAL PROGRAM STATISTICS
   ===================================================== */

async function getProgramStatistics(
  supabase: ReturnType<typeof createAdminClient>
): Promise<ProgramStatistics> {
  const countPrograms = () =>
    supabase
      .from("digital_programs")
      .select("id", {
        count: "exact",
        head: true,
      });

  const results = await Promise.all([
    countPrograms(),

    countPrograms()
      .eq("is_published", true),

    countPrograms()
      .eq("is_published", false),

    countPrograms()
      .eq("verification_status", "verified"),

    countPrograms()
      .eq("verification_status", "researched"),

    countPrograms()
      .eq("verification_status", "pending"),

    countPrograms()
      .eq("verification_status", "needs_review"),

    countPrograms()
      .eq("activity_status", "active"),

    countPrograms()
      .eq("activity_status", "inactive"),

    countPrograms()
      .eq("activity_status", "unknown"),

    countPrograms()
      .eq("access_type", "free"),

    countPrograms()
      .not("participation_url", "is", null)
      .neq("participation_url", ""),
  ]);

  const counts = results.map(requireCount);

  return {
    totalPrograms: counts[0],
    publishedPrograms: counts[1],
    unpublishedPrograms: counts[2],
    verifiedPrograms: counts[3],
    researchedPrograms: counts[4],
    pendingPrograms: counts[5],
    programsNeedingReview: counts[6],
    activePrograms: counts[7],
    inactivePrograms: counts[8],
    unknownActivityPrograms: counts[9],
    freePrograms: counts[10],
    programsWithParticipationLinks: counts[11],
  };
}

/* =====================================================
   PROGRAM MANAGEMENT DIRECTORY
   ===================================================== */

export async function getAdminPrograms(
  input: ProgramFilters = {}
): Promise<AdminProgramsResult> {
  try {
    const authorization =
      await authorizeProgramAccess();

    if (!authorization.authorized) {
      return authorization.error;
    }

    if (
      input.organizationId &&
      !isValidProgramId(input.organizationId)
    ) {
      return failure(
        400,
        "Invalid organization identifier."
      );
    }

    const filters =
      normalizeProgramFilters(input);

    const supabase =
      createAdminClient();

    /*
      Use an inner organization relationship so every
      program has a valid parent organization.
    */

    let query = supabase
      .from("digital_programs")
      .select(
        `
          ${PROGRAM_SELECT},
          organization:digital_organizations!inner(
            ${ORGANIZATION_SELECT}
          )
        `,
        {
          count: "exact",
        }
      );

    /* ===============================================
       SEARCH
       =============================================== */

    if (filters.search) {
      const pattern =
        `%${filters.search}%`;

      /*
        Search organization names separately.

        Limit the number of matching organization IDs
        included in the program search.
      */

      const organizationSearch =
        await supabase
          .from("digital_organizations")
          .select("id", {
            count: "exact",
          })
          .ilike("name", pattern)
          .limit(100);

      if (
        organizationSearch.error ||
        organizationSearch.count === null
      ) {
        return failure(
          503,
          "Organization search is temporarily unavailable."
        );
      }

      if (organizationSearch.count > 100) {
        return failure(
          400,
          "Too many organizations match this search. Enter a more specific search term."
        );
      }

      const organizationIds =
        (organizationSearch.data ?? [])
          .map((item) => item.id)
          .filter(isValidProgramId);

      const searchConditions = [
        `name.ilike.${pattern}`,
        `description.ilike.${pattern}`,
        `platform.ilike.${pattern}`,
      ];

      if (organizationIds.length > 0) {
        searchConditions.push(
          `organization_id.in.(${organizationIds.join(",")})`
        );
      }

      query = query.or(
        searchConditions.join(",")
      );
    }

    /* ===============================================
       FILTERS
       =============================================== */

    if (filters.organizationId) {
      query = query.eq(
        "organization_id",
        filters.organizationId
      );
    }

    if (filters.programType !== "all") {
      query = query.eq(
        "program_type",
        filters.programType
      );
    }

    if (filters.interest !== "all") {
      query = query.contains(
        "ministry_interests",
        [filters.interest]
      );
    }

    if (filters.accessType !== "all") {
      query = query.eq(
        "access_type",
        filters.accessType
      );
    }

    if (
      filters.verificationStatus !== "all"
    ) {
      query = query.eq(
        "verification_status",
        filters.verificationStatus
      );
    }

    if (
      filters.activityStatus !== "all"
    ) {
      query = query.eq(
        "activity_status",
        filters.activityStatus
      );
    }

    if (
      filters.publicationStatus ===
      "published"
    ) {
      query = query.eq(
        "is_published",
        true
      );
    }

    if (
      filters.publicationStatus ===
      "unpublished"
    ) {
      query = query.eq(
        "is_published",
        false
      );
    }

    /* ===============================================
       SORTING
       =============================================== */

    switch (filters.sort) {
      case "oldest":
        query = query
          .order("created_at", {
            ascending: true,
          })
          .order("id", {
            ascending: true,
          });
        break;

      case "name":
        query = query
          .order("name", {
            ascending: true,
          })
          .order("id", {
            ascending: true,
          });
        break;

      case "updated":
        query = query
          .order("updated_at", {
            ascending: false,
          })
          .order("id", {
            ascending: false,
          });
        break;

      default:
        query = query
          .order("created_at", {
            ascending: false,
          })
          .order("id", {
            ascending: false,
          });
    }

    /* ===============================================
       PAGINATION
       =============================================== */

    const start =
      (filters.page - 1) *
      PROGRAM_PAGE_SIZE;

    const end =
      start + PROGRAM_PAGE_SIZE - 1;

    const [
      programResult,
      statistics,
    ] = await Promise.all([
      query.range(start, end),
      getProgramStatistics(supabase),
    ]);

    if (
      programResult.error ||
      programResult.count === null ||
      !programResult.data
    ) {
      return failure(
        503,
        "The program directory could not be loaded."
      );
    }

    const programs =
      programResult.data as unknown as
        AdminProgramWithOrganization[];

    /*
      Fail closed if the organization relationship
      is missing or unexpectedly structured.
    */

    if (
      programs.some(
        (program) =>
          !program.organization ||
          Array.isArray(program.organization) ||
          program.organization.id !==
            program.organization_id
      )
    ) {
      return failure(
        503,
        "Program organization relationships could not be confirmed."
      );
    }

    const totalRecords =
      programResult.count;

    const totalPages = Math.max(
      1,
      Math.ceil(
        totalRecords / PROGRAM_PAGE_SIZE
      )
    );

    return {
      success: true,
      data: {
        programs,
        statistics,
        filters,

        pagination: {
          page: filters.page,
          pageSize: PROGRAM_PAGE_SIZE,
          totalRecords,
          totalPages,

          hasNextPage:
            filters.page < totalPages,

          hasPreviousPage:
            filters.page > 1,
        },

        canEdit: authorization.canEdit,

        generatedAt:
          new Date().toISOString(),
      },
    };
  } catch {
    console.error(
      "[Admin Programs] Directory loading failed."
    );

    return failure(
      503,
      "Program management is temporarily unavailable."
    );
  }
}

/* =====================================================
   PUBLICATION READINESS

   Organization-level sources do not automatically
   constitute program-level verification.
   ===================================================== */

function buildProgramPublicationReadiness(
  program: AdminProgram,
  organization: ProgramOrganization,
  activeResearchInProgress: boolean,
  verificationEvidenceRecorded: boolean
): ProgramPublicationReadiness {
  const blockers: string[] = [];

  const organizationPublished =
    organization.is_published === true;

  const organizationReviewed =
    organization.verification_status ===
    "verified";

  const organizationActive =
    organization.activity_status ===
    "active";

  const programVerified =
    program.verification_status ===
    "verified";

  const programActive =
    program.activity_status ===
    "active";

  let participationLinkAvailable = false;

  if (program.participation_url) {
    try {
      const url = new URL(
        program.participation_url
      );

      participationLinkAvailable =
        url.protocol === "https:" &&
        !url.username &&
        !url.password;
    } catch {
      participationLinkAvailable = false;
    }
  }

  if (!organizationPublished) {
    blockers.push(
      "The parent organization is not published."
    );
  }

  if (!organizationReviewed) {
    blockers.push(
      "The parent organization requires completed verification."
    );
  }

  if (!organizationActive) {
    blockers.push(
      "The parent organization's active status has not been confirmed."
    );
  }

  if (!programVerified) {
    blockers.push(
      "The program requires human verification."
    );
  }

  if (!programActive) {
    blockers.push(
      "The program's active status has not been confirmed."
    );
  }

  if (!participationLinkAvailable) {
    blockers.push(
      "A valid HTTPS participation link is required."
    );
  }

  if (!verificationEvidenceRecorded) {
    blockers.push(
      "Program-specific verification evidence has not been confirmed."
    );
  }

  if (activeResearchInProgress) {
    blockers.push(
      "Organization research is currently in progress."
    );
  }

  if (program.is_published) {
    blockers.push(
      "This program is already published."
    );
  }

  return {
    organizationPublished,
    organizationReviewed,
    organizationActive,
    programVerified,
    programActive,
    participationLinkAvailable,
    verificationEvidenceRecorded,
    activeResearchInProgress,

    readyForPublicationReview:
      blockers.length === 0,

    blockers,

    requiresSeparatePublicationApproval: true,
    canAutoPublish: false,
  };
}

/* =====================================================
   INDIVIDUAL PROGRAM MANAGEMENT
   ===================================================== */

export async function getAdminProgramDetails(
  programId: string
): Promise<AdminProgramDetailResult> {
  try {
    const authorization =
      await authorizeProgramAccess(true);

    if (!authorization.authorized) {
      return authorization.error;
    }

    if (!isValidProgramId(programId)) {
      return failure(
        400,
        "Invalid program identifier."
      );
    }

    const supabase =
      createAdminClient();

    /* ===============================================
       LOAD PROGRAM
       =============================================== */

    const programResult =
      await supabase
        .from("digital_programs")
        .select(PROGRAM_SELECT)
        .eq("id", programId)
        .maybeSingle();

    if (programResult.error) {
      return failure(
        503,
        "The program could not be loaded."
      );
    }

    if (!programResult.data) {
      return failure(
        404,
        "The requested program could not be found."
      );
    }

    const program =
      programResult.data as unknown as
        AdminProgram;

    const organizationId =
      program.organization_id;

    /* ===============================================
       LOAD RELATED ADMINISTRATIVE RECORDS
       =============================================== */

    const [
      organizationResult,
      sourcesResult,
      officialSourcesResult,
      historyResult,
      researchLockResult,
    ] = await Promise.all([
      supabase
        .from("digital_organizations")
        .select(ORGANIZATION_SELECT)
        .eq("id", organizationId)
        .maybeSingle(),

      supabase
        .from("digital_sources")
        .select(SOURCE_SELECT, {
          count: "exact",
        })
        .eq(
          "organization_id",
          organizationId
        )
        .order("created_at", {
          ascending: false,
        })
        .limit(200),

      supabase
        .from("digital_sources")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq(
          "organization_id",
          organizationId
        )
        .eq("is_official_source", true),

      supabase
        .from("digital_program_history")
        .select(HISTORY_SELECT, {
          count: "exact",
        })
        .eq("program_id", programId)
        .eq(
          "organization_id",
          organizationId
        )
        .order("created_at", {
          ascending: false,
        })
        .order("id", {
          ascending: false,
        })
        .limit(50),

      supabase
        .from("digital_research_locks")
        .select("organization_id")
        .eq(
          "organization_id",
          organizationId
        )
        .gt(
          "expires_at",
          new Date().toISOString()
        )
        .maybeSingle(),
    ]);

    if (
      organizationResult.error ||
      !organizationResult.data ||
      sourcesResult.error ||
      !sourcesResult.data ||
      !hasCount(sourcesResult) ||
      !hasCount(officialSourcesResult) ||
      historyResult.error ||
      !historyResult.data ||
      !hasCount(historyResult) ||
      researchLockResult.error
    ) {
      return failure(
        503,
        "Related program records could not be confirmed."
      );
    }

    const organization =
      organizationResult.data as unknown as
        ProgramOrganization;

    const sources =
      sourcesResult.data as unknown as
        ProgramSource[];

    const history =
      historyResult.data as unknown as
        ProgramHistoryRecord[];

    const activeResearchInProgress =
      researchLockResult.data !== null;

    /* ===============================================
       EDITING ELIGIBILITY
       =============================================== */

    const editingEligibility =
      getProgramEditingEligibility({
        canEdit: authorization.canEdit,

        organizationActivityStatus:
          organization.activity_status,

        activeResearchInProgress,

        verificationStatus:
          program.verification_status,

        activityStatus:
          program.activity_status,

        isPublished:
          program.is_published,
      });

    /* ===============================================
       PROGRAM VERIFICATION EVIDENCE

       Until program-specific evidence verification
       is implemented, readiness remains blocked.

       An organization source alone is insufficient.
       =============================================== */

    const verificationEvidenceRecorded =
      false;

    const publicationReadiness =
      buildProgramPublicationReadiness(
        program,
        organization,
        activeResearchInProgress,
        verificationEvidenceRecorded
      );

    return {
      success: true,
      data: {
        program,
        organization,
        sources,
        history,

        statistics: {
          totalOrganizationSources:
            requireCount(sourcesResult),

          officialOrganizationSources:
            requireCount(
              officialSourcesResult
            ),

          totalHistoryRecords:
            requireCount(historyResult),
        },

        activeResearchInProgress,

        canEdit: authorization.canEdit,

        editingEligibility,

        publicationReadiness,

        generatedAt:
          new Date().toISOString(),
      },
    };
  } catch {
    console.error(
      "[Admin Programs] Detail loading failed."
    );

    return failure(
      503,
      "Program details are temporarily unavailable."
    );
  }
}

/* =====================================================
   CREATE PROGRAM PAGE DATA
   ===================================================== */

export async function getAdminProgramCreationData(
  organizationId: string
): Promise<AdminProgramCreationResult> {
  try {
    const authorization =
      await authorizeProgramAccess();

    if (!authorization.authorized) {
      return authorization.error;
    }

    if (!authorization.canEdit) {
      return failure(
        403,
        "Program creation permission is required."
      );
    }

    if (!isValidProgramId(organizationId)) {
      return failure(
        400,
        "Invalid organization identifier."
      );
    }

    const supabase =
      createAdminClient();

    const [
      organizationResult,
      programCountResult,
      researchLockResult,
    ] = await Promise.all([
      supabase
        .from("digital_organizations")
        .select(ORGANIZATION_SELECT)
        .eq("id", organizationId)
        .maybeSingle(),

      supabase
        .from("digital_programs")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq(
          "organization_id",
          organizationId
        ),

      supabase
        .from("digital_research_locks")
        .select("organization_id")
        .eq(
          "organization_id",
          organizationId
        )
        .gt(
          "expires_at",
          new Date().toISOString()
        )
        .maybeSingle(),
    ]);

    if (
      organizationResult.error ||
      !hasCount(programCountResult) ||
      researchLockResult.error
    ) {
      return failure(
        503,
        "Program creation information could not be loaded."
      );
    }

    if (!organizationResult.data) {
      return failure(
        404,
        "The parent organization could not be found."
      );
    }

    const organization =
      organizationResult.data as unknown as
        ProgramOrganization;

    const activeResearchInProgress =
      researchLockResult.data !== null;

    const creationEligibility =
      getProgramCreationEligibility({
        canCreate: authorization.canEdit,

        organizationActivityStatus:
          organization.activity_status,

        activeResearchInProgress,
      });

    return {
      success: true,
      data: {
        organization,

        existingProgramCount:
          requireCount(programCountResult),

        activeResearchInProgress,

        canCreate: authorization.canEdit,

        creationEligibility,

        generatedAt:
          new Date().toISOString(),
      },
    };
  } catch {
    console.error(
      "[Admin Programs] Creation data loading failed."
    );

    return failure(
      503,
      "Program creation is temporarily unavailable."
    );
  }
}
