
import Link from "next/link";

import {
  getAdminOrganizationHistoryDetails,
  formatOrganizationHistoryField,
  ORGANIZATION_HISTORY_ACTIONS,
  ORGANIZATION_HISTORY_ROLE_LABELS,
  type OrganizationHistoryDifference,
} from "@/lib/admin-organization-history";

/* =====================================================
   IDEABULB — INDIVIDUAL ORGANIZATION CHANGE DETAILS
   ===================================================== */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organization Change Details | IdeaBulb Admin",
  robots: {
    index: false,
    follow: false,
  },
};

const HISTORY_PATH = "/admin/organizations/history";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

/* =====================================================
   SHARED STYLES
   ===================================================== */

const CARD =
  "rounded-2xl border border-[#14213D]/10 bg-white p-5 shadow-sm sm:p-7";

const PRIMARY_BUTTON =
  "inline-flex items-center justify-center rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#243451]";

const SECONDARY_BUTTON =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#F8F5ED]";

const LABEL =
  "text-xs font-black uppercase tracking-wide text-slate-500";

/* =====================================================
   DISPLAY HELPERS
   ===================================================== */

function formatDate(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "America/Chicago",
  }).format(date);
}

function formatStatus(value: string): string {
  const labels: Record<string, string> = {
    pending: "Pending Research",
    researched: "Researched",
    verified: "Verified",
    needs_review: "Needs Review",
    affirming: "Affirming",
    non_affirming: "Non-Affirming",
    mixed: "Mixed",
    unverified: "Not Verified",
    active: "Active",
    inactive: "Inactive",
    unknown: "Not Verified",
  };

  return labels[value] ?? value;
}

/* =====================================================
   SECTION HEADING
   ===================================================== */

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">

      <h2 className="text-xl font-black text-[#14213D]">
        {title}
      </h2>

      <div className="mt-3 h-1 w-10 rounded-full bg-[#DCAA25]" />

      <p className="mt-3 text-sm leading-6 text-slate-600">
        {description}
      </p>

    </div>
  );
}

/* =====================================================
   INFORMATION FIELD
   ===================================================== */

function InformationField({
  label,
  value,
  monospace = false,
}: {
  label: string;
  value: string;
  monospace?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-[#F8F5ED] p-4">

      <p className={LABEL}>
        {label}
      </p>

      <p
        className={`mt-3 whitespace-pre-wrap break-words leading-6 ${
          monospace
            ? "break-all font-mono text-xs"
            : "text-sm font-bold"
        }`}
      >
        {value || "Not recorded"}
      </p>

    </div>
  );
}

/* =====================================================
   STATISTIC CARD
   ===================================================== */

function StatisticCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <article className="rounded-xl border border-[#14213D]/10 bg-white p-5 shadow-sm">

      <p className={LABEL}>
        {label}
      </p>

      <p className="mt-3 text-3xl font-black">
        {value.toLocaleString()}
      </p>

      <div className="mt-3 h-1 w-8 rounded-full bg-[#DCAA25]" />

    </article>
  );
}

/* =====================================================
   HISTORICAL VALUE DISPLAY
   ===================================================== */

function HistoricalValue({
  value,
  exists,
  field,
}: {
  value: unknown;
  exists: boolean;
  field: string;
}) {
  if (!exists) {
    return (
      <span className="text-sm italic text-slate-500">
        Field not present
      </span>
    );
  }

  if (value === null) {
    return (
      <span className="text-sm italic text-slate-500">
        Not recorded (null)
      </span>
    );
  }

  if (typeof value === "boolean") {
    return (
      <span className="text-sm font-bold">
        {field === "is_published"
          ? value
            ? "Published"
            : "Unpublished"
          : value
            ? "True"
            : "False"}
      </span>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <span className="text-sm italic text-slate-500">
          Empty list
        </span>
      );
    }

    return (
      <div className="flex flex-wrap gap-2">

        {value.map((item, index) => (

          <span
            key={index}
            className="max-w-full break-words rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
          >
            {typeof item === "string"
              ? item
              : JSON.stringify(item)}
          </span>

        ))}

      </div>
    );
  }

  if (typeof value === "object") {
    return (
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-white p-3 text-xs leading-6">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  if (typeof value === "string") {
    const statusFields = [
      "verification_status",
      "affirmation_status",
      "activity_status",
    ];

    return (
      <p className="whitespace-pre-wrap break-words text-sm leading-7">

        {value.length === 0
          ? "(Empty text)"
          : statusFields.includes(field)
            ? formatStatus(value)
            : value}

      </p>
    );
  }

  return (
    <p className="break-words text-sm">
      {String(value)}
    </p>
  );
}

