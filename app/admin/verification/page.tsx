
import Link from "next/link";

import {
  getAdminVerificationCenter,
  VERIFICATION_FIELD_LABELS,
  type VerificationReviewFilter,
  type VerificationRunSummary,
} from "@/lib/admin-verification";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

/* =====================================================
   IDEABULB VERIFICATION CENTER
   ===================================================== */

type PageProps = {
  searchParams: Promise<{
    page?: string;
    status?: string;
  }>;
};

const REVIEW_FILTERS: {
  label: string;
  value: VerificationReviewFilter;
}[] = [
  { label: "All Records", value: "all" },
  { label: "Pending Review", value: "pending" },
  { label: "In Review", value: "in_review" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  {
    label: "Needs More Evidence",
    value: "needs_more_evidence",
  },
];

/* =====================================================
   DISPLAY UTILITIES
   ===================================================== */

function formatStatus(value: string | null) {
  if (!value) return "Not Available";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatDate(value: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }) + " CT";
}

function formatField(field: string) {
  return (
    VERIFICATION_FIELD_LABELS[field] ||
    formatStatus(field)
  );
}

function safeExternalUrl(value: string) {
  try {
    const url = new URL(value);

    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function pageUrl(
  page: number,
  status: VerificationReviewFilter
) {
  const params = new URLSearchParams({
    page: String(page),
    status,
  });

  return `/admin/verification?${params.toString()}`;
}

/* =====================================================
   STATUS BADGE
   ===================================================== */

function StatusBadge({
  status,
}: {
  status: string | null;
}) {

  const colors: Record<string, string> = {
    completed: "bg-green-100 text-green-800",
    approved: "bg-green-100 text-green-800",
    pending: "bg-amber-100 text-amber-800",
    partial: "bg-amber-100 text-amber-800",
    in_review: "bg-blue-100 text-blue-800",
    running: "bg-blue-100 text-blue-800",
    rejected: "bg-red-100 text-red-800",
    failed: "bg-red-100 text-red-800",
    unavailable: "bg-red-100 text-red-800",
    needs_more_evidence:
      "bg-orange-100 text-orange-800",
    needs_manual_review:
      "bg-orange-100 text-orange-800",
    ready_for_review:
      "bg-purple-100 text-purple-800",
  };

  const color =
    colors[status ?? ""] ||
    "bg-gray-100 text-gray-700";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-2 text-xs font-bold ${color}`}
    >
      {formatStatus(status)}
    </span>
  );
}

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
    <article className="rounded-2xl border border-[#14213D]/10 bg-white p-5 shadow-sm">

      <p className="text-xs font-bold uppercase tracking-wider text-[#14213D]/60">
        {label}
      </p>

      <p className="mt-4 text-4xl font-black">
        {value.toLocaleString()}
      </p>

      <div className="mt-4 h-1 w-9 rounded-full bg-[#DCAA25]" />

      <p className="mt-3 text-xs leading-5 text-[#14213D]/55">
        {description}
      </p>

    </article>
  );
}

/* =====================================================
   VERIFICATION FIELD GROUP
   ===================================================== */

function FieldGroup({
  title,
  fields,
  tone,
}: {
  title: string;
  fields: string[];
  tone: "supported" | "unresolved" | "conflicting";
}) {

  const colors = {
    supported:
      "border-green-200 bg-green-50 text-green-800",

    unresolved:
      "border-amber-200 bg-amber-50 text-amber-900",

    conflicting:
      "border-red-200 bg-red-50 text-red-800",
  };

  return (
    <div
      className={`rounded-2xl border p-5 ${colors[tone]}`}
    >

      <div className="flex items-center justify-between gap-3">

        <h3 className="text-sm font-black">
          {title}
        </h3>

        <span className="text-xl font-black">
          {fields.length}
        </span>

      </div>

      <div className="mt-4 space-y-2">

        {fields.length === 0 ? (

          <p className="text-xs opacity-70">
            None reported
          </p>

        ) : (

          fields.map((field, index) => (
            <div
              key={`${field}-${index}`}
              className="rounded-lg bg-white/70 px-3 py-2 text-xs font-semibold"
            >
              {formatField(field)}
            </div>
          ))

        )}

      </div>

    </div>
  );
}

/* =====================================================
   VERIFICATION RECORD CARD
   ===================================================== */

function VerificationCard({
  run,
}: {
  run: VerificationRunSummary;
}) {

  const website = safeExternalUrl(run.website);

  const details = [
    {
      label: "Evidence Pages",
      value: run.pages_retrieved.toString(),
    },
    {
      label: "AI Model",
      value: run.model || "Not available",
    },
    {
      label: "Research Duration",
      value:
        run.duration_seconds === null
          ? "Not available"
          : `${Number(run.duration_seconds).toFixed(1)} seconds`,
    },
    {
      label: "AI Analysis",
      value: run.analysis_available
        ? "Available"
        : "Unavailable",
    },
  ];

  return (
    <article className="overflow-hidden rounded-3xl border border-[#14213D]/10 bg-white shadow-sm">

      <div className="p-6 sm:p-8">

        {/* ORGANIZATION HEADER */}

        <div className="flex flex-wrap items-start justify-between gap-5">

          <div className="min-w-0 flex-1">

            <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
              Verification Record
            </p>

            <h2 className="mt-3 break-words text-2xl font-black">
              {run.organization_name}
            </h2>

            <p className="mt-2 break-all text-sm text-[#14213D]/55">
              {run.website}
            </p>

          </div>

          <div className="space-y-3">

            <div className="flex items-center gap-2">

              <span className="text-xs font-semibold text-[#14213D]/60">
                Processing
              </span>

              <StatusBadge
                status={run.processing_status}
              />

            </div>

            <div className="flex items-center gap-2">

              <span className="text-xs font-semibold text-[#14213D]/60">
                Human Review
              </span>

              <StatusBadge
                status={run.review_status}
              />

            </div>

          </div>

        </div>

        {/* RESEARCH RECOMMENDATION */}

        <div className="mt-6 rounded-2xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

          <p className="text-xs font-bold uppercase tracking-wider text-[#8B6B11]">
            AI Research Recommendation
          </p>

          <div className="mt-3">

            <StatusBadge
              status={run.recommendation}
            />

          </div>

          <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
            This recommendation is preliminary.
            AI findings must be evaluated against their
            supporting evidence before approval.
          </p>

        </div>

        {/* RESEARCH DETAILS */}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

          {details.map((detail) => (
            <div
              key={detail.label}
              className="rounded-xl bg-[#F8F5ED] p-4"
            >

              <p className="text-xs font-semibold text-[#14213D]/55">
                {detail.label}
              </p>

              <p className="mt-2 break-words text-sm font-black">
                {detail.value}
              </p>

            </div>
          ))}

        </div>

        {/* FIELD VERIFICATION BREAKDOWN */}

        <div className="mt-8">

          <h3 className="text-lg font-black">
            Evidence Assessment
          </h3>

          <p className="mt-2 text-sm text-[#14213D]/60">
            AI assessment of verification fields.
            These are not human-approved conclusions.
          </p>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">

            <FieldGroup
              title="Supported Fields"
              fields={run.supported_fields}
              tone="supported"
            />

            <FieldGroup
              title="Unresolved Fields"
              fields={run.unresolved_fields}
              tone="unresolved"
            />

            <FieldGroup
              title="Conflicting Fields"
              fields={run.conflicting_fields}
              tone="conflicting"
            />

          </div>

        </div>

        {/* HUMAN REVIEW PROTECTION */}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">

          <div className="rounded-xl border border-[#14213D]/10 p-4">

            <p className="text-xs font-semibold text-[#14213D]/55">
              Human Review Required
            </p>

            <p className="mt-2 text-sm font-black">
              {run.requires_human_review
                ? "Yes"
                : "No — requires investigation"}
            </p>

          </div>

          <div className="rounded-xl border border-[#14213D]/10 p-4">

            <p className="text-xs font-semibold text-[#14213D]/55">
              Automatic Publication
            </p>

            <p className="mt-2 text-sm font-black">
              {run.can_auto_publish
                ? "Enabled — requires investigation"
                : "Prohibited"}
            </p>

          </div>

        </div>

        {/* ===========================================
            VERIFICATION ACTIONS
            =========================================== */}

        <div className="mt-8 flex flex-wrap items-center gap-3">

          <Link
            href={`/admin/verification/${run.id}`}
            className="rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#14213D]/90"
          >
            Review Findings
          </Link>

          {website && (
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#14213D]/20 px-6 py-3 text-sm font-bold transition hover:bg-[#F8F5ED]"
            >
              Visit Organization Website
            </a>
          )}

        </div>

        <p className="mt-3 text-xs text-[#14213D]/55">
          Examine individual AI findings, supporting
          evidence and research recommendations.
        </p>

      </div>

      {/* RECORD FOOTER */}

      <div className="grid gap-3 border-t border-[#14213D]/10 bg-[#F8F5ED]/50 px-6 py-5 text-xs text-[#14213D]/60 sm:grid-cols-3 sm:px-8">

        <div>
          <p className="font-bold">Research Created</p>
          <p className="mt-1">
            {formatDate(run.created_at)}
          </p>
        </div>

        <div>
          <p className="font-bold">Research Completed</p>
          <p className="mt-1">
            {formatDate(run.completed_at)}
          </p>
        </div>

        <div>
          <p className="font-bold">Human Reviewed</p>
          <p className="mt-1">
            {formatDate(run.reviewed_at)}
          </p>
        </div>

      </div>

    </article>
  );
}

/* =====================================================
   ERROR DISPLAY
   ===================================================== */

function UnavailablePage({
  message,
}: {
  message: string;
}) {
  return (
    <main className="min-h-screen bg-[#F8F5ED] p-10 text-center text-[#14213D]">

      <h1 className="text-3xl font-black">
        Verification Center Unavailable
      </h1>

      <p className="mt-4">
        {message}
      </p>

      <Link
        href="/admin"
        className="mt-6 inline-block rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white"
      >
        Return to Dashboard
      </Link>

    </main>
  );
}

/* =====================================================
   MAIN VERIFICATION CENTER PAGE
   ===================================================== */

export default async function AdminVerificationPage({
  searchParams,
}: PageProps) {

  /* ADMINISTRATIVE AUTHORIZATION */

  const authorization =
    await requireAdminPermission(
      "verification.view"
    );

  if (!authorization.authorized) {
    return (
      <UnavailablePage
        message={authorization.reason}
      />
    );
  }

  /* VALIDATE FILTERS AND PAGINATION */

  const params = await searchParams;

  const requestedPage = Number(
    params.page ?? "1"
  );

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 100000
      ? requestedPage
      : 1;

  const reviewStatus =
    REVIEW_FILTERS.find(
      (filter) =>
        filter.value === params.status
    )?.value ?? "all";

  /* RETRIEVE LIVE VERIFICATION DATA */

  const result =
    await getAdminVerificationCenter({
      page,
      reviewStatus,
    });

  if (!result.success) {
    return (
      <UnavailablePage
        message={result.error}
      />
    );
  }

  const {
    statistics,
    runs,
    pagination,
    generatedAt,
  } = result.data;

  /* VERIFICATION RUN METRICS */

  const runMetrics = [
    {
      label: "Total Verification Runs",
      value: statistics.totalRuns,
      description:
        "All historical verification records.",
    },
    {
      label: "Awaiting Review",
      value: statistics.awaitingReview,
      description:
        "Completed or partial research awaiting review.",
    },
    {
      label: "In Review",
      value: statistics.inReview,
      description:
        "Verification records under human evaluation.",
    },
    {
      label: "Approved Runs",
      value: statistics.approvedRuns,
      description:
        "Verification records approved by administrators.",
    },
    {
      label: "Rejected Runs",
      value: statistics.rejectedRuns,
      description:
        "Verification records rejected during review.",
    },
    {
      label: "Needs More Evidence",
      value: statistics.needsMoreEvidence,
      description:
        "Records requiring additional investigation.",
    },
    {
      label: "Research Unavailable",
      value: statistics.failedRuns,
      description:
        "Failed or unavailable verification runs.",
    },
    {
      label: "Evidence Pages",
      value: statistics.totalEvidencePages,
      description:
        "Website evidence stored for verification.",
    },
  ];

  /* INDIVIDUAL FINDING METRICS */

  const findingMetrics = [
    {
      label: "Total AI Findings",
      value: statistics.totalFindings,
      description:
        "All individual AI-generated findings.",
    },
    {
      label: "Pending Findings",
      value: statistics.pendingFindings,
      description:
        "Findings awaiting human evaluation.",
    },
    {
      label: "Approved Findings",
      value: statistics.approvedFindings,
      description:
        "Findings accepted through human review.",
    },
    {
      label: "Rejected Findings",
      value: statistics.rejectedFindings,
      description:
        "Findings rejected by administrators.",
    },
    {
      label: "Findings Needing Evidence",
      value: statistics.findingsNeedingEvidence,
      description:
        "Findings requiring additional support.",
    },
    {
      label: "Conflicting Findings",
      value: statistics.conflictingFindings,
      description:
        "AI findings marked as conflicting.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-8">

      <div className="mx-auto max-w-[1500px]">

        {/* ===========================================
            VERIFICATION CENTER HEADER
            =========================================== */}

        <header className="rounded-[2rem] bg-[#14213D] p-8 text-white shadow-lg lg:p-10">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-4xl font-black sm:text-5xl">
            Verification Center
          </h1>

          <p className="mt-4 max-w-3xl leading-7 text-white/70">
            Evaluate AI-generated research, examine
            supporting evidence and maintain human
            oversight of information entering the
            IdeaBulb digital ministry directory.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">

            <Link
              href="/admin"
              className="rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D]"
            >
              Return to Dashboard
            </Link>

            <Link
              href="/admin/research"
              className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Research Queue
            </Link>

          </div>

        </header>

        {/* ===========================================
            VERIFICATION RUN OVERVIEW
            =========================================== */}

        <section className="mt-8">

          <div className="flex flex-wrap items-end justify-between gap-3">

            <div>

              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Live Database Overview
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Verification Overview
              </h2>

            </div>

            <p className="text-xs text-[#14213D]/55">
              Loaded: {formatDate(generatedAt)}
            </p>

          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">

            {runMetrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}

          </div>

        </section>

        {/* ===========================================
            AI FINDINGS OVERVIEW
            =========================================== */}

        <section className="mt-10">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Evidence Assessment
          </p>

          <h2 className="mt-2 text-3xl font-black">
            Individual AI Findings
          </h2>

          <p className="mt-3 text-sm leading-6 text-[#14213D]/60">
            Track individual findings across all
            verification records. Evidence status and
            human review status are evaluated separately.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">

            {findingMetrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}

          </div>

        </section>

        {/* ===========================================
            VERIFICATION RECORDS
            =========================================== */}

        <section className="mt-12">

          <div className="flex flex-wrap items-end justify-between gap-3">

            <div>

              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Administrative Review
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Verification Records
              </h2>

            </div>

            <p className="text-sm font-semibold text-[#14213D]/60">
              {pagination.totalRecords.toLocaleString()} matching records
            </p>

          </div>

          {/* REVIEW STATUS FILTERS */}

          <nav
            aria-label="Filter verification records"
            className="mt-6 flex flex-wrap gap-2"
          >

            {REVIEW_FILTERS.map((filter) => {

              const selected =
                reviewStatus === filter.value;

              return (
                <Link
                  key={filter.value}
                  href={pageUrl(1, filter.value)}
                  aria-current={
                    selected ? "page" : undefined
                  }
                  className={`rounded-full px-5 py-3 text-xs font-bold transition ${
                    selected
                      ? "bg-[#14213D] text-white"
                      : "border border-[#14213D]/15 bg-white text-[#14213D] hover:bg-[#DCAA25]/15"
                  }`}
                >
                  {filter.label}
                </Link>
              );

            })}

          </nav>

          {/* VERIFICATION RECORD LIST */}

          <div className="mt-6 space-y-6">

            {runs.length === 0 ? (

              <div className="rounded-3xl border border-[#14213D]/10 bg-white p-12 text-center">

                <h3 className="text-2xl font-black">
                  No Verification Records Found
                </h3>

                <p className="mt-4 text-sm leading-6 text-[#14213D]/60">
                  No records match the selected
                  review status and page.
                </p>

                <Link
                  href={pageUrl(1, "all")}
                  className="mt-6 inline-block rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white"
                >
                  View All Records
                </Link>

              </div>

            ) : (

              runs.map((run) => (
                <VerificationCard
                  key={run.id}
                  run={run}
                />
              ))

            )}

          </div>

          {/* PAGINATION */}

          {pagination.totalPages > 1 && (
            <nav
              aria-label="Verification record pages"
              className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#14213D]/10 bg-white p-5"
            >

              {pagination.hasPreviousPage ? (

                <Link
                  href={pageUrl(
                    page - 1,
                    reviewStatus
                  )}
                  className="rounded-full border border-[#14213D]/20 px-5 py-3 text-sm font-bold"
                >
                  Previous Page
                </Link>

              ) : (

                <span className="rounded-full border border-[#14213D]/10 px-5 py-3 text-sm text-[#14213D]/35">
                  Previous Page
                </span>

              )}

              <p className="text-sm font-bold">
                Page {pagination.page} of{" "}
                {pagination.totalPages}
              </p>

              {pagination.hasNextPage ? (

                <Link
                  href={pageUrl(
                    page + 1,
                    reviewStatus
                  )}
                  className="rounded-full bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
                >
                  Next Page
                </Link>

              ) : (

                <span className="rounded-full border border-[#14213D]/10 px-5 py-3 text-sm text-[#14213D]/35">
                  Next Page
                </span>

              )}

            </nav>
          )}

        </section>

        {/* ===========================================
            ADMINISTRATIVE FOOTER
            =========================================== */}

        <footer className="py-12 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI — Verification Management
          </p>

          <p className="mt-3 text-xs text-[#14213D]/45">
            AI research supports human judgment.
            It does not replace administrative accountability.
          </p>

        </footer>

      </div>

    </main>
  );
}
