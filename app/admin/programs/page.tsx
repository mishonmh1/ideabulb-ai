
import Link from "next/link";

import {
  getAdminPrograms,
  type AdminProgramWithOrganization,
  type NormalizedProgramFilters,
} from "@/lib/admin-programs";

import {
  PROGRAM_TYPES,
  PROGRAM_INTERESTS,
  PROGRAM_ACCESS_LABELS,
  PROGRAM_VERIFICATION_LABELS,
  PROGRAM_ACTIVITY_LABELS,
  type ProgramAccessType,
  type ProgramVerificationStatus,
  type ProgramActivityStatus,
} from "@/lib/admin-program-validation";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE PROGRAM MANAGEMENT DASHBOARD
   ===================================================== */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Program Management | IdeaBulb Administration",
  robots: {
    index: false,
    follow: false,
  },
};

/* =====================================================
   PAGE TYPES
   ===================================================== */

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

type PageProps = {
  searchParams: Promise<SearchParams>;
};

/* =====================================================
   DESIGN SYSTEM
   ===================================================== */

const NAVY = "#14213D";
const GOLD = "#DCAA25";

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-[#14213D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243553] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]";

const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-[#14213D]/20 bg-white px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED]";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#14213D] outline-none transition focus:border-[#DCAA25] focus:ring-2 focus:ring-[#DCAA25]/20";

/* =====================================================
   GENERAL UTILITIES
   ===================================================== */

function firstValue(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value)
    ? value[0]
    : value;
}

function formatDate(
  value: string | null
): string {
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
    timeZone: "UTC",
  }).format(date);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat(
    "en-US"
  ).format(value);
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

function accessLabel(value: string) {
  return (
    PROGRAM_ACCESS_LABELS[
      value as ProgramAccessType
    ] ?? "Not Verified"
  );
}

function verificationLabel(value: string) {
  return (
    PROGRAM_VERIFICATION_LABELS[
      value as ProgramVerificationStatus
    ] ?? "Not Verified"
  );
}

function activityLabel(value: string) {
  return (
    PROGRAM_ACTIVITY_LABELS[
      value as ProgramActivityStatus
    ] ?? "Not Verified"
  );
}

/* =====================================================
   FILTER URL BUILDER
   ===================================================== */

function buildDirectoryUrl(
  filters: NormalizedProgramFilters,
  overrides: Partial<
    NormalizedProgramFilters
  > = {}
): string {
  const merged = {
    ...filters,
    ...overrides,
  };

  const params = new URLSearchParams();

  if (merged.search) {
    params.set("search", merged.search);
  }

  if (merged.organizationId) {
    params.set(
      "organizationId",
      merged.organizationId
    );
  }

  if (merged.programType !== "all") {
    params.set(
      "programType",
      merged.programType
    );
  }

  if (merged.interest !== "all") {
    params.set(
      "interest",
      merged.interest
    );
  }

  if (merged.accessType !== "all") {
    params.set(
      "accessType",
      merged.accessType
    );
  }

  if (
    merged.verificationStatus !== "all"
  ) {
    params.set(
      "verificationStatus",
      merged.verificationStatus
    );
  }

  if (merged.activityStatus !== "all") {
    params.set(
      "activityStatus",
      merged.activityStatus
    );
  }

  if (
    merged.publicationStatus !== "all"
  ) {
    params.set(
      "publicationStatus",
      merged.publicationStatus
    );
  }

  if (merged.sort !== "newest") {
    params.set("sort", merged.sort);
  }

  if (merged.page > 1) {
    params.set(
      "page",
      String(merged.page)
    );
  }

  const query = params.toString();

  return query
    ? `/admin/programs?${query}`
    : "/admin/programs";
}

