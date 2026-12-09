
import Link from "next/link";

import ProgramEditor from "@/components/admin/ProgramEditor";

import {
  getAdminProgramDetails,
  type ProgramHistoryRecord,
  type ProgramSource,
} from "@/lib/admin-programs";

/* =====================================================
   IDEABULB.AI
   INDIVIDUAL PROGRAM MANAGEMENT
   COMPLETE PROGRAM EDITOR INTEGRATION
   ===================================================== */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Program Record | IdeaBulb Administration",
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
   DESIGN SYSTEM
   ===================================================== */

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-[#14213D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243553]";

const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-[#14213D]/20 bg-white px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED]";

const sectionClass =
  "scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";

/* =====================================================
   LABELS
   ===================================================== */

const verificationLabels: Record<string, string> = {
  pending: "Pending Research",
  researched: "Researched",
  verified: "Verified",
  needs_review: "Needs Review",
};

const activityLabels: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  unknown: "Not Verified",
};

const accessLabels: Record<string, string> = {
  free: "Free",
  paid: "Paid",
  donation: "Donation",
  registration_required: "Registration Required",
  unknown: "Not Verified",
};

const historyLabels: Record<string, string> = {
  create_program: "Program Created",
  update_program: "Program Updated",
  update_classifications: "Classifications Updated",
  apply_approved_findings: "Approved Findings Applied",
  verify_program: "Program Verified",
  request_additional_review: "Additional Review Requested",
  publish: "Program Published",
  unpublish: "Program Unpublished",
  mark_inactive: "Program Marked Inactive",
  reactivate: "Program Reactivated",
};

const fieldLabels: Record<string, string> = {
  name: "Program Name",
  description: "Description",
  program_type: "Online Experience",
  ministry_interests: "Ministry Interests",
  participation_url: "Participation URL",
  platform: "Platform",
  schedule: "Schedule",
  timezone: "Time Zone",
  access_type: "Access Requirements",
  verification_status: "Verification Status",
  activity_status: "Activity Status",
  is_published: "Publication Status",
  last_reviewed_at: "Last Reviewed",
};

/* =====================================================
   GENERAL UTILITIES
   ===================================================== */

function formatDate(value: string | null) {
  if (!value) {
    return "Not recorded";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function safeExternalUrl(
  value: string | null
): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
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

function formatHistoryValue(
  value: unknown
): string {
  if (value === null || value === undefined) {
    return "Not recorded";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    return value.length > 0
      ? value.map(String).join(", ")
      : "None";
  }

  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }

  return String(value) || "Not recorded";
}

/* =====================================================
   REUSABLE DISPLAY COMPONENTS
   ===================================================== */

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
        {eyebrow}
      </p>

      <h2 className="mt-2 text-2xl font-bold text-[#14213D]">
        {title}
      </h2>

      {description && (
        <p className="mt-3 max-w-4xl text-sm leading-7 text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}

function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?:
    | "neutral"
    | "green"
    | "amber"
    | "red"
    | "blue";
}) {
  const tones = {
    neutral:
      "border-slate-200 bg-slate-50 text-slate-600",

    green:
      "border-emerald-200 bg-emerald-50 text-emerald-700",

    amber:
      "border-amber-200 bg-amber-50 text-amber-800",

    red:
      "border-red-200 bg-red-50 text-red-700",

    blue:
      "border-blue-200 bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${tones[tone]}`}
    >
      {label}
    </span>
  );
}

function VerificationBadge({
  status,
}: {
  status: string;
}) {
  return (
    <StatusBadge
      label={
        verificationLabels[status] ??
        "Not Verified"
      }
      tone={
        status === "verified"
          ? "green"
          : status === "researched"
            ? "blue"
            : "amber"
      }
    />
  );
}

function ActivityBadge({
  status,
}: {
  status: string;
}) {
  return (
    <StatusBadge
      label={
        activityLabels[status] ??
        "Not Verified"
      }
      tone={
        status === "active"
          ? "green"
          : status === "inactive"
            ? "red"
            : "neutral"
      }
    />
  );
}

function PublicationBadge({
  published,
}: {
  published: boolean;
}) {
  return (
    <StatusBadge
      label={
        published
          ? "Published"
          : "Unpublished"
      }
      tone={
        published
          ? "green"
          : "neutral"
      }
    />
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
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-4">

      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-[#14213D]">
        {value || "Not recorded"}
      </p>

    </div>
  );
}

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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

      <p className="text-sm font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-3 text-4xl font-bold text-[#14213D]">
        {value.toLocaleString("en-US")}
      </p>

      <p className="mt-3 text-xs leading-6 text-slate-500">
        {description}
      </p>

    </div>
  );
}

function ReadinessItem({
  label,
  passed,
  description,
}: {
  label: string;
  passed: boolean;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-slate-100 p-4">

      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          passed
            ? "bg-emerald-100 text-emerald-700"
            : "bg-amber-100 text-amber-800"
        }`}
      >
        {passed ? "✓" : "!"}
      </span>

      <div className="min-w-0">

        <p className="text-sm font-semibold text-[#14213D]">
          {label}
        </p>

        <p className="mt-1 text-xs leading-6 text-slate-500">
          {description}
        </p>

        <p
          className={`mt-2 text-xs font-semibold ${
            passed
              ? "text-emerald-700"
              : "text-amber-700"
          }`}
        >
          {passed
            ? "Requirement satisfied"
            : "Requires attention"}
        </p>

      </div>

    </div>
  );
}

/* =====================================================
   ORGANIZATION SOURCE CARD
   ===================================================== */

function SourceCard({
  source,
}: {
  source: ProgramSource;
}) {
  const sourceUrl =
    safeExternalUrl(source.source_url);

  return (
    <article className="rounded-xl border border-slate-200 p-5">

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div className="min-w-0">

          <h3 className="break-words text-base font-bold text-[#14213D]">
            {source.source_title ||
              "Untitled Organization Source"}
          </h3>

          <p className="mt-2 text-xs font-medium text-slate-500">
            {formatLabel(source.source_type)}
          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <StatusBadge
            label={
              source.is_official_source
                ? "Recorded as Official"
                : "Unofficial Source"
            }
            tone={
              source.is_official_source
                ? "blue"
                : "neutral"
            }
          />

          <StatusBadge
            label={
              source.reviewed_at
                ? "Review Recorded"
                : "Not Reviewed"
            }
            tone={
              source.reviewed_at
                ? "blue"
                : "amber"
            }
          />

        </div>

      </div>

      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">
        {source.evidence_summary ||
          "No evidence summary has been recorded."}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">

        {source.supported_fields.map(
          (field, index) => (
            <span
              key={`${field}-${index}`}
              className="rounded-lg bg-[#F8F5ED] px-3 py-2 text-xs font-medium text-[#14213D]"
            >
              {fieldLabels[field] ??
                formatLabel(field)}
            </span>
          )
        )}

      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">

        <InformationField
          label="Date Collected"
          value={formatDate(source.created_at)}
        />

        <InformationField
          label="Last Reviewed"
          value={formatDate(source.reviewed_at)}
        />

      </div>

      <div className="mt-4">

        {sourceUrl ? (

          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-sm font-semibold text-[#14213D] underline decoration-[#DCAA25] underline-offset-4"
          >
            Open Source ↗
          </a>

        ) : (

          <p className="text-xs text-slate-500">
            No valid HTTPS source link is available.
          </p>

        )}

        <p className="mt-2 break-all text-xs text-slate-400">
          {source.source_url}
        </p>

      </div>

    </article>
  );
}

/* =====================================================
   PROGRAM CHANGE HISTORY CARD
   ===================================================== */

function HistoryCard({
  record,
}: {
  record: ProgramHistoryRecord;
}) {
  const creation =
    record.action === "create_program";

  return (
    <article className="rounded-xl border border-slate-200 p-5">

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div>

          <h3 className="text-lg font-bold text-[#14213D]">
            {historyLabels[record.action] ??
              formatLabel(record.action)}
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            {formatDate(record.created_at)}
          </p>

        </div>

        <StatusBadge
          label={formatLabel(
            record.administrator_role
          )}
          tone="blue"
        />

      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">

        <InformationField
          label="Administrator"
          value={record.administrator_name}
        />

        <InformationField
          label="Program at Time of Change"
          value={record.program_name}
        />

      </div>

      <div className="mt-4 rounded-xl bg-[#F8F5ED] p-4">

        <p className="text-xs font-bold uppercase tracking-wide text-[#9B7718]">
          Reason for Change
        </p>

        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-[#14213D]">
          {record.change_reason}
        </p>

      </div>

      <div className="mt-5">

        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Changed Fields
        </p>

        <div className="mt-3 flex flex-wrap gap-2">

          {record.changed_fields.map(
            (field, index) => (
              <span
                key={`${field}-${index}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-[#14213D]"
              >
                {fieldLabels[field] ??
                  formatLabel(field)}
              </span>
            )
          )}

        </div>

      </div>

      <details className="mt-5 rounded-xl border border-slate-200">

        <summary className="cursor-pointer px-4 py-4 text-sm font-semibold text-[#14213D]">
          {creation
            ? "View Initial Program Values"
            : "View Before & After Changes"}
        </summary>

        <div className="space-y-4 border-t border-slate-100 p-4">

          {record.changed_fields.map(
            (field, index) => (

              <div
                key={`${field}-${index}`}
                className="rounded-xl border border-slate-100 p-4"
              >

                <p className="mb-3 text-sm font-bold text-[#14213D]">
                  {fieldLabels[field] ??
                    formatLabel(field)}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">

                  {!creation && (

                    <div className="min-w-0 rounded-lg bg-slate-50 p-3">

                      <p className="text-xs font-semibold uppercase text-slate-500">
                        Previous Value
                      </p>

                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                        {formatHistoryValue(
                          record.previous_state[field]
                        )}
                      </p>

                    </div>

                  )}

                  <div className="min-w-0 rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] p-3">

                    <p className="text-xs font-semibold uppercase text-[#9B7718]">
                      {creation
                        ? "Initial Value"
                        : "New Value"}
                    </p>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#14213D]">
                      {formatHistoryValue(
                        record.new_state[field]
                      )}
                    </p>

                  </div>

                </div>

              </div>

            )
          )}

        </div>

      </details>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">

        <InformationField
          label="Supporting Source References"
          value={String(
            record.supporting_source_ids.length
          )}
        />

        <InformationField
          label="Approved Finding References"
          value={String(
            record.approved_finding_ids.length
          )}
        />

      </div>

      {record.verification_run_id && (

        <Link
          href={`/admin/verification/${record.verification_run_id}`}
          className="mt-4 inline-block text-sm font-semibold text-[#14213D] underline underline-offset-4"
        >
          View Associated Verification Run
        </Link>

      )}

      <p className="mt-5 break-all text-xs text-slate-400">
        History ID: {record.id}
      </p>

    </article>
  );
}

