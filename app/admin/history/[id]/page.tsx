
import Link from "next/link";

import {
  getAdminHistoryDetails,
  HISTORY_ACTION_LABELS,
  HISTORY_SCOPE_LABELS,
  HISTORY_ROLE_LABELS,
} from "@/lib/admin-history";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Review Decision Details | IdeaBulb Administration",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  params: Promise<{ id: string }>;
};

/* =====================================================
   IDEABULB — ADMINISTRATIVE HISTORY DETAILS
   ===================================================== */

function formatLabel(value: string | null) {
  if (!value) return "Not applicable";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(value: string | null) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "America/Chicago",
  }).format(date);
}

function InformationCard({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">

      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-[#14213D]">
        {value ?? "Not recorded"}
      </p>

    </div>
  );
}

function SnapshotCard({
  title,
  snapshot,
}: {
  title: string;
  snapshot: Record<string, unknown>;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">

      <h3 className="font-bold text-[#14213D]">
        {title}
      </h3>

      {Object.keys(snapshot).length === 0 ? (

        <p className="mt-3 text-sm text-slate-500">
          No snapshot information recorded.
        </p>

      ) : (

        <div className="mt-4 space-y-3">

          {Object.entries(snapshot).map(([key, value]) => (

            <div
              key={key}
              className="rounded-lg bg-slate-50 p-3"
            >

              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {formatLabel(key)}
              </p>

              <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-xs leading-6 text-[#14213D]">

                {value === null
                  ? "null"
                  : typeof value === "string"
                    ? value
                    : JSON.stringify(value, null, 2)}

              </pre>

            </div>

          ))}

        </div>

      )}

    </div>
  );
}

/* =====================================================
   MAIN HISTORY DETAIL PAGE
   ===================================================== */

export default async function AdminHistoryDetailPage({
  params,
}: PageProps) {

  const { id } = await params;

  const result = await getAdminHistoryDetails(id);

  if (!result.success) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-6 text-[#14213D]">

        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8">

          <h1 className="text-2xl font-black">
            Review Record Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <Link
            href="/admin/history"
            className="mt-6 inline-block rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
          >
            Return to Review History
          </Link>

        </div>

      </main>
    );
  }

  const {
    record,
    organization,
    verificationRun,
    finding,
    generatedAt,
  } = result.data;

  const actionStyles = {
    approve: "bg-green-100 text-green-800",
    reject: "bg-red-100 text-red-800",
    correct: "bg-amber-100 text-amber-900",
    request_more_evidence: "bg-blue-100 text-blue-800",
    begin_review: "bg-slate-100 text-slate-800",
  };

  const organizationName =
    organization?.name ??
    verificationRun?.organization_name ??
    "Organization record";

  return (

    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-6 lg:px-10">

      <div className="mx-auto max-w-7xl">

        {/* PAGE HEADER */}

        <header className="rounded-3xl bg-[#14213D] p-7 text-white lg:p-10">

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-3xl font-black sm:text-4xl">
            Review Decision Details
          </h1>

          <p className="mt-3 text-lg font-semibold">
            {organizationName}
          </p>

          <p className="mt-2 text-sm leading-7 text-white/75">
            Complete historical record of an administrative
            decision, including its justification, supporting
            evidence references and recorded state changes.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">

            <Link
              href="/admin/history"
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
            >
              Back to Review History
            </Link>

            <Link
              href={`/admin/verification/${record.verification_run_id}`}
              className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white"
            >
              View Verification Record
            </Link>

            <Link
              href="/admin"
              className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white"
            >
              Administrative Dashboard
            </Link>

          </div>

        </header>

        {/* DECISION OVERVIEW */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">

          <div className="flex flex-wrap items-start justify-between gap-4">

            <div>

              <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Historical Administrative Decision
              </p>

              <h2 className="mt-2 text-2xl font-black">
                {HISTORY_ACTION_LABELS[record.review_action]}
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                {HISTORY_SCOPE_LABELS[record.review_scope]}
              </p>

            </div>

            <span className={`rounded-full px-4 py-2 text-xs font-bold ${actionStyles[record.review_action]}`}>
              {HISTORY_ACTION_LABELS[record.review_action]}
            </span>

          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

            <InformationCard
              label="Organization"
              value={organizationName}
            />

            <InformationCard
              label="Review Scope"
              value={HISTORY_SCOPE_LABELS[record.review_scope]}
            />

            <InformationCard
              label="Field Reviewed"
              value={formatLabel(record.field_name)}
            />

            <InformationCard
              label="Decision Recorded"
              value={`${formatDate(record.created_at)} CT`}
            />

            <InformationCard
              label="Previous Status"
              value={formatLabel(record.previous_status)}
            />

            <InformationCard
              label="New Status"
              value={formatLabel(record.new_status)}
            />

          </div>

        </section>

        {/* REVIEWER ACCOUNTABILITY */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">

          <h2 className="text-xl font-black">
            Reviewer Accountability
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Reviewer information recorded when the decision
            was originally submitted.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">

            <InformationCard
              label="Reviewer Name"
              value={record.reviewer_name}
            />

            <InformationCard
              label="Reviewer Role at Time of Decision"
              value={HISTORY_ROLE_LABELS[record.reviewer_role]}
            />

            <InformationCard
              label="Recorded Reviewer Identity"
              value={record.reviewer_identity}
            />

            <InformationCard
              label="Decision Record ID"
              value={record.id}
            />

          </div>

        </section>

        {/* HUMAN DECISION AND AI VALUES */}

        {record.review_scope === "finding" && (

          <section className="mt-8">

            <h2 className="text-xl font-black">
              AI Finding and Human Decision
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Compare the original AI-generated finding with
              the recorded administrative decision.
            </p>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">

              <InformationCard
                label="Original AI Value"
                value={record.original_ai_value}
              />

              <InformationCard
                label="Previous Approved Value"
                value={record.previous_approved_value}
              />

              <InformationCard
                label="New Approved Value"
                value={record.new_approved_value}
              />

              <InformationCard
                label="Evidence Status at Review"
                value={formatLabel(record.evidence_status)}
              />

              <InformationCard
                label="Finding Record ID"
                value={record.finding_id}
              />

              <InformationCard
                label="Supporting Evidence References"
                value={String(record.evidence_keys.length)}
              />

            </div>

          </section>

        )}

        {/* ADMINISTRATIVE JUSTIFICATION */}

        <section className="mt-8 rounded-2xl border border-[#DCAA25]/30 bg-white p-6">

          <h2 className="text-xl font-black">
            Administrative Justification
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Original review notes preserved in the audit record.
          </p>

          <div className="mt-5 rounded-xl bg-[#F8F5ED] p-5">

            <p className="whitespace-pre-wrap break-words text-sm leading-8">
              {record.review_notes}
            </p>

          </div>

        </section>

        {/* EVIDENCE REFERENCES */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">

          <h2 className="text-xl font-black">
            Supporting Evidence References
          </h2>

          {record.evidence_keys.length > 0 ? (

            <div className="mt-5 space-y-3">

              {record.evidence_keys.map((key, index) => (

                <div
                  key={`${key}-${index}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >

                  <p className="text-xs font-bold uppercase text-slate-500">
                    Evidence Reference {index + 1}
                  </p>

                  <p className="mt-2 break-all font-mono text-sm">
                    {key}
                  </p>

                </div>

              ))}

            </div>

          ) : (

            <p className="mt-4 text-sm leading-6 text-slate-600">
              No individual evidence references were recorded
              for this administrative action.
            </p>

          )}

          <Link
            href={`/admin/verification/${record.verification_run_id}`}
            className="mt-5 inline-block rounded-lg border border-[#14213D] px-5 py-3 text-sm font-bold"
          >
            Open Verification Evidence
          </Link>

        </section>

        {/* BEFORE AND AFTER SNAPSHOTS */}

        <section className="mt-8">

          <h2 className="text-xl font-black">
            Historical State Comparison
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Stored database snapshots showing the recorded
            state before and after this decision. These are
            historical values, not current directory settings.
          </p>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">

            <SnapshotCard
              title="Before Administrative Decision"
              snapshot={record.previous_state}
            />

            <SnapshotCard
              title="After Administrative Decision"
              snapshot={record.new_state}
            />

          </div>

          <details className="mt-5 rounded-xl border border-slate-200 bg-white p-5">

            <summary className="cursor-pointer font-bold">
              View Raw Audit Snapshots
            </summary>

            <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-4 text-xs leading-6">

              {JSON.stringify(
                {
                  previous_state: record.previous_state,
                  new_state: record.new_state,
                },
                null,
                2
              )}

            </pre>

          </details>

        </section>

        {/* CURRENT DIRECTORY INFORMATION */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">

          <h2 className="text-xl font-black">
            Current Associated Records
          </h2>

          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">

            <p className="text-sm leading-6 text-amber-900">
              The information below reflects the associated
              records as they exist now. It may differ from
              the historical information recorded when this
              decision was made.
            </p>

          </div>

          {organization && (

            <div className="mt-6">

              <h3 className="font-bold">
                Current Organization
              </h3>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">

                <InformationCard
                  label="Organization Name"
                  value={organization.name}
                />

                <InformationCard
                  label="Current Website"
                  value={organization.website}
                />

                <InformationCard
                  label="Current Verification Status"
                  value={formatLabel(organization.verification_status)}
                />

                <InformationCard
                  label="Current Publication Status"
                  value={
                    organization.is_published
                      ? "Published"
                      : "Not Published"
                  }
                />

              </div>

            </div>

          )}

          {verificationRun && (

            <div className="mt-6">

              <h3 className="font-bold">
                Current Verification Record
              </h3>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">

                <InformationCard
                  label="Research Processing Status"
                  value={formatLabel(verificationRun.processing_status)}
                />

                <InformationCard
                  label="Current Review Status"
                  value={formatLabel(verificationRun.review_status)}
                />

                <InformationCard
                  label="Research Website"
                  value={verificationRun.website}
                />

                <InformationCard
                  label="Last Reviewed"
                  value={formatDate(verificationRun.reviewed_at)}
                />

              </div>

            </div>

          )}

          {finding && (

            <div className="mt-6">

              <h3 className="font-bold">
                Current Individual Finding
              </h3>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">

                <InformationCard
                  label="Current Proposed Value"
                  value={finding.proposed_value}
                />

                <InformationCard
                  label="Current Approved Value"
                  value={finding.approved_value}
                />

                <InformationCard
                  label="Current Evidence Status"
                  value={formatLabel(finding.evidence_status)}
                />

                <InformationCard
                  label="Current Review Status"
                  value={formatLabel(finding.review_status)}
                />

              </div>

            </div>

          )}

          {!organization && !verificationRun && !finding && (

            <p className="mt-5 text-sm text-slate-500">
              Associated current records are unavailable.
              The historical decision remains displayed above.
            </p>

          )}

        </section>

        {/* AUDIT IDENTIFIERS */}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">

          <h2 className="text-xl font-black">
            Audit Record Identifiers
          </h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">

            <InformationCard
              label="History Record ID"
              value={record.id}
            />

            <InformationCard
              label="Organization ID"
              value={record.organization_id}
            />

            <InformationCard
              label="Verification Run ID"
              value={record.verification_run_id}
            />

            <InformationCard
              label="Finding ID"
              value={record.finding_id}
            />

          </div>

          <div className="mt-5 flex flex-wrap gap-3">

            <Link
              href={`/admin/history?organizationId=${record.organization_id}`}
              className="rounded-lg border border-[#14213D] px-4 py-3 text-sm font-bold"
            >
              All Organization Decisions
            </Link>

            <Link
              href={`/admin/history?verificationRunId=${record.verification_run_id}`}
              className="rounded-lg border border-[#14213D] px-4 py-3 text-sm font-bold"
            >
              All Verification Decisions
            </Link>

            <Link
              href={`/admin/history?reviewerId=${record.reviewer_identity}`}
              className="rounded-lg border border-[#14213D] px-4 py-3 text-sm font-bold"
            >
              All Decisions by This Reviewer
            </Link>

          </div>

        </section>

        {/* AUDIT PROTECTION */}

        <section className="mt-8 rounded-2xl bg-[#14213D] p-7 text-white">

          <h2 className="text-xl font-black text-[#DCAA25]">
            Administrative Accountability
          </h2>

          <p className="mt-3 text-sm leading-7 text-white/80">
            This page provides read-only access to the recorded
            administrative decision. Original AI values, human
            decisions, review notes and historical state
            snapshots are preserved for accountability.
          </p>

          <p className="mt-4 text-sm font-semibold">
            Historical decisions cannot be edited or deleted
            through this interface.
          </p>

          <p className="mt-5 text-xs text-white/50">
            Record retrieved: {formatDate(generatedAt)} CT
          </p>

        </section>

      </div>

    </main>

  );
}
