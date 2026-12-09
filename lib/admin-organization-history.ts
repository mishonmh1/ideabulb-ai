
import "server-only";

import { requireAdminPermission } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";

/* =====================================================
   IDEABULB — ORGANIZATION CHANGE HISTORY
   ===================================================== */

export const ORGANIZATION_HISTORY_ACTIONS = {
  update_profile: "Profile Updated",
  update_classifications: "Classifications Updated",
  apply_approved_findings: "Approved Findings Applied",
  verify_profile: "Profile Verified",
  request_additional_review: "Additional Review Requested",
  publish: "Organization Published",
  unpublish: "Organization Unpublished",
  mark_inactive: "Organization Marked Inactive",
  reactivate: "Organization Reactivated",
} as const;

export type OrganizationHistoryAction =
  keyof typeof ORGANIZATION_HISTORY_ACTIONS;

export type OrganizationHistoryRole =
  | "super_admin"
  | "admin";

export type OrganizationHistoryRecord = {
  id: string;
  organization_id: string;
  organization_name: string;
  organization_website: string;

  administrator_identity: string;
  administrator_name: string;
  administrator_role: OrganizationHistoryRole;

  action: OrganizationHistoryAction;

  verification_run_id: string | null;

  approved_finding_ids: string[];
  supporting_source_ids: string[];
  changed_fields: string[];

  previous_state: Record<string, unknown>;
  new_state: Record<string, unknown>;

  change_reason: string;

  previous_publication_status: boolean;
  new_publication_status: boolean;

  previous_verification_status: string;
  new_verification_status: string;

  created_at: string;
};

/* =====================================================
   FILTERS
   ===================================================== */

export type OrganizationHistoryFilters = {
  search?: string;
  action?: string;
  role?: string;
  organizationId?: string;
  administratorId?: string;
  verificationRunId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: string | number;
};

export type NormalizedHistoryFilters = {
  search: string;
  action: OrganizationHistoryAction | "all";
  role: OrganizationHistoryRole | "all";
  organizationId: string;
  administratorId: string;
  verificationRunId: string;
  dateFrom: string;
  dateTo: string;
  page: number;
};

/* =====================================================
   STATISTICS
   ===================================================== */

export type OrganizationHistoryStatistics = {
  totalChanges: number;
  profileUpdates: number;
  classificationUpdates: number;
  findingsApplied: number;
  profilesVerified: number;
  additionalReviewRequests: number;
  publicationActions: number;
  unpublicationActions: number;
  inactiveActions: number;
  reactivationActions: number;
};