/* =====================================================
   ERROR STATE
   ===================================================== */

function ErrorState({
  status,
  message,
}: {
  status: number;
  message: string;
}) {
  return (
    <main className="min-h-screen bg-[#F8F5ED] px-5 py-12">

      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">

        <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
          IdeaBulb Administration
        </p>

        <h1 className="mt-3 text-3xl font-bold text-[#14213D]">
          {status === 404
            ? "Program Not Found"
            : status === 403
              ? "Access Restricted"
              : status === 401
                ? "Authentication Required"
                : "Program Record Unavailable"}
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">

          <Link
            href={
              status === 401
                ? "/sign-in"
                : "/admin/programs"
            }
            className={primaryButton}
          >
            {status === 401
              ? "Sign In"
              : "Program Management"}
          </Link>

          <Link
            href="/admin"
            className={secondaryButton}
          >
            Admin Dashboard
          </Link>

        </div>

      </div>

    </main>
  );
}

/* =====================================================
   MAIN INDIVIDUAL PROGRAM PAGE
   ===================================================== */

export default async function AdminProgramPage({
  params,
}: PageProps) {
  const { id } = await params;

  const result =
    await getAdminProgramDetails(id);

  if (!result.success) {
    return (
      <ErrorState
        status={result.status}
        message={result.error}
      />
    );
  }

  const {
    program,
    organization,
    sources,
    history,
    statistics,
    activeResearchInProgress,
    canEdit,
    editingEligibility,
    publicationReadiness,
    generatedAt,
  } = result.data;

  const participationUrl =
    safeExternalUrl(
      program.participation_url
    );

  const organizationWebsite =
    safeExternalUrl(
      organization.website
    );

  const navigation = [
    {
      id: "program-profile",
      label: "Program Profile",
    },
    {
      id: "classifications",
      label: "Classifications",
    },
    {
      id: "participation",
      label: "Participation",
    },
    {
      id: "organization",
      label: "Organization",
    },
    {
      id: "editing",
      label: "Editing",
    },
    {
      id: "sources",
      label: "Sources",
    },
    {
      id: "publication",
      label: "Publication Readiness",
    },
    {
      id: "history",
      label: "Change History",
    },
  ];

  const readinessChecks = [
    {
      label: "Parent Organization Published",
      passed:
        publicationReadiness.organizationPublished,
      description:
        "The parent organization must be approved for public directory visibility.",
    },
    {
      label: "Parent Organization Verified",
      passed:
        publicationReadiness.organizationReviewed,
      description:
        "The organization must complete its human verification process.",
    },
    {
      label: "Parent Organization Active",
      passed:
        publicationReadiness.organizationActive,
      description:
        "The organization must have confirmed active status.",
    },
    {
      label: "Program Verified",
      passed:
        publicationReadiness.programVerified,
      description:
        "Program information requires separate human verification.",
    },
    {
      label: "Program Active",
      passed:
        publicationReadiness.programActive,
      description:
        "Current program availability must be confirmed.",
    },
    {
      label: "Participation Link Recorded",
      passed:
        publicationReadiness.participationLinkAvailable,
      description:
        "A syntactically valid HTTPS participation link must be recorded. This check does not establish that the link works.",
    },
    {
      label: "Program-Specific Evidence",
      passed:
        publicationReadiness.verificationEvidenceRecorded,
      description:
        "Evidence must support this particular program rather than only its parent organization.",
    },
    {
      label: "No Active Research Lock",
      passed:
        !publicationReadiness.activeResearchInProgress,
      description:
        "Research must not be actively modifying the organization's review workflow.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8F5ED]">

      <div className="mx-auto max-w-[1600px] space-y-7 px-5 py-8 sm:px-8 lg:px-12">

        {/* =========================================
            BREADCRUMB NAVIGATION
            ========================================= */}

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500"
        >

          <Link
            href="/admin"
            className="hover:text-[#14213D]"
          >
            Administration
          </Link>

          <span>/</span>

          <Link
            href="/admin/programs"
            className="hover:text-[#14213D]"
          >
            Program Management
          </Link>

          <span>/</span>

          <span className="break-all text-[#14213D]">
            {program.name}
          </span>

        </nav>

        {/* =========================================
            PROGRAM HEADER
            ========================================= */}

        <section className="rounded-3xl bg-[#14213D] p-7 text-white shadow-sm sm:p-10">

          <div className="flex flex-col gap-7 xl:flex-row xl:items-start xl:justify-between">

            <div className="min-w-0 max-w-4xl">

              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#DCAA25]">
                Digital Program Record
              </p>

              <h1 className="mt-4 break-words text-3xl font-bold tracking-tight sm:text-5xl">
                {program.name}
              </h1>

              <Link
                href={`/admin/organizations/${organization.id}`}
                className="mt-4 inline-block text-lg font-medium text-white/75 hover:text-[#DCAA25]"
              >
                {organization.name}
              </Link>

              <p className="mt-5 max-w-3xl whitespace-pre-wrap break-words text-sm leading-7 text-white/75">
                {program.description ||
                  "No program description has been recorded."}
              </p>

              <div className="mt-6 flex flex-wrap gap-2">

                <PublicationBadge
                  published={
                    program.is_published
                  }
                />

                <VerificationBadge
                  status={
                    program.verification_status
                  }
                />

                <ActivityBadge
                  status={
                    program.activity_status
                  }
                />

              </div>

            </div>

            <div className="flex shrink-0 flex-wrap gap-3">

              <Link
                href="/admin/programs"
                className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                All Programs
              </Link>

              <Link
                href={`/admin/organizations/${organization.id}`}
                className="rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D] hover:bg-[#E6B943]"
              >
                Parent Organization
              </Link>

              {canEdit &&
                editingEligibility.eligible && (

                  <a
                    href="#editing"
                    className="rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20"
                  >
                    Edit Program
                  </a>

                )}

            </div>

          </div>

          <div className="mt-7 border-t border-white/10 pt-5">

            <p className="break-all text-xs text-white/50">
              Program ID: {program.id}
            </p>

            <p className="mt-2 text-xs text-white/50">
              Last updated:{" "}
              {formatDate(program.updated_at)}
            </p>

          </div>

        </section>

        {/* =========================================
            RECORD STATISTICS
            ========================================= */}

        <section className="grid gap-4 sm:grid-cols-3">

          <StatisticCard
            label="Organization Sources"
            value={
              statistics.totalOrganizationSources
            }
            description="Sources associated with the parent organization."
          />

          <StatisticCard
            label="Recorded Official Sources"
            value={
              statistics.officialOrganizationSources
            }
            description="Organization sources classified as official."
          />

          <StatisticCard
            label="Program History Records"
            value={
              statistics.totalHistoryRecords
            }
            description="Administrative changes recorded for this program."
          />

        </section>

        {/* =========================================
            SECTION NAVIGATION
            ========================================= */}

        <nav
          aria-label="Program record sections"
          className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >

          {navigation.map((item) => (

            <a
              key={item.id}
              href={`#${item.id}`}
              className="rounded-lg border border-slate-100 px-4 py-3 text-xs font-semibold text-[#14213D] transition hover:border-[#DCAA25] hover:bg-[#F8F5ED]"
            >
              {item.label}
            </a>

          ))}

        </nav>

        {/* =========================================
            PROGRAM PROFILE
            ========================================= */}

        <section
          id="program-profile"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="01 · Program Information"
            title="Program Profile"
            description="The current program information recorded in the IdeaBulb digital directory."
          />

          <div className="grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Program Name"
              value={program.name}
            />

            <InformationField
              label="Parent Organization"
              value={organization.name}
            />

            <InformationField
              label="Verification Status"
              value={
                verificationLabels[
                  program.verification_status
                ] ?? "Not Verified"
              }
            />

            <InformationField
              label="Activity Status"
              value={
                activityLabels[
                  program.activity_status
                ] ?? "Not Verified"
              }
            />

            <InformationField
              label="Publication Status"
              value={
                program.is_published
                  ? "Published"
                  : "Unpublished"
              }
            />

            <InformationField
              label="Last Recorded Review"
              value={formatDate(
                program.last_reviewed_at
              )}
            />

            <InformationField
              label="Date Created"
              value={formatDate(
                program.created_at
              )}
            />

            <InformationField
              label="Last Updated"
              value={formatDate(
                program.updated_at
              )}
            />

          </div>

          <div className="mt-5">

            <InformationField
              label="Program Description"
              value={program.description}
            />

          </div>

        </section>

        {/* =========================================
            CLASSIFICATIONS
            ========================================= */}

        <section
          id="classifications"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="02 · Discovery Intelligence"
            title="Program Classifications"
            description="These classifications help IdeaBulb understand what type of digital experience the program offers and which ministry interests it supports."
          />

          <div className="grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Online Experience"
              value={program.program_type}
            />

            <InformationField
              label="Access Requirements"
              value={
                accessLabels[
                  program.access_type
                ] ?? "Not Verified"
              }
            />

          </div>

          <div className="mt-6">

            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Ministry Interests
            </p>

            <div className="mt-4 flex flex-wrap gap-3">

              {program.ministry_interests.length >
              0 ? (

                program.ministry_interests.map(
                  (interest, index) => (

                    <span
                      key={`${interest}-${index}`}
                      className="rounded-xl border border-[#DCAA25]/20 bg-[#F8F5ED] px-4 py-3 text-sm font-medium text-[#14213D]"
                    >
                      {interest}
                    </span>

                  )
                )

              ) : (

                <p className="text-sm text-slate-500">
                  No ministry interests have been assigned.
                </p>

              )}

            </div>

          </div>

          <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-4">

            <p className="text-sm font-semibold text-[#14213D]">
              Classification Accuracy
            </p>

            <p className="mt-2 text-sm leading-7 text-slate-600">
              Interactive online groups, self-paced
              educational resources, recorded media
              and live worship experiences should
              remain distinguishable. A program
              offering educational content does not
              automatically constitute an interactive
              faith community.
            </p>

          </div>

        </section>

        {/* =========================================
            PARTICIPATION INFORMATION
            ========================================= */}

        <section
          id="participation"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="03 · Digital Accessibility"
            title="Participation Information"
            description="Review how someone would access or participate in this digital program."
          />

          <div className="grid gap-4 sm:grid-cols-2">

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
              label="Access Requirements"
              value={
                accessLabels[
                  program.access_type
                ] ?? "Not Verified"
              }
            />

          </div>

          <div className="mt-5 rounded-xl border border-slate-200 p-5">

            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Participation URL
            </p>

            <p className="mt-3 break-all text-sm text-[#14213D]">
              {program.participation_url ||
                "No participation URL recorded."}
            </p>

            {participationUrl && (

              <a
                href={participationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${primaryButton} mt-5`}
              >
                Open Participation Link ↗
              </a>

            )}

            <p className="mt-4 text-xs leading-6 text-slate-500">
              A recorded participation URL is not
              proof of current availability,
              affiliation or program verification.
            </p>

          </div>

        </section>

        {/* =========================================
            PARENT ORGANIZATION
            ========================================= */}

        <section
          id="organization"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="04 · Organization Relationship"
            title="Parent Organization"
            description="Every digital program belongs to an organization. Organization eligibility affects public directory visibility."
          />

          <div className="rounded-2xl border border-[#DCAA25]/25 bg-[#F8F5ED] p-6">

            <h3 className="break-words text-xl font-bold text-[#14213D]">
              {organization.name}
            </h3>

            <div className="mt-4 flex flex-wrap gap-2">

              <PublicationBadge
                published={
                  organization.is_published
                }
              />

              <VerificationBadge
                status={
                  organization.verification_status
                }
              />

              <ActivityBadge
                status={
                  organization.activity_status
                }
              />

            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">

              <InformationField
                label="Christian Tradition"
                value={organization.denomination}
              />

              <InformationField
                label="Organization Updated"
                value={formatDate(
                  organization.updated_at
                )}
              />

            </div>

            <p className="mt-5 break-all text-sm text-slate-600">
              {organization.website}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">

              <Link
                href={`/admin/organizations/${organization.id}`}
                className={primaryButton}
              >
                Manage Organization
              </Link>

              <Link
                href={`/admin/programs?organizationId=${encodeURIComponent(
                  organization.id
                )}`}
                className={secondaryButton}
              >
                All Organization Programs
              </Link>

              {organizationWebsite && (

                <a
                  href={organizationWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={secondaryButton}
                >
                  Organization Website ↗
                </a>

              )}

            </div>

          </div>

          {program.is_published &&
            !organization.is_published && (

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">

                <p className="text-sm font-semibold text-amber-800">
                  Public Visibility Restricted
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-700">
                  The program is marked published,
                  but its parent organization is
                  unpublished.
                </p>

              </div>

            )}

        </section>

        {/* =========================================
            ADMINISTRATIVE EDITING
            PROGRAM EDITOR FULLY INTEGRATED
            ========================================= */}

        <section
          id="editing"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="05 · Administrative Management"
            title="Program Editing"
            description="Program modifications require administrative permission, eligibility checks and a recorded reason for every change."
          />

          <div className="grid gap-4 sm:grid-cols-2">

            <ReadinessItem
              label="Administrative Permission"
              passed={canEdit}
              description="Only authorized administrators may modify program records."
            />

            <ReadinessItem
              label="Program Editing Eligibility"
              passed={editingEligibility.eligible}
              description="Eligibility is evaluated against the program and organization protection requirements."
            />

            <ReadinessItem
              label="Program Unpublished"
              passed={!program.is_published}
              description="Published records must follow the protected unpublication workflow before editing."
            />

            <ReadinessItem
              label="No Active Research Lock"
              passed={!activeResearchInProgress}
              description="Program editing is restricted while organization research is active."
            />

          </div>

          {/* =======================================
              AUTHORIZED PROGRAM EDITOR
              ======================================= */}

          {canEdit &&
            editingEligibility.eligible ? (

              <ProgramEditor
                key={`${program.id}-${program.updated_at}`}
                program={program}
                organizationName={organization.name}
                canEdit={canEdit}
                eligible={editingEligibility.eligible}
                blockers={editingEligibility.blockers}
              />

            ) : (

              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6">

                <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
                  Protected Program Record
                </p>

                <h3 className="mt-3 text-lg font-bold text-[#14213D]">
                  {canEdit
                    ? "Editing Currently Restricted"
                    : "Read-Only Access"}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {canEdit
                    ? "This program must satisfy all administrative editing requirements before its information can be modified."
                    : "Your current administrative role allows you to review this program but does not authorize changes."}
                </p>

                {editingEligibility.blockers.length >
                  0 && (

                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-800">

                    {editingEligibility.blockers.map(
                      (blocker, index) => (

                        <li key={index}>
                          {blocker}
                        </li>

                      )
                    )}

                  </ul>

                )}

                {program.is_published && (

                  <p className="mt-4 text-sm leading-7 text-amber-800">
                    Published programs are protected
                    from standard editing. A separate
                    authorized unpublication process
                    is required before modifications
                    can be made.
                  </p>

                )}

                {program.verification_status ===
                  "verified" && (

                  <p className="mt-4 text-sm leading-7 text-amber-800">
                    Verified program information
                    must follow the protected
                    review workflow before
                    changes are permitted.
                  </p>

                )}

              </div>

            )}

          <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-4">

            <p className="text-sm font-semibold text-[#14213D]">
              Administrative Accountability
            </p>

            <p className="mt-2 text-xs leading-6 text-slate-600">
              Program updates are submitted through
              the protected administrative API.
              Successful changes are recorded in
              program change history. Editing does
              not automatically authorize verification
              or publication.
            </p>

          </div>

        </section>

        {/* =========================================
            SUPPORTING SOURCES
            ========================================= */}

        <section
          id="sources"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="06 · Research & Evidence"
            title="Organization Supporting Sources"
            description="These sources belong to the parent organization. They are available for research context but are not automatically verified evidence for this individual program."
          />

          <div className="mb-5 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

            <p className="text-sm font-semibold text-[#14213D]">
              Program-Specific Evidence Required
            </p>

            <p className="mt-2 text-sm leading-7 text-slate-600">
              Confirming that an organization
              exists does not establish that
              every program it offers is active,
              accurately classified or available
              online.
            </p>

          </div>

          <p className="mb-5 text-xs text-slate-500">
            Showing {sources.length} of{" "}
            {statistics.totalOrganizationSources}{" "}
            organization sources.
          </p>

          {sources.length > 0 ? (

            <div className="space-y-4">

              {sources.map((source) => (

                <SourceCard
                  key={source.id}
                  source={source}
                />

              ))}

            </div>

          ) : (

            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">

              <p className="text-sm font-semibold text-[#14213D]">
                No Organization Sources Recorded
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Supporting evidence must be
                collected and reviewed.
              </p>

            </div>

          )}

          <Link
            href={`/admin/organizations/${organization.id}`}
            className={`${secondaryButton} mt-5`}
          >
            View Organization Research
          </Link>

        </section>

        {/* =========================================
            PUBLICATION READINESS
            ========================================= */}

        <section
          id="publication"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="07 · Publication Governance"
            title="Publication Readiness"
            description="This assessment identifies requirements for future publication approval. It does not authorize or perform publication."
          />

          <div className="mb-6 rounded-xl bg-[#14213D] p-6 text-white">

            <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
              Current Publication Assessment
            </p>

            <h3 className="mt-3 text-2xl font-bold">

              {program.is_published
                ? "Currently Marked Published"
                : publicationReadiness.readyForPublicationReview
                  ? "Ready for Publication Review"
                  : "Not Ready for Publication"}

            </h3>

            <p className="mt-3 text-sm leading-7 text-white/70">

              {program.is_published
                ? "This is the existing database publication status. It does not establish that the record satisfies every newly introduced verification requirement."
                : "Publication requires program-specific evidence, completed verification and separate administrative authorization."}

            </p>

          </div>

          <div className="grid gap-4 lg:grid-cols-2">

            {readinessChecks.map((check) => (

              <ReadinessItem
                key={check.label}
                label={check.label}
                passed={check.passed}
                description={check.description}
              />

            ))}

          </div>

          {publicationReadiness.blockers.length >
            0 && (

            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">

              <p className="text-sm font-bold text-amber-800">
                Publication Assessment Notes
              </p>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-800">

                {publicationReadiness.blockers.map(
                  (blocker, index) => (

                    <li key={index}>
                      {blocker}
                    </li>

                  )
                )}

              </ul>

            </div>

          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Separate Publication Approval"
              value="Required"
            />

            <InformationField
              label="Automatic Publication"
              value="Disabled"
            />

          </div>

          <p className="mt-5 text-xs leading-6 text-slate-500">
            This publication assessment is
            read-only. No program status is
            changed by viewing this section.
          </p>

        </section>

        {/* =========================================
            PROGRAM CHANGE HISTORY
            ========================================= */}

        <section
          id="history"
          className={sectionClass}
        >

          <SectionHeading
            eyebrow="08 · Administrative Accountability"
            title="Program Change History"
            description="Review recorded administrative actions, reasons for changes and previous program values."
          />

          <p className="mb-5 text-xs text-slate-500">
            Showing {history.length} of{" "}
            {statistics.totalHistoryRecords}{" "}
            recorded administrative changes.
          </p>

          {history.length > 0 ? (

            <div className="space-y-5">

              {history.map((record) => (

                <HistoryCard
                  key={record.id}
                  record={record}
                />

              ))}

            </div>

          ) : (

            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">

              <p className="text-base font-bold text-[#14213D]">
                No Program Change History
              </p>

              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-500">
                This program may have been
                created before the protected
                program history system was
                introduced. No historical
                administrative actions will
                be invented or reconstructed
                automatically.
              </p>

            </div>

          )}

        </section>

        {/* =========================================
            DATA GOVERNANCE
            ========================================= */}

        <section className="rounded-2xl bg-[#14213D] p-6 text-white">

          <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
            IdeaBulb Data Governance
          </p>

          <h2 className="mt-3 text-xl font-bold">
            Accuracy Before Publication
          </h2>

          <p className="mt-3 max-w-4xl text-sm leading-7 text-white/70">
            IdeaBulb's digital directory is
            designed to help people discover
            meaningful spiritual resources
            and participation opportunities.
            Program classifications, accessibility,
            availability and organization
            relationships must be represented
            accurately. Human review remains
            essential to maintaining trust.
          </p>

        </section>

        {/* =========================================
            FOOTER
            ========================================= */}

        <footer className="flex flex-col gap-3 border-t border-[#14213D]/10 py-5 text-xs text-slate-500 sm:flex-row sm:justify-between">

          <p>
            IdeaBulb.AI · Individual Program Management
          </p>

          <p>
            Data generated:{" "}
            {formatDate(generatedAt)}
          </p>

        </footer>

      </div>

    </main>
  );
}
