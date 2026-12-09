
import Link from "next/link";

import { requireAdminPermission } from "@/lib/admin-auth";

import {
  getAdminOrganizations,
  ORGANIZATION_TRADITIONS,
  ORGANIZATION_INTERESTS,
  ORGANIZATION_EXPERIENCES,
  ORGANIZATION_TYPE_LABELS,
  VERIFICATION_STATUS_LABELS,
  AFFIRMATION_STATUS_LABELS,
  ACTIVITY_STATUS_LABELS,
  type AdminOrganization,
  type NormalizedOrganizationFilters,
} from "@/lib/admin-organizations";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organization Directory | IdeaBulb Administration",
  robots: {
    index: false,
    follow: false,
  },
};

type PageProps = {
  searchParams: Promise<
    Record<string, string | string[] | undefined>
  >;
};

/* =====================================================
   SHARED UTILITIES
   ===================================================== */

function getParam(
  value: string | string[] | undefined
) {
  return typeof value === "string" ? value : undefined;
}

function formatLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null) {
  if (!value) return "Not reviewed";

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
   PAGINATION
   ===================================================== */

function directoryUrl(
  filters: NormalizedOrganizationFilters,
  page: number
) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (
      key !== "page" &&
      value !== "all" &&
      value !== ""
    ) {
      params.set(key, String(value));
    }
  });

  params.set("page", String(page));

  return `/admin/organizations?${params.toString()}`;
}

/* =====================================================
   STATISTIC CARDS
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
    <article className="rounded-2xl border border-[#14213D]/10 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className={`mt-3 text-3xl font-black ${color}`}>
        {value.toLocaleString()}
      </p>

      <div className="mt-3 h-1 w-8 rounded-full bg-[#DCAA25]" />

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

/* =====================================================
   STATUS BADGES
   ===================================================== */

