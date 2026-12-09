
import Link from "next/link";

import {
  getAdminHistory,
  HISTORY_ACTION_LABELS,
  HISTORY_SCOPE_LABELS,
  HISTORY_ROLE_LABELS,
  type HistoryEntry,
  type NormalizedHistoryFilters,
} from "@/lib/admin-history";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Review History | IdeaBulb Administration",
  robots: {
    index: false,
    follow: false,
  },
};

/* =====================================================
   IDEABULB â€” ADMINISTRATIVE REVIEW HISTORY
   ===================================================== */

type PageProps = {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
};

function formatLabel(value: string | null) {
  if (!value) return "Not applicable";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Chicago",
  }).format(date);
}

function getParam(
  value: string | string[] | undefined
) {
  return typeof value === "string"
    ? value
    : undefined;
}

/* =====================================================
   PAGINATION LINKS
   ===================================================== */

function historyUrl(
  filters: NormalizedHistoryFilters,
  page: number
) {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.action !== "all") {
    params.set("action", filters.action);
  }

  if (filters.scope !== "all") {
    params.set("scope", filters.scope);
  }

  if (filters.reviewerRole !== "all") {
    params.set(
      "reviewerRole",
      filters.reviewerRole
    );
  }

  if (filters.reviewerId) {
    params.set(
      "reviewerId",
      filters.reviewerId
    );
  }

  if (filters.organizationId) {
    params.set(
      "organizationId",
      filters.organizationId
    );
  }

  if (filters.verificationRunId) {
    params.set(
      "verificationRunId",
      filters.verificationRunId
    );
  }

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  params.set("page", String(page));

  return `/admin/history?${params.toString()}`;
}

/* =====================================================
   STATISTIC CARD
   ===================================================== */

function StatisticCard({
  label,
  value,
  description,
  color = "text-[#14213D]",
}: {
  label: string;
  value: number;
  description: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#14213D]/10 bg-white p-5 shadow-sm">

      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className={`mt-3 text-3xl font-black ${color}`}>
        {value.toLocaleString()}
      </p>

      <p className="mt-2 text-xs leading-5 text-slate-500">
        {description}
      </p>

    </div>
  );
}

/* =====================================================
   REVIEW ACTION BADGE
   ===================================================== */

