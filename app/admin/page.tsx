
import Link from "next/link";

import {
  getAdminDashboardData,
} from "@/lib/admin-dashboard";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

/* =====================================================
   DASHBOARD COMPONENTS
   ===================================================== */

function formatStatus(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StatusBadge({ value }: { value: string }) {
  const positive = [
    "verified",
    "approved",
    "completed",
    "published",
    "active",
  ];

  const warning = [
    "pending",
    "in_review",
    "needs_review",
    "needs_more_evidence",
    "partial",
    "researched",
  ];

  const negative = [
    "failed",
    "rejected",
    "unavailable",
    "inactive",
  ];

  const color = positive.includes(value)
    ? "bg-green-100 text-green-800"
    : warning.includes(value)
      ? "bg-amber-100 text-amber-800"
      : negative.includes(value)
        ? "bg-red-100 text-red-800"
        : "bg-slate-100 text-slate-700";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${color}`}
    >
      {formatStatus(value)}
    </span>
  );
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) {
  return (
    <article className="rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm">

      <p className="text-xs font-bold uppercase tracking-wider text-[#14213D]/60">
        {label}
      </p>

      <p className="mt-4 text-4xl font-black text-[#14213D]">
        {value.toLocaleString()}
      </p>

      <div className="mt-4 h-1 w-10 rounded-full bg-[#DCAA25]" />

      <p className="mt-3 text-sm leading-6 text-[#14213D]/60">
        {description}
      </p>

    </article>
  );
}

/* =====================================================
   MANAGEMENT MODULES
   ===================================================== */

const managementSections = [
  {
    name: "Research Queue",
    description:
      "Manage newly discovered organizations and initiate website research.",
    number: "01",
    href: "/admin/research",
    permission: "research.view" as const,
    additionalPermission: null,
  },
  {
    name: "Verification Center",
    description:
      "Review AI findings, supporting evidence and verification recommendations.",
    number: "02",
    href: "/admin/verification",
    permission: "verification.view" as const,
    additionalPermission: null,
  },
  {
    name: "Organization Directory",
    description:
      "Manage organization profiles, classifications and publication status.",
    number: "03",
    href: "/admin/organizations",
    permission: "organizations.view" as const,
    additionalPermission: null,
  },
  {
    name: "Programs & Connections",
    description:
      "Manage online communities, educational programs and participation opportunities.",
    number: "04",
    href: null,
    permission: null,
    additionalPermission: null,
  },
  {
    name: "Verification Review History",
    description:
      "Track human decisions, corrections, verification approvals and protected audit records.",
    number: "05",
    href: "/admin/history",
    permission: "history.view" as const,
    additionalPermission: null,
  },
  {
    name: "Organization Change History",
    description:
      "Track organization profile changes, applied findings, publication decisions and before-and-after administrative records.",
    number: "06",
    href: "/admin/organizations/history",
    permission: "history.view" as const,
    additionalPermission: "organizations.view" as const,
  },
  {
    name: "Settings",
    description:
      "Manage administrative accounts, permissions and research controls.",
    number: "07",
    href: null,
    permission: null,
    additionalPermission: null,
  },
];

/* =====================================================
   ADMINISTRATIVE DASHBOARD
   ===================================================== */

export default async function AdminPage() {
  const authorization =
    await requireAdminPermission("dashboard.view");

  if (!authorization.authorized) {
    return null;
  }

  const admin = authorization.admin;

  const result = await getAdminDashboardData();

  if (!result.success) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F5ED] px-6 text-[#14213D]">

        <div className="max-w-lg rounded-3xl bg-white p-10 text-center shadow-sm">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-4 text-3xl font-black">
            Dashboard unavailable
          </h1>

          <p className="mt-4 leading-7 text-[#14213D]/65">
            {result.error}
          </p>

          <Link
            href="/admin"
            className="mt-6 inline-block rounded-full bg-[#14213D] px-8 py-3 font-bold text-white"
          >
            Return to dashboard
          </Link>

        </div>

      </main>
    );
  }

  const {
    statistics,
    recentOrganizations,
    recentVerifications,
    generatedAt,
  } = result.data;

  const roleLabels = {
    super_admin: "Super Administrator",
    admin: "Administrator",
    reviewer: "Reviewer",
  };

  const publicationRate =
    statistics.totalOrganizations > 0
      ? Math.round(
          (statistics.publishedOrganizations /
            statistics.totalOrganizations) *
            100
        )
      : 0;

  const metrics = [
    {
      label: "Total Organizations",
      value: statistics.totalOrganizations,
      description:
        "All organizations stored in the directory.",
    },
    {
      label: "Published Organizations",
      value: statistics.publishedOrganizations,
      description:
        "Organizations marked as published.",
    },
    {
      label: "Pending Research",
      value: statistics.pendingResearch,
      description:
        "Organizations requiring additional research.",
    },
    {
      label: "Verified Organizations",
      value: statistics.verifiedOrganizations,
      description:
        "Organizations marked as verified.",
    },
    {
      label: "Online Programs",
      value: statistics.totalPrograms,
      description:
        `${statistics.publishedPrograms} marked as published.`,
    },
    {
      label: "Research Sources",
      value: statistics.totalSources,
      description:
        "Sources stored in the organization directory.",
    },
    {
      label: "Verification Runs",
      value: statistics.totalVerificationRuns,
      description:
        `${statistics.pendingVerificationRuns} awaiting review or further evidence.`,
    },
    {
      label: "Pending AI Findings",
      value: statistics.pendingFindings,
      description:
        "Individual findings awaiting human review.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8F5ED] px-4 py-8 text-[#14213D] sm:px-8">

      <div className="mx-auto max-w-[1500px]">

        {/* =============================================
            ADMIN HEADER
            ============================================= */}

        <header className="rounded-[2rem] bg-[#14213D] p-8 text-white shadow-lg lg:p-10">

          <div className="flex flex-wrap items-start justify-between gap-6">

            <div>

              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
                Private Administration Center
              </p>

              <h1 className="mt-4 text-4xl font-black sm:text-5xl">
                IDEA
                <span className="text-[#DCAA25]">
                  BULB
                </span>
                .AI
              </h1>

              <p className="mt-4 max-w-xl leading-7 text-white/70">
                Manage the research, verification and growth
                of IdeaBulb's digital ministry directory.
              </p>

            </div>

            <div className="rounded-2xl border border-white/15 bg-white/5 p-5">

              <p className="text-xs font-bold uppercase tracking-wider text-[#DCAA25]">
                Authorized Administrator
              </p>

              <p className="mt-2 text-lg font-black">
                {admin.displayName}
              </p>

              <p className="mt-1 text-sm text-white/70">
                {roleLabels[admin.role]}
              </p>

              <p className="mt-2 text-xs text-white/60">
                {admin.permissions.length} granted permissions
              </p>

            </div>

          </div>

          <div className="mt-8 flex flex-wrap gap-3">

            <Link
              href="/"
              className="rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D]"
            >
              Return to IdeaBulb
            </Link>

            <Link
              href="/digital-connection"
              className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white"
            >
              View Digital Connection
            </Link>

          </div>

        </header>

        {/* =============================================
            LIVE DIRECTORY STATISTICS
            ============================================= */}

        <section className="mt-10">

          <div className="flex flex-wrap items-end justify-between gap-4">

            <div>

              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Live Database Overview
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Directory Performance
              </h2>

            </div>

            <p className="text-xs text-[#14213D]/60">
              Loaded: {formatDate(generatedAt)} CT
            </p>

          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            {metrics.map((metric) => (

              <MetricCard
                key={metric.label}
                {...metric}
              />

            ))}

          </div>

        </section>

        {/* =============================================
            PUBLICATION AND VERIFICATION OVERVIEW
            ============================================= */}

        <section className="mt-8 grid gap-6 lg:grid-cols-2">

          {/* PUBLICATION OVERVIEW */}

          <article className="rounded-3xl border border-[#14213D]/10 bg-white p-8 shadow-sm">

            <h2 className="text-xl font-black">
              Publication Overview
            </h2>

            <p className="mt-2 text-sm text-[#14213D]/60">
              Organizations marked as published in the directory.
            </p>

            <div className="mt-8 flex items-end justify-between">

              <p className="text-5xl font-black">
                {publicationRate}%
              </p>

              <p className="text-sm font-bold text-[#14213D]/60">
                {statistics.publishedOrganizations} of{" "}
                {statistics.totalOrganizations}
              </p>

            </div>

            <div className="mt-5 h-4 overflow-hidden rounded-full bg-[#F8F5ED]">

              <div
                className="h-full rounded-full bg-[#DCAA25]"
                style={{
                  width: `${publicationRate}%`,
                }}
              />

            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">

              <div className="rounded-xl bg-[#F8F5ED] p-4">

                <p className="text-sm text-[#14213D]/60">
                  Published
                </p>

                <p className="mt-2 text-2xl font-black">
                  {statistics.publishedOrganizations}
                </p>

              </div>

              <div className="rounded-xl bg-[#F8F5ED] p-4">

                <p className="text-sm text-[#14213D]/60">
                  Unpublished
                </p>

                <p className="mt-2 text-2xl font-black">
                  {statistics.unpublishedOrganizations}
                </p>

              </div>

            </div>

          </article>

          {/* VERIFICATION OVERVIEW */}

          <article className="rounded-3xl border border-[#14213D]/10 bg-white p-8 shadow-sm">

            <h2 className="text-xl font-black">
              Verification Overview
            </h2>

            <p className="mt-2 text-sm text-[#14213D]/60">
              Evidence collection and human review activity.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4">

              {[
                {
                  label: "Evidence Pages",
                  value: statistics.totalEvidencePages,
                },
                {
                  label: "Approved Runs",
                  value: statistics.approvedVerificationRuns,
                },
                {
                  label: "Approved Findings",
                  value: statistics.approvedFindings,
                },
                {
                  label: "Rejected Findings",
                  value: statistics.rejectedFindings,
                },
              ].map((item) => (

                <div
                  key={item.label}
                  className="rounded-xl bg-[#F8F5ED] p-5"
                >

                  <p className="text-sm text-[#14213D]/60">
                    {item.label}
                  </p>

                  <p className="mt-3 text-3xl font-black">
                    {item.value}
                  </p>

                </div>

              ))}

            </div>

            <p className="mt-5 text-sm font-semibold text-[#14213D]/70">
              AI verification does not automatically publish organizations.
            </p>

          </article>

        </section>

        {/* =============================================
            MANAGEMENT CENTER
            ============================================= */}

        <section className="mt-10">

          <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
            Administrative Operations
          </p>

          <h2 className="mt-2 text-3xl font-black">
            Management Center
          </h2>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">

            {managementSections.map((section) => {
              const canAccess =
                section.href !== null &&
                section.permission !== null &&
                admin.permissions.includes(
                  section.permission
                ) &&
                (
                  section.additionalPermission === null ||
                  admin.permissions.includes(
                    section.additionalPermission
                  )
                );

              return (
                <article
                  key={section.name}
                  className="rounded-2xl border border-[#14213D]/10 bg-white p-6 shadow-sm"
                >

                  <div className="flex items-center justify-between">

                    <span className="rounded-xl bg-[#14213D] px-4 py-3 text-sm font-black text-[#DCAA25]">
                      {section.number}
                    </span>

                    <span className="text-xs font-semibold text-[#14213D]/50">

                      {section.href
                        ? canAccess
                          ? "Available"
                          : "Restricted"
                        : "Planned module"}

                    </span>

                  </div>

                  <h3 className="mt-5 text-xl font-black">
                    {section.name}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
                    {section.description}
                  </p>

                  {section.href && canAccess && (

                    <Link
                      href={section.href}
                      className="mt-6 flex items-center justify-between rounded-xl bg-[#14213D] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#243451]"
                    >

                      Open Module

                      <span className="text-[#DCAA25]">
                        &rarr;
                      </span>

                    </Link>

                  )}

                </article>
              );
            })}

          </div>

        </section>

        {/* =============================================
            RECENT ORGANIZATIONS
            ============================================= */}

        <section className="mt-10 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm sm:p-8">

          <h2 className="text-2xl font-black">
            Recent Organizations
          </h2>

          <p className="mt-2 text-sm text-[#14213D]/60">
            The 10 most recently added organizations.
          </p>

          {recentOrganizations.length === 0 ? (

            <p className="mt-8 rounded-xl bg-[#F8F5ED] p-6 text-sm">
              No organizations have been collected yet.
            </p>

          ) : (

            <div className="mt-6 overflow-x-auto">

              <table className="w-full min-w-[850px] text-left text-sm">

                <thead className="bg-[#F8F5ED]">

                  <tr>

                    {[
                      "Organization",
                      "Type",
                      "Verification",
                      "Affirmation",
                      "Publication",
                      "Date Added",
                    ].map((heading) => (

                      <th
                        key={heading}
                        className="px-4 py-4 font-bold"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {recentOrganizations.map((organization) => (

                    <tr
                      key={organization.id}
                      className="border-b border-[#14213D]/10"
                    >

                      <td className="max-w-[280px] px-4 py-5">

                        <p className="font-bold">
                          {organization.name}
                        </p>

                        <p className="mt-1 break-all text-xs text-[#14213D]/50">
                          {organization.website}
                        </p>

                      </td>

                      <td className="px-4 py-5">

                        {formatStatus(
                          organization.organization_type
                        )}

                      </td>

                      <td className="px-4 py-5">

                        <StatusBadge
                          value={organization.verification_status}
                        />

                      </td>

                      <td className="px-4 py-5">

                        <StatusBadge
                          value={organization.affirmation_status}
                        />

                      </td>

                      <td className="px-4 py-5">

                        <StatusBadge
                          value={
                            organization.is_published
                              ? "published"
                              : "unpublished"
                          }
                        />

                      </td>

                      <td className="whitespace-nowrap px-4 py-5">

                        {formatDate(
                          organization.created_at
                        )}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

        {/* =============================================
            RECENT VERIFICATION ACTIVITY
            ============================================= */}

        <section className="mt-8 rounded-3xl border border-[#14213D]/10 bg-white p-6 shadow-sm sm:p-8">

          <h2 className="text-2xl font-black">
            Recent Verification Activity
          </h2>

          <p className="mt-2 text-sm text-[#14213D]/60">
            The 10 most recent verification runs.
          </p>

          {recentVerifications.length === 0 ? (

            <p className="mt-8 rounded-xl bg-[#F8F5ED] p-6 text-sm">
              No verification runs have been recorded yet.
            </p>

          ) : (

            <div className="mt-6 overflow-x-auto">

              <table className="w-full min-w-[850px] text-left text-sm">

                <thead className="bg-[#F8F5ED]">

                  <tr>

                    {[
                      "Organization",
                      "Processing",
                      "Review Status",
                      "Evidence Pages",
                      "Recommendation",
                      "Date",
                    ].map((heading) => (

                      <th
                        key={heading}
                        className="px-4 py-4 font-bold"
                      >
                        {heading}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {recentVerifications.map((verification) => (

                    <tr
                      key={verification.id}
                      className="border-b border-[#14213D]/10"
                    >

                      <td className="px-4 py-5 font-bold">
                        {verification.organization_name}
                      </td>

                      <td className="px-4 py-5">

                        <StatusBadge
                          value={verification.processing_status}
                        />

                      </td>

                      <td className="px-4 py-5">

                        <StatusBadge
                          value={verification.review_status}
                        />

                      </td>

                      <td className="px-4 py-5">
                        {verification.pages_retrieved}
                      </td>

                      <td className="px-4 py-5">

                        {verification.recommendation
                          ? formatStatus(
                              verification.recommendation
                            )
                          : "Not available"}

                      </td>

                      <td className="whitespace-nowrap px-4 py-5">

                        {formatDate(
                          verification.created_at
                        )}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          )}

        </section>

        {/* =============================================
            FOOTER
            ============================================= */}

        <footer className="py-10 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI — Private Administration Center
          </p>

          <p className="mt-2 text-xs text-[#14213D]/45">
            Responsible discovery. Evidence-based verification.
            Human oversight.
          </p>

        </footer>

      </div>

    </main>
  );
}