/* =====================================================
   STATUS BADGES
   ===================================================== */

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
  const tone =
    status === "verified"
      ? "green"
      : status === "researched"
        ? "blue"
        : status === "needs_review" ||
            status === "pending"
          ? "amber"
          : "neutral";

  return (
    <StatusBadge
      label={verificationLabel(status)}
      tone={tone}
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
      label={activityLabel(status)}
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

/* =====================================================
   STATISTICS CARD
   ===================================================== */

function StatisticCard({
  label,
  value,
  description,
  accent = false,
  href,
}: {
  label: string;
  value: number;
  description: string;
  accent?: boolean;
  href?: string;
}) {
  const content = (
    <>
      <p
        className={`text-sm font-medium ${
          accent
            ? "text-white/75"
            : "text-slate-500"
        }`}
      >
        {label}
      </p>

      <p
        className={`mt-3 text-4xl font-bold tracking-tight ${
          accent
            ? "text-[#DCAA25]"
            : "text-[#14213D]"
        }`}
      >
        {formatNumber(value)}
      </p>

      <p
        className={`mt-3 text-xs leading-relaxed ${
          accent
            ? "text-white/70"
            : "text-slate-500"
        }`}
      >
        {description}
      </p>
    </>
  );

  const classes = `block h-full rounded-2xl border p-5 shadow-sm transition ${
    accent
      ? "border-[#14213D] bg-[#14213D]"
      : "border-slate-200 bg-white"
  }`;

  if (href) {
    return (
      <Link
        href={href}
        className={`${classes} hover:-translate-y-0.5 hover:shadow-md`}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className={classes}>
      {content}
    </div>
  );
}

/* =====================================================
   FILTER SELECT COMPONENT
   ===================================================== */

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
  }[];
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500"
      >
        {label}
      </label>

      <select
        id={name}
        name={name}
        defaultValue={value}
        className={fieldClass}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* =====================================================
   PROGRAM INFORMATION FIELD
   ===================================================== */

function InformationField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-medium leading-relaxed text-[#14213D]">
        {value}
      </p>
    </div>
  );
}

/* =====================================================
   PROGRAM DIRECTORY CARD
   ===================================================== */

