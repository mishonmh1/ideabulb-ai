
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

/* =====================================================
   IDEABULB â€” ADMINISTRATIVE REVIEW HISTORY
   ===================================================== */

const PAGE_SIZE = 25;

const MAX_SEARCH_LENGTH = 100;

const MAX_PAGE = 10000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* =====================================================
   HISTORY TYPES
   ===================================================== */

export type HistoryAction =
  | "approve"
  | "reject"
  | "correct"
  | "request_more_evidence"
  | "begin_review";

export type HistoryScope =
  | "finding"
  | "verification";

export type HistoryReviewerRole =
  | "super_admin"
  | "admin"
  | "reviewer";

export type HistoryFilters = {

  search?: string;

  action?: string;

  scope?: string;

  reviewerRole?: string;

  reviewerId?: string;

  organizationId?: string;

  verificationRunId?: string;

  dateFrom?: string;

  dateTo?: string;

  page?: number | string;

};

export type NormalizedHistoryFilters = {

  search: string;

  action: HistoryAction | "all";

  scope: HistoryScope | "all";

  reviewerRole: HistoryReviewerRole | "all";

  reviewerId: string | null;

  organizationId: string | null;

  verificationRunId: string | null;

  dateFrom: string | null;

  dateTo: string | null;

  page: number;

};

export type ReviewHistoryRecord = {

  id: string;

  organization_id: string;

  verification_run_id: string;

  finding_id: string | null;

  reviewed_by: string | null;

  reviewer_identity: string;

  reviewer_name: string;

  reviewer_role: HistoryReviewerRole;

  review_scope: HistoryScope;

  review_action: HistoryAction;

  field_name: string | null;

  previous_status: string;

  new_status: string;

  original_ai_value: string | null;

  previous_approved_value: string | null;

  new_approved_value: string | null;

  evidence_status: string | null;

  evidence_keys: string[];

  review_notes: string;

  previous_state: Record<string, unknown>;

  new_state: Record<string, unknown>;

  created_at: string;

};

export type HistoryOrganization = {

  id: string;

  name: string;

  website: string;

  verification_status: string;

  is_published: boolean;

};

export type HistoryRun = {

  id: string;

  organization_id: string;

  organization_name: string;

  website: string;

  processing_status: string;

  review_status: string;

  created_at: string;

  reviewed_at: string | null;

};

export type HistoryFinding = {

  id: string;

  verification_run_id: string;

  field_name: string;

  proposed_value: string;

  approved_value: string | null;

  evidence_status: string;

  review_status: string;

};

export type HistorySummaryRecord = Omit<
  ReviewHistoryRecord,
  "previous_state" | "new_state"
>;

export type HistoryEntry =
  HistorySummaryRecord & {

    organization: HistoryOrganization | null;

  };

export type HistoryStatistics = {

  totalDecisions: number;

  approvals: number;

  rejections: number;

  corrections: number;

  evidenceRequests: number;

  findingDecisions: number;

  verificationDecisions: number;

  finalApprovals: number;

  finalRejections: number;

};

export type HistoryPagination = {

  page: number;

  pageSize: number;

  totalRecords: number;

  totalPages: number;

  hasNextPage: boolean;

  hasPreviousPage: boolean;

};

export type AdminHistoryData = {

  statistics: HistoryStatistics;

  records: HistoryEntry[];

  filters: NormalizedHistoryFilters;

  pagination: HistoryPagination;

  generatedAt: string;

};

export type AdminHistoryDetailData = {

  record: ReviewHistoryRecord;

  organization: HistoryOrganization | null;

  verificationRun: HistoryRun | null;

  finding: HistoryFinding | null;

  generatedAt: string;

};

type HistoryError = {

  success: false;

  status: 400 | 401 | 403 | 404 | 503;

  error: string;

};

export type AdminHistoryResult =

  | {
      success: true;
      data: AdminHistoryData;
    }

  | HistoryError;

export type AdminHistoryDetailResult =

  | {
      success: true;
      data: AdminHistoryDetailData;
    }

  | HistoryError;

/* =====================================================
   DATABASE FIELD SELECTION
   ===================================================== */

const HISTORY_SUMMARY_FIELDS = [

  "id",
  "organization_id",
  "verification_run_id",
  "finding_id",
  "reviewed_by",
  "reviewer_identity",
  "reviewer_name",
  "reviewer_role",
  "review_scope",
  "review_action",
  "field_name",
  "previous_status",
  "new_status",
  "original_ai_value",
  "previous_approved_value",
  "new_approved_value",
  "evidence_status",
  "evidence_keys",
  "review_notes",
  "created_at",

].join(",");

const HISTORY_DETAIL_FIELDS =

  `${HISTORY_SUMMARY_FIELDS},previous_state,new_state`;

