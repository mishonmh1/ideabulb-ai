
import Link from "next/link";

import {
  getAdminOrganizationHistory,
  formatOrganizationHistoryField,
  ORGANIZATION_HISTORY_ACTIONS,
  ORGANIZATION_HISTORY_ROLE_LABELS,
  type OrganizationHistoryRecord,
  type NormalizedHistoryFilters,
} from "@/lib/admin-organization-history";

/* =====================================================
   IDEABULB — ORGANIZATION CHANGE HISTORY DASHBOARD
   ===================================================== */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organization Change History | IdeaBulb Admin",
  robots: {
    index: false,
    follow: false,
  },
};

const BASE_PATH = "/admin/organizations/history";

type PageProps = {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
};

/* =====================================================
   DISPLAY HELPERS
   ===================================================== */

function firstValue(
  value: string | string[] | undefined
): string {
  return Array.isArray(value)
    ? value[0] ?? ""
    : value ?? "";
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Chicago",
  }).format(date) + " CT";
}

function formatStatus(value: string): string {
  const labels: Record<string, string> = {
    pending: "Pending Research",
    researched: "Researched",
    verified: "Verified",
    needs_review: "Needs Review",
  };

  return labels[value] ?? value;
}

function buildHistoryUrl(
  filters: NormalizedHistoryFilters,
  page: number
): string {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.action !== "all") {
    params.set("action", filters.action);
  }

  if (filters.role !== "all") {
    params.set("role", filters.role);
  }

  if (filters.organizationId) {
    params.set(
      "organizationId",
      filters.organizationId
    );
  }

  if (filters.administratorId) {
    params.set(
      "administratorId",
      filters.administratorId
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

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();

  return query
    ? `${BASE_PATH}?${query}`
    : BASE_PATH;
}

/* =====================================================
   SHARED STYLES
   ===================================================== */

const INPUT_STYLE =
  "mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-[#14213D] outline-none focus:border-[#DCAA25] focus:ring-2 focus:ring-[#DCAA25]/20";

const LABEL_STYLE =
  "block text-xs font-black uppercase tracking-wide text-slate-600";

const BUTTON_STYLE =
  "inline-flex items-center justify-center rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#243451]";

const SECONDARY_BUTTON_STYLE =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#F8F5ED]";

/* =====================================================
   STATISTIC CARD
   ===================================================== */

function StatisticCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) {
  return (
    <article className="rounded-xl border border-[#14213D]/10 bg-white p-5 shadow-sm">

      <p className="text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-black text-[#14213D]">
        {value.toLocaleString()}
      </p>

      <div className="mt-3 h-1 w-9 rounded-full bg-[#DCAA25]" />

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>

    </article>
  );
}

/* =====================================================
   ACTION BADGE
   ===================================================== */