/* =====================================================
   BEFORE-AND-AFTER FIELD COMPARISON
   ===================================================== */

function DifferenceCard({
  difference,
  recorded,
}: {
  difference: OrganizationHistoryDifference;
  recorded: boolean;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200">

      <header className="flex flex-wrap items-center justify-between gap-3 bg-[#F8F5ED] p-4">

        <div>

          <h3 className="font-black">
            {difference.label}
          </h3>

          <p className="mt-1 break-all font-mono text-xs text-slate-500">
            {difference.field}
          </p>

        </div>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
            difference.actuallyChanged
              ? "border-blue-200 bg-blue-50 text-blue-800"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          {difference.actuallyChanged
            ? "Value Changed"
            : "Value Preserved"}
        </span>

      </header>

      <div className="grid md:grid-cols-2">

        {/* PREVIOUS VALUE */}

        <div className="min-w-0 border-b border-slate-200 bg-slate-50 p-5 md:border-b-0 md:border-r">

          <p className="mb-4 text-xs font-black uppercase tracking-wide text-slate-500">
            Previous Value
          </p>

          <HistoricalValue
            value={difference.previousValue}
            exists={difference.previousValueExists}
            field={difference.field}
          />

        </div>

        {/* UPDATED VALUE */}

        <div
          className={`min-w-0 p-5 ${
            difference.actuallyChanged
              ? "bg-green-50"
              : "bg-white"
          }`}
        >

          <p className="mb-4 text-xs font-black uppercase tracking-wide text-slate-500">
            Updated Value
          </p>

          <HistoricalValue
            value={difference.newValue}
            exists={difference.newValueExists}
            field={difference.field}
          />

        </div>

      </div>

      {!recorded && (

        <p className="border-t border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
          This difference was detected in the stored
          snapshots but was not explicitly listed in
          the recorded changed fields.
        </p>

      )}

    </article>
  );
}

/* =====================================================
   STATUS TRANSITION
   ===================================================== */

function StatusTransition({
  label,
  previous,
  updated,
}: {
  label: string;
  previous: string;
  updated: string;
}) {
  const changed = previous !== updated;

  return (
    <article className="rounded-xl border border-slate-200 p-5">

      <p className={LABEL}>
        {label}
      </p>

      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">

        <div className="rounded-lg bg-slate-100 p-3">

          <p className="text-xs text-slate-500">
            Previous
          </p>

          <p className="mt-2 text-sm font-bold">
            {previous}
          </p>

        </div>

        <span
          aria-hidden="true"
          className="text-xl font-black text-[#DCAA25]"
        >
          →
        </span>

        <div
          className={`rounded-lg p-3 ${
            changed
              ? "bg-green-50"
              : "bg-[#F8F5ED]"
          }`}
        >

          <p className="text-xs text-slate-500">
            Updated
          </p>

          <p className="mt-2 text-sm font-black">
            {updated}
          </p>

        </div>

      </div>

      <p className="mt-4 text-xs text-slate-500">
        {changed
          ? "Status changed during this action."
          : "Status remained unchanged."}
      </p>

    </article>
  );
}

/* =====================================================
   REFERENCE LIST
   ===================================================== */