export type OrganizationHistoryPagination = {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type OrganizationHistoryData = {
  records: OrganizationHistoryRecord[];
  statistics: OrganizationHistoryStatistics;
  filters: NormalizedHistoryFilters;
  pagination: OrganizationHistoryPagination;
  generatedAt: string;
};

export type OrganizationHistoryDifference = {
  field: string;
  label: string;
  previousValue: unknown;
  newValue: unknown;
  previousValueExists: boolean;
  newValueExists: boolean;
  actuallyChanged: boolean;
};

export type OrganizationHistoryDetailData = {
  record: OrganizationHistoryRecord;

  differences: OrganizationHistoryDifference[];

  currentOrganization: {
    id: string;
    name: string;
    website: string;
    verification_status: string;
    is_published: boolean;
    activity_status: string;
    updated_at: string;
  } | null;

  generatedAt: string;
};

type HistoryError = {
  success: false;
  status: 400 | 401 | 403 | 404 | 503;
  error: string;
};

export type OrganizationHistoryResult =
  | {
      success: true;
      data: OrganizationHistoryData;
    }
  | HistoryError;

export type OrganizationHistoryDetailResult =
  | {
      success: true;
      data: OrganizationHistoryDetailData;
    }
  | HistoryError;

/* =====================================================
   CONFIGURATION
   ===================================================== */

const PAGE_SIZE = 25;
const MAX_PAGE = 10000;

const HISTORY_TABLE =
  "digital_organization_history";

const HISTORY_COLUMNS = `
  id,
  organization_id,
  organization_name,
  organization_website,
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
  created_at
`;

export const ORGANIZATION_HISTORY_ROLE_LABELS = {
  super_admin: "Super Administrator",
  admin: "Administrator",
};

const FIELD_LABELS: Record<string, string> = {
  name: "Organization Name",
  slug: "Directory Slug",
  website: "Official Website",
  domain: "Website Domain",
  description: "Organization Description",
  logo_url: "Logo URL",
  denomination: "Christian Tradition",
  organization_type: "Organization Type",
  ministry_interests: "Ministry Interests",
  online_experiences: "Online Experiences",
  keywords: "Discovery Keywords",
  affirmation_status: "LGBTQ+ Affirmation",
  affirmation_details: "Affirmation Details",
  activity_status: "Activity Status",
  verification_status: "Verification Status",
  is_published: "Publication Status",
  last_reviewed_at: "Last Reviewed",
  updated_at: "Last Updated",
};

/* =====================================================
   VALIDATION HELPERS
   ===================================================== */

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .slice(0, 100)
    .replace(/[^\p{L}\p{N}\s.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizePage(
  value: string | number | undefined
): number {
  const page = Number(value ?? 1);

  if (!Number.isSafeInteger(page) || page < 1) {
    return 1;
  }

  return Math.min(page, MAX_PAGE);
}

function isHistoryAction(
  value: string
): value is OrganizationHistoryAction {
  return Object.prototype.hasOwnProperty.call(
    ORGANIZATION_HISTORY_ACTIONS,
    value
  );
}

function normalizeFilters(
  filters: OrganizationHistoryFilters
): NormalizedHistoryFilters {
  const action = filters.action ?? "all";
  const role = filters.role ?? "all";

  return {
    search: normalizeSearch(
      filters.search ?? ""
    ),

    action: isHistoryAction(action)
      ? action
      : "all",

    role:
      role === "super_admin" || role === "admin"
        ? role
        : "all",

    organizationId:
      filters.organizationId?.trim() ?? "",

    administratorId:
      filters.administratorId?.trim() ?? "",

    verificationRunId:
      filters.verificationRunId?.trim() ?? "",

    dateFrom: filters.dateFrom?.trim() ?? "",

    dateTo: filters.dateTo?.trim() ?? "",

    page: normalizePage(filters.page),
  };
}

function validateFilters(
  filters: NormalizedHistoryFilters
): string | null {
  const identifiers = [
    filters.organizationId,
    filters.administratorId,
    filters.verificationRunId,
  ];

  if (
    identifiers.some(
      (value) => value !== "" && !isUuid(value)
    )
  ) {
    return "One or more history identifiers are invalid.";
  }

  if (
    filters.dateFrom &&
    !isValidDate(filters.dateFrom)
  ) {
    return "The starting date is invalid.";
  }

  if (
    filters.dateTo &&
    !isValidDate(filters.dateTo)
  ) {
    return "The ending date is invalid.";
  }

  if (
    filters.dateFrom &&
    filters.dateTo &&
    filters.dateFrom > filters.dateTo
  ) {
    return "The starting date cannot be after the ending date.";
  }

  return null;
}

function unavailable(): HistoryError {
  return {
    success: false,
    status: 503,
    error:
      "Organization change history is temporarily unavailable.",
  };
}

/* =====================================================
   AUTHORIZATION
   ===================================================== */

async function authorizeHistory() {
  const historyAuthorization =
    await requireAdminPermission("history.view");

  if (!historyAuthorization.authorized) {
    return historyAuthorization;
  }

  return requireAdminPermission(
    "organizations.view"
  );
}

/* =====================================================
   FIELD COMPARISON
   ===================================================== */

export function formatOrganizationHistoryField(
  field: string
): string {
  return FIELD_LABELS[field] ??
    field
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) =>
        letter.toUpperCase()
      );
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalValue);
  }

  if (
    typeof value === "object" &&
    value !== null
  ) {
    return Object.fromEntries(
      Object.entries(
        value as Record<string, unknown>
      )
        .sort(([first], [second]) =>
          first.localeCompare(second)
        )
        .map(([key, item]) => [
          key,
          canonicalValue(item),
        ])
    );
  }

  return value;
}

