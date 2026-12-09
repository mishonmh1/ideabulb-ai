
import Link from "next/link";

import OrganizationEditor from "@/components/admin/OrganizationEditor";
import ApplyApprovedFindings from "@/components/admin/ApplyApprovedFindings";
import { buildApplyFindingsPreview } from "@/lib/admin-apply-findings-preview";
import { createAdminClient } from "@/lib/supabase/admin";

import { requireAdminPermission } from "@/lib/admin-auth";

import {
  getAdminOrganizationDetails,
  ORGANIZATION_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
  AFFIRMATION_STATUS_LABELS,
  ACTIVITY_STATUS_LABELS,
} from "@/lib/admin-organizations";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organization Management | IdeaBulb Administration",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

/* =====================================================
   SHARED DISPLAY COMPONENTS
   ===================================================== */

function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return (
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Chicago",
    }).format(date) + " CT"
  );
}

function safeExternalUrl(value: string | null) {
  if (!value) return null;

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

function StatusBadge({
  value,
  label,
}: {
  value: string;
  label?: string;
}) {
  const positive = [
    "approved",
    "verified",
    "active",
    "published",
    "affirming",
    "supported",
    "completed",
  ];

  const warning = [
    "pending",
    "researched",
    "needs_review",
    "needs_more_evidence",
    "partially_supported",
    "partial",
    "in_review",
    "mixed",
  ];

  const negative = [
    "rejected",
    "failed",
    "inactive",
    "non_affirming",
    "conflicting",
    "unavailable",
  ];

  const color = positive.includes(value)
    ? "border-green-200 bg-green-50 text-green-800"
    : warning.includes(value)
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : negative.includes(value)
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-slate-200 bg-slate-50 text-slate-600";

  return (
    <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${color}`}>
      {label ?? formatLabel(value)}
    </span>
  );
}

function InformationField({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-xl bg-[#F8F5ED] p-4">

      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-[#14213D]">
        {value || "Not recorded"}
      </p>

    </div>
  );
}

function StatisticCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <article className="rounded-xl border border-[#14213D]/10 bg-white p-5 shadow-sm">

      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-black">
        {value.toLocaleString()}
      </p>

      <div className="mt-3 h-1 w-8 rounded-full bg-[#DCAA25]" />

    </article>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>

      <h2 className="text-2xl font-black text-[#14213D]">
        {title}
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        {description}
      </p>

    </div>
  );
}

function TagList({
  values,
  emptyMessage,
}: {
  values: string[];
  emptyMessage: string;
}) {
  if (!values.length) {
    return (
      <p className="text-sm text-slate-500">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">

      {values.map((value, index) => (

        <span
          key={`${value}-${index}`}
          className="rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] px-3 py-2 text-xs font-semibold"
        >
          {value}
        </span>

      ))}

    </div>
  );
}

function ReadinessItem({
  label,
  passed,
}: {
  label: string;
  passed: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">

      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
          passed
            ? "bg-green-100 text-green-800"
            : "bg-amber-100 text-amber-800"
        }`}
      >
        {passed ? "âœ“" : "!"}
      </span>

      <div>

        <p className="text-sm font-semibold">
          {label}
        </p>

        <p className={`mt-1 text-xs ${
          passed
            ? "text-green-700"
            : "text-amber-800"
        }`}>
          {passed ? "Requirement met" : "Requires attention"}
        </p>

      </div>

    </div>
  );
}

function ExternalLink({
  value,
  label,
}: {
  value: string | null;
  label: string;
}) {
  const url = safeExternalUrl(value);

  if (!url) {
    return null;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex rounded-lg border border-[#14213D] bg-white px-4 py-2.5 text-xs font-bold text-[#14213D] hover:bg-[#F8F5ED]"
    >
      {label}
    </a>
  );
}

function EmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-[#F8F5ED] p-6 text-sm leading-6 text-slate-600">
      {message}
    </div>
  );
}

/* =====================================================
   INDIVIDUAL ORGANIZATION MANAGEMENT
   ===================================================== */