const ORGANIZATION_FIELDS =

  "id,name,website,verification_status,is_published";

const RUN_FIELDS = [

  "id",
  "organization_id",
  "organization_name",
  "website",
  "processing_status",
  "review_status",
  "created_at",
  "reviewed_at",

].join(",");

const FINDING_FIELDS = [

  "id",
  "verification_run_id",
  "field_name",
  "proposed_value",
  "approved_value",
  "evidence_status",
  "review_status",

].join(",");

/* =====================================================
   DISPLAY LABELS
   ===================================================== */

export const HISTORY_ACTION_LABELS:
  Record<HistoryAction, string> = {

    approve: "Approved",

    reject: "Rejected",

    correct: "Corrected",

    request_more_evidence: "Additional Evidence Requested",

    begin_review: "Review Started",

  };

export const HISTORY_SCOPE_LABELS:
  Record<HistoryScope, string> = {

    finding: "Individual Finding",

    verification: "Final Verification",

  };

export const HISTORY_ROLE_LABELS:
  Record<HistoryReviewerRole, string> = {

    super_admin: "Super Administrator",

    admin: "Administrator",

    reviewer: "Reviewer",

  };

/* =====================================================
   VALIDATE FILTERS
   ===================================================== */

function isUuid(value: unknown): value is string {

  return (

    typeof value === "string" &&

    UUID_PATTERN.test(value)

  );

}