function sameValue(
  first: unknown,
  second: unknown
): boolean {
  return (
    JSON.stringify(canonicalValue(first)) ===
    JSON.stringify(canonicalValue(second))
  );
}

export function buildOrganizationHistoryDifferences(
  record: OrganizationHistoryRecord
): OrganizationHistoryDifference[] {
  const previous = record.previous_state;
  const next = record.new_state;

  const fields = Array.from(
    new Set([
      ...record.changed_fields,
      ...Object.keys(previous),
      ...Object.keys(next),
    ])
  );

  return fields
    .map((field) => {
      const previousValueExists =
        Object.prototype.hasOwnProperty.call(
          previous,
          field
        );

      const newValueExists =
        Object.prototype.hasOwnProperty.call(
          next,
          field
        );

      const previousValue = previousValueExists
        ? previous[field]
        : null;

      const newValue = newValueExists
        ? next[field]
        : null;

      const actuallyChanged =
        previousValueExists !== newValueExists ||
        !sameValue(previousValue, newValue);

      return {
        field,

        label:
          formatOrganizationHistoryField(field),

        previousValue,
        newValue,
        previousValueExists,
        newValueExists,
        actuallyChanged,
      };
    })
    .filter(
      (difference) =>
        difference.actuallyChanged ||
        record.changed_fields.includes(
          difference.field
        )
    );
}

/* =====================================================
   ORGANIZATION HISTORY DASHBOARD
   ===================================================== */