export default async function AdminOrganizationPage({
  params,
}: PageProps) {

  const { id } = await params;

  const result =
    await getAdminOrganizationDetails(id);

  if (!result.success) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-6 text-[#14213D]">

        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">

          <h1 className="text-2xl font-black">
            Organization Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <Link
            href="/admin/organizations"
            className="mt-6 inline-block rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
          >
            Return to Organization Directory
          </Link>

        </div>

      </main>
    );
  }

  const {
    organization,
    programs,
    sources,
    verificationRuns,
    latestVerification,
    latestFindings,
    approvedFindings,
    publicationReadiness,
    statistics,
    generatedAt,
  } = result.data;

  const initials = organization.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  const readiness = publicationReadiness;

  const editAuthorization =
    await requireAdminPermission("organizations.edit");

  const canEdit =
    editAuthorization.authorized &&
    (
      editAuthorization.admin.role === "super_admin" ||
      editAuthorization.admin.role === "admin"
    );

  let alreadyApplied = false;
  let auditHistoryAvailable = true;

  if (canEdit && latestVerification) {
    try {
      const supabase = createAdminClient();

      const { count, error } = await supabase
        .from("digital_organization_history")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("organization_id", organization.id)
        .eq("verification_run_id", latestVerification.id)
        .eq("action", "apply_approved_findings");

      if (error || count === null) {
        auditHistoryAvailable = false;
      } else {
        alreadyApplied = count > 0;
      }
    } catch {
      auditHistoryAvailable = false;
    }
  }

  const applyFindingsPreview = buildApplyFindingsPreview(
    result.data,
    {
      canApply: canEdit && auditHistoryAvailable,
      alreadyApplied,
    }
  );

  if (!auditHistoryAvailable) {
    applyFindingsPreview.blockers.push(
      "Organization audit history could not be checked. Applying findings is temporarily unavailable."
    );
    applyFindingsPreview.eligible = false;
  }

  const metrics = [
    {
      label: "Online Programs",
      value: statistics.totalPrograms,
    },
    {
      label: "Published Programs",
      value: statistics.publishedPrograms,
    },
    {
      label: "Research Sources",
      value: statistics.totalSources,
    },
    {
      label: "Official Sources",
      value: statistics.officialSources,
    },
    {
      label: "Verification Runs",
      value: statistics.totalVerificationRuns,
    },
    {
      label: "Review History Records",
      value: statistics.totalHistoryRecords,
    },
  ];

  const navigation = [
    { id: "profile", label: "Organization Profile" },
    { id: "editor", label: "Edit Organization" },
    { id: "classifications", label: "Classifications" },
    { id: "verification", label: "Verification" },
    { id: "findings", label: "Approved Findings" },
    { id: "apply-findings", label: "Apply Findings" },
    { id: "programs", label: "Programs" },
    { id: "sources", label: "Sources" },
    { id: "publication", label: "Publication Readiness" },
    { id: "record", label: "Record Information" },
  ];

  const readinessItems = [
    {
      label: "Verification research exists",
      passed: readiness.latestVerificationExists,
    },
    {
      label: "Latest verification received final human approval",
      passed: readiness.latestVerificationApproved,
    },
    {
      label: "Research website matches current website",
      passed: readiness.researchWebsiteMatches,
    },
    {
      label: "Completed or partial research analysis available",
      passed: readiness.researchAnalysisAvailable,
    },
    {
      label: "Organization identity approved",
      passed: readiness.identityApproved,
    },
    {
      label: "Official website approved",
      passed: readiness.websiteApproved,
    },
    {
      label: "All individual findings reviewed",
      passed: readiness.allFindingsReviewed,
    },
    {
      label: "No outstanding evidence requests",
      passed: readiness.noOutstandingEvidenceRequests,
    },
    {
      label: "No conflicting approved values",
      passed: readiness.noConflictingApprovedValues,
    },
    {
      label: "Organization not marked inactive",
      passed: readiness.organizationNotInactive,
    },
    {
      label: "No approved finding identifies the organization as inactive",
      passed: readiness.noApprovedInactiveFinding,
    },
    {
      label: "Human review safeguards intact",
      passed: readiness.humanReviewSafeguardsIntact,
    },
    {
      label: "No active research lock",
      passed: !readiness.activeResearchInProgress,
    },
    {
      label: "Directory profile verified",
      passed: readiness.directoryProfileVerified,
    },
  ];

  const completedRequirements =
    readinessItems.filter(
      (item) => item.passed
    ).length;

  const readinessPercentage = Math.round(
    completedRequirements /
      readinessItems.length *
      100
  );

  return (

    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-6 lg:px-10">

      <div className="mx-auto max-w-[1500px]">

        {/* ORGANIZATION HEADER */}

        <header className="rounded-3xl bg-[#14213D] p-7 text-white shadow-lg lg:p-10">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Organization Management
          </p>

          <div className="mt-6 flex flex-wrap items-start gap-5">

            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#DCAA25]/40 bg-white/5 text-3xl font-black text-[#DCAA25]">
              {initials || "IB"}
            </div>

            <div className="min-w-0 flex-1">

              <p className="text-xs font-bold uppercase tracking-wide text-white/60">
                {ORGANIZATION_TYPE_LABELS[
                  organization.organization_type
                ]}
              </p>

              <h1 className="mt-2 break-words text-3xl font-black sm:text-5xl">
                {organization.name}
              </h1>

              <p className="mt-3 break-all text-sm text-white/70">
                {organization.website}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">

                <StatusBadge
                  value={organization.verification_status}
                  label={
                    VERIFICATION_STATUS_LABELS[
                      organization.verification_status
                    ]
                  }
                />

                <StatusBadge
                  value={
                    organization.is_published
                      ? "published"
                      : "unpublished"
                  }
                />

                <StatusBadge
                  value={organization.activity_status}
                  label={
                    ACTIVITY_STATUS_LABELS[
                      organization.activity_status
                    ]
                  }
                />

              </div>

            </div>

          </div>

          <div className="mt-7 flex flex-wrap gap-3">

            <Link
              href="/admin/organizations"
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
            >
              Organization Directory
            </Link>

            <Link
              href="/admin"
              className="rounded-lg border border-white/25 px-5 py-3 text-sm font-bold"
            >
              Administrative Dashboard
            </Link>

            <Link
              href={`/admin/history?organizationId=${organization.id}`}
              className="rounded-lg border border-white/25 px-5 py-3 text-sm font-bold"
            >
              Verification Review History
            </Link>

            <ExternalLink
              value={organization.website}
              label="Visit Official Website"
            />

          </div>

        </header>

        {/* RECORD STATISTICS */}

        <section className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">

          {metrics.map((metric) => (

            <StatisticCard
              key={metric.label}
              {...metric}
            />

          ))}

        </section>

        {/* SECTION NAVIGATION */}

        <nav
          aria-label="Organization management sections"
          className="mt-7 rounded-xl border border-[#14213D]/10 bg-white p-4"
        >

          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Management Sections
          </p>

          <div className="mt-3 flex flex-wrap gap-2">

            {navigation.map((item) => (

              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-lg border border-slate-200 bg-[#F8F5ED] px-3 py-2.5 text-xs font-bold hover:border-[#DCAA25]"
              >
                {item.label}
              </a>

            ))}

          </div>

        </nav>

        {/* ORGANIZATION PROFILE */}

        <section
          id="profile"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Organization Profile"
            description="Current information stored in the IdeaBulb organization directory."
          />

          <div className="mt-6 grid gap-4 md:grid-cols-2">

            <InformationField
              label="Organization Name"
              value={organization.name}
            />

            <InformationField
              label="Organization Type"
              value={
                ORGANIZATION_TYPE_LABELS[
                  organization.organization_type
                ]
              }
            />

            <InformationField
              label="Official Website"
              value={organization.website}
            />

            <InformationField
              label="Website Domain"
              value={organization.domain}
            />

            <InformationField
              label="Christian Tradition"
              value={organization.denomination}
            />

            <InformationField
              label="Logo URL"
              value={organization.logo_url}
            />

          </div>

          <div className="mt-5 rounded-xl bg-[#F8F5ED] p-5">

            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Organization Description
            </p>

            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">
              {organization.description ||
                "No description recorded."}
            </p>

          </div>

          <div className="mt-6">
            <a
              href="#editor"
              className="inline-flex rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white hover:bg-[#243451]"
            >
              {canEdit
                ? "Manage Organization Profile"
                : "View Editing Restrictions"}
            </a>
          </div>

        </section>

        {/* ORGANIZATION EDITOR */}

        <section
          id="editor"
          className="mt-8 scroll-mt-6"
        >
          <OrganizationEditor
            key={`${organization.id}-${organization.updated_at}`}
            organizationId={organization.id}
            organizationName={organization.name}
            description={organization.description}
            logoUrl={organization.logo_url}
            keywords={organization.keywords}
            updatedAt={organization.updated_at}
            verificationStatus={organization.verification_status}
            isPublished={organization.is_published}
            activeResearchInProgress={
              readiness.activeResearchInProgress
            }
            canEdit={canEdit}
          />
        </section>

        {/* ORGANIZATION CLASSIFICATIONS */}

        <section
          id="classifications"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Organization Classifications"
            description="Current ministry interests, online experiences and recorded affirmation information."
          />

          <div className="mt-6 grid gap-5 lg:grid-cols-2">

            <article className="rounded-xl border border-slate-200 p-5">

              <h3 className="text-sm font-black">
                Ministry Interests
              </h3>

              <div className="mt-4">

                <TagList
                  values={organization.ministry_interests}
                  emptyMessage="No ministry interests assigned."
                />

              </div>

            </article>

            <article className="rounded-xl border border-slate-200 p-5">

              <h3 className="text-sm font-black">
                Online Experiences
              </h3>

              <div className="mt-4">

                <TagList
                  values={organization.online_experiences}
                  emptyMessage="No online experiences assigned."
                />

              </div>

            </article>

            <article className="rounded-xl border border-slate-200 p-5">

              <h3 className="text-sm font-black">
                LGBTQ+ Affirmation Status
              </h3>

              <div className="mt-4">

                <StatusBadge
                  value={organization.affirmation_status}
                  label={
                    AFFIRMATION_STATUS_LABELS[
                      organization.affirmation_status
                    ]
                  }
                />

              </div>

              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">

                {organization.affirmation_details ||
                  "No additional affirmation details recorded."}

              </p>

              {organization.affirmation_status === "unverified" && (

                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-500">
                  Unverified does not mean affirming
                  or non-affirming. Additional evidence
                  is required before assigning a
                  confirmed classification.
                </p>

              )}

            </article>

            <article className="rounded-xl border border-slate-200 p-5">

              <h3 className="text-sm font-black">
                Discovery Keywords
              </h3>

              <div className="mt-4">

                <TagList
                  values={organization.keywords}
                  emptyMessage="No discovery keywords recorded."
                />

              </div>

            </article>

          </div>

        </section>

        {/* VERIFICATION HISTORY */}

        <section
          id="verification"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Verification History"
            description="Research runs and human verification decisions associated with this organization."
          />

          {latestVerification ? (

            <article className="mt-6 rounded-xl bg-[#14213D] p-6 text-white">

              <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
                Latest Verification Record
              </p>

              <h3 className="mt-3 text-xl font-black">
                {latestVerification.organization_name}
              </h3>

              <div className="mt-4 flex flex-wrap gap-2">

                <StatusBadge
                  value={latestVerification.processing_status}
                />

                <StatusBadge
                  value={latestVerification.review_status}
                />

              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">

                {[
                  {
                    label: "Evidence Pages",
                    value: latestVerification.pages_retrieved,
                  },
                  {
                    label: "Latest Findings",
                    value: latestFindings.length,
                  },
                  {
                    label: "Approved Findings",
                    value: approvedFindings.length,
                  },
                ].map((item) => (

                  <div
                    key={item.label}
                    className="rounded-lg border border-white/15 bg-white/5 p-4"
                  >

                    <p className="text-xs text-white/60">
                      {item.label}
                    </p>

                    <p className="mt-2 text-2xl font-black">
                      {item.value}
                    </p>

                  </div>

                ))}

              </div>

              <p className="mt-5 text-xs text-white/70">
                Created: {formatDate(latestVerification.created_at)}
              </p>

              <p className="mt-2 text-xs text-white/70">
                Reviewed: {formatDate(latestVerification.reviewed_at)}
              </p>

              <p className="mt-3 text-sm text-white/80">
                Recommendation:{" "}
                {latestVerification.recommendation
                  ? formatLabel(
                      latestVerification.recommendation
                    )
                  : "Not recorded"}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">

                <Link
                  href={`/admin/verification/${latestVerification.id}`}
                  className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
                >
                  Open Verification Record
                </Link>

                <Link
                  href={`/admin/history?verificationRunId=${latestVerification.id}`}
                  className="rounded-lg border border-white/25 px-5 py-3 text-sm font-bold"
                >
                  View Review Decisions
                </Link>

              </div>

            </article>

          ) : (

            <EmptyState
              message="No verification research has been recorded for this organization. Use the Research Queue to initiate eligible research."
            />

          )}

          {verificationRuns.length > 0 && (

            <div className="mt-6 overflow-x-auto">

              <p className="mb-3 text-xs text-slate-500">
                Showing {verificationRuns.length} of{" "}
                {statistics.totalVerificationRuns} verification runs.
              </p>

              <table className="w-full min-w-[750px] text-left text-sm">

                <thead className="bg-[#F8F5ED]">

                  <tr>

                    {[
                      "Date",
                      "Processing",
                      "Review",
                      "Evidence",
                      "Record",
                    ].map((heading) => (

                      <th
                        key={heading}
                        scope="col"
                        className="p-4 text-xs font-bold"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {verificationRuns.map((run) => (

                    <tr
                      key={run.id}
                      className="border-b border-slate-200"
                    >

                      <td className="p-4">
                        {formatDate(run.created_at)}
                      </td>

                      <td className="p-4">
                        <StatusBadge value={run.processing_status} />
                      </td>

                      <td className="p-4">
                        <StatusBadge value={run.review_status} />
                      </td>

                      <td className="p-4">
                        {run.pages_retrieved}
                      </td>

                      <td className="p-4">

                        <Link
                          href={`/admin/verification/${run.id}`}
                          className="font-bold text-[#8B6B11] hover:underline"
                        >
                          View Record
                        </Link>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

          <Link
            href="/admin/research"
            className="mt-6 inline-block rounded-lg border border-[#14213D] px-5 py-3 text-sm font-bold hover:bg-[#F8F5ED]"
          >
            Open Research Queue
          </Link>

        </section>

        {/* APPROVED HUMAN FINDINGS */}

        <section
          id="findings"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Approved Verification Findings"
            description="Human-approved findings from the latest research record. These values have not necessarily been applied to the directory profile."
          />

          {latestVerification &&
            latestVerification.review_status !== "approved" && (

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                Individual findings may have been approved,
                but the latest verification record has not
                received final approval.
              </div>

          )}

          {approvedFindings.length === 0 ? (

            <EmptyState
              message="No approved findings are available from the latest verification record."
            />

          ) : (

            <div className="mt-6 grid gap-4 lg:grid-cols-2">

              {approvedFindings.map((finding) => (

                <article
                  key={finding.id}
                  className="rounded-xl border border-slate-200 p-5"
                >

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <h3 className="text-sm font-black">
                      {formatLabel(finding.field_name)}
                    </h3>

                    <StatusBadge value={finding.review_status} />

                  </div>

                  <div className="mt-4 rounded-lg bg-[#F8F5ED] p-4">

                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Human-Approved Value
                    </p>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm font-bold leading-6">
                      {finding.approved_value}
                    </p>

                  </div>

                  <div className="mt-4">

                    <StatusBadge value={finding.evidence_status} />

                  </div>

                  <details className="mt-4 rounded-lg border border-slate-200 p-3">

                    <summary className="cursor-pointer text-xs font-bold">
                      View Supporting Information
                    </summary>

                    <div className="mt-4 space-y-4 text-sm leading-6">

                      <div>

                        <p className="text-xs font-bold text-slate-500">
                          Original AI Proposal
                        </p>

                        <p className="mt-1 break-words">
                          {finding.proposed_value}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs font-bold text-slate-500">
                          Evidence Quote
                        </p>

                        <p className="mt-1 whitespace-pre-wrap break-words">
                          {finding.evidence_quote ||
                            "No quote recorded."}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs font-bold text-slate-500">
                          Evidence References
                        </p>

                        <p className="mt-1 break-all text-xs">
                          {finding.evidence_keys.join(", ") ||
                            "No references recorded."}
                        </p>

                      </div>

                      <div>

                        <p className="text-xs font-bold text-slate-500">
                          Administrative Review Notes
                        </p>

                        <p className="mt-1 whitespace-pre-wrap break-words">
                          {finding.review_notes ||
                            "No review notes recorded."}
                        </p>

                      </div>

                    </div>

                  </details>

                  <p className="mt-4 text-xs text-slate-500">
                    Reviewed: {formatDate(finding.reviewed_at)}
                  </p>

                </article>

              ))}

            </div>

          )}

          <div className="mt-6">
            <a
              href="#apply-findings"
              className="inline-flex rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white hover:bg-[#243451]"
            >
              Review Application Preview
            </a>
          </div>

        </section>

        {/* APPLY APPROVED FINDINGS */}

        <section
          id="apply-findings"
          className="mt-8 scroll-mt-6"
        >
          <ApplyApprovedFindings
            key={`${organization.id}-${organization.updated_at}-${latestVerification?.id ?? "none"}-${latestVerification?.updated_at ?? "none"}`}
            preview={applyFindingsPreview}
          />
        </section>

        {/* ONLINE PROGRAMS */}

        <section
          id="programs"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Programs & Connections"
            description="Online participation opportunities associated with this organization."
          />

          <p className="mt-4 text-xs text-slate-500">
            Showing {programs.length} of{" "}
            {statistics.totalPrograms} program records.
          </p>

          {programs.length === 0 ? (

            <EmptyState
              message="No online programs have been recorded for this organization."
            />

          ) : (

            <div className="mt-6 grid gap-4 lg:grid-cols-2">

              {programs.map((program) => (

                <article
                  key={program.id}
                  className="rounded-xl border border-slate-200 p-5"
                >

                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {formatLabel(program.program_type)}
                  </p>

                  <h3 className="mt-2 break-words text-lg font-black">
                    {program.name}
                  </h3>

                  <div className="mt-4 flex flex-wrap gap-2">

                    <StatusBadge value={program.verification_status} />

                    <StatusBadge value={program.activity_status} />

                    <StatusBadge
                      value={
                        program.is_published
                          ? "published"
                          : "unpublished"
                      }
                    />

                  </div>

                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
                    {program.description ||
                      "No program description recorded."}
                  </p>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">

                    <InformationField
                      label="Platform"
                      value={program.platform}
                    />

                    <InformationField
                      label="Schedule"
                      value={program.schedule}
                    />

                    <InformationField
                      label="Time Zone"
                      value={program.timezone}
                    />

                    <InformationField
                      label="Access Type"
                      value={formatLabel(program.access_type)}
                    />

                  </div>

                  <div className="mt-5">

                    <TagList
                      values={program.ministry_interests}
                      emptyMessage="No program interests assigned."
                    />

                  </div>

                  <div className="mt-5">

                    <ExternalLink
                      value={program.participation_url}
                      label="View Participation Link"
                    />

                  </div>

                  <p className="mt-4 text-xs text-slate-500">
                    Last reviewed: {formatDate(program.last_reviewed_at)}
                  </p>

                </article>

              ))}

            </div>

          )}

          <p className="mt-6 rounded-lg bg-slate-50 p-4 text-xs leading-6 text-slate-500">
            Program creation, editing and publication
            controls will be introduced in the Program
            Management phase.
          </p>

        </section>

        {/* RESEARCH SOURCES */}

        <section
          id="sources"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Organization Research Sources"
            description="Directory source records supporting organization information and classifications."
          />

          <p className="mt-4 text-xs text-slate-500">
            Showing {sources.length} of{" "}
            {statistics.totalSources} source records.
          </p>

          {sources.length === 0 ? (

            <EmptyState
              message="No directory research sources have been recorded for this organization."
            />

          ) : (

            <div className="mt-6 space-y-4">

              {sources.map((source) => (

                <article
                  key={source.id}
                  className="rounded-xl border border-slate-200 p-5"
                >

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <div className="min-w-0">

                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {formatLabel(source.source_type)}
                      </p>

                      <h3 className="mt-2 break-words text-base font-black">
                        {source.source_title ||
                          "Untitled Research Source"}
                      </h3>

                    </div>

                    <StatusBadge
                      value={
                        source.is_official_source
                          ? "verified"
                          : "unverified"
                      }
                      label={
                        source.is_official_source
                          ? "Marked Official"
                          : "Not Marked Official"
                      }
                    />

                  </div>

                  <p className="mt-3 break-all text-xs text-[#8B6B11]">
                    {source.source_url}
                  </p>

                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
                    {source.evidence_summary ||
                      "No evidence summary recorded."}
                  </p>

                  <div className="mt-4">

                    <p className="mb-2 text-xs font-bold text-slate-500">
                      Supported Fields
                    </p>

                    <TagList
                      values={
                        source.supported_fields.map(formatLabel)
                      }
                      emptyMessage="No supported fields recorded."
                    />

                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-4">

                    <ExternalLink
                      value={source.source_url}
                      label="Open Research Source"
                    />

                    <p className="text-xs text-slate-500">
                      Reviewed: {formatDate(source.reviewed_at)}
                    </p>

                  </div>

                </article>

              ))}

            </div>

          )}

          <p className="mt-6 rounded-lg bg-slate-50 p-4 text-xs leading-6 text-slate-500">
            These are stored directory sources. Full
            verification evidence and extracted website
            content remain available in the associated
            Verification Center records.
          </p>

        </section>

        {/* PUBLICATION READINESS */}

        <section
          id="publication"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Publication Readiness"
            description="Advisory assessment of current research and directory requirements. This assessment does not authorize publication."
          />

          <div className="mt-6 grid gap-4 md:grid-cols-2">

            <article className="rounded-xl bg-[#14213D] p-6 text-white">

              <p className="text-xs font-bold uppercase tracking-wide text-[#DCAA25]">
                Current Publication Status
              </p>

              <h3 className="mt-4 text-3xl font-black">
                {organization.is_published
                  ? "Published"
                  : "Unpublished"}
              </h3>

              <p className="mt-3 text-sm leading-7 text-white/70">
                This reflects the existing directory
                publication flag, not a new publication
                decision.
              </p>

            </article>

            <article className="rounded-xl border border-slate-200 p-6">

              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Readiness Requirements
              </p>

              <p className="mt-3 text-4xl font-black">
                {completedRequirements}/{readinessItems.length}
              </p>

              <div
                role="progressbar"
                aria-label="Publication readiness requirements"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={readinessPercentage}
                className="mt-4 h-3 overflow-hidden rounded-full bg-[#F8F5ED]"
              >

                <div
                  className="h-full rounded-full bg-[#DCAA25]"
                  style={{
                    width: `${readinessPercentage}%`,
                  }}
                />

              </div>

              <p className="mt-4 text-sm font-bold">

                {readiness.readyForPublicationReview
                  ? "Ready for separate publication review"
                  : "Additional requirements remain"}

              </p>

            </article>

          </div>

          {organization.is_published &&
            !readiness.readyForPublicationReview && (

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-5">

                <h3 className="text-sm font-black text-amber-900">
                  Existing Published Organization
                </h3>

                <p className="mt-2 text-sm leading-7 text-amber-900">
                  This organization is already marked
                  as published but does not meet every
                  requirement of the newer verification
                  workflow. Its publication status has
                  not been changed automatically.
                </p>

              </div>

          )}

          <div className="mt-6 grid gap-3 lg:grid-cols-2">

            {readinessItems.map((item) => (

              <ReadinessItem
                key={item.label}
                {...item}
              />

            ))}

          </div>

          {readiness.blockers.length > 0 && (

            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">

              <h3 className="font-black text-amber-900">
                Outstanding Requirements
              </h3>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-900">

                {readiness.blockers.map((blocker) => (

                  <li key={blocker}>
                    {blocker}
                  </li>

                ))}

              </ul>

            </div>

          )}

          <div className="mt-6 rounded-xl bg-[#14213D] p-6 text-white">

            <h3 className="text-lg font-black text-[#DCAA25]">
              Separate Publication Authorization
            </h3>

            <p className="mt-3 text-sm leading-7 text-white/80">
              Research approval, profile verification
              and public directory publication are
              separate administrative decisions.
              Automatic publication is not permitted
              by this management workflow.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">

              <div className="rounded-lg border border-white/15 bg-white/5 p-4">

                <p className="text-xs text-white/60">
                  Automatic Publication
                </p>

                <p className="mt-2 font-bold">
                  Disabled
                </p>

              </div>

              <div className="rounded-lg border border-white/15 bg-white/5 p-4">

                <p className="text-xs text-white/60">
                  Separate Approval
                </p>

                <p className="mt-2 font-bold">
                  Required
                </p>

              </div>

            </div>

          </div>

          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-sm font-bold text-slate-500">
            Publication Controls â€” Coming Later
          </div>

        </section>

        {/* DIRECTORY RECORD INFORMATION */}

        <section
          id="record"
          className="mt-8 scroll-mt-6 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
        >

          <SectionHeading
            title="Directory Record Information"
            description="Administrative identifiers, timestamps and associated audit history."
          />

          <div className="mt-6 grid gap-4 md:grid-cols-2">

            <InformationField
              label="Organization ID"
              value={organization.id}
            />

            <InformationField
              label="Directory Slug"
              value={organization.slug}
            />

            <InformationField
              label="Date Created"
              value={formatDate(organization.created_at)}
            />

            <InformationField
              label="Last Updated"
              value={formatDate(organization.updated_at)}
            />

            <InformationField
              label="Last Directory Review"
              value={formatDate(organization.last_reviewed_at)}
            />

            <InformationField
              label="Latest Verification ID"
              value={latestVerification?.id ?? null}
            />

          </div>

          <div className="mt-6 flex flex-wrap gap-3">

            <Link
              href={`/admin/history?organizationId=${organization.id}`}
              className="rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
            >
              View Verification Review History
            </Link>

            <Link
              href={`/admin/organizations/history?organizationId=${encodeURIComponent(organization.id)}`}
              className="rounded-lg border border-[#DCAA25] bg-[#F8F5ED] px-5 py-3 text-sm font-bold text-[#14213D] hover:bg-[#DCAA25]/15"
            >
              View Organization Change History
            </Link>

            <Link
              href="/admin/organizations"
              className="rounded-lg border border-[#14213D] px-5 py-3 text-sm font-bold"
            >
              Return to Directory
            </Link>

          </div>

        </section>

        {/* FOOTER */}

        <footer className="py-10 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI â€” Private Administration Center
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Responsible discovery. Evidence-based verification.
            Human oversight.
          </p>

          <p className="mt-3 text-xs text-slate-400">
            Record retrieved: {formatDate(generatedAt)}
          </p>

        </footer>

      </div>

    </main>

  );
}