function StatusBadge({
  value,
  label,
}: {
  value: string;
  label?: string;
}) {
  const positive = [
    "verified",
    "published",
    "active",
    "affirming",
  ];

  const warning = [
    "pending",
    "researched",
    "needs_review",
    "mixed",
  ];

  const negative = [
    "inactive",
    "non_affirming",
  ];

  const styles = positive.includes(value)
    ? "border-green-200 bg-green-50 text-green-800"
    : warning.includes(value)
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : negative.includes(value)
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${styles}`}>
      {label ?? formatLabel(value)}
    </span>
  );
}

/* =====================================================
   FILTER COMPONENTS
   ===================================================== */

function FilterSelect({
  name,
  label,
  value,
  options,
  allLabel,
}: {
  name: string;
  label: string;
  value: string;
  options: ReadonlyArray<{
    value: string;
    label: string;
  }>;
  allLabel?: string;
}) {
  return (
    <div>
      <label
        htmlFor={`filter-${name}`}
        className="block text-xs font-bold uppercase tracking-wide text-slate-600"
      >
        {label}
      </label>

      <select
        id={`filter-${name}`}
        name={name}
        defaultValue={value}
        className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-[#14213D] focus:border-[#DCAA25] focus:outline-none"
      >
        {allLabel && (
          <option value="all">{allLabel}</option>
        )}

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

function arrayOptions(values: readonly string[]) {
  return values.map((value) => ({
    value,
    label: value,
  }));
}

function recordOptions(
  values: Readonly<Record<string, string>>
) {
  return Object.entries(values).map(
    ([value, label]) => ({
      value,
      label,
    })
  );
}

/* =====================================================
   ORGANIZATION CARD
   ===================================================== */

function OrganizationCard({
  organization,
  canViewHistory,
  canViewManagement,
  canEdit,
}: {
  organization: AdminOrganization;
  canViewHistory: boolean;
  canViewManagement: boolean;
  canEdit: boolean;
}) {
  const website = safeExternalUrl(
    organization.website
  );

  const initials = organization.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#14213D]/10 bg-white shadow-sm">

      {/* ORGANIZATION HEADER */}

      <div className="border-b border-[#14213D]/10 p-6">
        <div className="flex items-start gap-4">

          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#14213D] text-lg font-black text-[#DCAA25]">
            {initials || "IB"}
          </div>

          <div className="min-w-0 flex-1">

            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {ORGANIZATION_TYPE_LABELS[
                organization.organization_type
              ] ?? formatLabel(
                organization.organization_type
              )}
            </p>

            <h2 className="mt-1 break-words text-xl font-black text-[#14213D]">
              {organization.name}
            </h2>

            {website ? (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 block break-all text-xs font-medium text-[#8B6B11] hover:underline"
              >
                {organization.domain ||
                  organization.website}
              </a>
            ) : (
              <p className="mt-2 break-all text-xs text-slate-500">
                {organization.website}
              </p>
            )}

          </div>
        </div>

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

        </div>
      </div>

      {/* ORGANIZATION INFORMATION */}

      <div className="flex-1 space-y-5 p-6">

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Organization Description
          </p>

          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-[#14213D]/80">
            {organization.description
              ? organization.description.length > 350
                ? `${organization.description.slice(0, 350)}...`
                : organization.description
              : "No organization description recorded."}
          </p>
        </div>

        {/* CLASSIFICATIONS */}

        <div className="grid gap-3 sm:grid-cols-2">

          <div className="rounded-xl bg-[#F8F5ED] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Christian Tradition
            </p>

            <p className="mt-2 break-words text-sm font-bold text-[#14213D]">
              {organization.denomination ||
                "Not Verified"}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8F5ED] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Activity Status
            </p>

            <div className="mt-2">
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

        {/* AFFIRMATION STATUS */}

        <div className="rounded-xl border border-slate-200 p-4">

          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            LGBTQ+ Affirmation Status
          </p>

          <div className="mt-3">
            <StatusBadge
              value={organization.affirmation_status}
              label={
                AFFIRMATION_STATUS_LABELS[
                  organization.affirmation_status
                ]
              }
            />
          </div>

          {organization.affirmation_details && (
            <p className="mt-3 break-words text-xs leading-6 text-slate-600">
              {organization.affirmation_details.length > 200
                ? `${organization.affirmation_details.slice(0, 200)}...`
                : organization.affirmation_details}
            </p>
          )}

          {organization.affirmation_status === "unverified" && (
            <p className="mt-3 text-xs leading-5 text-slate-500">
              No confirmed affirmation classification
              is currently recorded.
            </p>
          )}

        </div>

        {/* MINISTRY INTERESTS */}

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Ministry Interests
          </p>

          {organization.ministry_interests.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {organization.ministry_interests.map(
                (interest, index) => (
                  <span
                    key={`${interest}-${index}`}
                    className="rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] px-3 py-2 text-xs font-semibold text-[#14213D]"
                  >
                    {interest}
                  </span>
                )
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              No ministry interests assigned.
            </p>
          )}
        </div>

        {/* ONLINE EXPERIENCES */}

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Online Experiences
          </p>

          {organization.online_experiences.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {organization.online_experiences.map(
                (experience, index) => (
                  <span
                    key={`${experience}-${index}`}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#14213D]"
                  >
                    {experience}
                  </span>
                )
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              No online experiences assigned.
            </p>
          )}
        </div>

        {/* DIRECTORY TIMESTAMPS */}

        <div className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2">

          <div>
            <p className="text-xs font-semibold text-slate-500">
              Date Added
            </p>

            <p className="mt-1 text-xs font-bold">
              {formatDate(organization.created_at)} CT
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500">
              Last Reviewed
            </p>

            <p className="mt-1 text-xs font-bold">
              {organization.last_reviewed_at
                ? `${formatDate(organization.last_reviewed_at)} CT`
                : "Not reviewed"}
            </p>
          </div>

        </div>
      </div>

      {/* ORGANIZATION ACTIONS */}

      <div className="space-y-3 border-t border-[#14213D]/10 bg-slate-50 p-5">

        {canViewManagement ? (
          <Link
            href={`/admin/organizations/${organization.id}`}
            className="flex w-full items-center justify-between rounded-lg bg-[#14213D] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#243451]"
          >
            {canEdit
              ? "Manage Organization"
              : "View Organization"}

            <span className="text-[#DCAA25]">
              &rarr;
            </span>
          </Link>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold text-slate-500">
            Organization Management Restricted
          </div>
        )}

        {canViewHistory && (
          <div className="grid gap-2">

            <Link
              href={`/admin/organizations/history?organizationId=${encodeURIComponent(organization.id)}`}
              className="flex items-center justify-between rounded-lg border border-[#DCAA25]/50 bg-[#F8F5ED] px-4 py-3 text-xs font-bold text-[#14213D] transition hover:bg-[#DCAA25]/15"
            >
              Organization Change History

              <span className="text-[#8B6B11]">
                &rarr;
              </span>
            </Link>

            <Link
              href={`/admin/history?organizationId=${encodeURIComponent(organization.id)}`}
              className="flex items-center justify-between rounded-lg border border-[#14213D]/20 bg-white px-4 py-3 text-xs font-bold text-[#14213D] hover:bg-[#F8F5ED]"
            >
              Verification Review History

              <span className="text-[#8B6B11]">
                &rarr;
              </span>
            </Link>

          </div>
        )}

        {website && (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#14213D] hover:bg-[#F8F5ED]"
          >
            Visit Website
          </a>
        )}

        <details className="rounded-lg border border-slate-200 bg-white p-3">

          <summary className="cursor-pointer text-xs font-semibold text-slate-600">
            Directory Record Information
          </summary>

          <div className="mt-3 space-y-2 text-xs text-slate-500">

            <p className="break-all">
              Organization ID: {organization.id}
            </p>

            <p className="break-all">
              Slug: {organization.slug}
            </p>

            <p>
              Updated: {formatDate(organization.updated_at)} CT
            </p>

            <p className="break-words">
              Keywords:{" "}
              {organization.keywords.length > 0
                ? organization.keywords.join(", ")
                : "None recorded"}
            </p>

          </div>
        </details>

      </div>
    </article>
  );
}

/* =====================================================
   MAIN ORGANIZATION DIRECTORY PAGE
   ===================================================== */

export default async function AdminOrganizationsPage({
  searchParams,
}: PageProps) {

  const authorization =
    await requireAdminPermission("organizations.view");

  if (!authorization.authorized) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-6 text-[#14213D]">
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8">

          <h1 className="text-2xl font-black">
            Organization Directory Restricted
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            Authorized administrative access is required
            to view the organization directory.
          </p>

          <Link
            href="/admin"
            className="mt-6 inline-block rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
          >
            Return to Dashboard
          </Link>

        </div>
      </main>
    );
  }

  const admin = authorization.admin;

  const canViewHistory =
    admin.permissions.includes("history.view");

  const canViewResearch =
    admin.permissions.includes("research.view");

  const canViewVerification =
    admin.permissions.includes("verification.view");

  const canViewManagement =
    admin.permissions.includes("organizations.view") &&
    admin.permissions.includes("programs.view") &&
    admin.permissions.includes("sources.view") &&
    admin.permissions.includes("verification.view") &&
    admin.permissions.includes("history.view");

  const canEdit =
    admin.permissions.includes("organizations.edit") &&
    (
      admin.role === "super_admin" ||
      admin.role === "admin"
    );

  const params = await searchParams;

  const result = await getAdminOrganizations({
    search: getParam(params.search),
    tradition: getParam(params.tradition),
    interest: getParam(params.interest),
    experience: getParam(params.experience),
    organizationType: getParam(params.organizationType),
    verificationStatus: getParam(params.verificationStatus),
    publicationStatus: getParam(params.publicationStatus),
    affirmationStatus: getParam(params.affirmationStatus),
    activityStatus: getParam(params.activityStatus),
    sort: getParam(params.sort),
    page: getParam(params.page),
  });

  /* ERROR AND ACCESS RESTRICTIONS */

  if (!result.success) {
    return (
      <main className="min-h-screen bg-[#F8F5ED] p-6 text-[#14213D]">

        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8">

          <h1 className="text-2xl font-black">
            Organization Directory Unavailable
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.error}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">

            <Link
              href="/admin/organizations"
              className="rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
            >
              Reset Directory Filters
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
    organizations,
    statistics,
    filters,
    pagination,
    generatedAt,
  } = result.data;

  const publicationRate =
    statistics.totalOrganizations > 0
      ? Math.round(
          (
            statistics.publishedOrganizations /
            statistics.totalOrganizations
          ) * 100
        )
      : 0;

  const metrics = [
    {
      label: "Total Organizations",
      value: statistics.totalOrganizations,
      description: "All stored directory organizations.",
    },
    {
      label: "Published",
      value: statistics.publishedOrganizations,
      description: "Organizations marked as published.",
      color: "text-green-700",
    },
    {
      label: "Unpublished",
      value: statistics.unpublishedOrganizations,
      description: "Organizations not marked as published.",
    },
    {
      label: "Verified",
      value: statistics.verifiedOrganizations,
      description: "Directory profiles marked as verified.",
      color: "text-green-700",
    },
    {
      label: "Researched",
      value: statistics.researchedOrganizations,
      description: "Profiles classified as researched.",
    },
    {
      label: "Pending Research",
      value: statistics.pendingOrganizations,
      description: "Organizations awaiting research.",
      color: "text-amber-700",
    },
    {
      label: "Needs Review",
      value: statistics.organizationsNeedingReview,
      description: "Profiles requiring additional review.",
      color: "text-amber-700",
    },
    {
      label: "Active Organizations",
      value: statistics.activeOrganizations,
      description: "Organizations marked as active.",
      color: "text-green-700",
    },
    {
      label: "Inactive Organizations",
      value: statistics.inactiveOrganizations,
      description: "Organizations marked as inactive.",
    },
    {
      label: "Affirming Organizations",
      value: statistics.affirmingOrganizations,
      description: "Profiles classified as LGBTQ+ affirming.",
    },
    {
      label: "Unverified Affirmation",
      value: statistics.unverifiedAffirmationOrganizations,
      description: "Profiles without a confirmed affirmation classification.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-6 lg:px-10">

      <div className="mx-auto max-w-[1500px]">

        {/* PAGE HEADER */}

        <header className="rounded-3xl bg-[#14213D] p-7 text-white shadow-sm lg:p-10">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-3xl font-black sm:text-5xl">
            Organization Directory
          </h1>

          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75">
            Manage the organizations that support
            IdeaBulb's digital ministry discovery system.

            Review organization classifications,
            research status, online experiences,
            affirmation information and directory
            publication status.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">

            <Link
              href="/admin"
              className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
            >
              Administrative Dashboard
            </Link>

            {canViewResearch && (
              <Link
                href="/admin/research"
                className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                Research Queue
              </Link>
            )}

            {canViewVerification && (
              <Link
                href="/admin/verification"
                className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                Verification Center
              </Link>
            )}

            {canViewHistory && (
              <>
                <Link
                  href="/admin/history"
                  className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
                >
                  Verification Review History
                </Link>

                <Link
                  href="/admin/organizations/history"
                  className="rounded-lg border border-[#DCAA25] px-5 py-3 text-sm font-bold text-[#DCAA25] transition hover:bg-[#DCAA25]/10"
                >
                  Organization Change History
                </Link>
              </>
            )}

          </div>
        </header>

        {/* GLOBAL DIRECTORY STATISTICS */}

        <section className="mt-9">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Live Database Overview
          </p>

          <h2 className="mt-2 text-2xl font-black">
            Directory Statistics
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            All-time directory statistics across
            published and unpublished organizations.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {metrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}
          </div>

        </section>

        {/* PUBLICATION OVERVIEW */}

        <section className="mt-8 grid gap-5 lg:grid-cols-2">

          <article className="rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

            <h2 className="text-xl font-black">
              Directory Publication
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Percentage of organizations marked as published.
            </p>

            <div className="mt-6 flex items-end justify-between">

              <p className="text-4xl font-black">
                {publicationRate}%
              </p>

              <p className="text-sm font-bold text-slate-500">
                {statistics.publishedOrganizations} of{" "}
                {statistics.totalOrganizations}
              </p>

            </div>

            <div
              role="progressbar"
              aria-label="Directory publication rate"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={publicationRate}
              className="mt-4 h-3 overflow-hidden rounded-full bg-[#F8F5ED]"
            >
              <div
                className="h-full rounded-full bg-[#DCAA25]"
                style={{
                  width: `${publicationRate}%`,
                }}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">

              <div className="rounded-xl bg-[#F8F5ED] p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Published
                </p>

                <p className="mt-2 text-2xl font-black">
                  {statistics.publishedOrganizations}
                </p>
              </div>

              <div className="rounded-xl bg-[#F8F5ED] p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Unpublished
                </p>

                <p className="mt-2 text-2xl font-black">
                  {statistics.unpublishedOrganizations}
                </p>
              </div>

            </div>
          </article>

          <article className="rounded-2xl bg-[#14213D] p-6 text-white">

            <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
              Responsible Directory Management
            </p>

            <h2 className="mt-3 text-xl font-black">
              Human Oversight Required
            </h2>

            <p className="mt-3 text-sm leading-7 text-white/75">
              AI research findings and final verification
              approvals do not automatically update or
              publish organization profiles.

              Directory management and publication
              authorization remain separate processes.
            </p>

            <div className="mt-5 space-y-3">
              {[
                "Evidence-based organization classifications",
                "Human verification and administrative accountability",
                "Separate publication authorization",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-lg border border-white/15 bg-white/5 p-3 text-xs font-semibold"
                >
                  {item}
                </div>
              ))}
            </div>

          </article>
        </section>

        {/* SEARCH AND FILTERS */}

        <section className="mt-8 rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

          <h2 className="text-xl font-black">
            Search and Filter Organizations
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Search the complete administrative directory
            by organization name, website, denomination,
            ministry interest or verification status.
          </p>

          <form
            action="/admin/organizations"
            method="get"
            className="mt-6 space-y-5"
          >

            <div>
              <label
                htmlFor="organization-search"
                className="block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Search Organizations
              </label>

              <input
                id="organization-search"
                name="search"
                type="search"
                defaultValue={filters.search}
                maxLength={100}
                placeholder="Search organizations, websites or denominations..."
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm focus:border-[#DCAA25] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

              <FilterSelect
                name="tradition"
                label="Christian Tradition"
                value={filters.tradition}
                allLabel="All Christian Traditions"
                options={arrayOptions(
                  ORGANIZATION_TRADITIONS
                )}
              />

              <FilterSelect
                name="interest"
                label="Ministry Interest"
                value={filters.interest}
                allLabel="All Ministry Interests"
                options={arrayOptions(
                  ORGANIZATION_INTERESTS
                )}
              />

              <FilterSelect
                name="experience"
                label="Online Experience"
                value={filters.experience}
                allLabel="All Online Experiences"
                options={arrayOptions(
                  ORGANIZATION_EXPERIENCES
                )}
              />

              <FilterSelect
                name="organizationType"
                label="Organization Type"
                value={filters.organizationType}
                allLabel="All Organization Types"
                options={recordOptions(
                  ORGANIZATION_TYPE_LABELS
                )}
              />

              <FilterSelect
                name="verificationStatus"
                label="Verification Status"
                value={filters.verificationStatus}
                allLabel="All Verification Statuses"
                options={recordOptions(
                  VERIFICATION_STATUS_LABELS
                )}
              />

              <FilterSelect
                name="publicationStatus"
                label="Publication Status"
                value={filters.publicationStatus}
                allLabel="All Publication Statuses"
                options={[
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
                name="affirmationStatus"
                label="Affirmation Status"
                value={filters.affirmationStatus}
                allLabel="All Affirmation Statuses"
                options={recordOptions(
                  AFFIRMATION_STATUS_LABELS
                )}
              />

              <FilterSelect
                name="activityStatus"
                label="Activity Status"
                value={filters.activityStatus}
                allLabel="All Activity Statuses"
                options={recordOptions(
                  ACTIVITY_STATUS_LABELS
                )}
              />

              <FilterSelect
                name="sort"
                label="Sort Organizations"
                value={filters.sort}
                options={[
                  {
                    value: "newest",
                    label: "Newest Added",
                  },
                  {
                    value: "oldest",
                    label: "Oldest Added",
                  },
                  {
                    value: "name",
                    label: "Organization Name A–Z",
                  },
                  {
                    value: "updated",
                    label: "Recently Updated",
                  },
                ]}
              />

            </div>

            <div className="flex flex-wrap gap-3">

              <button
                type="submit"
                className="rounded-lg bg-[#14213D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#243451]"
              >
                Apply Filters
              </button>

              <Link
                href="/admin/organizations"
                className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-bold hover:bg-slate-50"
              >
                Clear Filters
              </Link>

            </div>
          </form>
        </section>

        {/* ORGANIZATION RESULTS */}

        <section className="mt-10">

          <div className="flex flex-wrap items-end justify-between gap-4">

            <div>
              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Organization Records
              </p>

              <h2 className="mt-2 text-2xl font-black">
                Directory Organizations
              </h2>

              <p className="mt-2 text-sm text-slate-600">
                {pagination.totalRecords.toLocaleString()}{" "}
                matching organization(s)
              </p>
            </div>

            <p className="text-xs text-slate-500">
              Page {pagination.page} of{" "}
              {pagination.totalPages}
            </p>

          </div>

          {organizations.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#14213D]/20 bg-white p-10 text-center">

              <h3 className="text-lg font-black">
                No Matching Organizations
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-600">
                No organizations match your current
                search and filter selections.

                Try another search or clear your filters
                to return to the complete directory.
              </p>

              <Link
                href="/admin/organizations"
                className="mt-5 inline-block rounded-lg bg-[#14213D] px-5 py-3 text-sm font-bold text-white"
              >
                Clear Filters
              </Link>

            </div>
          ) : (
            <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">

              {organizations.map((organization) => (
                <OrganizationCard
                  key={organization.id}
                  organization={organization}
                  canViewHistory={canViewHistory}
                  canViewManagement={canViewManagement}
                  canEdit={canEdit}
                />
              ))}

            </div>
          )}

          {/* PAGINATION */}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#14213D]/10 bg-white p-5">

            {pagination.hasPreviousPage ? (
              <Link
                href={directoryUrl(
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
                href={directoryUrl(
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

        {/* DIRECTORY PROTECTION */}

        <section className="mt-10 rounded-2xl bg-[#14213D] p-7 text-white">

          <h2 className="text-xl font-black text-[#DCAA25]">
            Directory Management Safeguards
          </h2>

          <p className="mt-3 text-sm leading-7 text-white/80">
            This directory provides administrative access
            to organization profiles and recorded classifications.

            Authorized administrators can access separate
            organization management workflows to edit eligible
            profiles and apply approved verification findings.

            Organization changes are recorded through protected
            administrative audit workflows. Applying approved
            findings does not automatically publish an organization.
            Publication requires separate authorization.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              "Protected administrative access",
              "Evidence-based classifications",
              "No automatic publication",
            ].map((item) => (
              <div
                key={item}
                className="rounded-xl border border-white/15 bg-white/5 p-4 text-sm font-semibold"
              >
                {item}
              </div>
            ))}
          </div>

          {canViewHistory && (
            <div className="mt-6 flex flex-wrap gap-3">

              <Link
                href="/admin/organizations/history"
                className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
              >
                View Organization Change History
              </Link>

              <Link
                href="/admin/history"
                className="rounded-lg border border-white/25 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                View Verification Review History
              </Link>

            </div>
          )}

          <p className="mt-6 text-xs text-white/50">
            Directory retrieved: {formatDate(generatedAt)} CT
          </p>

        </section>

        <footer className="py-10 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI — Private Administration Center
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Responsible discovery. Evidence-based verification.
            Human oversight.
          </p>

        </footer>

      </div>
    </main>
  );
}