function ActionBadge({
  action,
}: {
  action: HistoryEntry["review_action"];
}) {
  const styles = {
    approve:
      "border-green-200 bg-green-50 text-green-800",

    reject:
      "border-red-200 bg-red-50 text-red-800",

    correct:
      "border-amber-200 bg-amber-50 text-amber-900",

    request_more_evidence:
      "border-blue-200 bg-blue-50 text-blue-800",

    begin_review:
      "border-slate-200 bg-slate-50 text-slate-700",
  };

  return (
    <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${styles[action]}`}>
      {HISTORY_ACTION_LABELS[action]}
    </span>
  );
}

/* =====================================================
   INDIVIDUAL HISTORY CARD
   ===================================================== */

function HistoryCard({
  record,
}: {
  record: HistoryEntry;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-[#14213D]/10 bg-white shadow-sm">

      {/* CARD HEADER */}

      <div className="border-b border-[#14213D]/10 p-6">

        <div className="flex flex-wrap items-start justify-between gap-4">

          <div className="min-w-0">

            <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
              {HISTORY_SCOPE_LABELS[record.review_scope]}
            </p>

            <h2 className="mt-2 break-words text-xl font-black text-[#14213D]">

              {record.organization?.name ??
                "Organization record"}

            </h2>

            {record.field_name && (

              <p className="mt-1 text-sm font-medium text-slate-600">
                {formatLabel(record.field_name)}
              </p>

            )}

          </div>

          <ActionBadge
            action={record.review_action}
          />

        </div>

        <p className="mt-3 text-xs text-slate-500">
          {formatDate(record.created_at)} CT
        </p>

      </div>

      <div className="space-y-5 p-6">

        {/* STATUS TRANSITION */}

        <div className="grid gap-3 sm:grid-cols-2">

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">

            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Previous Status
            </p>

            <p className="mt-2 font-bold text-[#14213D]">
              {formatLabel(record.previous_status)}
            </p>

          </div>

          <div className="rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              New Status
            </p>

            <p className="mt-2 font-bold text-[#14213D]">
              {formatLabel(record.new_status)}
            </p>

          </div>

        </div>

        {/* ORIGINAL AND APPROVED VALUES */}

        {record.review_scope === "finding" && (

          <div className="grid gap-3 sm:grid-cols-2">

            <div className="min-w-0 rounded-xl border border-slate-200 p-4">

              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Original AI Value
              </p>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#14213D]">

                {record.original_ai_value ??
                  "No value recorded"}

              </p>

            </div>

            <div className="min-w-0 rounded-xl border border-slate-200 p-4">

              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Human Approved Value
              </p>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#14213D]">

                {record.new_approved_value ??
                  "No approved value"}

              </p>

            </div>

          </div>

        )}

        {/* REVIEW JUSTIFICATION */}

        <div className="rounded-xl bg-[#F8F5ED] p-4">

          <p className="text-xs font-bold uppercase tracking-wide text-[#14213D]/60">
            Administrative Justification
          </p>

          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-[#14213D]">

            {record.review_notes.length > 400
              ? `${record.review_notes.slice(0, 400)}...`
              : record.review_notes}

          </p>

        </div>

        {/* REVIEWER INFORMATION */}

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Recorded By
            </p>

            <p className="mt-1 break-words text-sm font-bold text-[#14213D]">
              {record.reviewer_name}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {HISTORY_ROLE_LABELS[record.reviewer_role]}
            </p>

          </div>

          {record.review_scope === "finding" && (

            <div>

              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Supporting Evidence
              </p>

              <p className="mt-1 text-sm font-bold text-[#14213D]">

                {record.evidence_keys.length}{" "}
                evidence reference(s)

              </p>

            </div>

          )}

        </div>

      </div>

      {/* CARD FOOTER */}

      <div className="flex flex-wrap gap-3 border-t border-[#14213D]/10 bg-slate-50 p-5">

        <details className="w-full rounded-lg border border-slate-200 bg-white p-3">

          <summary className="cursor-pointer text-sm font-semibold text-[#14213D]">
            View Complete Review Notes
          </summary>

          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
            {record.review_notes}
          </p>

          <p className="mt-4 break-all text-xs text-slate-500">
            History ID: {record.id}
          </p>

        </details>

        <Link
          href={`/admin/verification/${record.verification_run_id}`}
          className="rounded-lg border border-[#14213D] bg-white px-4 py-2.5 text-sm font-bold text-[#14213D] transition hover:bg-[#F8F5ED]"
        >
          View Verification Record
        </Link>

        <Link
          href={`/admin/history/${record.id}`}
          className="rounded-lg bg-[#14213D] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#243451]"
        >
          View Complete Decision
        </Link>

        <span className="self-center text-xs text-slate-500">
          Protected history record
        </span>

      </div>

    </article>
  );
}

/* =====================================================
   MAIN HISTORY PAGE
   ===================================================== */

export default async function AdminHistoryPage({
  searchParams,
}: PageProps) {

  const params = await searchParams;

  const result = await getAdminHistory({

    search: getParam(params.search),

    action: getParam(params.action),

    scope: getParam(params.scope),

    reviewerRole: getParam(params.reviewerRole),

    reviewerId: getParam(params.reviewerId),

    organizationId: getParam(params.organizationId),

    verificationRunId:
      getParam(params.verificationRunId),

    dateFrom: getParam(params.dateFrom),

    dateTo: getParam(params.dateTo),

    page: getParam(params.page),

  });

  /* ===================================================
     ERROR AND ACCESS RESTRICTIONS
     =================================================== */

  if (!result.success) {

    return (

      <main className="min-h-screen bg-[#F8F5ED] p-6 text-[#14213D]">

        <div className="mx-auto max-w-4xl rounded-2xl border border-[#14213D]/10 bg-white p-8">

          <h1 className="text-2xl font-black">
            Administrative History Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">

            <Link
              href="/admin/history"
              className="rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
            >
              Reset History Filters
            </Link>

            <Link
              href="/admin"
              className="rounded-lg border border-[#14213D] px-5 py-3 text-sm font-bold"
            >
              Return to Dashboard
            </Link>

          </div>

        </div>

      </main>

    );

  }

  const {
    statistics,
    records,
    filters,
    pagination,
    generatedAt,
  } = result.data;

  const inputClass =
    "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-[#14213D] focus:border-[#DCAA25] focus:outline-none";

  const labelClass =
    "block text-xs font-bold uppercase tracking-wide text-slate-600";

  return (

    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-6 lg:px-10">

      <div className="mx-auto max-w-7xl">

        {/* PAGE HEADER */}

        <header className="rounded-3xl bg-[#14213D] p-7 text-white shadow-sm lg:p-10">

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            Administrative Review History
          </h1>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">

            Monitor administrative decisions, human
            corrections, verification approvals and
            requests for additional evidence.

            Every recorded decision supports
            transparency, accountability and
            responsible AI oversight.

          </p>

          <div className="mt-7 flex flex-wrap gap-3">

            <Link
              href="/admin"
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
            >
              Administrative Dashboard
            </Link>

            <Link
              href="/admin/verification"
              className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Verification Center
            </Link>

            <Link
              href="/admin/research"
              className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Research Queue
            </Link>

          </div>

        </header>

        {/* GLOBAL STATISTICS */}

        <section className="mt-8">

          <h2 className="text-xl font-black">
            Administrative Overview
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            All-time administrative activity across
            the digital organization directory.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">

            <StatisticCard
              label="Total Decisions"
              value={statistics.totalDecisions}
              description="All recorded administrative actions."
            />

            <StatisticCard
              label="Approvals"
              value={statistics.approvals}
              description="Finding and verification approvals."
              color="text-green-700"
            />

            <StatisticCard
              label="Rejections"
              value={statistics.rejections}
              description="Finding and verification rejections."
              color="text-red-700"
            />

            <StatisticCard
              label="Corrections"
              value={statistics.corrections}
              description="Human corrections to AI findings."
              color="text-amber-700"
            />

            <StatisticCard
              label="Evidence Requests"
              value={statistics.evidenceRequests}
              description="Requests for further supporting research."
            />

            <StatisticCard
              label="Verification Decisions"
              value={statistics.verificationDecisions}
              description="Recorded verification-level actions."
            />

            <StatisticCard
              label="Finding Decisions"
              value={statistics.findingDecisions}
              description="Individual research finding decisions."
            />

            <StatisticCard
              label="Final Approvals"
              value={statistics.finalApprovals}
              description="Approved verification records."
              color="text-green-700"
            />

            <StatisticCard
              label="Final Rejections"
              value={statistics.finalRejections}
              description="Rejected verification records."
              color="text-red-700"
            />

          </div>

        </section>

        {/* SEARCH AND FILTERS */}

        <section className="mt-8 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-black">
            Search and Filter History
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Locate specific organizations, reviewers,
            findings or administrative decisions.
          </p>

          <form
            action="/admin/history"
            method="get"
            className="mt-6 space-y-5"
          >

            {filters.organizationId && (
              <input
                type="hidden"
                name="organizationId"
                value={filters.organizationId}
              />
            )}

            {filters.verificationRunId && (
              <input
                type="hidden"
                name="verificationRunId"
                value={filters.verificationRunId}
              />
            )}

            {filters.reviewerId && (
              <input
                type="hidden"
                name="reviewerId"
                value={filters.reviewerId}
              />
            )}

            <div>

              <label
                htmlFor="history-search"
                className={labelClass}
              >
                Search History
              </label>

              <input
                id="history-search"
                name="search"
                type="search"
                defaultValue={filters.search}
                maxLength={100}
                placeholder="Search organizations, reviewers, findings or review notes..."
                className={inputClass}
              />

            </div>

            <div className="grid gap-4 md:grid-cols-3">

              <div>

                <label
                  htmlFor="history-action"
                  className={labelClass}
                >
                  Review Action
                </label>

                <select
                  id="history-action"
                  name="action"
                  defaultValue={filters.action}
                  className={inputClass}
                >

                  <option value="all">
                    All Actions
                  </option>

                  {Object.entries(
                    HISTORY_ACTION_LABELS
                  ).map(([value, label]) => (

                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>

                  ))}

                </select>

              </div>

              <div>

                <label
                  htmlFor="history-scope"
                  className={labelClass}
                >
                  Review Scope
                </label>

                <select
                  id="history-scope"
                  name="scope"
                  defaultValue={filters.scope}
                  className={inputClass}
                >

                  <option value="all">
                    All Review Scopes
                  </option>

                  {Object.entries(
                    HISTORY_SCOPE_LABELS
                  ).map(([value, label]) => (

                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>

                  ))}

                </select>

              </div>

              <div>

                <label
                  htmlFor="history-role"
                  className={labelClass}
                >
                  Reviewer Role
                </label>

                <select
                  id="history-role"
                  name="reviewerRole"
                  defaultValue={filters.reviewerRole}
                  className={inputClass}
                >

                  <option value="all">
                    All Reviewer Roles
                  </option>

                  {Object.entries(
                    HISTORY_ROLE_LABELS
                  ).map(([value, label]) => (

                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>

                  ))}

                </select>

              </div>

            </div>

            <div className="grid gap-4 sm:grid-cols-2">

              <div>

                <label
                  htmlFor="history-date-from"
                  className={labelClass}
                >
                  From Date (UTC)
                </label>

                <input
                  id="history-date-from"
                  name="dateFrom"
                  type="date"
                  defaultValue={filters.dateFrom ?? ""}
                  className={inputClass}
                />

              </div>

              <div>

                <label
                  htmlFor="history-date-to"
                  className={labelClass}
                >
                  To Date (UTC)
                </label>

                <input
                  id="history-date-to"
                  name="dateTo"
                  type="date"
                  defaultValue={filters.dateTo ?? ""}
                  className={inputClass}
                />

              </div>

            </div>

            {(filters.organizationId ||
              filters.verificationRunId ||
              filters.reviewerId) && (

              <p className="rounded-lg bg-[#F8F5ED] p-3 text-xs text-slate-600">
                An additional record-specific filter
                is active. Select Clear Filters to remove it.
              </p>

            )}

            <div className="flex flex-wrap gap-3">

              <button
                type="submit"
                className="rounded-lg bg-[#14213D] px-6 py-3 text-sm font-bold text-white hover:bg-[#243451]"
              >
                Apply Filters
              </button>

              <Link
                href="/admin/history"
                className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-bold text-[#14213D] hover:bg-slate-50"
              >
                Clear Filters
              </Link>

            </div>

          </form>

        </section>

        {/* HISTORY RESULTS */}

        <section className="mt-10">

          <div className="flex flex-wrap items-end justify-between gap-4">

            <div>

              <h2 className="text-2xl font-black">
                Recorded Decisions
              </h2>

              <p className="mt-2 text-sm text-slate-600">

                {pagination.totalRecords.toLocaleString()}{" "}
                matching history record(s)

              </p>

            </div>

            <p className="text-xs text-slate-500">

              Page {pagination.page} of{" "}
              {pagination.totalPages}

            </p>

          </div>

          {records.length === 0 ? (

            <div className="mt-6 rounded-2xl border border-dashed border-[#14213D]/20 bg-white p-10 text-center">

              <h3 className="text-lg font-black">
                No Matching Review Records
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-600">

                No administrative decisions match
                your current filters. Try another
                search or clear your filters.

              </p>

              <Link
                href="/admin/history"
                className="mt-5 inline-block rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
              >
                Clear Filters
              </Link>

            </div>

          ) : (

            <div className="mt-6 grid gap-6 xl:grid-cols-2">

              {records.map((record) => (

                <HistoryCard
                  key={record.id}
                  record={record}
                />

              ))}

            </div>

          )}

          {/* PAGINATION */}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#14213D]/10 bg-white p-5">

            {pagination.hasPreviousPage ? (

              <Link
                href={historyUrl(
                  filters,
                  pagination.page - 1
                )}
                className="rounded-lg border border-[#14213D] px-4 py-2.5 text-sm font-bold hover:bg-[#F8F5ED]"
              >
                Previous Page
              </Link>

            ) : (

              <span className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-400">
                Previous Page
              </span>

            )}

            <p className="text-sm font-semibold">

              Page {pagination.page} of{" "}
              {pagination.totalPages}

            </p>

            {pagination.hasNextPage ? (

              <Link
                href={historyUrl(
                  filters,
                  pagination.page + 1
                )}
                className="rounded-lg bg-[#14213D] px-4 py-2.5 text-sm font-bold text-white"
              >
                Next Page
              </Link>

            ) : (

              <span className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-400">
                Next Page
              </span>

            )}

          </div>

        </section>

        {/* AUDIT PROTECTION */}

        <section className="mt-10 rounded-2xl bg-[#14213D] p-7 text-white">

          <h2 className="text-xl font-black text-[#DCAA25]">
            Protected Administrative History
          </h2>

          <p className="mt-3 text-sm leading-7 text-white/80">

            Administrative review history preserves
            the original AI findings, human decisions,
            reviewer identities, supporting evidence
            references and review justifications.

            Recorded decisions cannot be edited or
            deleted through this administrative interface.

          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">

            {[
              "Read-only audit records",
              "Role-based administrative access",
              "Human accountability preserved",
            ].map((item) => (

              <div
                key={item}
                className="rounded-xl border border-white/15 bg-white/5 p-4 text-sm font-semibold"
              >
                {item}
              </div>

            ))}

          </div>

          <p className="mt-6 text-xs text-white/50">
            History retrieved: {formatDate(generatedAt)} CT
          </p>

        </section>

      </div>

    </main>

  );

}