function ReferenceList({
  title,
  identifiers,
  emptyMessage,
}: {
  title: string;
  identifiers: string[];
  emptyMessage: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-5">

      <h3 className="text-sm font-black">
        {title}
      </h3>

      <p className="mt-2 text-xs text-slate-500">
        {identifiers.length} recorded reference(s)
      </p>

      {identifiers.length === 0 ? (

        <p className="mt-4 rounded-lg bg-[#F8F5ED] p-4 text-sm leading-6 text-slate-500">
          {emptyMessage}
        </p>

      ) : (

        <div className="mt-4 space-y-2">

          {identifiers.map((identifier, index) => (

            <div
              key={`${identifier}-${index}`}
              className="rounded-lg bg-[#F8F5ED] p-3"
            >

              <p className="text-xs font-bold text-slate-500">
                Reference {index + 1}
              </p>

              <p className="mt-2 break-all font-mono text-xs">
                {identifier}
              </p>

            </div>

          ))}

        </div>

      )}

    </div>
  );
}

/* =====================================================
   DATABASE SNAPSHOT
   ===================================================== */

function Snapshot({
  title,
  state,
}: {
  title: string;
  state: Record<string, unknown>;
}) {
  return (
    <details className="overflow-hidden rounded-xl border border-slate-200">

      <summary className="cursor-pointer bg-[#F8F5ED] p-5 text-sm font-black">

        {title}

        <span className="ml-2 font-normal text-slate-500">
          ({Object.keys(state).length} fields)
        </span>

      </summary>

      <pre className="max-h-[600px] overflow-auto whitespace-pre-wrap break-all bg-[#14213D] p-5 text-xs leading-6 text-white">
        {JSON.stringify(state, null, 2)}
      </pre>

    </details>
  );
}

/* =====================================================
   MAIN PAGE
   ===================================================== */

