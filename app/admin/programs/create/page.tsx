
import Link from "next/link";

import CreateProgram, {
  type CreateProgramOrganization,
} from "@/components/admin/CreateProgram";

import {
  requireAdminPermissions,
} from "@/lib/admin-auth";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE PROGRAM CREATION PAGE
   ===================================================== */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create Digital Program | IdeaBulb Administration",
  description:
    "Protected administrative creation of digital programs.",
  robots: {
    index: false,
    follow: false,
  },
};

/* =====================================================
   PAGE TYPES
   ===================================================== */

type PageProps = {
  searchParams: Promise<{
    organizationId?: string | string[];
  }>;
};

type OrganizationRecord = {
  id: string;
  name: string;
  website: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
};

type ResearchLockRecord = {
  organization_id: string;
  expires_at: string;
};

type CreationPageData = {
  organizations: CreateProgramOrganization[];
  statistics: {
    totalOrganizations: number;
    eligibleOrganizations: number;
    inactiveOrganizations: number;
    organizationsUnderResearch: number;
  };
  generatedAt: string;
};

type DataResult =
  | {
      success: true;
      data: CreationPageData;
    }
  | {
      success: false;
      status: number;
      error: string;
    };

/* =====================================================
   DESIGN SYSTEM
   ===================================================== */

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-[#14213D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243553]";

const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-[#14213D]/20 bg-white px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED]";

const sectionClass =
  "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";

/* =====================================================
   DATA LOADING LIMITS
   ===================================================== */

const PAGE_SIZE = 200;

const MAX_ORGANIZATIONS = 10000;

/* =====================================================
   GENERAL UTILITIES
   ===================================================== */

function isValidUuid(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function formatDate(
  value: string
): string {
  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
      timeZoneName: "short",
    }
  ).format(date);
}

function normalizeOrganizationId(
  value: string | string[] | undefined
): string | undefined {
  if (
    typeof value !== "string" ||
    !isValidUuid(value)
  ) {
    return undefined;
  }

  return value;
}

/* =====================================================
   PROTECTED ORGANIZATION DATA LOADER

   Authorization is checked before using the
   administrative Supabase client.
   ===================================================== */

async function loadCreationPageData():
  Promise<DataResult> {
  const authorization =
    await requireAdminPermissions([
      "programs.view",
      "programs.edit",
      "organizations.view",
    ]);

  if (!authorization.authorized) {
    return {
      success: false,
      status: authorization.status,
      error:
        authorization.status === 401
          ? "Sign in to access administrative program creation."
          : authorization.status === 403
            ? "Your administrative role does not authorize program creation."
            : "Administrative authorization could not be confirmed.",
    };
  }

  const admin = authorization.admin;

  if (
    admin.role !== "super_admin" &&
    admin.role !== "admin"
  ) {
    return {
      success: false,
      status: 403,
      error:
        "Only authorized administrators may create digital programs.",
    };
  }

  try {
    const supabase =
      createAdminClient();

    const generatedAt =
      new Date().toISOString();

    /* ===============================================
       ORGANIZATION COUNT
       =============================================== */

    const countResult =
      await supabase
        .from("digital_organizations")
        .select("id", {
          count: "exact",
          head: true,
        });

    if (
      countResult.error ||
      countResult.count === null
    ) {
      return {
        success: false,
        status: 503,
        error:
          "The organization directory could not be loaded.",
      };
    }

    const expectedCount =
      countResult.count;

    if (
      expectedCount >
      MAX_ORGANIZATIONS
    ) {
      return {
        success: false,
        status: 503,
        error:
          "The organization directory exceeds the current creation-page loading limit.",
      };
    }

    /* ===============================================
       LOAD ORGANIZATIONS

       Pagination prevents Supabase's default
       row limit from silently hiding records.
       =============================================== */

    const organizationRecords:
      OrganizationRecord[] = [];

    for (
      let offset = 0;
      offset < expectedCount;
      offset += PAGE_SIZE
    ) {
      const result =
        await supabase
          .from("digital_organizations")
          .select(
            `
              id,
              name,
              website,
              activity_status,
              verification_status,
              is_published
            `
          )
          .order("id", {
            ascending: true,
          })
          .range(
            offset,
            offset + PAGE_SIZE - 1
          );

      if (result.error) {
        return {
          success: false,
          status: 503,
          error:
            "Organization records could not be loaded completely.",
        };
      }

      const records =
        (result.data ?? []) as
          OrganizationRecord[];

      organizationRecords.push(
        ...records
      );
    }

    const uniqueOrganizationIds =
      new Set(
        organizationRecords.map(
          (organization) =>
            organization.id
        )
      );

    if (
      organizationRecords.length !==
        expectedCount ||
      uniqueOrganizationIds.size !==
        organizationRecords.length
    ) {
      return {
        success: false,
        status: 503,
        error:
          "The organization directory changed while loading. Reload the page before continuing.",
      };
    }

    /* ===============================================
       ACTIVE RESEARCH LOCKS
       =============================================== */

    const lockCountResult =
      await supabase
        .from("digital_research_locks")
        .select("organization_id", {
          count: "exact",
          head: true,
        })
        .gt(
          "expires_at",
          generatedAt
        );

    if (
      lockCountResult.error ||
      lockCountResult.count === null ||
      lockCountResult.count >
        MAX_ORGANIZATIONS
    ) {
      return {
        success: false,
        status: 503,
        error:
          "Current organization research restrictions could not be confirmed.",
      };
    }

    const researchLocks:
      ResearchLockRecord[] = [];

    for (
      let offset = 0;
      offset < lockCountResult.count;
      offset += PAGE_SIZE
    ) {
      const lockResult =
        await supabase
          .from("digital_research_locks")
          .select(
            `
              organization_id,
              expires_at
            `
          )
          .gt(
            "expires_at",
            generatedAt
          )
          .order("organization_id", {
            ascending: true,
          })
          .range(
            offset,
            offset + PAGE_SIZE - 1
          );

      if (lockResult.error) {
        return {
          success: false,
          status: 503,
          error:
            "Organization research restrictions could not be loaded completely.",
        };
      }

      researchLocks.push(
        ...(
          (lockResult.data ?? []) as
            ResearchLockRecord[]
        )
      );
    }

    const lockedOrganizationIds =
      new Set(
        researchLocks.map(
          (lock) =>
            lock.organization_id
        )
      );

    if (
      researchLocks.length !==
        lockCountResult.count ||
      lockedOrganizationIds.size !==
        researchLocks.length
    ) {
      return {
        success: false,
        status: 503,
        error:
          "Research activity changed while loading. Reload the page before continuing.",
      };
    }

    /* ===============================================
       PREPARE CLIENT-SAFE ORGANIZATION RECORDS

       Only fields needed by the creation form
       are passed to the client component.
       =============================================== */

    const organizations:
      CreateProgramOrganization[] =
      organizationRecords
        .map((organization) => ({
          id:
            organization.id,

          name:
            organization.name,

          website:
            organization.website,

          activity_status:
            organization.activity_status,

          verification_status:
            organization.verification_status,

          is_published:
            organization.is_published,

          activeResearchInProgress:
            lockedOrganizationIds.has(
              organization.id
            ),
        }))
        .sort((first, second) =>
          first.name.localeCompare(
            second.name
          )
        );

    /* ===============================================
       CREATION ELIGIBILITY STATISTICS
       =============================================== */

    const inactiveOrganizations =
      organizations.filter(
        (organization) =>
          organization.activity_status ===
          "inactive"
      ).length;

    const organizationsUnderResearch =
      organizations.filter(
        (organization) =>
          organization.activeResearchInProgress
      ).length;

    const eligibleOrganizations =
      organizations.filter(
        (organization) =>
          organization.activity_status !==
            "inactive" &&
          !organization.activeResearchInProgress
      ).length;

    return {
      success: true,
      data: {
        organizations,

        statistics: {
          totalOrganizations:
            organizations.length,

          eligibleOrganizations,

          inactiveOrganizations,

          organizationsUnderResearch,
        },

        generatedAt,
      },
    };

  } catch (error) {
    console.error(
      "[Admin Program Creation] Data loading failed.",
      error instanceof Error
        ? error.name
        : "Unknown error"
    );

    return {
      success: false,
      status: 503,
      error:
        "The program creation page is temporarily unavailable.",
    };
  }
}

/* =====================================================
   REUSABLE STATISTIC CARD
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

/* =====================================================
   CREATION WORKFLOW CARD
   ===================================================== */

function WorkflowStep({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-slate-100 p-4">

      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#14213D] text-sm font-bold text-[#DCAA25]">
        {number}
      </div>

      <div>

        <h3 className="text-sm font-bold text-[#14213D]">
          {title}
        </h3>

        <p className="mt-2 text-xs leading-6 text-slate-500">
          {description}
        </p>

      </div>

    </div>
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
          {status === 401
            ? "Authentication Required"
            : status === 403
              ? "Program Creation Restricted"
              : "Program Creation Unavailable"}
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">

          {status === 401 ? (

            <Link
              href="/sign-in"
              className={primaryButton}
            >
              Sign In
            </Link>

          ) : (

            <Link
              href="/admin/programs"
              className={primaryButton}
            >
              Program Management
            </Link>

          )}

          <Link
            href="/admin"
            className={secondaryButton}
          >
            Admin Dashboard
          </Link>

          {status === 503 && (

            <a
              href="/admin/programs/create"
              className={secondaryButton}
            >
              Reload Creation Page
            </a>

          )}

        </div>

      </div>

    </main>
  );
}

/* =====================================================
   MAIN CREATE PROGRAM PAGE
   ===================================================== */

export default async function CreateProgramPage({
  searchParams,
}: PageProps) {
  const parameters =
    await searchParams;

  const requestedOrganizationId =
    normalizeOrganizationId(
      parameters.organizationId
    );

  const result =
    await loadCreationPageData();

  if (!result.success) {
    return (
      <ErrorState
        status={result.status}
        message={result.error}
      />
    );
  }

  const {
    organizations,
    statistics,
    generatedAt,
  } = result.data;

  const selectedOrganization =
    organizations.find(
      (organization) =>
        organization.id ===
        requestedOrganizationId
    );

  const selectedOrganizationId =
    selectedOrganization?.id;

  const invalidOrganizationSelection =
    parameters.organizationId !==
      undefined &&
    !selectedOrganization;

  const selectedOrganizationRestricted =
    selectedOrganization &&
    (
      selectedOrganization.activity_status ===
        "inactive" ||
      selectedOrganization.activeResearchInProgress
    );

  return (
    <main className="min-h-screen bg-[#F8F5ED]">

      <div className="mx-auto max-w-[1500px] space-y-7 px-5 py-8 sm:px-8 lg:px-12">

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

          <span className="font-semibold text-[#14213D]">
            Create Program
          </span>

        </nav>

        {/* =========================================
            PAGE HEADER
            ========================================= */}

        <section className="rounded-3xl bg-[#14213D] p-7 text-white shadow-sm sm:p-10">

          <div className="flex flex-col gap-7 xl:flex-row xl:items-start xl:justify-between">

            <div className="max-w-4xl">

              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#DCAA25]">
                IdeaBulb Administration
              </p>

              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                Create Digital Program
              </h1>

              <p className="mt-5 max-w-3xl text-sm leading-7 text-white/75">

                Add a new digital ministry
                experience, online community,
                worship opportunity, educational
                program or spiritual resource
                to the IdeaBulb directory.

              </p>

              <div className="mt-6 flex flex-wrap gap-2">

                {[
                  "Administrative Access",
                  "Human Verification Required",
                  "Automatic Publication Disabled",
                ].map((label) => (

                  <span
                    key={label}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80"
                  >
                    {label}
                  </span>

                ))}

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
                href="/admin/organizations"
                className="rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D] hover:bg-[#E6B943]"
              >
                Organizations
              </Link>

            </div>

          </div>

          {selectedOrganization && (

            <div className="mt-7 border-t border-white/10 pt-5">

              <p className="text-xs font-bold uppercase tracking-wide text-[#DCAA25]">
                Selected Organization
              </p>

              <Link
                href={`/admin/organizations/${selectedOrganization.id}`}
                className="mt-3 inline-block break-words text-lg font-semibold text-white hover:text-[#DCAA25]"
              >
                {selectedOrganization.name}
              </Link>

              <p className="mt-2 break-all text-xs text-white/60">
                {selectedOrganization.website}
              </p>

            </div>

          )}

        </section>

        {/* =========================================
            ORGANIZATION STATISTICS
            ========================================= */}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <StatisticCard
            label="Total Organizations"
            value={
              statistics.totalOrganizations
            }
            description="Organizations recorded in the digital directory."
          />

          <StatisticCard
            label="Eligible Organizations"
            value={
              statistics.eligibleOrganizations
            }
            description="Organizations currently eligible for new program creation."
          />

          <StatisticCard
            label="Inactive Organizations"
            value={
              statistics.inactiveOrganizations
            }
            description="Organizations restricted from new program creation."
          />

          <StatisticCard
            label="Under Active Research"
            value={
              statistics.organizationsUnderResearch
            }
            description="Organizations with active research locks at the time of loading."
          />

        </section>

        {/* =========================================
            INVALID ORGANIZATION SELECTION
            ========================================= */}

        {invalidOrganizationSelection && (

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">

            <h2 className="text-sm font-bold text-amber-800">
              Organization Selection Unavailable
            </h2>

            <p className="mt-3 text-sm leading-7 text-amber-800">

              The organization supplied in the
              page address could not be located.
              Select an existing organization
              from the creation form below.

            </p>

          </section>

        )}

        {/* =========================================
            RESTRICTED ORGANIZATION SELECTION
            ========================================= */}

        {selectedOrganizationRestricted && (

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">

            <h2 className="text-sm font-bold text-amber-800">
              Selected Organization Restricted
            </h2>

            <p className="mt-3 text-sm leading-7 text-amber-800">

              {selectedOrganization.name}{" "}
              is currently restricted from
              new program creation.

              {selectedOrganization.activity_status ===
              "inactive"
                ? " The organization is marked inactive."
                : " Organization research is currently in progress."}

              {" "}Select another eligible
              organization or return after
              the restriction has been resolved.

            </p>

          </section>

        )}

        {/* =========================================
            PROGRAM CREATION WORKFLOW
            ========================================= */}

        <section className={sectionClass}>

          <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
            Administrative Workflow
          </p>

          <h2 className="mt-3 text-2xl font-bold text-[#14213D]">
            From Creation to Public Discovery
          </h2>

          <p className="mt-3 max-w-4xl text-sm leading-7 text-slate-500">

            Creating a program is the first
            step in building a reliable digital
            directory. Every subsequent stage
            requires appropriate administrative
            review and supporting evidence.

          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <WorkflowStep
              number="01"
              title="Create Program"
              description="Record the program's identity, classifications and participation information."
            />

            <WorkflowStep
              number="02"
              title="Collect Evidence"
              description="Gather program-specific sources supporting the recorded information."
            />

            <WorkflowStep
              number="03"
              title="Human Verification"
              description="Review evidence, classifications, participation requirements and current availability."
            />

            <WorkflowStep
              number="04"
              title="Publication Approval"
              description="Authorize public visibility through a separate protected administrative action."
            />

          </div>

          <div className="mt-6 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

            <p className="text-sm font-bold text-[#14213D]">
              Current Stage: Program Creation
            </p>

            <p className="mt-2 text-sm leading-7 text-slate-600">

              The form below creates an
              unpublished program record.
              It does not verify the program,
              establish current availability
              or authorize publication.

            </p>

          </div>

        </section>

        {/* =========================================
            NO ELIGIBLE ORGANIZATIONS
            ========================================= */}

        {statistics.eligibleOrganizations === 0 && (

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">

            <h2 className="text-lg font-bold text-amber-800">
              No Eligible Organizations
            </h2>

            <p className="mt-3 text-sm leading-7 text-amber-800">

              There are currently no
              organizations eligible for
              new program creation. Review
              the organization directory
              and resolve any applicable
              restrictions before continuing.

            </p>

            <Link
              href="/admin/organizations"
              className={`${primaryButton} mt-5`}
            >
              Review Organizations
            </Link>

          </section>

        )}

        {/* =========================================
            PROTECTED PROGRAM CREATION FORM
            ========================================= */}

        {statistics.eligibleOrganizations > 0 && (

          <section
            id="create-program"
            className="scroll-mt-6"
          >

            <CreateProgram
              key={
                selectedOrganizationId ??
                "new-program"
              }
              organizations={organizations}
              selectedOrganizationId={
                selectedOrganizationId
              }
              canCreate={true}
            />

          </section>

        )}

        {/* =========================================
            DATA GOVERNANCE
            ========================================= */}

        <section className="rounded-2xl bg-[#14213D] p-6 text-white sm:p-8">

          <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
            IdeaBulb Data Governance
          </p>

          <h2 className="mt-3 text-xl font-bold">
            Accuracy Before Discovery
          </h2>

          <p className="mt-3 max-w-4xl text-sm leading-7 text-white/70">

            IdeaBulb is designed to connect
            people with meaningful digital
            spiritual experiences. Program
            records must accurately represent
            the opportunities available,
            distinguish interactive communities
            from individual learning resources
            and avoid unsupported claims.

          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">

            {[
              {
                title:
                  "Evidence-Based Information",
                description:
                  "Program details require appropriate supporting evidence.",
              },
              {
                title:
                  "Administrative Accountability",
                description:
                  "Creation and subsequent changes are recorded in administrative history.",
              },
              {
                title:
                  "Protected Publication",
                description:
                  "Public visibility requires separate authorization.",
              },
            ].map((item) => (

              <div
                key={item.title}
                className="rounded-xl border border-white/10 bg-white/5 p-4"
              >

                <h3 className="text-sm font-bold text-[#DCAA25]">
                  {item.title}
                </h3>

                <p className="mt-2 text-xs leading-6 text-white/65">
                  {item.description}
                </p>

              </div>

            ))}

          </div>

        </section>

        {/* =========================================
            FOOTER
            ========================================= */}

        <footer className="flex flex-col gap-3 border-t border-[#14213D]/10 py-5 text-xs text-slate-500 sm:flex-row sm:justify-between">

          <p>
            IdeaBulb.AI · Administrative Program Creation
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