export async function getAdminOrganizationHistory(
  input: OrganizationHistoryFilters = {}
): Promise<OrganizationHistoryResult> {
  const authorization =
    await authorizeHistory();

  if (!authorization.authorized) {
    return {
      success: false,
      status: authorization.status,
      error:
        "You are not authorized to view organization history.",
    };
  }

  const filters = normalizeFilters(input);

  const validationError =
    validateFilters(filters);

  if (validationError) {
    return {
      success: false,
      status: 400,
      error: validationError,
    };
  }

  try {
    const supabase = createAdminClient();

    /* =============================================
       GLOBAL AUDIT STATISTICS
       ============================================= */

    const actions = [
      "update_profile",
      "update_classifications",
      "apply_approved_findings",
      "verify_profile",
      "request_additional_review",
      "publish",
      "unpublish",
      "mark_inactive",
      "reactivate",
    ] as const;

    const countRequests = [
      supabase
        .from(HISTORY_TABLE)
        .select("id", {
          count: "exact",
          head: true,
        }),

      ...actions.map((action) =>
        supabase
          .from(HISTORY_TABLE)
          .select("id", {
            count: "exact",
            head: true,
          })
          .eq("action", action)
      ),
    ];

    /* =============================================
       FILTERED HISTORY QUERY
       ============================================= */

    let query = supabase
      .from(HISTORY_TABLE)
      .select(HISTORY_COLUMNS, {
        count: "exact",
      });

    if (filters.search) {
      const term = `%${filters.search}%`;

      query = query.or(
        [
          `organization_name.ilike.${term}`,
          `organization_website.ilike.${term}`,
          `administrator_name.ilike.${term}`,
          `change_reason.ilike.${term}`,
        ].join(",")
      );
    }

    if (filters.action !== "all") {
      query = query.eq(
        "action",
        filters.action
      );
    }

    if (filters.role !== "all") {
      query = query.eq(
        "administrator_role",
        filters.role
      );
    }

    if (filters.organizationId) {
      query = query.eq(
        "organization_id",
        filters.organizationId
      );
    }

    if (filters.administratorId) {
      query = query.eq(
        "administrator_identity",
        filters.administratorId
      );
    }

    if (filters.verificationRunId) {
      query = query.eq(
        "verification_run_id",
        filters.verificationRunId
      );
    }

    if (filters.dateFrom) {
      query = query.gte(
        "created_at",
        `${filters.dateFrom}T00:00:00.000Z`
      );
    }

    if (filters.dateTo) {
      const endDate = new Date(
        `${filters.dateTo}T00:00:00.000Z`
      );

      endDate.setUTCDate(
        endDate.getUTCDate() + 1
      );

      query = query.lt(
        "created_at",
        endDate.toISOString()
      );
    }

    const start =
      (filters.page - 1) * PAGE_SIZE;

    const end =
      start + PAGE_SIZE - 1;

    const historyRequest = query
      .order("created_at", {
        ascending: false,
      })
      .order("id", {
        ascending: false,
      })
      .range(start, end);

    const [counts, historyResult] =
      await Promise.all([
        Promise.all(countRequests),
        historyRequest,
      ]);

    if (
      counts.some(
        (result) =>
          result.error ||
          result.count === null
      ) ||
      historyResult.error ||
      historyResult.count === null ||
      !historyResult.data
    ) {
      return unavailable();
    }

    const values = counts.map(
      (result) => result.count ?? 0
    );

    const statistics:
      OrganizationHistoryStatistics = {
        totalChanges: values[0],
        profileUpdates: values[1],
        classificationUpdates: values[2],
        findingsApplied: values[3],
        profilesVerified: values[4],
        additionalReviewRequests: values[5],
        publicationActions: values[6],
        unpublicationActions: values[7],
        inactiveActions: values[8],
        reactivationActions: values[9],
      };

    const totalRecords = historyResult.count;

    const totalPages = Math.max(
      1,
      Math.ceil(totalRecords / PAGE_SIZE)
    );

    const records =
      historyResult.data as unknown as
        OrganizationHistoryRecord[];

    return {
      success: true,

      data: {
        records,
        statistics,
        filters,

        pagination: {
          page: filters.page,
          pageSize: PAGE_SIZE,
          totalRecords,
          totalPages,

          hasNextPage:
            filters.page < totalPages &&
            filters.page < MAX_PAGE,

          hasPreviousPage:
            filters.page > 1,
        },

        generatedAt:
          new Date().toISOString(),
      },
    };
  } catch {
    return unavailable();
  }
}

/* =====================================================
   INDIVIDUAL ORGANIZATION CHANGE RECORD
   ===================================================== */

export async function getAdminOrganizationHistoryDetails(
  historyId: string
): Promise<OrganizationHistoryDetailResult> {
  const authorization =
    await authorizeHistory();

  if (!authorization.authorized) {
    return {
      success: false,
      status: authorization.status,
      error:
        "You are not authorized to view this organization change record.",
    };
  }

  if (!isUuid(historyId)) {
    return {
      success: false,
      status: 400,
      error:
        "Invalid organization history identifier.",
    };
  }

  try {
    const supabase = createAdminClient();

    const historyResult = await supabase
      .from(HISTORY_TABLE)
      .select(HISTORY_COLUMNS)
      .eq("id", historyId)
      .maybeSingle();

    if (historyResult.error) {
      return unavailable();
    }

    if (!historyResult.data) {
      return {
        success: false,
        status: 404,
        error:
          "Organization change record not found.",
      };
    }

    const record =
      historyResult.data as unknown as
        OrganizationHistoryRecord;

    const organizationResult = await supabase
      .from("digital_organizations")
      .select(`
        id,
        name,
        website,
        verification_status,
        is_published,
        activity_status,
        updated_at
      `)
      .eq("id", record.organization_id)
      .maybeSingle();

    if (organizationResult.error) {
      return unavailable();
    }

    const differences =
      buildOrganizationHistoryDifferences(
        record
      );

    return {
      success: true,

      data: {
        record,

        differences,

        currentOrganization:
          organizationResult.data,

        generatedAt:
          new Date().toISOString(),
      },
    };
  } catch {
    return unavailable();
  }
}
