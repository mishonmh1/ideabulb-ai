
import Link from "next/link";

import ResearchButton from "@/components/admin/ResearchButton";

import {
  getAdminResearchQueue,
  type ResearchQueueItem,
} from "@/lib/admin-research";

import {
  requireAdminPermission,
  hasAdminPermission,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

/* =====================================================
   RESEARCH QUEUE DISPLAY UTILITIES
   ===================================================== */

function formatStatus(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null) {
  if (!value) return "Not yet reviewed";

  return new Date(value).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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

const queueStatusLabels: Record<
  ResearchQueueItem["queueStatus"],
  string
> = {
  awaiting_research: "Awaiting Research",
  research_in_progress: "Research in Progress",
  awaiting_review: "Awaiting Human Review",
  needs_more_evidence: "Needs More Evidence",
  research_failed: "Research Unavailable",
  review_completed: "Review Completed",
};

/* =====================================================
   QUEUE STATUS COMPONENT
   ===================================================== */

function QueueStatus({
  status,
}: {
  status: ResearchQueueItem["queueStatus"];
}) {
  const colors: Record<
    ResearchQueueItem["queueStatus"],
    string
  > = {
    awaiting_research: "bg-amber-100 text-amber-800",
    research_in_progress: "bg-blue-100 text-blue-800",
    awaiting_review: "bg-purple-100 text-purple-800",
    needs_more_evidence: "bg-orange-100 text-orange-800",
    research_failed: "bg-red-100 text-red-800",
    review_completed: "bg-green-100 text-green-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-4 py-2 text-xs font-bold ${colors[status]}`}
    >
      {queueStatusLabels[status]}
    </span>
  );
}

/* =====================================================
   STATISTIC CARD COMPONENT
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
   ORGANIZATION RESEARCH CARD
   ===================================================== */

function ResearchCard({
  organization,
  canRunResearch,
}: {
  organization: ResearchQueueItem;
  canRunResearch: boolean;
}) {
  const website = safeExternalUrl(
    organization.website
  );

  const latest = organization.latestVerification;

  return (
    <article className="overflow-hidden rounded-3xl border border-[#14213D]/10 bg-white shadow-sm">

      {/* =============================================
          ORGANIZATION HEADER
          ============================================= */}

      <div className="p-6 sm:p-8">

        <div className="flex flex-wrap items-start justify-between gap-4">

          <div className="min-w-0 flex-1">

            <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
              Research Candidate
            </p>

            <h2 className="mt-3 break-words text-2xl font-black">
              {organization.name}
            </h2>

            <p className="mt-2 break-all text-sm text-[#14213D]/55">
              {organization.website}
            </p>

          </div>

          <QueueStatus
            status={organization.queueStatus}
          />

        </div>

        <p className="mt-5 leading-7 text-[#14213D]/70">
          {organization.description ||
            "No preliminary description has been collected."}
        </p>

        <p className="mt-2 text-xs font-semibold text-[#8B6B11]">
          Preliminary information — subject to verification.
        </p>

        {/* =============================================
            ORGANIZATION DETAILS
            ============================================= */}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

          {[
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
              label: "Verification",
              value: formatStatus(
                organization.verification_status
              ),
            },
            {
              label: "Publication",
              value: organization.is_published
                ? "Published"
                : "Unpublished",
            },
            {
              label: "Research Sources",
              value:
                organization.sources.length.toString(),
            },
            {
              label: "Verification Runs",
              value:
                organization.verificationHistory.length.toString(),
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#F8F5ED] p-4"
            >

              <p className="text-xs font-semibold text-[#14213D]/55">
                {item.label}
              </p>

              <p className="mt-2 break-words text-sm font-bold">
                {item.value}
              </p>

            </div>
          ))}

        </div>

        {/* =============================================
            MINISTRY INTERESTS AND ONLINE EXPERIENCES
            ============================================= */}

        <div className="mt-6 grid gap-6 md:grid-cols-2">

          <div>

            <h3 className="text-sm font-black">
              Preliminary Ministry Interests
            </h3>

            <div className="mt-3 flex flex-wrap gap-2">

              {organization.ministry_interests.length > 0
                ? organization.ministry_interests.map(
                    (interest) => (
                      <span
                        key={interest}
                        className="rounded-full bg-[#F8F5ED] px-3 py-2 text-xs font-semibold"
                      >
                        {interest}
                      </span>
                    )
                  )
                : (
                  <p className="text-sm text-[#14213D]/55">
                    Not yet identified
                  </p>
                )}

            </div>

          </div>

          <div>

            <h3 className="text-sm font-black">
              Preliminary Online Experiences
            </h3>

            <div className="mt-3 flex flex-wrap gap-2">

              {organization.online_experiences.length > 0
                ? organization.online_experiences.map(
                    (experience) => (
                      <span
                        key={experience}
                        className="rounded-full bg-[#F8F5ED] px-3 py-2 text-xs font-semibold"
                      >
                        {experience}
                      </span>
                    )
                  )
                : (
                  <p className="text-sm text-[#14213D]/55">
                    Not yet identified
                  </p>
                )}

            </div>

          </div>

        </div>

        {/* =============================================
            COLLECTED RESEARCH SOURCES
            ============================================= */}

        <details className="mt-8 rounded-2xl border border-[#14213D]/10 p-5">

          <summary className="cursor-pointer font-black">
            Collected Research Sources{" "}
            ({organization.sources.length})
          </summary>

          <div className="mt-5 space-y-4">

            {organization.sources.length === 0 && (
              <p className="text-sm text-[#14213D]/60">
                No research sources have been collected.
              </p>
            )}

            {organization.sources.map((source) => {

              const sourceUrl = safeExternalUrl(
                source.source_url
              );

              return (
                <div
                  key={source.id}
                  className="rounded-xl bg-[#F8F5ED] p-4"
                >

                  <p className="font-bold">
                    {source.source_title ||
                      "Research Source"}
                  </p>

                  {sourceUrl ? (
                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block break-all text-sm font-semibold text-[#8B6B11] underline"
                    >
                      {source.source_url}
                    </a>
                  ) : (
                    <p className="mt-2 break-all text-sm">
                      {source.source_url}
                    </p>
                  )}

                  <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
                    {source.evidence_summary ||
                      "No evidence summary available."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#14213D]/60">

                    <span>
                      {formatStatus(source.source_type)}
                    </span>

                    <span>
                      {source.is_official_source
                        ? "Marked official"
                        : "Official status unverified"}
                    </span>

                  </div>

                </div>
              );

            })}

          </div>

        </details>

        {/* =============================================
            VERIFICATION HISTORY
            ============================================= */}

        <details className="mt-4 rounded-2xl border border-[#14213D]/10 p-5">

          <summary className="cursor-pointer font-black">
            Verification History{" "}
            ({organization.verificationHistory.length})
          </summary>

          <div className="mt-5 space-y-4">

            {organization.verificationHistory.length === 0 && (
              <p className="text-sm text-[#14213D]/60">
                This organization has not undergone AI verification.
              </p>
            )}

            {organization.verificationHistory.map((run) => (
              <div
                key={run.id}
                className="rounded-xl bg-[#F8F5ED] p-5"
              >

                <p className="text-sm font-bold">
                  {formatDate(run.created_at)} CT
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">

                  <p className="text-sm">
                    Processing:{" "}
                    <strong>
                      {formatStatus(
                        run.processing_status
                      )}
                    </strong>
                  </p>

                  <p className="text-sm">
                    Review:{" "}
                    <strong>
                      {formatStatus(
                        run.review_status
                      )}
                    </strong>
                  </p>

                  <p className="text-sm">
                    Evidence pages:{" "}
                    <strong>
                      {run.pages_retrieved}
                    </strong>
                  </p>

                  <p className="text-sm">
                    AI analysis:{" "}
                    <strong>
                      {run.analysis_available
                        ? "Available"
                        : "Unavailable"}
                    </strong>
                  </p>

                </div>

                <p className="mt-3 text-sm">
                  Recommendation:{" "}
                  <strong>
                    {run.recommendation
                      ? formatStatus(
                          run.recommendation
                        )
                      : "Not available"}
                  </strong>
                </p>

              </div>
            ))}

          </div>

        </details>

        {/* =============================================
            FUNCTIONAL RESEARCH ACTIONS
            ============================================= */}

        <div className="mt-6 space-y-4">

          {canRunResearch &&
            organization.activity_status !== "inactive" && (
              <ResearchButton
                key={`${organization.id}-${latest?.id ?? "new"}`}
                organizationId={organization.id}
                organizationName={organization.name}
                queueStatus={organization.queueStatus}
              />
            )}

          {organization.activity_status === "inactive" && (
            <p className="rounded-xl bg-[#F8F5ED] p-4 text-sm font-semibold text-[#14213D]/65">
              Research is unavailable for inactive organizations.
            </p>
          )}

          {!canRunResearch && (
            <p className="text-sm text-[#14213D]/60">
              Your administrative role permits viewing research
              but does not permit initiating new research.
            </p>
          )}

          {website && (
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-full border border-[#14213D]/20 px-6 py-3 text-sm font-bold transition hover:bg-[#F8F5ED]"
            >
              Visit Website
            </a>
          )}

        </div>

      </div>

      {/* =============================================
          ORGANIZATION FOOTER
          ============================================= */}

      <div className="flex flex-wrap justify-between gap-3 border-t border-[#14213D]/10 bg-[#F8F5ED]/50 px-6 py-4 text-xs text-[#14213D]/55 sm:px-8">

        <span>
          Collected: {formatDate(organization.created_at)} CT
        </span>

        <span>
          Last reviewed:{" "}
          {formatDate(organization.last_reviewed_at)}
          {organization.last_reviewed_at ? " CT" : ""}
        </span>

      </div>

    </article>
  );
}

/* =====================================================
   MAIN ADMINISTRATIVE RESEARCH QUEUE PAGE
   ===================================================== */

export default async function AdminResearchPage() {

  /* ===============================================
     1. ADMINISTRATIVE AUTHORIZATION
     =============================================== */

  const authorization =
    await requireAdminPermission("research.view");

  if (!authorization.authorized) {
    return (
      <main className="p-10 text-center">

        <h1 className="text-2xl font-black">
          Research Queue Unavailable
        </h1>

        <p className="mt-4">
          {authorization.reason}
        </p>

        <Link
          href="/admin"
          className="mt-6 inline-block font-bold underline"
        >
          Return to Dashboard
        </Link>

      </main>
    );
  }

  const canRunResearch = hasAdminPermission(
    authorization.admin,
    "research.run"
  );

  /* ===============================================
     2. LOAD LIVE RESEARCH QUEUE
     =============================================== */

  const result = await getAdminResearchQueue();

  if (!result.success) {
    return (
      <main className="p-10 text-center">

        <h1 className="text-2xl font-black">
          Research Queue Unavailable
        </h1>

        <p className="mt-4">
          {result.error}
        </p>

        <Link
          href="/admin"
          className="mt-6 inline-block font-bold underline"
        >
          Return to Dashboard
        </Link>

      </main>
    );
  }

  const {
    organizations,
    statistics,
    generatedAt,
    hasMore,
  } = result.data;

  /* ===============================================
     3. RESEARCH STATISTICS
     =============================================== */

  const metrics = [
    {
      label: "Total Candidates",
      value: statistics.totalCandidates,
    },
    {
      label: "Awaiting Research",
      value: statistics.awaitingResearch,
    },
    {
      label: "Research in Progress",
      value: statistics.researchInProgress,
    },
    {
      label: "Awaiting Review",
      value: statistics.awaitingReview,
    },
    {
      label: "Needs More Evidence",
      value: statistics.needsMoreEvidence,
    },
    {
      label: "Research Unavailable",
      value: statistics.researchFailed,
    },
    {
      label: "Review Completed",
      value: statistics.reviewCompleted,
    },
  ];

  /* ===============================================
     4. RENDER ADMINISTRATIVE INTERFACE
     =============================================== */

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
            Research Queue
          </h1>

          <p className="mt-4 max-w-2xl leading-7 text-white/70">
            Investigate newly discovered organizations,
            examine collected sources and prepare
            evidence-based verification for human review.
          </p>

          <Link
            href="/admin"
            className="mt-8 inline-block rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D]"
          >
            Return to Dashboard
          </Link>

        </header>

        {/* ===========================================
            QUEUE STATISTICS
            =========================================== */}

        <section className="mt-8">

          <div className="flex flex-wrap items-end justify-between gap-3">

            <h2 className="text-3xl font-black">
              Research Overview
            </h2>

            <p className="text-xs text-[#14213D]/55">
              Loaded: {formatDate(generatedAt)} CT
            </p>

          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">

            {metrics.map((metric) => (
              <StatisticCard
                key={metric.label}
                {...metric}
              />
            ))}

          </div>

          {hasMore && (
            <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              Only the first {organizations.length} candidates
              are displayed. Status counts reflect the loaded
              candidates, not the entire directory.
            </p>
          )}

        </section>

        {/* ===========================================
            RESEARCH CANDIDATES
            =========================================== */}

        <section className="mt-10">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <p className="text-xs font-black uppercase tracking-widest text-[#8B6B11]">
                Administrative Research
              </p>

              <h2 className="mt-2 text-3xl font-black">
                Research Candidates
              </h2>

            </div>

            <p className="text-sm font-semibold text-[#14213D]/60">
              {organizations.length} organizations displayed
            </p>

          </div>

          <div className="mt-6 space-y-6">

            {organizations.length === 0 ? (

              <div className="rounded-3xl border border-[#14213D]/10 bg-white p-12 text-center">

                <h3 className="text-2xl font-black">
                  No Pending Research
                </h3>

                <p className="mt-4 text-[#14213D]/60">
                  Newly collected research candidates will
                  appear here when available.
                </p>

              </div>

            ) : (

              organizations.map((organization) => (
                <ResearchCard
                  key={organization.id}
                  organization={organization}
                  canRunResearch={canRunResearch}
                />
              ))

            )}

          </div>

        </section>

        {/* ===========================================
            ADMINISTRATIVE FOOTER
            =========================================== */}

        <footer className="py-10 text-center">

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI — Research Management
          </p>

          <p className="mt-2 text-xs text-[#14213D]/45">
            Research is provisional until reviewed by
            an authorized administrator.
          </p>

        </footer>

      </div>

    </main>
  );
}