function ProgramCard({
  program,
  canEdit,
  filters,
}: {
  program: AdminProgramWithOrganization;
  canEdit: boolean;
  filters: NormalizedProgramFilters;
}) {
  const participationUrl =
    safeExternalUrl(
      program.participation_url
    );

  const organizationWebsite =
    safeExternalUrl(
      program.organization.website
    );

  const isLegacyCategory =
    !PROGRAM_TYPES.some(
      (type) =>
        type === program.program_type
    );

  const recordProtected =
    program.is_published ||
    program.verification_status ===
      "verified" ||
    program.activity_status ===
      "inactive" ||
    program.organization.activity_status ===
      "inactive";

  /*
    This is a preliminary display indicator.

    Actual editing eligibility is checked again
    on the individual program page and by SQL.
  */

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">

      {/* PROGRAM HEADER */}

      <div className="border-b border-slate-100 p-6">

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

          <div className="min-w-0">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              Digital Program
            </p>

            <h3 className="mt-2 break-words text-xl font-bold text-[#14213D]">
              {program.name}
            </h3>

            <Link
              href={`/admin/organizations/${program.organization_id}`}
              className="mt-2 inline-block break-words text-sm font-semibold text-slate-500 transition hover:text-[#14213D] hover:underline"
            >
              {program.organization.name}
            </Link>

          </div>

          <div className="flex flex-wrap gap-2">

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

        <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
          {program.description ||
            "No program description has been recorded."}
        </p>

      </div>

      {/* CLASSIFICATION INFORMATION */}

      <div className="p-6">

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          <InformationField
            label="Online Experience"
            value={
              program.program_type ||
              "Not classified"
            }
          />

          <InformationField
            label="Access Requirements"
            value={accessLabel(
              program.access_type
            )}
          />

          <InformationField
            label="Platform"
            value={
              program.platform ||
              "Not recorded"
            }
          />

          <InformationField
            label="Schedule"
            value={
              program.schedule ||
              "Not recorded"
            }
          />

          <InformationField
            label="Time Zone"
            value={
              program.timezone ||
              "Not recorded"
            }
          />

          <InformationField
            label="Last Reviewed"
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

        {isLegacyCategory && (
          <p className="mt-4 text-xs leading-relaxed text-amber-700">
            This program uses an existing
            legacy classification. Its original
            category has been preserved.
          </p>
        )}

        {/* MINISTRY INTERESTS */}

        <div className="mt-6">

          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Ministry Interests
          </p>

          <div className="mt-3 flex flex-wrap gap-2">

            {program.ministry_interests.length >
            0 ? (
              program.ministry_interests.map(
                (interest, index) => (
                  <span
                    key={`${interest}-${index}`}
                    className="rounded-lg bg-[#F8F5ED] px-3 py-2 text-xs font-medium text-[#14213D]"
                  >
                    {interest}
                  </span>
                )
              )
            ) : (
              <p className="text-sm text-slate-500">
                No ministry interests assigned.
              </p>
            )}

          </div>

        </div>

        {/* PARENT ORGANIZATION STATUS */}

        <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-4">

          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Parent Organization
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">

            <span className="mr-2 text-sm font-semibold text-[#14213D]">
              {program.organization.name}
            </span>

            <PublicationBadge
              published={
                program.organization.is_published
              }
            />

            <VerificationBadge
              status={
                program.organization.verification_status
              }
            />

            <ActivityBadge
              status={
                program.organization.activity_status
              }
            />

          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Christian tradition:{" "}
            {program.organization.denomination ||
              "Not Verified"}
          </p>

          {!program.organization.is_published &&
            program.is_published && (
              <p className="mt-3 text-xs font-medium leading-relaxed text-amber-800">
                This program is marked published,
                but its parent organization is
                unpublished. Public directory
                eligibility is restricted.
              </p>
            )}

        </div>

        {/* PARTICIPATION LINK */}

        <div className="mt-5 flex flex-wrap items-center gap-3">

          {participationUrl ? (
            <a
              href={participationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold text-[#14213D] underline decoration-[#DCAA25] underline-offset-4"
            >
              Open Participation Link ↗
            </a>
          ) : (
            <span className="text-xs text-slate-500">
              No valid HTTPS participation
              link recorded.
            </span>
          )}

          {organizationWebsite && (
            <a
              href={organizationWebsite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-slate-500 hover:text-[#14213D]"
            >
              Organization Website ↗
            </a>
          )}

        </div>

        <p className="mt-2 text-xs text-slate-400">
          Recorded links are not necessarily
          verified or operational.
        </p>

      </div>

      {/* ADMINISTRATIVE ACTIONS */}

      <div className="flex flex-col gap-4 border-t border-slate-100 bg-[#FCFBF8] px-6 py-5 lg:flex-row lg:items-center lg:justify-between">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Management Access
          </p>

          <p className="mt-1 text-sm text-slate-600">

            {!canEdit
              ? "Read-only access"
              : recordProtected
                ? "Protected record — review required before editing"
                : "Open record to check editing eligibility"}

          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <Link
            href={buildDirectoryUrl(
              filters,
              {
                organizationId:
                  program.organization_id,

                page: 1,
              }
            )}
            className={secondaryButton}
          >
            Organization Programs
          </Link>

          <Link
            href={`/admin/organizations/${program.organization_id}`}
            className={secondaryButton}
          >
            View Organization
          </Link>

          {canEdit &&
            program.organization.activity_status !== "inactive" && (
              <Link
                href={`/admin/programs/create?organizationId=${encodeURIComponent(
                  program.organization_id
                )}`}
                className={secondaryButton}
              >
                Add Program to Organization
              </Link>
            )}

          <Link
            href={`/admin/programs/${program.id}`}
            className={primaryButton}
          >
            {canEdit
              ? "Manage Program Record"
              : "View Program Record"}
          </Link>

        </div>

      </div>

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
          {status === 403
            ? "Access Restricted"
            : status === 401
              ? "Authentication Required"
              : "Program Directory Unavailable"}
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">

          <Link
            href={
              status === 401
                ? "/sign-in"
                : "/admin"
            }
            className={primaryButton}
          >
            {status === 401
              ? "Sign In"
              : "Admin Dashboard"}
          </Link>

          <Link
            href="/admin/programs"
            className={secondaryButton}
          >
            Reload Program Directory
          </Link>

        </div>

      </div>

    </main>
  );
}

/* =====================================================
   MAIN PROGRAM MANAGEMENT PAGE
   ===================================================== */

export default async function AdminProgramsPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const result = await getAdminPrograms({
    search: firstValue(params.search),

    organizationId: firstValue(
      params.organizationId
    ),

    programType: firstValue(
      params.programType
    ),

    interest: firstValue(
      params.interest
    ),

    accessType: firstValue(
      params.accessType
    ),

    verificationStatus: firstValue(
      params.verificationStatus
    ),

    activityStatus: firstValue(
      params.activityStatus
    ),

    publicationStatus: firstValue(
      params.publicationStatus
    ),

    sort: firstValue(params.sort),

    page: firstValue(params.page),
  });

  if (!result.success) {
    return (
      <ErrorState
        status={result.status}
        message={result.error}
      />
    );
  }

  const {
    programs,
    statistics,
    filters,
    pagination,
    canEdit,
    generatedAt,
  } = result.data;

  const createProgramUrl =
    filters.organizationId
      ? `/admin/programs/create?organizationId=${encodeURIComponent(
          filters.organizationId
        )}`
      : "/admin/programs/create";

  const filtered =
    Boolean(filters.search) ||
    Boolean(filters.organizationId) ||
    filters.programType !== "all" ||
    filters.interest !== "all" ||
    filters.accessType !== "all" ||
    filters.verificationStatus !== "all" ||
    filters.activityStatus !== "all" ||
    filters.publicationStatus !== "all";

  const firstRecord =
    programs.length > 0
      ? (pagination.page - 1) *
          pagination.pageSize +
        1
      : 0;

  const lastRecord =
    programs.length > 0
      ? firstRecord + programs.length - 1
      : 0;

  /*
    Statistics cards are global.

    Clicking a statistics card resets existing
    filters and opens the relevant global category.
  */

  const globalFilters: NormalizedProgramFilters = {
    search: "",
    organizationId: "",
    programType: "all",
    interest: "all",
    accessType: "all",
    verificationStatus: "all",
    activityStatus: "all",
    publicationStatus: "all",
    sort: "newest",
    page: 1,
  };

  return (
    <main className="min-h-screen bg-[#F8F5ED]">

      <div className="mx-auto max-w-[1600px] space-y-8 px-5 py-8 sm:px-8 lg:px-12">

        {/* =========================================
            PAGE HEADER
            ========================================= */}

        <section
          className="overflow-hidden rounded-3xl p-7 text-white shadow-sm sm:p-10"
          style={{
            backgroundColor: NAVY,
          }}
        >

          <div className="flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">

            <div className="max-w-3xl">

              <p
                className="text-xs font-bold uppercase tracking-[0.25em]"
                style={{
                  color: GOLD,
                }}
              >
                IdeaBulb Administration
              </p>

              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                Program Management
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
                Manage digital participation
                opportunities across IdeaBulb's
                organization directory. Review
                program information, ministry
                classifications, accessibility
                requirements and verification
                status.
              </p>

              <div className="mt-5 inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold">

                {canEdit
                  ? "Administrative Management Access"
                  : "Read-Only Review Access"}

              </div>

            </div>

            <div className="flex flex-wrap gap-3">

              <Link
                href="/admin"
                className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Admin Dashboard
              </Link>

              <Link
                href="/admin/organizations"
                className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Organization Directory
              </Link>

              {canEdit && (
                <Link
                  href={createProgramUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#E6B943]"
                >
                  <span aria-hidden="true" className="text-lg">
                    +
                  </span>

                  Create Program
                </Link>
              )}

            </div>

          </div>

        </section>

        {/* =========================================
            GLOBAL PROGRAM STATISTICS
            ========================================= */}

        <section>

          <div className="mb-5">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              Directory Overview
            </p>

            <h2 className="mt-2 text-2xl font-bold text-[#14213D]">
              Program Statistics
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Global database totals across all
              organizations. Select a statistic
              to filter the program directory.
            </p>

          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">

            <StatisticCard
              label="Total Programs"
              value={statistics.totalPrograms}
              description="All recorded digital participation opportunities."
              accent
              href="/admin/programs"
            />

            <StatisticCard
              label="Published"
              value={
                statistics.publishedPrograms
              }
              description="Records marked published, subject to parent organization eligibility."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  publicationStatus:
                    "published",
                }
              )}
            />

            <StatisticCard
              label="Unpublished"
              value={
                statistics.unpublishedPrograms
              }
              description="Programs not approved for public display."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  publicationStatus:
                    "unpublished",
                }
              )}
            />

            <StatisticCard
              label="Verified"
              value={
                statistics.verifiedPrograms
              }
              description="Records carrying a verified status."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  verificationStatus:
                    "verified",
                }
              )}
            />

            <StatisticCard
              label="Researched"
              value={
                statistics.researchedPrograms
              }
              description="Programs recorded with a researched status."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  verificationStatus:
                    "researched",
                }
              )}
            />

            <StatisticCard
              label="Pending Research"
              value={
                statistics.pendingPrograms
              }
              description="Programs awaiting research and verification."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  verificationStatus:
                    "pending",
                }
              )}
            />

            <StatisticCard
              label="Needs Review"
              value={
                statistics.programsNeedingReview
              }
              description="Records requiring additional administrative review."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  verificationStatus:
                    "needs_review",
                }
              )}
            />

            <StatisticCard
              label="Active"
              value={
                statistics.activePrograms
              }
              description="Programs marked active in the directory."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  activityStatus: "active",
                }
              )}
            />

            <StatisticCard
              label="Inactive"
              value={
                statistics.inactivePrograms
              }
              description="Programs marked inactive."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  activityStatus: "inactive",
                }
              )}
            />

            <StatisticCard
              label="Unverified Activity"
              value={
                statistics.unknownActivityPrograms
              }
              description="Programs with unconfirmed activity status."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  activityStatus: "unknown",
                }
              )}
            />

            <StatisticCard
              label="Free Programs"
              value={
                statistics.freePrograms
              }
              description="Programs recorded as free to access."
              href={buildDirectoryUrl(
                globalFilters,
                {
                  accessType: "free",
                }
              )}
            />

            <StatisticCard
              label="Participation Links"
              value={
                statistics.programsWithParticipationLinks
              }
              description="Programs containing a recorded participation URL."
            />

          </div>

        </section>

        {/* =========================================
            PROGRAM MANAGEMENT GUIDANCE
            ========================================= */}

        <section className="rounded-2xl border border-[#DCAA25]/30 bg-white p-6">

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

            <div className="max-w-3xl">

              <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
                Administrative Workflow
              </p>

              <h2 className="mt-2 text-xl font-bold text-[#14213D]">
                Organization-Based Program Management
              </h2>

              <p className="mt-3 text-sm leading-7 text-slate-600">
                Every digital program belongs
                to an existing organization.
                New programs begin unpublished,
                with pending verification and
                unconfirmed activity. Program
                information must be reviewed
                before separate publication
                approval.
              </p>

            </div>

            <div className="flex flex-wrap gap-3">

              <Link
                href="/admin/organizations"
                className={secondaryButton}
              >
                Select an Organization
              </Link>

              {canEdit && (
                <Link
                  href={createProgramUrl}
                  className={primaryButton}
                >
                  Create Digital Program
                </Link>
              )}

            </div>

          </div>

        </section>

        {/* =========================================
            SEARCH AND FILTERS
            ========================================= */}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">

          <div className="mb-6">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              Directory Controls
            </p>

            <h2 className="mt-2 text-2xl font-bold text-[#14213D]">
              Search & Filter Programs
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Find programs by name,
              organization, description,
              platform or classification.
            </p>

          </div>

          {filters.organizationId && (

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

              <div>

                <p className="text-sm font-semibold text-[#14213D]">
                  Organization Filter Active
                </p>

                <p className="mt-1 break-all text-xs text-slate-500">
                  {programs[0]?.organization.name ||
                    filters.organizationId}
                </p>

              </div>

              <div className="flex flex-wrap items-center gap-3">

                {canEdit && (
                  <Link
                    href={createProgramUrl}
                    className={primaryButton}
                  >
                    Add Digital Program
                  </Link>
                )}

                <Link
                  href={buildDirectoryUrl(
                    filters,
                    {
                      organizationId: "",
                      page: 1,
                    }
                  )}
                  className="text-sm font-semibold text-[#14213D] underline underline-offset-4"
                >
                  Remove Organization Filter
                </Link>

              </div>

            </div>

          )}

          <form
            action="/admin/programs"
            method="GET"
            className="space-y-6"
          >

            {filters.organizationId && (
              <input
                type="hidden"
                name="organizationId"
                value={
                  filters.organizationId
                }
              />
            )}

            <div>

              <label
                htmlFor="search"
                className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Search Programs
              </label>

              <input
                id="search"
                name="search"
                type="search"
                maxLength={150}
                defaultValue={
                  filters.search
                }
                placeholder="Search Bible studies, organizations, Zoom, prayer groups..."
                className={fieldClass}
              />

            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

              <FilterSelect
                name="programType"
                label="Online Experience"
                value={
                  filters.programType
                }
                options={[
                  {
                    value: "all",
                    label: "All Experiences",
                  },
                  ...PROGRAM_TYPES.map(
                    (type) => ({
                      value: type,
                      label: type,
                    })
                  ),
                ]}
              />

              <FilterSelect
                name="interest"
                label="Ministry Interest"
                value={filters.interest}
                options={[
                  {
                    value: "all",
                    label: "All Interests",
                  },
                  ...PROGRAM_INTERESTS.map(
                    (interest) => ({
                      value: interest,
                      label: interest,
                    })
                  ),
                ]}
              />

              <FilterSelect
                name="accessType"
                label="Access Requirements"
                value={
                  filters.accessType
                }
                options={[
                  {
                    value: "all",
                    label: "All Access Types",
                  },
                  ...Object.entries(
                    PROGRAM_ACCESS_LABELS
                  ).map(
                    ([value, label]) => ({
                      value,
                      label,
                    })
                  ),
                ]}
              />

              <FilterSelect
                name="verificationStatus"
                label="Verification Status"
                value={
                  filters.verificationStatus
                }
                options={[
                  {
                    value: "all",
                    label: "All Verification Statuses",
                  },
                  ...Object.entries(
                    PROGRAM_VERIFICATION_LABELS
                  ).map(
                    ([value, label]) => ({
                      value,
                      label,
                    })
                  ),
                ]}
              />

              <FilterSelect
                name="activityStatus"
                label="Activity Status"
                value={
                  filters.activityStatus
                }
                options={[
                  {
                    value: "all",
                    label: "All Activity Statuses",
                  },
                  ...Object.entries(
                    PROGRAM_ACTIVITY_LABELS
                  ).map(
                    ([value, label]) => ({
                      value,
                      label,
                    })
                  ),
                ]}
              />

              <FilterSelect
                name="publicationStatus"
                label="Publication Status"
                value={
                  filters.publicationStatus
                }
                options={[
                  {
                    value: "all",
                    label: "All Publication Statuses",
                  },
                  {
                    value: "published",
                    label: "Published",
                  },
                  {
                    value: "unpublished",
                    label: "Unpublished",
                  },
                ]}
              />

              <FilterSelect
                name="sort"
                label="Sort Programs"
                value={filters.sort}
                options={[
                  {
                    value: "newest",
                    label: "Newest First",
                  },
                  {
                    value: "oldest",
                    label: "Oldest First",
                  },
                  {
                    value: "name",
                    label: "Program Name (A–Z)",
                  },
                  {
                    value: "updated",
                    label: "Recently Updated",
                  },
                ]}
              />

            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">

              <button
                type="submit"
                className={primaryButton}
              >
                Apply Filters
              </button>

              <Link
                href={
                  filters.organizationId
                    ? `/admin/programs?organizationId=${encodeURIComponent(
                        filters.organizationId
                      )}`
                    : "/admin/programs"
                }
                className={secondaryButton}
              >
                Reset Filters
              </Link>

              {filters.organizationId && (
                <Link
                  href="/admin/programs"
                  className={secondaryButton}
                >
                  Show All Organizations
                </Link>
              )}

            </div>

          </form>

        </section>

        {/* =========================================
            PROGRAM DIRECTORY RESULTS
            ========================================= */}

        <section>

          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

            <div>

              <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
                Digital Directory
              </p>

              <h2 className="mt-2 text-2xl font-bold text-[#14213D]">
                {filtered
                  ? "Filtered Programs"
                  : "All Online Programs"}
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                {formatNumber(
                  pagination.totalRecords
                )}{" "}
                matching program
                {pagination.totalRecords === 1
                  ? ""
                  : "s"}
              </p>

            </div>

            <p className="text-xs text-slate-500">
              Showing {firstRecord}–{lastRecord}{" "}
              of{" "}
              {formatNumber(
                pagination.totalRecords
              )}
            </p>

          </div>

          {programs.length > 0 ? (

            <div className="space-y-5">

              {programs.map((program) => (

                <ProgramCard
                  key={program.id}
                  program={program}
                  canEdit={canEdit}
                  filters={filters}
                />

              ))}

            </div>

          ) : (

            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F8F5ED] text-2xl font-bold text-[#9B7718]">
                0
              </div>

              <h3 className="mt-5 text-xl font-bold text-[#14213D]">
                {pagination.totalRecords > 0
                  ? "Page Outside Available Results"
                  : "No Programs Found"}
              </h3>

              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-500">
                {pagination.totalRecords > 0
                  ? "Return to the first page to view the available programs."
                  : filtered
                    ? "No program records match your current search and filters. Try adjusting your selections."
                    : "No digital programs have been recorded in the organization directory."}
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-3">

                <Link
                  href={
                    pagination.totalRecords > 0
                      ? buildDirectoryUrl(
                          filters,
                          {
                            page: 1,
                          }
                        )
                      : "/admin/programs"
                  }
                  className={primaryButton}
                >
                  {pagination.totalRecords > 0
                    ? "Return to First Page"
                    : "Clear Filters"}
                </Link>

                <Link
                  href="/admin/organizations"
                  className={secondaryButton}
                >
                  Organization Directory
                </Link>

                {canEdit && (
                  <Link
                    href={createProgramUrl}
                    className="inline-flex items-center justify-center rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#E6B943]"
                  >
                    Create Digital Program
                  </Link>
                )}

              </div>

            </div>

          )}

        </section>

        {/* =========================================
            PAGINATION
            ========================================= */}

        {(pagination.totalPages > 1 ||
          pagination.page > 1) && (

          <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row">

            <p className="text-sm font-medium text-slate-500">
              Page{" "}
              {formatNumber(
                pagination.page
              )}{" "}
              of{" "}
              {formatNumber(
                pagination.totalPages
              )}
            </p>

            <div className="flex flex-wrap justify-center gap-2">

              {pagination.hasPreviousPage && (

                <Link
                  href={buildDirectoryUrl(
                    filters,
                    {
                      page: 1,
                    }
                  )}
                  className={secondaryButton}
                >
                  First
                </Link>

              )}

              {pagination.hasPreviousPage ? (

                <Link
                  href={buildDirectoryUrl(
                    filters,
                    {
                      page:
                        pagination.page - 1,
                    }
                  )}
                  className={secondaryButton}
                >
                  Previous
                </Link>

              ) : (

                <span className="rounded-xl border border-slate-100 px-5 py-3 text-sm text-slate-300">
                  Previous
                </span>

              )}

              {pagination.hasNextPage ? (

                <Link
                  href={buildDirectoryUrl(
                    filters,
                    {
                      page:
                        pagination.page + 1,
                    }
                  )}
                  className={primaryButton}
                >
                  Next
                </Link>

              ) : (

                <span className="rounded-xl border border-slate-100 px-5 py-3 text-sm text-slate-300">
                  Next
                </span>

              )}

            </div>

          </section>

        )}

        {/* =========================================
            DATA GOVERNANCE NOTICE
            ========================================= */}

        <section className="rounded-2xl bg-[#14213D] p-6 text-white">

          <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
            Data Governance
          </p>

          <h2 className="mt-3 text-lg font-bold">
            Human Review Remains Required
          </h2>

          <p className="mt-3 max-w-4xl text-sm leading-7 text-white/70">
            Program records, organization
            classifications and participation
            links must be supported by appropriate
            evidence. Administrative changes are
            recorded in protected change history.
            Creating or editing a program does not
            automatically authorize publication.
            Existing publication statuses are
            displayed as recorded in the database.
          </p>

        </section>

        {/* =========================================
            PAGE FOOTER
            ========================================= */}

        <footer className="flex flex-col gap-2 border-t border-[#14213D]/10 pb-5 pt-5 text-xs text-slate-500 sm:flex-row sm:justify-between">

          <p>
            IdeaBulb.AI · Administrative
            Program Management
          </p>

          <p>
            Data generated:{" "}
            {formatDate(generatedAt)} UTC
          </p>

        </footer>

      </div>

    </main>
  );
}