export default async function OrganizationHistoryDetailPage({
  params,
}: PageProps) {
  const { id } = await params;

  const result =
    await getAdminOrganizationHistoryDetails(id);

  /* ===============================================
     ERROR AND AUTHORIZATION STATE
     =============================================== */

  if (!result.success) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-5 text-[#14213D] lg:p-8">

        <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

          <p className={LABEL}>
            IdeaBulb Administration
          </p>

          <h1 className="mt-3 text-2xl font-black">
            Change Record Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">

            {result.status === 401 && (

              <Link
                href="/sign-in"
                className={PRIMARY_BUTTON}
              >
                Sign In
              </Link>

            )}

            <Link
              href={HISTORY_PATH}
              className={PRIMARY_BUTTON}
            >
              Organization Change History
            </Link>

            <Link
              href="/admin"
              className={SECONDARY_BUTTON}
            >
              Administrative Dashboard
            </Link>

          </div>

        </section>

      </main>
    );
  }

  const {
    record,
    differences,
    currentOrganization,
    generatedAt,
  } = result.data;

  const actualChanges = differences.filter(
    (difference) => difference.actuallyChanged
  );

  const preservedFields = differences.filter(
    (difference) => !difference.actuallyChanged
  );

  const unlistedDifferences = actualChanges.filter(
    (difference) =>
      !record.changed_fields.includes(
        difference.field
      )
  );

  const actionLabel =
    ORGANIZATION_HISTORY_ACTIONS[record.action] ??
    record.action;

  const roleLabel =
    ORGANIZATION_HISTORY_ROLE_LABELS[
      record.administrator_role
    ] ?? record.administrator_role;

  const organizationHistoryUrl =
    `${HISTORY_PATH}?organizationId=${encodeURIComponent(
      record.organization_id
    )}`;

  /* ===============================================
     PAGE INTERFACE
     =============================================== */

  return (
    <main className="min-h-screen bg-[#F8F5ED] text-[#14213D]">

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">

        {/* PAGE HEADER */}

        <header className="rounded-2xl bg-[#14213D] p-6 text-white shadow-sm sm:p-8">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administrative Accountability
          </p>

          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            Organization Change Details
          </h1>

          <p className="mt-4 break-words text-lg font-bold">
            {record.organization_name}
          </p>

          <p className="mt-2 break-all text-sm text-white/60">
            {record.organization_website}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">

            <span className="rounded-full border border-[#DCAA25]/40 bg-[#DCAA25]/10 px-4 py-2 text-xs font-bold text-[#DCAA25]">
              {actionLabel}
            </span>

            <span className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold">
              Read-Only Historical Record
            </span>

          </div>

          <nav
            aria-label="Change record navigation"
            className="mt-7 flex flex-wrap gap-3"
          >

            <Link
              href={HISTORY_PATH}
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-black text-[#14213D]"
            >
              Back to Change History
            </Link>

            <Link
              href={organizationHistoryUrl}
              className="rounded-lg border border-white/20 px-5 py-3 text-sm font-bold hover:bg-white/10"
            >
              All Changes for This Organization
            </Link>

            {currentOrganization && (

              <Link
                href={`/admin/organizations/${record.organization_id}`}
                className="rounded-lg border border-white/20 px-5 py-3 text-sm font-bold hover:bg-white/10"
              >
                Manage Organization
              </Link>

            )}

          </nav>

        </header>

        {/* CHANGE STATISTICS */}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">

          <StatisticCard
            label="Recorded Fields"
            value={record.changed_fields.length}
          />

          <StatisticCard
            label="Detected Changes"
            value={actualChanges.length}
          />

          <StatisticCard
            label="Approved Findings"
            value={record.approved_finding_ids.length}
          />

          <StatisticCard
            label="Supporting Sources"
            value={record.supporting_source_ids.length}
          />

        </section>

        {/* SECTION NAVIGATION */}

        <nav
          aria-label="Change detail sections"
          className={`${CARD} flex flex-wrap gap-2`}
        >

          {[
            ["administrator", "Administrator"],
            ["reason", "Change Reason"],
            ["status", "Status Changes"],
            ["comparison", "Before & After"],
            ["references", "Evidence References"],
            ["snapshots", "Database Snapshots"],
            ["current", "Current Organization"],
            ["record", "Record Information"],
          ].map(([section, label]) => (

            <a
              key={section}
              href={`#${section}`}
              className="rounded-lg border border-slate-200 bg-[#F8F5ED] px-4 py-2 text-xs font-bold hover:border-[#DCAA25]"
            >
              {label}
            </a>

          ))}

        </nav>

        {/* ADMINISTRATOR INFORMATION */}

        <section
          id="administrator"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Administrative Responsibility"
            description="The administrator identity and role recorded at the time of this action."
          />

          <div className="grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Administrator Name"
              value={record.administrator_name}
            />

            <InformationField
              label="Administrator Role"
              value={roleLabel}
            />

            <InformationField
              label="Administrative Action"
              value={actionLabel}
            />

            <InformationField
              label="Action Date & Time"
              value={formatDate(record.created_at)}
            />

            <InformationField
              label="Administrator Identity"
              value={record.administrator_identity}
              monospace
            />

          </div>

          <Link
            href={`${HISTORY_PATH}?administratorId=${encodeURIComponent(
              record.administrator_identity
            )}`}
            className={`${SECONDARY_BUTTON} mt-5`}
          >
            View Changes by This Administrator
          </Link>

        </section>

        {/* ADMINISTRATIVE REASON */}

        <section
          id="reason"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Administrative Change Reason"
            description="The explanation submitted when this organization change was authorized."
          />

          <div className="rounded-xl border-l-4 border-[#DCAA25] bg-[#F8F5ED] p-5 sm:p-6">

            <p className="whitespace-pre-wrap break-words text-sm leading-8">
              {record.change_reason}
            </p>

          </div>

        </section>

        {/* STATUS CHANGES */}

        <section
          id="status"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Verification & Publication Changes"
            description="Historical status transitions associated with this specific administrative action."
          />

          <div className="grid gap-4 lg:grid-cols-2">

            <StatusTransition
              label="Verification Status"
              previous={formatStatus(
                record.previous_verification_status
              )}
              updated={formatStatus(
                record.new_verification_status
              )}
            />

            <StatusTransition
              label="Publication Status"
              previous={
                record.previous_publication_status
                  ? "Published"
                  : "Unpublished"
              }
              updated={
                record.new_publication_status
                  ? "Published"
                  : "Unpublished"
              }
            />

          </div>

        </section>

        {/* BEFORE AND AFTER COMPARISON */}

        <section
          id="comparison"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Before-and-After Comparison"
            description="Compare the previous directory information with the updated values preserved in the audit record."
          />

          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">

            <InformationField
              label="Recorded Fields"
              value={String(
                record.changed_fields.length
              )}
            />

            <InformationField
              label="Actual Differences"
              value={String(
                actualChanges.length
              )}
            />

            <InformationField
              label="Preserved Fields"
              value={String(
                preservedFields.length
              )}
            />

          </div>

          {unlistedDifferences.length > 0 && (

            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">

              <h3 className="text-sm font-black">
                Additional Snapshot Differences
              </h3>

              <p className="mt-3 text-sm leading-6">
                Some differences were detected outside
                the explicitly recorded changed fields.
                These may include automatically updated
                timestamps or other database-managed
                information.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">

                {unlistedDifferences.map(
                  (difference) => (

                    <span
                      key={difference.field}
                      className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-bold"
                    >
                      {difference.label}
                    </span>

                  )
                )}

              </div>

            </div>

          )}

          {differences.length === 0 ? (

            <div className="rounded-xl bg-[#F8F5ED] p-6 text-sm text-slate-500">
              No field differences are available
              in this audit record.
            </div>

          ) : (

            <div className="space-y-4">

              {differences.map((difference) => (

                <DifferenceCard
                  key={difference.field}
                  difference={difference}
                  recorded={record.changed_fields.includes(
                    difference.field
                  )}
                />

              ))}

            </div>

          )}

        </section>

        {/* SUPPORTING VERIFICATION REFERENCES */}

        <section
          id="references"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Verification & Evidence References"
            description="The verification run, approved findings and source identifiers associated with this administrative action."
          />

          <div className="rounded-xl bg-[#F8F5ED] p-5">

            <p className={LABEL}>
              Associated Verification Run
            </p>

            <p className="mt-3 break-all font-mono text-xs leading-6">

              {record.verification_run_id ??
                "No verification run associated"}

            </p>

            {record.verification_run_id && (

              <Link
                href={`/admin/verification/${record.verification_run_id}`}
                className={`${PRIMARY_BUTTON} mt-4`}
              >
                Open Verification Record
              </Link>

            )}

          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">

            <ReferenceList
              title="Approved Finding References"
              identifiers={record.approved_finding_ids}
              emptyMessage="No approved findings were associated with this action."
            />

            <ReferenceList
              title="Supporting Source References"
              identifiers={record.supporting_source_ids}
              emptyMessage="No supporting source identifiers were recorded for this action."
            />

          </div>

          <p className="mt-5 text-xs leading-6 text-slate-500">
            These identifiers are preserved historical
            references. Their presence does not
            independently confirm that the referenced
            records remain available or that their
            current contents are unchanged.
          </p>

        </section>

        {/* DATABASE SNAPSHOTS */}

        <section
          id="snapshots"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Historical Database Snapshots"
            description="Inspect the complete previous and updated states stored with this audit record."
          />

          <div className="space-y-4">

            <Snapshot
              title="Previous Organization State"
              state={record.previous_state}
            />

            <Snapshot
              title="Updated Organization State"
              state={record.new_state}
            />

          </div>

          <p className="mt-5 text-xs leading-6 text-slate-500">
            These snapshots represent the information
            stored at the time of the administrative
            action, not necessarily the organization's
            current directory information.
          </p>

        </section>

        {/* CURRENT ORGANIZATION */}

        <section
          id="current"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Current Organization Information"
            description="The latest directory information, retrieved separately from the historical audit record."
          />

          {!currentOrganization ? (

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
              Current organization information is
              unavailable. The historical audit
              record remains accessible.
            </div>

          ) : (

            <>

              <div className="mb-5 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

                <p className="text-sm font-bold">
                  Current Directory Record
                </p>

                <p className="mt-2 text-xs leading-6 text-slate-600">
                  Later administrative actions may
                  have changed this organization
                  since the historical action shown
                  above.
                </p>

              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <InformationField
                  label="Organization Name"
                  value={currentOrganization.name}
                />

                <InformationField
                  label="Official Website"
                  value={currentOrganization.website}
                />

                <InformationField
                  label="Verification Status"
                  value={formatStatus(
                    currentOrganization.verification_status
                  )}
                />

                <InformationField
                  label="Publication Status"
                  value={
                    currentOrganization.is_published
                      ? "Published"
                      : "Unpublished"
                  }
                />

                <InformationField
                  label="Activity Status"
                  value={formatStatus(
                    currentOrganization.activity_status
                  )}
                />

                <InformationField
                  label="Last Updated"
                  value={formatDate(
                    currentOrganization.updated_at
                  )}
                />

              </div>

              <Link
                href={`/admin/organizations/${currentOrganization.id}`}
                className={`${PRIMARY_BUTTON} mt-6`}
              >
                Manage Current Organization
              </Link>

            </>

          )}

        </section>

        {/* AUDIT RECORD INFORMATION */}

        <section
          id="record"
          className={`${CARD} scroll-mt-6`}
        >

          <SectionHeading
            title="Audit Record Information"
            description="Permanent identifiers and timestamps associated with this organization change."
          />

          <div className="grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Audit Record ID"
              value={record.id}
              monospace
            />

            <InformationField
              label="Organization ID"
              value={record.organization_id}
              monospace
            />

            <InformationField
              label="Verification Run ID"
              value={
                record.verification_run_id ??
                "Not associated"
              }
              monospace
            />

            <InformationField
              label="Original Record Timestamp"
              value={record.created_at}
              monospace
            />

            <InformationField
              label="Record Retrieved"
              value={formatDate(generatedAt)}
            />

            <InformationField
              label="Record Access"
              value="Read-only"
            />

          </div>

        </section>

        {/* AUDIT PROTECTION */}

        <section className="rounded-2xl bg-[#14213D] p-6 text-white sm:p-8">

          <h2 className="text-xl font-black text-[#DCAA25]">
            Historical Record Protection
          </h2>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/80">
            Organization change records preserve
            administrative accountability. This
            interface does not provide controls
            to edit, delete or replace historical
            audit information.
          </p>

          <p className="mt-3 text-sm leading-7 text-white/80">
            Future organization changes must be
            performed through the appropriate
            administrative management workflow
            and recorded as separate actions.
          </p>

        </section>

        {/* FOOTER */}

        <footer className="border-t border-[#14213D]/10 py-6 text-center">

          <div className="flex flex-wrap justify-center gap-3">

            <Link
              href={HISTORY_PATH}
              className={PRIMARY_BUTTON}
            >
              Back to Change History
            </Link>

            <Link
              href="/admin"
              className={SECONDARY_BUTTON}
            >
              Administrative Dashboard
            </Link>

          </div>

          <p className="mt-6 text-xs font-black uppercase tracking-widest text-slate-500">
            IdeaBulb.AI — Administrative Accountability
          </p>

          <p className="mt-3 text-xs leading-6 text-slate-500">
            Evidence-based discovery. Human oversight.
            Responsible directory management.
          </p>

        </footer>

      </div>

    </main>
  );
}