function normalizeDate(value?: string): string | null {

  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {

    throw new Error("Invalid date filter.");

  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`
  );

  if (

    !Number.isFinite(parsed.getTime()) ||

    parsed.toISOString().slice(0, 10) !== value

  ) {

    throw new Error("Invalid date filter.");

  }

  return value;

}

function nextDate(value: string): string {

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  date.setUTCDate(
    date.getUTCDate() + 1
  );

  return date.toISOString();

}

function normalizeUuidFilter(
  value?: string
): string | null {

  if (!value || value === "all") {

    return null;

  }

  if (!isUuid(value)) {

    throw new Error("Invalid record identifier.");

  }

  return value;

}

function normalizeFilters(
  filters: HistoryFilters
): NormalizedHistoryFilters {

  const actions = [

    "all",
    "approve",
    "reject",
    "correct",
    "request_more_evidence",
    "begin_review",

  ];

  const scopes = [

    "all",
    "finding",
    "verification",

  ];

  const roles = [

    "all",
    "super_admin",
    "admin",
    "reviewer",

  ];

  const action = filters.action || "all";

  const scope = filters.scope || "all";

  const reviewerRole =
    filters.reviewerRole || "all";

  if (!actions.includes(action)) {

    throw new Error("Invalid review action.");

  }

  if (!scopes.includes(scope)) {

    throw new Error("Invalid review scope.");

  }

  if (!roles.includes(reviewerRole)) {

    throw new Error("Invalid reviewer role.");

  }

  const rawPage = Number(
    filters.page ?? 1
  );

  if (

    !Number.isInteger(rawPage) ||

    rawPage < 1 ||

    rawPage > MAX_PAGE

  ) {

    throw new Error("Invalid page number.");

  }

  const search = (filters.search || "")

    .trim()

    .slice(0, MAX_SEARCH_LENGTH)

    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")

    .replace(/\s+/g, " ")

    .trim();

  const dateFrom =
    normalizeDate(filters.dateFrom);

  const dateTo =
    normalizeDate(filters.dateTo);

  if (

    dateFrom &&

    dateTo &&

    dateFrom > dateTo

  ) {

    throw new Error(
      "The starting date cannot be after the ending date."
    );

  }

  return {

    search,

    action:
      action as HistoryAction | "all",

    scope:
      scope as HistoryScope | "all",

    reviewerRole:
      reviewerRole as HistoryReviewerRole | "all",

    reviewerId:
      normalizeUuidFilter(filters.reviewerId),

    organizationId:
      normalizeUuidFilter(filters.organizationId),

    verificationRunId:
      normalizeUuidFilter(filters.verificationRunId),

    dateFrom,

    dateTo,

    page: rawPage,

  };

}

/* =====================================================
   ADMINISTRATIVE HISTORY STATISTICS
   ===================================================== */

async function getHistoryStatistics(
  supabase: ReturnType<typeof createAdminClient>
): Promise<HistoryStatistics> {

  const [

    total,
    approvals,
    rejections,
    corrections,
    evidenceRequests,
    findingDecisions,
    verificationDecisions,
    finalApprovals,
    finalRejections,

  ] = await Promise.all([

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      }),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_action", "approve"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_action", "reject"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_action", "correct"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq(
        "review_action",
        "request_more_evidence"
      ),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_scope", "finding"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_scope", "verification"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_scope", "verification")
      .eq("review_action", "approve"),

    supabase
      .from("digital_review_history")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("review_scope", "verification")
      .eq("review_action", "reject"),

  ]);

  const results = [

    total,
    approvals,
    rejections,
    corrections,
    evidenceRequests,
    findingDecisions,
    verificationDecisions,
    finalApprovals,
    finalRejections,

  ];

  if (

    results.some(
      (result) =>
        result.error ||
        result.count === null
    )

  ) {

    throw new Error(
      "Administrative history statistics unavailable."
    );

  }

  return {

    totalDecisions: total.count ?? 0,

    approvals: approvals.count ?? 0,

    rejections: rejections.count ?? 0,

    corrections: corrections.count ?? 0,

    evidenceRequests:
      evidenceRequests.count ?? 0,

    findingDecisions:
      findingDecisions.count ?? 0,

    verificationDecisions:
      verificationDecisions.count ?? 0,

    finalApprovals:
      finalApprovals.count ?? 0,

    finalRejections:
      finalRejections.count ?? 0,

  };

}

/* =====================================================
   RETRIEVE ADMINISTRATIVE HISTORY
   ===================================================== */

export async function getAdminHistory(

  filters: HistoryFilters = {}

): Promise<AdminHistoryResult> {

  const authorization =
    await requireAdminPermission(
      "history.view"
    );

  if (!authorization.authorized) {

    return {

      success: false,

      status: authorization.status,

      error: authorization.reason,

    };

  }

  let normalized: NormalizedHistoryFilters;

  try {

    normalized = normalizeFilters(filters);

  } catch (error) {

    return {

      success: false,

      status: 400,

      error:
        error instanceof Error
          ? error.message
          : "Invalid history filters.",

    };

  }

  try {

    const supabase = createAdminClient();

    let query = supabase

      .from("digital_review_history")

      .select(HISTORY_SUMMARY_FIELDS, {
        count: "exact",
      });

    /* ===============================================
       APPLY FILTERS
       =============================================== */

    if (normalized.action !== "all") {

      query = query.eq(
        "review_action",
        normalized.action
      );

    }

    if (normalized.scope !== "all") {

      query = query.eq(
        "review_scope",
        normalized.scope
      );

    }

    if (normalized.reviewerRole !== "all") {

      query = query.eq(
        "reviewer_role",
        normalized.reviewerRole
      );

    }

    if (normalized.reviewerId) {

      query = query.eq(
        "reviewer_identity",
        normalized.reviewerId
      );

    }

    if (normalized.organizationId) {

      query = query.eq(
        "organization_id",
        normalized.organizationId
      );

    }

    if (normalized.verificationRunId) {

      query = query.eq(
        "verification_run_id",
        normalized.verificationRunId
      );

    }

    if (normalized.dateFrom) {

      query = query.gte(
        "created_at",
        `${normalized.dateFrom}T00:00:00.000Z`
      );

    }

    if (normalized.dateTo) {

      query = query.lt(
        "created_at",
        nextDate(normalized.dateTo)
      );

    }

    /* ===============================================
       SEARCH ORGANIZATIONS AND REVIEW RECORDS
       =============================================== */

    if (normalized.search) {

      const pattern =
        `%${normalized.search}%`;

      const organizationsResult =
        await supabase

          .from("digital_organizations")

          .select("id", {
            count: "exact",
          })

          .ilike("name", pattern)

          .limit(100);

      if (

        organizationsResult.error ||

        organizationsResult.count === null

      ) {

        throw new Error(
          "Organization history search unavailable."
        );

      }

      if (organizationsResult.count > 100) {

        return {

          success: false,

          status: 400,

          error:
            "Too many matching organizations. Please narrow your search.",

        };

      }

      const organizationIds =
        (organizationsResult.data ?? [])

          .map((organization) =>
            organization.id
          )

          .filter(isUuid);

      const searchConditions = [

        `reviewer_name.ilike.${pattern}`,

        `field_name.ilike.${pattern.replace(/ /g, "%")}`,

        `review_notes.ilike.${pattern}`,

        `original_ai_value.ilike.${pattern}`,

        `new_approved_value.ilike.${pattern}`,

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
       PAGINATION
       =============================================== */

    const from =
      (normalized.page - 1) * PAGE_SIZE;

    const to =
      from + PAGE_SIZE - 1;

    const [

      statistics,

      historyResult,

    ] = await Promise.all([

      getHistoryStatistics(supabase),

      query

        .order("created_at", {
          ascending: false,
        })

        .order("id", {
          ascending: false,
        })

        .range(from, to),

    ]);

    if (

      historyResult.error ||

      historyResult.count === null

    ) {

      throw new Error(
        "Administrative history records unavailable."
      );

    }

    const historyRecords =
      (historyResult.data ?? []) as unknown as HistorySummaryRecord[];

    /* ===============================================
       RETRIEVE ORGANIZATION INFORMATION
       =============================================== */

    const organizationIds = [

      ...new Set(

        historyRecords.map(
          (record) => record.organization_id
        )

      ),

    ];

    const organizationsMap =
      new Map<string, HistoryOrganization>();

    if (organizationIds.length > 0) {

      const organizationsResult =
        await supabase

          .from("digital_organizations")

          .select(ORGANIZATION_FIELDS)

          .in("id", organizationIds);

      if (organizationsResult.error) {

        throw new Error(
          "Associated organization information unavailable."
        );

      }

      const organizations =
        (organizationsResult.data ?? []) as unknown as HistoryOrganization[];

      for (const organization of organizations) {

        organizationsMap.set(
          organization.id,
          organization
        );

      }

    }

    const records: HistoryEntry[] =
      historyRecords.map((record) => ({

        ...record,

        organization:

          organizationsMap.get(
            record.organization_id
          ) ?? null,

      }));

    const totalRecords =
      historyResult.count;

    const totalPages = Math.max(

      1,

      Math.ceil(
        totalRecords / PAGE_SIZE
      )

    );

    return {

      success: true,

      data: {

        statistics,

        records,

        filters: normalized,

        pagination: {

          page: normalized.page,

          pageSize: PAGE_SIZE,

          totalRecords,

          totalPages,

          hasNextPage:
            normalized.page < totalPages,

          hasPreviousPage:
            normalized.page > 1,

        },

        generatedAt:
          new Date().toISOString(),

      },

    };

  } catch {

    console.error(
      "[IdeaBulb] Administrative history retrieval failed."
    );

    return {

      success: false,

      status: 503,

      error:
        "Administrative review history is temporarily unavailable.",

    };

  }

}

/* =====================================================
   RETRIEVE COMPLETE REVIEW DECISION
   ===================================================== */

export async function getAdminHistoryDetails(

  historyId: string

): Promise<AdminHistoryDetailResult> {

  const authorization =
    await requireAdminPermission(
      "history.view"
    );

  if (!authorization.authorized) {

    return {

      success: false,

      status: authorization.status,

      error: authorization.reason,

    };

  }

  if (!isUuid(historyId)) {

    return {

      success: false,

      status: 400,

      error:
        "Invalid administrative history identifier.",

    };

  }

  try {

    const supabase = createAdminClient();

    const historyResult =
      await supabase

        .from("digital_review_history")

        .select(HISTORY_DETAIL_FIELDS)

        .eq("id", historyId)

        .maybeSingle();

    if (historyResult.error) {

      throw new Error(
        "Review history record unavailable."
      );

    }

    if (!historyResult.data) {

      return {

        success: false,

        status: 404,

        error:
          "Administrative history record not found.",

      };

    }

    const record =
      historyResult.data as unknown as ReviewHistoryRecord;

    /* ===============================================
       RETRIEVE ASSOCIATED RECORDS
       =============================================== */

    const [

      organizationResult,

      verificationResult,

      findingResult,

    ] = await Promise.all([

      supabase

        .from("digital_organizations")

        .select(ORGANIZATION_FIELDS)

        .eq("id", record.organization_id)

        .maybeSingle(),

      supabase

        .from("digital_verification_runs")

        .select(RUN_FIELDS)

        .eq("id", record.verification_run_id)

        .eq(
          "organization_id",
          record.organization_id
        )

        .maybeSingle(),

      record.finding_id

        ? supabase

            .from("digital_verification_findings")

            .select(FINDING_FIELDS)

            .eq("id", record.finding_id)

            .eq(
              "verification_run_id",
              record.verification_run_id
            )

            .maybeSingle()

        : Promise.resolve({

            data: null,

            error: null,

          }),

    ]);

    if (

      organizationResult.error ||

      verificationResult.error ||

      findingResult.error

    ) {

      throw new Error(
        "Associated review information unavailable."
      );

    }

    return {

      success: true,

      data: {

        record,

        organization:
          organizationResult.data as unknown as HistoryOrganization | null,

        verificationRun:
          verificationResult.data as unknown as HistoryRun | null,

        finding:
          findingResult.data as unknown as HistoryFinding | null,

        generatedAt:
          new Date().toISOString(),

      },

    };

  } catch {

    console.error(
      "[IdeaBulb] Administrative history detail retrieval failed."
    );

    return {

      success: false,

      status: 503,

      error:
        "The administrative review record is temporarily unavailable.",

    };

  }

}
