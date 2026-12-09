
import Link from "next/link";

import FinalVerificationControls from "@/components/admin/FinalVerificationControls";

import FindingReviewControls from "@/components/admin/FindingReviewControls";

import {
  getAdminVerificationDetails,
  VERIFICATION_FIELD_LABELS,
  type FindingWithEvidence,
  type VerificationEvidence,
} from "@/lib/admin-verification";

import {
  requireAdminPermission,
  hasAdminPermission,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

/* =====================================================
   IDEABULB INDIVIDUAL VERIFICATION REVIEW
   ===================================================== */

/* =====================================================
   1. DISPLAY UTILITIES
   ===================================================== */

function formatStatus(value: string | null) {
  if (!value) return "Not Available";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function formatField(value: string) {
  return (
    VERIFICATION_FIELD_LABELS[value] ||
    formatStatus(value)
  );
}

function formatDate(value: string | null) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return (
    date.toLocaleString("en-US", {
      timeZone: "America/Chicago",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }) + " CT"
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

/* =====================================================
   2. STATUS BADGES
   ===================================================== */

function StatusBadge({
  status,
}: {
  status: string | null;
}) {

  const colors: Record<string, string> = {
    supported: "bg-green-100 text-green-800",
    approved: "bg-green-100 text-green-800",
    completed: "bg-green-100 text-green-800",

    partially_supported:
      "bg-amber-100 text-amber-800",

    pending: "bg-amber-100 text-amber-800",
    partial: "bg-amber-100 text-amber-800",

    conflicting: "bg-red-100 text-red-800",
    rejected: "bg-red-100 text-red-800",
    failed: "bg-red-100 text-red-800",
    unavailable: "bg-red-100 text-red-800",

    unverified: "bg-gray-100 text-gray-700",

    in_review: "bg-blue-100 text-blue-800",
    running: "bg-blue-100 text-blue-800",

    needs_more_evidence:
      "bg-orange-100 text-orange-800",

    needs_manual_review:
      "bg-orange-100 text-orange-800",

    ready_for_review:
      "bg-purple-100 text-purple-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-2 text-xs font-bold ${
        colors[status ?? ""] ||
        "bg-gray-100 text-gray-700"
      }`}
    >
      {formatStatus(status)}
    </span>
  );
}

/* =====================================================
   3. STATISTIC CARD
   ===================================================== */

function StatisticCard({
  label,
  value,
}: {
  label: string;
  value: number;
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

    </article>
  );
}

/* =====================================================
   4. EVIDENCE SOURCE COMPONENT
   ===================================================== */

function EvidenceSource({
  evidence,
  showContent = true,
}: {
  evidence: VerificationEvidence;
  showContent?: boolean;
}) {

  const url = safeExternalUrl(
    evidence.source_url
  );

  return (
    <article className="rounded-2xl border border-[#14213D]/10 bg-white p-5">

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="min-w-0 flex-1">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Website Evidence
          </p>

          <h4 className="mt-2 break-words font-black">
            {evidence.source_title ||
              "Untitled Website Source"}
          </h4>

        </div>

        <span className="rounded-full bg-[#F8F5ED] px-3 py-2 text-xs font-semibold">
          {evidence.evidence_key}
        </span>

      </div>

      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block break-all text-sm font-semibold text-[#8B6B11] underline"
        >
          {evidence.source_url}
        </a>
      ) : (
        <p className="mt-3 break-all text-sm">
          {evidence.source_url}
        </p>
      )}

      <p className="mt-3 text-xs text-[#14213D]/55">
        Retrieved: {formatDate(evidence.retrieved_at)}
      </p>

      {showContent && (
        <details className="mt-5 rounded-xl border border-[#14213D]/10 bg-[#F8F5ED] p-4">

          <summary className="cursor-pointer text-sm font-bold">
            View Extracted Website Content
          </summary>

          <div className="mt-4 max-h-[500px] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-white p-5 text-sm leading-7 text-[#14213D]/75">

            {evidence.extracted_content}

          </div>

          <p className="mt-3 text-xs text-[#14213D]/55">
            Stored website text from the original
            research session. This may not represent
            the complete or current webpage.
          </p>

        </details>
      )}

      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block rounded-full border border-[#14213D]/20 px-4 py-2 text-xs font-bold transition hover:bg-[#F8F5ED]"
        >
          Visit Original Source
        </a>
      )}

    </article>
  );
}

/* =====================================================
   5. INDIVIDUAL AI FINDING
   ===================================================== */

function FindingCard({
  finding,
  index,
  canReview,
  runReviewStatus,
  runProcessingStatus,
  websiteChanged,
}: {
  finding: FindingWithEvidence;
  index: number;
  canReview: boolean;
  runReviewStatus: string;
  runProcessingStatus: string;
  websiteChanged: boolean;
}) {

  const evidenceColors: Record<string, string> = {
    supported: "border-l-green-600",
    partially_supported: "border-l-amber-500",
    conflicting: "border-l-red-600",
    unverified: "border-l-gray-400",
  };

  return (
    <article
      id={`finding-${finding.id}`}
      className={`overflow-hidden rounded-3xl border border-[#14213D]/10 border-l-4 bg-white shadow-sm ${
        evidenceColors[finding.evidence_status] ||
        "border-l-gray-400"
      }`}
    >

      <div className="p-6 sm:p-8">

        {/* ===========================================
            FINDING HEADER
            =========================================== */}

        <div className="flex flex-wrap items-start justify-between gap-4">

          <div className="min-w-0 flex-1">

            <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
              Verification Finding{" "}
              {String(index + 1).padStart(2, "0")}
            </p>

            <h3 className="mt-3 text-2xl font-black">
              {formatField(finding.field_name)}
            </h3>

          </div>

          <div className="space-y-3">

            <div className="flex flex-wrap items-center gap-2">

              <span className="text-xs font-semibold text-[#14213D]/60">
                Evidence Status
              </span>

              <StatusBadge
                status={finding.evidence_status}
              />

            </div>

            <div className="flex flex-wrap items-center gap-2">

              <span className="text-xs font-semibold text-[#14213D]/60">
                Human Review
              </span>

              <StatusBadge
                status={finding.review_status}
              />

            </div>

          </div>

        </div>

        {/* ===========================================
            AI PROPOSED VALUE
            =========================================== */}

        <div className="mt-6 rounded-2xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            AI Proposed Value
          </p>

          <p className="mt-3 whitespace-pre-wrap break-words text-lg font-black">
            {finding.proposed_value ||
              "Not verified"}
          </p>

          <p className="mt-3 text-xs leading-5 text-[#14213D]/55">
            This is an AI-generated proposal.
            It is not an approved directory value.
          </p>

        </div>

        {/* ===========================================
            AI REASONING
            =========================================== */}

        <section className="mt-6">

          <h4 className="text-lg font-black">
            AI Explanation
          </h4>

          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#14213D]/75">

            {finding.explanation ||
              "No explanation was provided."}

          </p>

        </section>

        {/* ===========================================
            DIRECT EVIDENCE QUOTATION
            =========================================== */}

        <section className="mt-6">

          <h4 className="text-lg font-black">
            Supporting Evidence Quotation
          </h4>

          {finding.evidence_quote ? (

            <blockquote className="mt-4 whitespace-pre-wrap break-words rounded-r-xl border-l-4 border-[#DCAA25] bg-[#F8F5ED] p-5 text-sm italic leading-7 text-[#14213D]/80">

              {finding.evidence_quote}

            </blockquote>

          ) : (

            <div className="mt-4 rounded-xl bg-amber-50 p-5 text-sm text-amber-900">

              No direct supporting quotation
              was provided for this finding.

            </div>

          )}

          <p className="mt-3 text-xs leading-5 text-[#14213D]/55">
            Compare this quotation with the
            original stored evidence before
            making a review decision.
          </p>

        </section>

        {/* ===========================================
            LINKED EVIDENCE SOURCES
            =========================================== */}

        <section className="mt-8">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <h4 className="text-lg font-black">
              Supporting Website Sources
            </h4>

            <span className="text-xs font-bold text-[#14213D]/55">
              {finding.supportingEvidence.length} linked sources
            </span>

          </div>

          <div className="mt-4 space-y-4">

            {finding.supportingEvidence.length === 0 && (

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">

                <p className="text-sm font-bold text-amber-900">
                  No Linked Evidence
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-800">
                  This finding has no available
                  supporting website evidence.
                  Additional investigation may be
                  necessary before approval.
                </p>

              </div>

            )}

            {finding.supportingEvidence.map(
              (evidence) => (
                <EvidenceSource
                  key={evidence.id}
                  evidence={evidence}
                />
              )
            )}

          </div>

          {finding.missingEvidenceKeys.length > 0 && (

            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-5">

              <p className="text-sm font-black text-red-800">
                Missing Evidence References
              </p>

              <p className="mt-2 text-sm text-red-700">
                The following evidence references
                could not be located:
              </p>

              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-700">

                {finding.missingEvidenceKeys.map(
                  (key) => (
                    <li key={key}>{key}</li>
                  )
                )}

              </ul>

            </div>

          )}

        </section>

        {/* ===========================================
            EXISTING HUMAN REVIEW DECISION
            =========================================== */}

        {finding.review_status !== "pending" && (

          <section className="mt-8 rounded-2xl border border-[#14213D]/10 bg-[#F8F5ED] p-5">

            <h4 className="text-lg font-black">
              Recorded Human Review
            </h4>

            <div className="mt-4">

              <StatusBadge
                status={finding.review_status}
              />

            </div>

            {finding.approved_value && (

              <div className="mt-4">

                <p className="text-xs font-bold text-[#14213D]/55">
                  Approved Value
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words font-bold">
                  {finding.approved_value}
                </p>

              </div>

            )}

            {finding.review_notes && (

              <div className="mt-4">

                <p className="text-xs font-bold text-[#14213D]/55">
                  Administrator Notes
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
                  {finding.review_notes}
                </p>

              </div>

            )}

            <p className="mt-4 text-xs text-[#14213D]/55">
              Reviewed: {formatDate(finding.reviewed_at)}
            </p>

          </section>

        )}

        {/* ===========================================
            HUMAN REVIEW CONTROLS
            =========================================== */}

        <section className="mt-8 border-t border-[#14213D]/10 pt-6">

          <h4 className="text-lg font-black">
            Human Review Decision
          </h4>

          {websiteChanged ? (

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5">

              <p className="font-bold text-amber-900">
                Review Temporarily Restricted
              </p>

              <p className="mt-2 text-sm leading-6 text-amber-800">
                The organization website has changed
                since this research was collected.
                New research is required before
                additional review decisions can be made.
              </p>

            </div>

          ) : (

            <FindingReviewControls
              key={`${finding.id}-${finding.updated_at}`}
              findingId={finding.id}
              fieldName={finding.field_name}
              proposedValue={finding.proposed_value}
              evidenceStatus={finding.evidence_status}
              reviewStatus={finding.review_status}
              approvedValue={finding.approved_value}
              updatedAt={finding.updated_at}
              canReview={canReview}
              runReviewStatus={runReviewStatus}
              runProcessingStatus={runProcessingStatus}
            />

          )}

        </section>

      </div>

      {/* FINDING FOOTER */}

      <div className="flex flex-wrap justify-between gap-3 border-t border-[#14213D]/10 bg-[#F8F5ED]/50 px-6 py-4 text-xs text-[#14213D]/55 sm:px-8">

        <span>
          Finding created:{" "}
          {formatDate(finding.created_at)}
        </span>

        <span>
          Last updated:{" "}
          {formatDate(finding.updated_at)}
        </span>

      </div>

    </article>
  );
}

/* =====================================================
   6. ERROR PAGE
   ===================================================== */

function UnavailablePage({
  message,
}: {
  message: string;
}) {
  return (
    <main className="min-h-screen bg-[#F8F5ED] p-10 text-center text-[#14213D]">

      <h1 className="text-3xl font-black">
        Verification Record Unavailable
      </h1>

      <p className="mt-4">
        {message}
      </p>

      <Link
        href="/admin/verification"
        className="mt-6 inline-block rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white"
      >
        Return to Verification Center
      </Link>

    </main>
  );
}

/* =====================================================
   7. MAIN INDIVIDUAL VERIFICATION PAGE
   ===================================================== */

export default async function AdminVerificationDetailPage({
  params,
}: PageProps) {

  /* ===============================================
     ADMINISTRATIVE AUTHORIZATION
     =============================================== */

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

  const canReview = hasAdminPermission(
    authorization.admin,
    "verification.review"
  );

  /* ===============================================
     RETRIEVE VERIFICATION RECORD
     =============================================== */

  const { id } = await params;

  const result =
    await getAdminVerificationDetails(id);

  if (!result.success) {
    return (
      <UnavailablePage
        message={result.error}
      />
    );
  }

  const {
    run,
    organization,
    evidence,
    findings,
    statistics,
    generatedAt,
  } = result.data;

  const website = safeExternalUrl(
    organization.website
  );

  const reviewedFindings =
    statistics.approved +
    statistics.rejected +
    statistics.needsMoreEvidence;

  const reviewProgress =
    statistics.total > 0
      ? Math.round(
          (reviewedFindings /
            statistics.total) * 100
        )
      : 0;

  const organizationDetails = [
    {
      label: "Organization Type",
      value: formatStatus(
        organization.organization_type
      ),
    },
    {
      label: "Denomination",
      value: organization.denomination,
    },
    {
      label: "Affirmation Status",
      value: formatStatus(
        organization.affirmation_status
      ),
    },
    {
      label: "Activity Status",
      value: formatStatus(
        organization.activity_status
      ),
    },
    {
      label: "Verification Status",
      value: formatStatus(
        organization.verification_status
      ),
    },
    {
      label: "Publication Status",
      value: organization.is_published
        ? "Published"
        : "Unpublished",
    },
  ];

  const evidenceMetrics = [
    {
      label: "Total Findings",
      value: statistics.total,
    },
    {
      label: "Supported",
      value: statistics.supported,
    },
    {
      label: "Partially Supported",
      value: statistics.partiallySupported,
    },
    {
      label: "Conflicting",
      value: statistics.conflicting,
    },
    {
      label: "Unverified",
      value: statistics.unverified,
    },
    {
      label: "Evidence Pages",
      value: evidence.length,
    },
  ];

  const reviewMetrics = [
    {
      label: "Pending Review",
      value: statistics.pending,
    },
    {
      label: "Approved Findings",
      value: statistics.approved,
    },
    {
      label: "Rejected Findings",
      value: statistics.rejected,
    },
    {
      label: "Needs More Evidence",
      value: statistics.needsMoreEvidence,
    },
  ];

  const fieldGroups = [
    ...new Set(
      findings.map(
        (finding) => finding.field_name
      )
    ),
  ];

  const websiteChanged =
    run.website !== organization.website;

  /* ===============================================
     FINAL VERIFICATION APPROVAL REQUIREMENTS
     =============================================== */

  const canFinalize =
    canReview &&
    (
      authorization.admin.role === "super_admin" ||
      authorization.admin.role === "admin"
    );

  const approvedFindings = findings.filter(
    (finding) =>
      finding.review_status === "approved" &&
      typeof finding.approved_value === "string" &&
      finding.approved_value.trim().length > 0
  );

  const evidenceSupportedApprovals =
    approvedFindings.filter(
      (finding) =>
        finding.evidence_status === "supported" ||
        finding.evidence_status === "partially_supported"
    );

  const identityApproved =
    evidenceSupportedApprovals.some(
      (finding) =>
        finding.field_name === "organization_identity"
    );

  function normalizeVerificationWebsite(
    value: string
  ) {
    return value.trim().replace(/\/+$/, "");
  }

  const websiteApproved =
    evidenceSupportedApprovals.some(
      (finding) =>
        finding.field_name === "official_website" &&
        normalizeVerificationWebsite(
          finding.approved_value ?? ""
        ) === normalizeVerificationWebsite(
          organization.website
        )
    );

  const singletonFields = [
    "organization_identity",
    "official_website",
    "denomination",
    "affirmation_status",
    "activity_status",
  ];

  const conflictingApprovedValues =
    singletonFields.some((fieldName) => {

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

      return values.size > 1;

    });

  const inactiveFindingApproved =
    approvedFindings.some(
      (finding) =>
        finding.field_name === "activity_status" &&
        (finding.approved_value ?? "")
          .trim()
          .toLowerCase() === "inactive"
    );

  const organizationInactive =
    organization.activity_status === "inactive";

  return (
    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-8">

      <div className="mx-auto max-w-[1500px]">

        {/* ===========================================
            PAGE HEADER
            =========================================== */}

        <header className="rounded-[2rem] bg-[#14213D] p-8 text-white shadow-lg lg:p-10">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-4xl font-black sm:text-5xl">
            Individual Verification Review
          </h1>

          <h2 className="mt-5 break-words text-2xl font-bold text-[#DCAA25]">
            {run.organization_name}
          </h2>

          <p className="mt-3 max-w-3xl leading-7 text-white/70">
            Examine AI-generated findings,
            evaluate supporting evidence and
            prepare informed administrative
            review decisions.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">

            <Link
              href="/admin/verification"
              className="rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D]"
            >
              Verification Center
            </Link>

            <Link
              href="/admin/research"
              className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Research Queue
            </Link>

            <Link
              href="/admin"
              className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Dashboard
            </Link>

          </div>

        </header>

        {/* ===========================================
            CURRENT ORGANIZATION INFORMATION
            =========================================== */}

        <section className="mt-8 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm sm:p-8">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Current Directory Record
          </p>

          <h2 className="mt-3 break-words text-3xl font-black">
            {organization.name}
          </h2>

          {website ? (

            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block break-all text-sm font-semibold text-[#8B6B11] underline"
            >
              {organization.website}
            </a>

          ) : (

            <p className="mt-3 break-all text-sm">
              {organization.website}
            </p>

          )}

          <p className="mt-5 text-sm leading-7 text-[#14213D]/70">
            {organization.description ||
              "No organization description is available."}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

            {organizationDetails.map((detail) => (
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

          <div className="mt-6 grid gap-5 md:grid-cols-2">

            <div>

              <h3 className="text-sm font-black">
                Current Ministry Interests
              </h3>

              <div className="mt-3 flex flex-wrap gap-2">

                {organization.ministry_interests.length > 0
                  ? organization.ministry_interests.map(
                      (interest, index) => (
                        <span
                          key={`${interest}-${index}`}
                          className="rounded-full bg-[#F8F5ED] px-3 py-2 text-xs font-semibold"
                        >
                          {interest}
                        </span>
                      )
                    )
                  : (
                    <p className="text-sm text-[#14213D]/55">
                      Not identified
                    </p>
                  )}

              </div>

            </div>

            <div>

              <h3 className="text-sm font-black">
                Current Online Experiences
              </h3>

              <div className="mt-3 flex flex-wrap gap-2">

                {organization.online_experiences.length > 0
                  ? organization.online_experiences.map(
                      (experience, index) => (
                        <span
                          key={`${experience}-${index}`}
                          className="rounded-full bg-[#F8F5ED] px-3 py-2 text-xs font-semibold"
                        >
                          {experience}
                        </span>
                      )
                    )
                  : (
                    <p className="text-sm text-[#14213D]/55">
                      Not identified
                    </p>
                  )}

              </div>

            </div>

          </div>

          {organization.affirmation_details && (

            <div className="mt-6 rounded-xl bg-[#F8F5ED] p-5">

              <h3 className="text-sm font-black">
                Current Affirmation Details
              </h3>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">
                {organization.affirmation_details}
              </p>

            </div>

          )}

          {websiteChanged && (

            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">

              <p className="font-bold text-amber-900">
                Organization Website Has Changed
              </p>

              <p className="mt-3 break-all text-sm text-amber-800">
                Researched website: {run.website}
              </p>

              <p className="mt-2 break-all text-sm text-amber-800">
                Current website: {organization.website}
              </p>

              <p className="mt-3 text-sm text-amber-800">
                Individual review decisions are
                restricted until new research
                has been collected.
              </p>

            </div>

          )}

          <p className="mt-6 text-xs text-[#14213D]/55">
            Last reviewed:{" "}
            {formatDate(organization.last_reviewed_at)}
          </p>

        </section>

        {/* ===========================================
            VERIFICATION RUN OVERVIEW
            =========================================== */}

        <section className="mt-8 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm sm:p-8">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Research Session
          </p>

          <h2 className="mt-3 text-3xl font-black">
            Verification Run Overview
          </h2>

          <div className="mt-6 flex flex-wrap gap-4">

            <div>

              <p className="mb-2 text-xs font-bold text-[#14213D]/55">
                Processing Status
              </p>

              <StatusBadge
                status={run.processing_status}
              />

            </div>

            <div>

              <p className="mb-2 text-xs font-bold text-[#14213D]/55">
                Human Review Status
              </p>

              <StatusBadge
                status={run.review_status}
              />

            </div>

            <div>

              <p className="mb-2 text-xs font-bold text-[#14213D]/55">
                AI Recommendation
              </p>

              <StatusBadge
                status={run.recommendation}
              />

            </div>

          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

            {[
              {
                label: "AI Model",
                value: run.model ||
                  "Not available",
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
              {
                label: "Pages Retrieved",
                value:
                  run.pages_retrieved.toString(),
              },
              {
                label: "Research Started",
                value:
                  formatDate(run.started_at),
              },
              {
                label: "Research Completed",
                value:
                  formatDate(run.completed_at),
              },
              {
                label: "Human Review Required",
                value:
                  run.requires_human_review
                    ? "Yes"
                    : "No Ã¢â‚¬â€ investigate",
              },
              {
                label: "Automatic Publication",
                value:
                  run.can_auto_publish
                    ? "Enabled Ã¢â‚¬â€ investigate"
                    : "Prohibited",
              },
            ].map((detail) => (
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

          {/* RESEARCH WARNINGS */}

          {run.warnings.length > 0 && (

            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">

              <h3 className="font-black text-amber-900">
                Research Warnings
              </h3>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-800">

                {run.warnings.map(
                  (warning, index) => (
                    <li key={index}>
                      {warning}
                    </li>
                  )
                )}

              </ul>

            </div>

          )}

          {/* RESEARCH FAILURES */}

          {run.research_failures.length > 0 && (

            <details className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-5">

              <summary className="cursor-pointer font-black text-red-800">
                Website Retrieval Failures
                ({run.research_failures.length})
              </summary>

              <div className="mt-4 space-y-3">

                {run.research_failures.map(
                  (failure, index) => {

                    const item =
                      failure &&
                      typeof failure === "object"
                        ? failure as Record<
                            string,
                            unknown
                          >
                        : {};

                    return (
                      <div
                        key={index}
                        className="rounded-xl bg-white p-4 text-sm text-red-800"
                      >

                        <p className="break-all font-bold">

                          {typeof item.url === "string"
                            ? item.url
                            : "Unknown source"}

                        </p>

                        <p className="mt-2 break-words">

                          {typeof item.reason === "string"
                            ? item.reason
                            : "Retrieval unsuccessful."}

                        </p>

                      </div>
                    );

                  }
                )}

              </div>

            </details>

          )}

        </section>

        {/* ===========================================
            EVIDENCE ASSESSMENT METRICS
            =========================================== */}

        <section className="mt-10">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            AI Evidence Assessment
          </p>

          <h2 className="mt-2 text-3xl font-black">
            Finding Statistics
          </h2>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">

            {evidenceMetrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}

          </div>

        </section>

        {/* ===========================================
            HUMAN REVIEW PROGRESS
            =========================================== */}

        <section className="mt-10">

          <h2 className="text-3xl font-black">
            Human Review Progress
          </h2>

          <div className="mt-6 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div>

                <p className="text-sm font-bold text-[#14213D]/60">
                  Findings With Review Decisions
                </p>

                <p className="mt-2 text-3xl font-black">
                  {reviewedFindings} of{" "}
                  {statistics.total}
                </p>

              </div>

              <p className="text-4xl font-black text-[#8B6B11]">
                {reviewProgress}%
              </p>

            </div>

            <div
              role="progressbar"
              aria-label="Findings with review decisions"
              aria-valuenow={reviewProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-6 h-4 overflow-hidden rounded-full bg-[#F8F5ED]"
            >

              <div
                className="h-full rounded-full bg-[#DCAA25] transition-all"
                style={{
                  width: `${reviewProgress}%`,
                }}
              />

            </div>

            <p className="mt-4 text-xs leading-5 text-[#14213D]/55">
              Includes approved, rejected and
              additional-evidence decisions.
              This percentage does not indicate
              publication readiness.
            </p>

          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">

            {reviewMetrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}

          </div>

        </section>

        {/* ===========================================
            FINDING NAVIGATION
            =========================================== */}

        <section className="mt-10 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-black">
            Jump to Verification Field
          </h2>

          <nav
            aria-label="Verification fields"
            className="mt-5 flex flex-wrap gap-2"
          >

            {fieldGroups.map((field) => {

              const firstFinding =
                findings.find(
                  (finding) =>
                    finding.field_name === field
                );

              if (!firstFinding) return null;

              return (
                <a
                  key={field}
                  href={`#finding-${firstFinding.id}`}
                  className="rounded-full border border-[#14213D]/15 bg-[#F8F5ED] px-4 py-3 text-xs font-bold transition hover:bg-[#DCAA25]/20"
                >
                  {formatField(field)}
                </a>
              );

            })}

          </nav>

        </section>

        {/* ===========================================
            INDIVIDUAL VERIFICATION FINDINGS
            =========================================== */}

        <section className="mt-12">

          <div className="flex flex-wrap items-end justify-between gap-4">

            <div>

              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Evidence-Based Human Review
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Individual Verification Findings
              </h2>

            </div>

            <p className="text-sm font-bold text-[#14213D]/60">
              {findings.length} findings
            </p>

          </div>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-[#14213D]/65">
            Review each proposed value individually.
            Compare the AI explanation and evidence
            quotation against the stored website
            content before accepting a conclusion.
          </p>

          <div className="mt-6 space-y-8">

            {findings.length === 0 ? (

              <div className="rounded-3xl border border-[#14213D]/10 bg-white p-12 text-center">

                <h3 className="text-xl font-black">
                  No Verification Findings Available
                </h3>

                <p className="mt-4 text-sm text-[#14213D]/60">
                  This research record does not
                  contain individual findings.
                </p>

              </div>

            ) : (

              findings.map((finding, index) => (
                <FindingCard
                  key={finding.id}
                  finding={finding}
                  index={index}
                  canReview={canReview}
                  runReviewStatus={run.review_status}
                  runProcessingStatus={run.processing_status}
                  websiteChanged={websiteChanged}
                />
              ))

            )}

          </div>

        </section>

        {/* ===========================================
            DISCOVERED DIGITAL PLATFORMS
            =========================================== */}

        <section className="mt-12 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm sm:p-8">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Digital Connections
          </p>

          <h2 className="mt-3 text-3xl font-black">
            Discovered Online Platforms
          </h2>

          <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
            Platform links discovered during website
            research. These links are not automatically
            considered official or approved.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">

            {run.platform_links.length === 0 && (

              <p className="text-sm text-[#14213D]/55">
                No digital platform links were
                discovered during this research session.
              </p>

            )}

            {run.platform_links.map(
              (platform, index) => {

                const item =
                  platform &&
                  typeof platform === "object"
                    ? platform as Record<
                        string,
                        unknown
                      >
                    : {};

                const name =
                  typeof item.name === "string"
                    ? item.name
                    : "Digital Platform";

                const rawUrl =
                  typeof item.url === "string"
                    ? item.url
                    : "";

                const url =
                  safeExternalUrl(rawUrl);

                const evidenceUrl =
                  typeof item.evidenceUrl === "string"
                    ? safeExternalUrl(
                        item.evidenceUrl
                      )
                    : null;

                return (
                  <article
                    key={index}
                    className="rounded-2xl border border-[#14213D]/10 bg-[#F8F5ED] p-5"
                  >

                    <div className="flex flex-wrap items-center justify-between gap-3">

                      <h3 className="font-black">
                        {name}
                      </h3>

                      <StatusBadge
                        status="unverified"
                      />

                    </div>

                    <p className="mt-3 break-all text-sm text-[#14213D]/65">
                      {rawUrl ||
                        "No platform URL available"}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-3">

                      {url && (

                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[#14213D] px-4 py-2 text-xs font-bold text-white"
                        >
                          Visit Platform
                        </a>

                      )}

                      {evidenceUrl && (

                        <a
                          href={evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-[#14213D]/20 px-4 py-2 text-xs font-bold"
                        >
                          Discovery Source
                        </a>

                      )}

                    </div>

                  </article>
                );

              }
            )}

          </div>

        </section>

        {/* ===========================================
            COMPLETE WEBSITE EVIDENCE LIBRARY
            =========================================== */}

        <section className="mt-12">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Original Research Material
          </p>

          <h2 className="mt-2 text-3xl font-black">
            Website Evidence Library
          </h2>

          <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
            All stored website evidence collected
            during this verification session,
            including sources not linked to an
            individual finding.
          </p>

          <div className="mt-6 space-y-4">

            {evidence.length === 0 && (

              <div className="rounded-2xl border border-[#14213D]/10 bg-white p-8 text-sm text-[#14213D]/60">
                No website evidence is available
                for this verification record.
              </div>

            )}

            {evidence.map((source) => (
              <EvidenceSource
                key={source.id}
                evidence={source}
              />
            ))}

          </div>

        </section>

        {/* ===========================================
            FINAL VERIFICATION REVIEW
            =========================================== */}

        <section className="mt-12">

          {run.review_notes && (

            <div className="mb-6 rounded-2xl border border-[#14213D]/10 bg-white p-6">

              <h3 className="text-sm font-black">
                Existing Final Review Notes
              </h3>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">
                {run.review_notes}
              </p>

              {run.reviewed_at && (

                <p className="mt-3 text-xs text-[#14213D]/55">
                  Last reviewed: {formatDate(run.reviewed_at)}
                </p>

              )}

            </div>

          )}

          <FinalVerificationControls
            key={`${run.id}-${run.updated_at}`}
            verificationRunId={run.id}
            organizationName={organization.name}
            updatedAt={run.updated_at}
            reviewStatus={run.review_status}
            processingStatus={run.processing_status}
            analysisAvailable={run.analysis_available}
            requiresHumanReview={run.requires_human_review}
            canAutoPublish={run.can_auto_publish}
            canFinalize={canFinalize}
            websiteChanged={websiteChanged}
            organizationInactive={organizationInactive}
            totalFindings={statistics.total}
            pendingFindings={statistics.pending}
            approvedFindings={statistics.approved}
            rejectedFindings={statistics.rejected}
            findingsNeedingEvidence={statistics.needsMoreEvidence}
            identityApproved={identityApproved}
            websiteApproved={websiteApproved}
            conflictingApprovedValues={conflictingApprovedValues}
            inactiveFindingApproved={inactiveFindingApproved}
          />

        </section>

        {/* ===========================================
            PAGE FOOTER
            =========================================== */}

        <footer className="py-12 text-center">

          <Link
            href="/admin/verification"
            className="inline-block rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white"
          >
            Return to Verification Center
          </Link>

          <p className="mt-6 text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI Ã¢â‚¬â€ Individual Verification
          </p>

          <p className="mt-3 text-xs text-[#14213D]/45">
            Record loaded: {formatDate(generatedAt)}
          </p>

          <p className="mt-2 break-all text-xs text-[#14213D]/45">
            Verification ID: {run.id}
          </p>

        </footer>

      </div>

    </main>
  );
}