function ActionBadge({
  action,
}: {
  action: OrganizationHistoryRecord["action"];
}) {
  let style =
    "border-slate-200 bg-slate-50 text-slate-700";

  if (
    action === "publish" ||
    action === "verify_profile" ||
    action === "apply_approved_findings" ||
    action === "reactivate"
  ) {
    style =
      "border-green-200 bg-green-50 text-green-800";
  }

  if (
    action === "unpublish" ||
    action === "mark_inactive"
  ) {
    style =
      "border-red-200 bg-red-50 text-red-800";
  }

  if (action === "request_additional_review") {
    style =
      "border-amber-200 bg-amber-50 text-amber-900";
  }

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${style}`}
    >
      {ORGANIZATION_HISTORY_ACTIONS[action] ??
        action}
    </span>
  );
}

/* =====================================================
   STATUS COMPARISON
   ===================================================== */

function StatusComparison({
  label,
  previous,
  current,
}: {
  label: string;
  previous: string;
  current: string;
}) {
  const changed = previous !== current;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">

      <p className="text-xs font-bold text-slate-500">
        {label}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">

        <span className="text-slate-600">
          {previous}
        </span>

        <span
          aria-hidden="true"
          className="font-bold text-[#DCAA25]"
        >
          →
        </span>

        <span
          className={
            changed
              ? "font-black text-[#14213D]"
              : "font-medium text-slate-600"
          }
        >
          {current}
        </span>

      </div>

      <p className="mt-2 text-xs text-slate-500">
        {changed
          ? "Status changed"
          : "Status preserved"}
      </p>

    </div>
  );
}

/* =====================================================
   INDIVIDUAL HISTORY RECORD CARD
   ===================================================== */

function HistoryRecordCard({
  record,
}: {
  record: OrganizationHistoryRecord;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-[#14213D]/10 bg-white shadow-sm">

      {/* RECORD HEADER */}

      <header className="border-b border-slate-200 p-5 sm:p-6">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <ActionBadge action={record.action} />

          <time
            dateTime={record.created_at}
            className="text-xs font-medium text-slate-500"
          >
            {formatDate(record.created_at)}
          </time>

        </div>

        <h2 className="mt-4 break-words text-xl font-black text-[#14213D]">
          {record.organization_name}
        </h2>

        <p className="mt-2 break-all text-sm text-slate-500">
          {record.organization_website}
        </p>

      </header>

      <div className="space-y-5 p-5 sm:p-6">

        {/* ADMINISTRATOR INFORMATION */}

        <div className="grid gap-3 sm:grid-cols-2">

          <div className="rounded-lg bg-[#F8F5ED] p-4">

            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              Changed By
            </p>

            <p className="mt-2 break-words text-sm font-black">
              {record.administrator_name}
            </p>

            <p className="mt-1 text-xs text-slate-600">
              {
                ORGANIZATION_HISTORY_ROLE_LABELS[
                  record.administrator_role
                ] ?? record.administrator_role
              }
            </p>

          </div>

          <div className="rounded-lg bg-[#F8F5ED] p-4">

            <p className="text-xs font-black uppercase tracking-wide text-slate-500">
              Change Summary
            </p>

            <p className="mt-2 text-sm font-black">
              {record.changed_fields.length} field(s) recorded
            </p>

            <p className="mt-1 text-xs text-slate-600">
              {record.approved_finding_ids.length} approved findings
              {" · "}
              {record.supporting_source_ids.length} supporting sources
            </p>

          </div>

        </div>

        {/* ADMINISTRATIVE REASON */}

        <section>

          <h3 className="text-xs font-black uppercase tracking-wide text-slate-500">
            Administrative Reason
          </h3>

          <p className="mt-3 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
            {record.change_reason}
          </p>

        </section>

        {/* CHANGED FIELDS */}

        <section>

          <h3 className="text-xs font-black uppercase tracking-wide text-slate-500">
            Recorded Fields
          </h3>

          <div className="mt-3 flex flex-wrap gap-2">

            {record.changed_fields
              .slice(0, 10)
              .map((field) => (

                <span
                  key={field}
                  className="rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] px-3 py-2 text-xs font-bold"
                >
                  {formatOrganizationHistoryField(field)}
                </span>

              ))}

            {record.changed_fields.length > 10 && (

              <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                +{record.changed_fields.length - 10} more
              </span>

            )}

          </div>

        </section>

        {/* STATUS COMPARISONS */}

        <div className="grid gap-3 sm:grid-cols-2">

          <StatusComparison
            label="Verification Status"
            previous={formatStatus(
              record.previous_verification_status
            )}
            current={formatStatus(
              record.new_verification_status
            )}
          />

          <StatusComparison
            label="Publication Status"
            previous={
              record.previous_publication_status
                ? "Published"
                : "Unpublished"
            }
            current={
              record.new_publication_status
                ? "Published"
                : "Unpublished"
            }
          />

        </div>

        {/* RECORD LINKS */}

        <footer className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">

          <Link
            href={`${BASE_PATH}/${record.id}`}
            className={BUTTON_STYLE}
          >
            View Change Details
          </Link>

          <Link
            href={`/admin/organizations/${record.organization_id}`}
            className={SECONDARY_BUTTON_STYLE}
          >
            View Organization
          </Link>

          {record.verification_run_id && (

            <Link
              href={`/admin/verification/${record.verification_run_id}`}
              className={SECONDARY_BUTTON_STYLE}
            >
              Verification Record
            </Link>

          )}

        </footer>

      </div>

    </article>
  );
}

/* =====================================================
   HISTORY FILTERS
   ===================================================== */

function HistoryFilters({
  filters,
}: {
  filters: NormalizedHistoryFilters;
}) {
  return (
    <section className="rounded-2xl border border-[#14213D]/10 bg-white p-5 shadow-sm sm:p-7">

      <h2 className="text-xl font-black">
        Search & Filter History
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        Locate administrative changes by organization,
        administrator, action, reason or date.
      </p>

      <form
        method="GET"
        action={BASE_PATH}
        className="mt-6 space-y-5"
      >

        {/* SEARCH */}

        <div>

          <label
            htmlFor="history-search"
            className={LABEL_STYLE}
          >
            Search History
          </label>

          <input
            id="history-search"
            name="search"
            type="search"
            maxLength={100}
            defaultValue={filters.search}
            placeholder="Organization, administrator, website or change reason..."
            className={INPUT_STYLE}
          />

        </div>

        {/* ACTION AND ROLE */}

        <div className="grid gap-4 md:grid-cols-2">

          <div>

            <label
              htmlFor="history-action"
              className={LABEL_STYLE}
            >
              Administrative Action
            </label>

            <select
              id="history-action"
              name="action"
              defaultValue={filters.action}
              className={INPUT_STYLE}
            >

              <option value="all">
                All Actions
              </option>

              {Object.entries(
                ORGANIZATION_HISTORY_ACTIONS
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
              className={LABEL_STYLE}
            >
              Administrator Role
            </label>

            <select
              id="history-role"
              name="role"
              defaultValue={filters.role}
              className={INPUT_STYLE}
            >

              <option value="all">
                All Administrator Roles
              </option>

              <option value="super_admin">
                Super Administrator
              </option>

              <option value="admin">
                Administrator
              </option>

            </select>

          </div>

        </div>

        {/* DATE RANGE */}

        <div className="grid gap-4 md:grid-cols-2">

          <div>

            <label
              htmlFor="history-date-from"
              className={LABEL_STYLE}
            >
              Starting Date
            </label>

            <input
              id="history-date-from"
              type="date"
              name="dateFrom"
              defaultValue={filters.dateFrom}
              className={INPUT_STYLE}
            />

          </div>

          <div>

            <label
              htmlFor="history-date-to"
              className={LABEL_STYLE}
            >
              Ending Date
            </label>

            <input
              id="history-date-to"
              type="date"
              name="dateTo"
              defaultValue={filters.dateTo}
              className={INPUT_STYLE}
            />

          </div>

        </div>

        <p className="text-xs leading-5 text-slate-500">
          Date filters use UTC. Record timestamps are
          displayed in Central Time.
        </p>

        {/* ADVANCED FILTERS */}

        <details
          open={Boolean(
            filters.organizationId ||
            filters.administratorId ||
            filters.verificationRunId
          )}
          className="rounded-xl border border-slate-200 bg-[#F8F5ED] p-4"
        >

          <summary className="cursor-pointer text-sm font-black">
            Advanced Record Filters
          </summary>

          <div className="mt-5 grid gap-4">

            <div>

              <label
                htmlFor="history-organization-id"
                className={LABEL_STYLE}
              >
                Organization ID
              </label>

              <input
                id="history-organization-id"
                name="organizationId"
                type="text"
                maxLength={36}
                defaultValue={filters.organizationId}
                placeholder="Organization UUID"
                className={INPUT_STYLE}
              />

            </div>

            <div>

              <label
                htmlFor="history-admin-id"
                className={LABEL_STYLE}
              >
                Administrator ID
              </label>

              <input
                id="history-admin-id"
                name="administratorId"
                type="text"
                maxLength={36}
                defaultValue={filters.administratorId}
                placeholder="Administrator UUID"
                className={INPUT_STYLE}
              />

            </div>

            <div>

              <label
                htmlFor="history-verification-id"
                className={LABEL_STYLE}
              >
                Verification Run ID
              </label>

              <input
                id="history-verification-id"
                name="verificationRunId"
                type="text"
                maxLength={36}
                defaultValue={filters.verificationRunId}
                placeholder="Verification run UUID"
                className={INPUT_STYLE}
              />

            </div>

          </div>

        </details>

        {/* FILTER ACTIONS */}

        <div className="flex flex-wrap gap-3">

          <button
            type="submit"
            className={BUTTON_STYLE}
          >
            Apply Filters
          </button>

          <Link
            href={BASE_PATH}
            className={SECONDARY_BUTTON_STYLE}
          >
            Clear Filters
          </Link>

        </div>

      </form>

    </section>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */

export default async function OrganizationHistoryPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const result =
    await getAdminOrganizationHistory({
      search: firstValue(params.search),
      action: firstValue(params.action),
      role: firstValue(params.role),

      organizationId:
        firstValue(params.organizationId),

      administratorId:
        firstValue(params.administratorId),

      verificationRunId:
        firstValue(params.verificationRunId),

      dateFrom:
        firstValue(params.dateFrom),

      dateTo:
        firstValue(params.dateTo),

      page: firstValue(params.page),
    });

  /* ===============================================
     ERROR AND AUTHORIZATION STATE
     =============================================== */

  if (!result.success) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-5 text-[#14213D] lg:p-8">

        <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

          <p className="text-xs font-black uppercase tracking-widest text-slate-500">
            IdeaBulb Administration
          </p>

          <h1 className="mt-3 text-2xl font-black">
            Organization History Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">

            {result.status === 401 && (

              <Link
                href="/sign-in"
                className={BUTTON_STYLE}
              >
                Sign In
              </Link>

            )}

            <Link
              href="/admin"
              className={SECONDARY_BUTTON_STYLE}
            >
              Administrative Dashboard
            </Link>

            <Link
              href={BASE_PATH}
              className={SECONDARY_BUTTON_STYLE}
            >
              Reset History View
            </Link>

          </div>

        </section>

      </main>
    );
  }

  const {
    records,
    statistics,
    filters,
    pagination,
    generatedAt,
  } = result.data;

  const metrics = [
    {
      label: "Total Changes",
      value: statistics.totalChanges,
      description:
        "All recorded organization audit actions.",
    },
    {
      label: "Profile Updates",
      value: statistics.profileUpdates,
      description:
        "Administrative profile modifications.",
    },
    {
      label: "Classification Updates",
      value: statistics.classificationUpdates,
      description:
        "Directory classification changes.",
    },
    {
      label: "Findings Applied",
      value: statistics.findingsApplied,
      description:
        "Approved verification findings transferred.",
    },
    {
      label: "Profiles Verified",
      value: statistics.profilesVerified,
      description:
        "Separate profile verification actions.",
    },
    {
      label: "Additional Review",
      value: statistics.additionalReviewRequests,
      description:
        "Requests for further administrative review.",
    },
    {
      label: "Published",
      value: statistics.publicationActions,
      description:
        "Recorded publication decisions.",
    },
    {
      label: "Unpublished",
      value: statistics.unpublicationActions,
      description:
        "Recorded removal from public visibility.",
    },
    {
      label: "Marked Inactive",
      value: statistics.inactiveActions,
      description:
        "Organization deactivation actions.",
    },
    {
      label: "Reactivated",
      value: statistics.reactivationActions,
      description:
        "Organization reactivation actions.",
    },
  ];

  const firstRecord =
    records.length > 0
      ? (pagination.page - 1) *
          pagination.pageSize + 1
      : 0;

  const lastRecord =
    records.length > 0
      ? firstRecord + records.length - 1
      : 0;

  /* ===============================================
     PAGE INTERFACE
     =============================================== */

  return (
    <main className="min-h-screen bg-[#F8F5ED] text-[#14213D]">

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">

        {/* PAGE HEADER */}

        <header className="overflow-hidden rounded-2xl bg-[#14213D] p-6 text-white shadow-sm sm:p-8">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administrative Accountability
          </p>

          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            Organization Change History
          </h1>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">
            Monitor directory modifications, approved
            findings, verification decisions and
            publication actions through permanent
            administrative audit records.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">

            <span className="rounded-full border border-[#DCAA25]/40 bg-[#DCAA25]/10 px-3 py-1.5 text-xs font-bold text-[#DCAA25]">
              Read-Only Audit History
            </span>

            <span className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold">
              Administrative Access Required
            </span>

          </div>

          <nav
            aria-label="Administrative navigation"
            className="mt-7 flex flex-wrap gap-3"
          >

            <Link
              href="/admin"
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-black text-[#14213D]"
            >
              Administrative Dashboard
            </Link>

            <Link
              href="/admin/organizations"
              className="rounded-lg border border-white/20 px-5 py-3 text-sm font-bold hover:bg-white/10"
            >
              Organization Directory
            </Link>

            <Link
              href="/admin/history"
              className="rounded-lg border border-white/20 px-5 py-3 text-sm font-bold hover:bg-white/10"
            >
              Verification Review History
            </Link>

          </nav>

        </header>

        {/* AUDIT STATISTICS */}

        <section>

          <h2 className="text-xl font-black">
            Administrative Activity Overview
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Statistics represent all recorded
            organization changes, regardless of
            the filters selected below.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">

            {metrics.map((metric) => (

              <StatisticCard
                key={metric.label}
                label={metric.label}
                value={metric.value}
                description={metric.description}
              />

            ))}

          </div>

        </section>

        {/* AUDIT SAFEGUARDS */}

        <section className="rounded-xl border border-[#DCAA25]/30 bg-white p-5">

          <h2 className="text-sm font-black">
            Administrative Accountability
          </h2>

          <p className="mt-3 text-sm leading-7 text-slate-600">
            Each audit record preserves the administrator
            identity, reason for the change, previous
            directory values and updated directory values.
            Historical records are not editable through
            this interface.
          </p>

          <p className="mt-3 text-xs leading-6 text-slate-500">
            Organization change history records directory
            modifications. Verification review history
            separately records decisions about research
            findings and supporting evidence.
          </p>

        </section>

        {/* SEARCH AND FILTERS */}

        <HistoryFilters filters={filters} />

        {/* HISTORY RESULTS */}

        <section className="space-y-5">

          <div className="flex flex-wrap items-end justify-between gap-3">

            <div>

              <h2 className="text-xl font-black">
                Organization Audit Records
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                {pagination.totalRecords.toLocaleString()}
                {" matching record(s)"}
              </p>

            </div>

            <p className="text-xs text-slate-500">
              Most recent changes first
            </p>

          </div>

          {records.length === 0 ? (

            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">

              <h3 className="text-lg font-black">
                {statistics.totalChanges === 0
                  ? "No Organization Changes Recorded"
                  : "No Matching Records"}
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-600">

                {statistics.totalChanges === 0
                  ? "Organization audit records will appear here when authorized administrative changes are successfully recorded."
                  : "No records match the selected filters or page. Clear your filters or return to the first page."}

              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-3">

                <Link
                  href={BASE_PATH}
                  className={SECONDARY_BUTTON_STYLE}
                >
                  Clear Filters
                </Link>

                <Link
                  href="/admin/organizations"
                  className={BUTTON_STYLE}
                >
                  Organization Directory
                </Link>

              </div>

            </div>

          ) : (

            <div className="grid gap-5 xl:grid-cols-2">

              {records.map((record) => (

                <HistoryRecordCard
                  key={record.id}
                  record={record}
                />

              ))}

            </div>

          )}

        </section>

        {/* PAGINATION */}

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">

          <div>

            <p className="text-sm font-bold">
              Page {pagination.page} of{" "}
              {pagination.totalPages}
            </p>

            <p className="mt-1 text-xs text-slate-500">

              Showing {firstRecord.toLocaleString()}
              {"–"}
              {lastRecord.toLocaleString()}
              {" of "}
              {pagination.totalRecords.toLocaleString()}
              {" records"}

            </p>

          </div>

          <nav
            aria-label="History pagination"
            className="flex flex-wrap gap-2"
          >

            {pagination.hasPreviousPage && (

              <>

                <Link
                  href={buildHistoryUrl(filters, 1)}
                  className={SECONDARY_BUTTON_STYLE}
                >
                  First
                </Link>

                <Link
                  href={buildHistoryUrl(
                    filters,
                    pagination.page - 1
                  )}
                  className={SECONDARY_BUTTON_STYLE}
                >
                  Previous
                </Link>

              </>

            )}

            {pagination.hasNextPage && (

              <Link
                href={buildHistoryUrl(
                  filters,
                  pagination.page + 1
                )}
                className={BUTTON_STYLE}
              >
                Next
              </Link>

            )}

          </nav>

        </section>

        {/* FOOTER */}

        <footer className="border-t border-[#14213D]/10 py-6 text-center">

          <p className="text-xs font-black uppercase tracking-widest text-slate-500">
            IdeaBulb.AI — Administrative Accountability
          </p>

          <p className="mt-3 text-xs leading-6 text-slate-500">
            Evidence-based discovery. Human oversight.
            Responsible directory management.
          </p>

          <p className="mt-2 text-xs text-slate-500">
            History retrieved: {formatDate(generatedAt)}
          </p>

        </footer>

      </div>

    </main>
  );
}
