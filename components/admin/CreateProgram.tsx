
"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import {
  PROGRAM_TYPES,
  PROGRAM_INTERESTS,
  PROGRAM_ACCESS_LABELS,
} from "@/lib/admin-program-validation";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE PROGRAM CREATION
   ===================================================== */

export type CreateProgramOrganization = {
  id: string;
  name: string;
  website: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
  activeResearchInProgress?: boolean;
};

type CreateProgramProps = {
  organizations: CreateProgramOrganization[];
  selectedOrganizationId?: string;
  canCreate: boolean;
};

type ProgramForm = {
  name: string;
  description: string;
  program_type: string;
  ministry_interests: string[];
  participation_url: string;
  platform: string;
  schedule: string;
  timezone: string;
  access_type: string;
};

type SubmissionStatus =
  | "idle"
  | "submitting"
  | "success"
  | "error";

type CreatedProgram = {
  programId: string;
  organizationId: string;
  historyId: string;
  name: string;
};

/* =====================================================
   DESIGN SYSTEM
   ===================================================== */

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#14213D] outline-none transition focus:border-[#DCAA25] focus:ring-2 focus:ring-[#DCAA25]/20 disabled:bg-slate-100 disabled:text-slate-400";

const labelClass =
  "mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500";

const sectionClass =
  "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-[#14213D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243553] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-[#14213D]/20 bg-white px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED] disabled:opacity-50";

/* =====================================================
   INITIAL FORM
   ===================================================== */

function createEmptyForm(): ProgramForm {
  return {
    name: "",
    description: "",
    program_type: "",
    ministry_interests: [],
    participation_url: "",
    platform: "",
    schedule: "",
    timezone: "",
    access_type: "unknown",
  };
}

/* =====================================================
   GENERAL UTILITIES
   ===================================================== */

function nullableText(
  value: string
): string | null {
  return value.trim() || null;
}

function formatValue(
  value: unknown
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not recorded";
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.join(", ")
      : "None selected";
  }

  return String(value);
}

function isUuid(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function isSafeHttpsUrl(
  value: string
): boolean {
  if (!value.trim()) {
    return true;
  }

  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      !/\s|\\/.test(value.trim()) &&
      url.hostname.includes(".") &&
      !url.hostname.endsWith(".local") &&
      !url.hostname.endsWith(".localhost")
    );
  } catch {
    return false;
  }
}

function getOrganizationBlockers(
  organization:
    | CreateProgramOrganization
    | undefined
): string[] {
  const blockers: string[] = [];

  if (!organization) {
    blockers.push(
      "Select an existing parent organization."
    );

    return blockers;
  }

  if (
    organization.activity_status ===
    "inactive"
  ) {
    blockers.push(
      "Programs cannot be created for an inactive organization."
    );
  }

  if (
    organization.activeResearchInProgress
  ) {
    blockers.push(
      "Organization research is currently in progress."
    );
  }

  return blockers;
}

/* =====================================================
   DISPLAY COMPONENTS
   ===================================================== */

function SectionHeading({
  number,
  category,
  title,
  description,
}: {
  number: string;
  category: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6">

      <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
        {number} · {category}
      </p>

      <h2 className="mt-2 text-2xl font-bold text-[#14213D]">
        {title}
      </h2>

      <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-500">
        {description}
      </p>

    </div>
  );
}

function InformationField({
  label,
  value,
}: {
  label: string;
  value: unknown;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-4">

      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-[#14213D]">
        {formatValue(value)}
      </p>

    </div>
  );
}

function ProtectedStatus({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">

      <p className="text-xs font-semibold text-white/60">
        {label}
      </p>

      <p className="mt-2 text-base font-bold text-[#DCAA25]">
        {value}
      </p>

      <p className="mt-2 text-xs leading-6 text-white/60">
        {description}
      </p>

    </div>
  );
}

/* =====================================================
   CREATE PROGRAM COMPONENT
   ===================================================== */

export default function CreateProgram({
  organizations,
  selectedOrganizationId,
  canCreate,
}: CreateProgramProps) {
  const initialOrganizationId =
    organizations.some(
      (organization) =>
        organization.id ===
        selectedOrganizationId
    )
      ? selectedOrganizationId ?? ""
      : "";

  const [organizationId, setOrganizationId] =
    useState(initialOrganizationId);

  const [organizationSearch, setOrganizationSearch] =
    useState("");

  const [form, setForm] =
    useState<ProgramForm>(
      createEmptyForm
    );

  const [changeReason, setChangeReason] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [status, setStatus] =
    useState<SubmissionStatus>("idle");

  const [message, setMessage] =
    useState("");

  const [validationErrors, setValidationErrors] =
    useState<string[]>([]);

  const [createdProgram, setCreatedProgram] =
    useState<CreatedProgram | null>(null);

  const [reloadRequired, setReloadRequired] =
    useState(false);

  const submissionLock = useRef(false);

  const selectedOrganization =
    organizations.find(
      (organization) =>
        organization.id === organizationId
    );

  const organizationBlockers =
    getOrganizationBlockers(
      selectedOrganization
    );

  const filteredOrganizations =
    organizations
      .filter((organization) => {
        const search =
          organizationSearch
            .trim()
            .toLowerCase();

        return (
          organization.id === organizationId ||
          !search ||
          organization.name
            .toLowerCase()
            .includes(search) ||
          organization.website
            .toLowerCase()
            .includes(search)
        );
      })
      .sort((first, second) =>
        first.name.localeCompare(
          second.name
        )
      );

  const isSubmitting =
    status === "submitting";

  const disabled =
    !canCreate ||
    isSubmitting ||
    reloadRequired ||
    status === "success";

  const canSubmit =
    !disabled &&
    organizationBlockers.length === 0 &&
    form.name.trim().length > 0 &&
    form.program_type.trim().length > 0 &&
    changeReason.trim().length >= 10 &&
    changeReason.trim().length <= 5000 &&
    confirmed;

  /* ===================================================
     FORM UPDATES
     =================================================== */

  function clearFeedback() {
    setConfirmed(false);
    setValidationErrors([]);

    if (status === "error") {
      setStatus("idle");
      setMessage("");
    }
  }

  function updateField<
    K extends keyof ProgramForm
  >(
    field: K,
    value: ProgramForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback();
  }

  function selectOrganization(
    value: string
  ) {
    setOrganizationId(value);
    clearFeedback();
  }

  function toggleInterest(
    interest: string
  ) {
    setForm((previous) => ({
      ...previous,
      ministry_interests:
        previous.ministry_interests.includes(
          interest
        )
          ? previous.ministry_interests.filter(
              (item) =>
                item !== interest
            )
          : [
              ...previous.ministry_interests,
              interest,
            ],
    }));

    clearFeedback();
  }

  function resetForm() {
    if (disabled) {
      return;
    }

    const approved = window.confirm(
      "Clear the current program information?"
    );

    if (!approved) {
      return;
    }

    setForm(createEmptyForm());
    setChangeReason("");
    setConfirmed(false);
    setValidationErrors([]);
    setMessage("");
    setStatus("idle");
  }

  /* ===================================================
     PRELIMINARY CLIENT VALIDATION

     The protected API and database remain
     authoritative for all creation requirements.
     =================================================== */

  function validateForm(): string[] {
    const errors: string[] = [
      ...organizationBlockers,
    ];

    if (!isUuid(organizationId)) {
      errors.push(
        "A valid parent organization is required."
      );
    }

    if (!form.name.trim()) {
      errors.push(
        "Program name is required."
      );
    }

    if (
      !PROGRAM_TYPES.some(
        (type) =>
          type === form.program_type
      )
    ) {
      errors.push(
        "Select a valid online experience."
      );
    }

    if (
      form.ministry_interests.some(
        (interest) =>
          !PROGRAM_INTERESTS.some(
            (allowed) =>
              allowed === interest
          )
      )
    ) {
      errors.push(
        "One or more ministry interests are invalid."
      );
    }

    if (
      !Object.prototype.hasOwnProperty.call(
        PROGRAM_ACCESS_LABELS,
        form.access_type
      )
    ) {
      errors.push(
        "Select a valid access requirement."
      );
    }

    if (
      !isSafeHttpsUrl(
        form.participation_url
      )
    ) {
      errors.push(
        "Participation URL must be a valid HTTPS link."
      );
    }

    if (form.timezone.trim()) {
      try {
        new Intl.DateTimeFormat(
          "en-US",
          {
            timeZone:
              form.timezone.trim(),
          }
        );
      } catch {
        errors.push(
          "Enter a valid time zone, such as America/Chicago, or leave it blank."
        );
      }
    }

    if (
      changeReason.trim().length < 10 ||
      changeReason.trim().length > 5000
    ) {
      errors.push(
        "The administrative reason must contain between 10 and 5,000 characters."
      );
    }

    if (!confirmed) {
      errors.push(
        "Confirm that you have reviewed the proposed program."
      );
    }

    return errors;
  }

  /* ===================================================
     BUILD PROGRAM PAYLOAD

     Protected fields are deliberately excluded.
     =================================================== */

  function buildProgramPayload() {
    return {
      name: form.name.trim(),

      description:
        nullableText(
          form.description
        ),

      program_type:
        form.program_type,

      ministry_interests: [
        ...new Set(
          form.ministry_interests
        ),
      ],

      participation_url:
        nullableText(
          form.participation_url
        ),

      platform:
        nullableText(
          form.platform
        ),

      schedule:
        nullableText(
          form.schedule
        ),

      timezone:
        nullableText(
          form.timezone
        ),

      access_type:
        form.access_type,
    };
  }

  /* ===================================================
     PROTECTED PROGRAM CREATION
     =================================================== */

  async function submitProgram(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      disabled ||
      submissionLock.current
    ) {
      return;
    }

    const errors = validateForm();

    if (errors.length > 0) {
      setValidationErrors(errors);
      setStatus("error");

      setMessage(
        "Review the program information before submitting."
      );

      return;
    }

    const program =
      buildProgramPayload();

    const approved = window.confirm(
      `Create "${program.name}" under "${selectedOrganization?.name}"?\n\nThe program will begin unpublished and pending human verification.`
    );

    if (!approved) {
      return;
    }

    submissionLock.current = true;

    setStatus("submitting");
    setMessage("");
    setValidationErrors([]);

    const request = {
      organizationId,
      program,
      changeReason:
        changeReason.trim(),
    };

    try {
      const response = await fetch(
        "/api/admin/programs/create",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify(request),
        }
      );

      let data: Record<
        string,
        unknown
      >;

      try {
        const parsed =
          await response.json();

        if (
          !parsed ||
          typeof parsed !== "object" ||
          Array.isArray(parsed)
        ) {
          throw new Error(
            "Invalid server response."
          );
        }

        data = parsed;
      } catch {
        setReloadRequired(true);

        throw new Error(
          "The server response could not be confirmed. Check Program Management before attempting to create this program again."
        );
      }

      if (!response.ok) {
        if (
          response.status === 401 ||
          response.status === 403 ||
          response.status === 409 ||
          response.status >= 500
        ) {
          setReloadRequired(true);
        }

        if (
          Array.isArray(data.errors)
        ) {
          setValidationErrors(
            data.errors
              .filter(
                (error): error is string =>
                  typeof error === "string"
              )
              .slice(0, 20)
          );
        }

        throw new Error(
          typeof data.error === "string"
            ? data.error
            : typeof data.message === "string"
              ? data.message
              : "The program could not be created."
        );
      }

      /* ===============================================
         CONFIRM CREATION SAFEGUARDS
         =============================================== */

      if (
        data.success !== true ||
        !isUuid(data.programId) ||
        !isUuid(data.historyId) ||
        data.organizationId !== organizationId ||
        data.isPublished !== false ||
        data.verificationStatus !== "pending" ||
        data.activityStatus !== "unknown" ||
        data.canAutoPublish !== false
      ) {
        setReloadRequired(true);

        throw new Error(
          "The creation response could not be safely confirmed. Review Program Management before submitting again."
        );
      }

      setCreatedProgram({
        programId:
          data.programId,

        organizationId,

        historyId:
          data.historyId,

        name:
          program.name,
      });

      setStatus("success");
      setConfirmed(false);

      setMessage(
        "The program was created successfully and recorded in administrative history."
      );

    } catch (error) {
      setStatus("error");

      if (
        error instanceof TypeError
      ) {
        setReloadRequired(true);
      }

      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected program creation error occurred."
      );

    } finally {
      submissionLock.current = false;
    }
  }

  /* ===================================================
     RESTRICTED ACCESS
     =================================================== */

  if (!canCreate) {
    return (
      <div className={sectionClass}>

        <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
          Administrative Authorization
        </p>

        <h2 className="mt-3 text-2xl font-bold text-[#14213D]">
          Program Creation Restricted
        </h2>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          Your administrative role does not
          authorize the creation of digital
          programs.
        </p>

        <Link
          href="/admin/programs"
          className={`${primaryButton} mt-6`}
        >
          Return to Program Management
        </Link>

      </div>
    );
  }

  /* ===================================================
     NO ORGANIZATIONS AVAILABLE
     =================================================== */

  if (organizations.length === 0) {
    return (
      <div className={sectionClass}>

        <h2 className="text-2xl font-bold text-[#14213D]">
          No Organizations Available
        </h2>

        <p className="mt-4 text-sm leading-7 text-slate-600">
          Every digital program must belong
          to an existing organization.
          Add or review an organization
          before creating a program.
        </p>

        <Link
          href="/admin/organizations"
          className={`${primaryButton} mt-6`}
        >
          Organization Management
        </Link>

      </div>
    );
  }

  /* ===================================================
     SUCCESS STATE
     =================================================== */

  if (
    status === "success" &&
    createdProgram
  ) {
    return (
      <div className="space-y-6">

        <section className="rounded-3xl bg-[#14213D] p-8 text-white">

          <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
            Program Successfully Created
          </p>

          <h2 className="mt-4 break-words text-3xl font-bold">
            {createdProgram.name}
          </h2>

          <p className="mt-4 text-sm leading-7 text-white/70">
            Your new program has been saved
            to the IdeaBulb digital directory
            as an unpublished record.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">

            <ProtectedStatus
              label="Publication"
              value="Unpublished"
              description="Not visible in public discovery."
            />

            <ProtectedStatus
              label="Verification"
              value="Pending Research"
              description="Human verification is required."
            />

            <ProtectedStatus
              label="Activity"
              value="Not Verified"
              description="Availability has not been confirmed."
            />

          </div>

          <div className="mt-7 flex flex-wrap gap-3">

            <Link
              href={`/admin/programs/${createdProgram.programId}`}
              className="rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
            >
              Manage New Program
            </Link>

            <Link
              href="/admin/programs"
              className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white"
            >
              All Programs
            </Link>

          </div>

        </section>

        <section className={sectionClass}>

          <h3 className="text-xl font-bold text-[#14213D]">
            Administrative Record
          </h3>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">

            <InformationField
              label="Program ID"
              value={
                createdProgram.programId
              }
            />

            <InformationField
              label="Organization ID"
              value={
                createdProgram.organizationId
              }
            />

            <InformationField
              label="Change History ID"
              value={
                createdProgram.historyId
              }
            />

            <InformationField
              label="Administrative Action"
              value="Program Created"
            />

          </div>

          <div className="mt-6 flex flex-wrap gap-3">

            <button
              type="button"
              onClick={() =>
                window.location.reload()
              }
              className={primaryButton}
            >
              Create Another Program
            </button>

            <Link
              href={`/admin/organizations/${createdProgram.organizationId}`}
              className={secondaryButton}
            >
              Parent Organization
            </Link>

          </div>

        </section>

      </div>
    );
  }

  /* ===================================================
     MAIN CREATION FORM
     =================================================== */

  return (
    <form
      onSubmit={submitProgram}
      className="space-y-7"
    >

      {/* ===============================================
          01 — PARENT ORGANIZATION
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="01"
          category="Organization Relationship"
          title="Select Parent Organization"
          description="Choose the organization responsible for offering this digital program."
        />

        <div>

          <label
            htmlFor="organization-search"
            className={labelClass}
          >
            Search Organizations
          </label>

          <input
            id="organization-search"
            type="search"
            value={organizationSearch}
            disabled={disabled}
            onChange={(event) =>
              setOrganizationSearch(
                event.target.value
              )
            }
            className={fieldClass}
            placeholder="Search by organization name or website..."
          />

        </div>

        <div className="mt-5">

          <label
            htmlFor="create-organization"
            className={labelClass}
          >
            Parent Organization — Required
          </label>

          <select
            id="create-organization"
            required
            disabled={disabled}
            value={organizationId}
            onChange={(event) =>
              selectOrganization(
                event.target.value
              )
            }
            className={fieldClass}
          >

            <option value="">
              Select an organization
            </option>

            {filteredOrganizations.map(
              (organization) => (

                <option
                  key={organization.id}
                  value={organization.id}
                  disabled={
                    organization.activity_status ===
                      "inactive" ||
                    organization.activeResearchInProgress ===
                      true
                  }
                >
                  {organization.name}
                  {organization.activity_status ===
                  "inactive"
                    ? " — Inactive"
                    : organization.activeResearchInProgress
                      ? " — Research in Progress"
                      : ""}
                </option>

              )
            )}

          </select>

          <p className="mt-2 text-xs text-slate-500">
            {filteredOrganizations.length} of{" "}
            {organizations.length} organizations
            available in this selection.
          </p>

        </div>

        {selectedOrganization && (

          <div className="mt-6 rounded-2xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              Selected Organization
            </p>

            <h3 className="mt-3 break-words text-xl font-bold text-[#14213D]">
              {selectedOrganization.name}
            </h3>

            <p className="mt-2 break-all text-sm text-slate-500">
              {selectedOrganization.website}
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">

              <InformationField
                label="Publication"
                value={
                  selectedOrganization.is_published
                    ? "Published"
                    : "Unpublished"
                }
              />

              <InformationField
                label="Verification"
                value={
                  selectedOrganization.verification_status
                }
              />

              <InformationField
                label="Activity"
                value={
                  selectedOrganization.activity_status
                }
              />

            </div>

            <Link
              href={`/admin/organizations/${selectedOrganization.id}`}
              target="_blank"
              className="mt-5 inline-block text-sm font-semibold text-[#14213D] underline decoration-[#DCAA25] underline-offset-4"
            >
              Review Organization Record ↗
            </Link>

          </div>

        )}

        {selectedOrganization &&
          organizationBlockers.length > 0 && (

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">

              <p className="text-sm font-bold text-amber-800">
                Organization Restrictions
              </p>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-amber-800">

                {organizationBlockers.map(
                  (blocker) => (

                    <li key={blocker}>
                      {blocker}
                    </li>

                  )
                )}

              </ul>

            </div>

          )}

      </section>

      {/* ===============================================
          02 — PROGRAM PROFILE
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="02"
          category="Program Information"
          title="Program Profile"
          description="Record the program's name and describe the experience it provides."
        />

        <div className="space-y-5">

          <div>

            <label
              htmlFor="create-program-name"
              className={labelClass}
            >
              Program Name — Required
            </label>

            <input
              id="create-program-name"
              required
              disabled={disabled}
              value={form.name}
              onChange={(event) =>
                updateField(
                  "name",
                  event.target.value
                )
              }
              className={fieldClass}
              placeholder="Example: Weekly Online Bible Study"
            />

          </div>

          <div>

            <label
              htmlFor="create-program-description"
              className={labelClass}
            >
              Program Description
            </label>

            <textarea
              id="create-program-description"
              rows={6}
              disabled={disabled}
              value={form.description}
              onChange={(event) =>
                updateField(
                  "description",
                  event.target.value
                )
              }
              className={fieldClass}
              placeholder="Describe the program, its purpose, intended participants and what someone can expect when participating."
            />

            <p className="mt-2 text-xs leading-6 text-slate-500">
              Describe the actual program rather
              than the organization as a whole.
              Avoid unsupported claims about
              accessibility, inclusion or availability.
            </p>

          </div>

        </div>

      </section>

      {/* ===============================================
          03 — CLASSIFICATIONS
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="03"
          category="Discovery Intelligence"
          title="Program Classifications"
          description="Classify the program accurately so IdeaBulb can connect users with relevant digital experiences."
        />

        <div className="grid gap-5 sm:grid-cols-2">

          <div>

            <label
              htmlFor="create-program-type"
              className={labelClass}
            >
              Online Experience — Required
            </label>

            <select
              id="create-program-type"
              required
              disabled={disabled}
              value={form.program_type}
              onChange={(event) =>
                updateField(
                  "program_type",
                  event.target.value
                )
              }
              className={fieldClass}
            >

              <option value="">
                Select an online experience
              </option>

              {PROGRAM_TYPES.map(
                (type) => (

                  <option
                    key={type}
                    value={type}
                  >
                    {type}
                  </option>

                )
              )}

            </select>

          </div>

          <div>

            <label
              htmlFor="create-program-access"
              className={labelClass}
            >
              Access Requirements
            </label>

            <select
              id="create-program-access"
              disabled={disabled}
              value={form.access_type}
              onChange={(event) =>
                updateField(
                  "access_type",
                  event.target.value
                )
              }
              className={fieldClass}
            >

              {Object.entries(
                PROGRAM_ACCESS_LABELS
              ).map(([value, label]) => (

                <option
                  key={value}
                  value={value}
                >
                  {label}
                </option>

              ))}

            </select>

          </div>

        </div>

        <fieldset
          disabled={disabled}
          className="mt-7"
        >

          <legend className={labelClass}>
            Ministry Interests
          </legend>

          <p className="mb-4 text-xs leading-6 text-slate-500">
            Select interests supported by
            this individual program.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">

            {PROGRAM_INTERESTS.map(
              (interest) => {

                const selected =
                  form.ministry_interests.includes(
                    interest
                  );

                return (
                  <label
                    key={interest}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm font-medium transition ${
                      selected
                        ? "border-[#DCAA25] bg-[#F8F5ED] text-[#14213D]"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >

                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() =>
                        toggleInterest(
                          interest
                        )
                      }
                      className="h-4 w-4 shrink-0 accent-[#14213D]"
                    />

                    {interest}

                  </label>
                );
              }
            )}

          </div>

          <p className="mt-3 text-xs text-slate-500">
            {form.ministry_interests.length}{" "}
            ministry interests selected.
          </p>

        </fieldset>

        <div className="mt-6 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

          <p className="text-sm font-bold text-[#14213D]">
            Classification Accuracy
          </p>

          <div className="mt-4 space-y-3 text-sm leading-6 text-slate-600">

            <p>
              <strong>
                Online Communities & Groups:
              </strong>{" "}
              Opportunities for people to interact,
              discuss and build relationships.
            </p>

            <p>
              <strong>
                Worship & Livestreams:
              </strong>{" "}
              Live or streamed worship services
              and prayer experiences.
            </p>

            <p>
              <strong>
                Classes & Workshops:
              </strong>{" "}
              Educational experiences, including
              instructor-led and self-paced learning.
            </p>

            <p>
              <strong>
                Podcasts & Media:
              </strong>{" "}
              Audio and video content primarily
              intended for listening or viewing.
            </p>

            <p>
              <strong>
                Spiritual Resources:
              </strong>{" "}
              Guided reflections, devotionals,
              study materials and other resources.
            </p>

          </div>

        </div>

      </section>

      {/* ===============================================
          04 — PARTICIPATION DETAILS
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="04"
          category="Digital Accessibility"
          title="Participation Information"
          description="Record how users would access the program and what participation requirements are known."
        />

        <div className="space-y-5">

          <div>

            <label
              htmlFor="create-program-url"
              className={labelClass}
            >
              Participation URL
            </label>

            <input
              id="create-program-url"
              type="url"
              disabled={disabled}
              value={form.participation_url}
              onChange={(event) =>
                updateField(
                  "participation_url",
                  event.target.value
                )
              }
              className={fieldClass}
              placeholder="https://organization.org/program"
            />

            <p className="mt-2 text-xs leading-6 text-slate-500">
              Enter the public program page,
              registration page or participation
              information. Do not include private
              meeting passwords or access tokens.
            </p>

          </div>

          <div>

            <label
              htmlFor="create-program-platform"
              className={labelClass}
            >
              Platform
            </label>

            <input
              id="create-program-platform"
              disabled={disabled}
              value={form.platform}
              onChange={(event) =>
                updateField(
                  "platform",
                  event.target.value
                )
              }
              className={fieldClass}
              placeholder="Zoom, YouTube, online classroom..."
            />

          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            <div>

              <label
                htmlFor="create-program-schedule"
                className={labelClass}
              >
                Schedule
              </label>

              <input
                id="create-program-schedule"
                disabled={disabled}
                value={form.schedule}
                onChange={(event) =>
                  updateField(
                    "schedule",
                    event.target.value
                  )
                }
                className={fieldClass}
                placeholder="Every Wednesday, 7 PM"
              />

            </div>

            <div>

              <label
                htmlFor="create-program-timezone"
                className={labelClass}
              >
                Time Zone
              </label>

              <input
                id="create-program-timezone"
                list="program-timezones"
                disabled={disabled}
                value={form.timezone}
                onChange={(event) =>
                  updateField(
                    "timezone",
                    event.target.value
                  )
                }
                className={fieldClass}
                placeholder="America/Chicago"
              />

              <datalist id="program-timezones">

                {[
                  "America/New_York",
                  "America/Chicago",
                  "America/Denver",
                  "America/Los_Angeles",
                  "America/Phoenix",
                  "America/Anchorage",
                  "Pacific/Honolulu",
                  "Europe/London",
                  "Europe/Paris",
                  "Africa/Johannesburg",
                  "Asia/Tokyo",
                  "Australia/Sydney",
                  "UTC",
                ].map((timezone) => (

                  <option
                    key={timezone}
                    value={timezone}
                  />

                ))}

              </datalist>

            </div>

          </div>

        </div>

        <div className="mt-6 rounded-xl bg-slate-50 p-4">

          <p className="text-sm font-semibold text-[#14213D]">
            Unknown Information
          </p>

          <p className="mt-2 text-xs leading-6 text-slate-600">
            Leave optional fields blank when
            information is unavailable. Do not
            invent a schedule, participation
            link, platform or time zone.
          </p>

        </div>

      </section>

      {/* ===============================================
          05 — PROTECTED INITIAL STATUS
          =============================================== */}

      <section className="rounded-2xl bg-[#14213D] p-6 text-white sm:p-8">

        <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
          05 · Publication Governance
        </p>

        <h2 className="mt-3 text-2xl font-bold">
          Protected Initial Status
        </h2>

        <p className="mt-3 max-w-3xl text-sm leading-7 text-white/70">
          New programs are created as unpublished
          research records. These initial statuses
          are controlled by the database and cannot
          be overridden through this form.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          <ProtectedStatus
            label="Publication Status"
            value="Unpublished"
            description="Excluded from public discovery."
          />

          <ProtectedStatus
            label="Verification Status"
            value="Pending Research"
            description="Program information requires verification."
          />

          <ProtectedStatus
            label="Activity Status"
            value="Not Verified"
            description="Current availability has not been confirmed."
          />

          <ProtectedStatus
            label="Automatic Publication"
            value="Disabled"
            description="Separate approval is required."
          />

        </div>

      </section>

      {/* ===============================================
          06 — CREATION PREVIEW
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="06"
          category="Administrative Review"
          title="Review New Program"
          description="Confirm the information that will be submitted to the digital directory."
        />

        <div className="grid gap-4 sm:grid-cols-2">

          <InformationField
            label="Parent Organization"
            value={
              selectedOrganization?.name
            }
          />

          <InformationField
            label="Program Name"
            value={form.name}
          />

          <InformationField
            label="Online Experience"
            value={form.program_type}
          />

          <InformationField
            label="Access Requirements"
            value={
              Object.entries(
                PROGRAM_ACCESS_LABELS
              ).find(
                ([value]) =>
                  value === form.access_type
              )?.[1] ?? form.access_type
            }
          />

          <InformationField
            label="Platform"
            value={form.platform}
          />

          <InformationField
            label="Schedule"
            value={form.schedule}
          />

          <InformationField
            label="Time Zone"
            value={form.timezone}
          />

          <InformationField
            label="Participation URL"
            value={
              form.participation_url
            }
          />

        </div>

        <div className="mt-4 space-y-4">

          <InformationField
            label="Ministry Interests"
            value={
              form.ministry_interests
            }
          />

          <InformationField
            label="Program Description"
            value={form.description}
          />

        </div>

      </section>

      {/* ===============================================
          07 — ADMINISTRATIVE JUSTIFICATION
          =============================================== */}

      <section className={sectionClass}>

        <SectionHeading
          number="07"
          category="Administrative Accountability"
          title="Reason for Creating Program"
          description="Document why this program should be added to the IdeaBulb digital directory."
        />

        <label
          htmlFor="create-program-reason"
          className={labelClass}
        >
          Administrative Reason — Required
        </label>

        <textarea
          id="create-program-reason"
          rows={5}
          required
          minLength={10}
          maxLength={5000}
          disabled={disabled}
          value={changeReason}
          onChange={(event) => {
            setChangeReason(
              event.target.value
            );

            clearFeedback();
          }}
          className={fieldClass}
          placeholder="Explain why this program is being added, where it was discovered and what information still requires verification."
        />

        <div className="mt-2 flex justify-between gap-3 text-xs text-slate-500">

          <span>
            Minimum 10 characters
          </span>

          <span>
            {changeReason.trim().length}
            /5000
          </span>

        </div>

        <label className="mt-6 flex items-start gap-3 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5">

          <input
            type="checkbox"
            checked={confirmed}
            disabled={disabled}
            onChange={(event) =>
              setConfirmed(
                event.target.checked
              )
            }
            className="mt-1 h-4 w-4 shrink-0 accent-[#14213D]"
          />

          <span className="text-sm leading-7 text-[#14213D]">
            I have reviewed the proposed program
            information and understand that this
            creation will be recorded in
            administrative history. The program
            will remain unpublished until the
            required verification and publication
            processes are completed.
          </span>

        </label>

      </section>

      {/* ===============================================
          VALIDATION AND SUBMISSION FEEDBACK
          =============================================== */}

      {message && (

        <section
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6"

        >

          <h3 className="text-base font-bold text-red-800">
            Program Creation Requires Attention
          </h3>

          <p className="mt-3 text-sm leading-7 text-red-700">
            {message}
          </p>

          {validationErrors.length > 0 && (

            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-red-700">

              {validationErrors.map(
                (error, index) => (

                  <li key={index}>
                    {error}
                  </li>

                )
              )}

            </ul>

          )}

          {reloadRequired && (

            <p className="mt-4 text-sm leading-7 text-red-700">
              Check the program directory before
              attempting another submission.
              This helps prevent duplicate
              program creation.
            </p>

          )}

        </section>

      )}

      {/* ===============================================
          FINAL SUBMISSION CONTROLS
          =============================================== */}

      <section className={sectionClass}>

        <h2 className="text-xl font-bold text-[#14213D]">
          Create Digital Program
        </h2>

        <p className="mt-3 text-sm leading-7 text-slate-500">
          Creating this record does not publish
          the program or confirm its availability.
          The protected administrative workflow
          will govern all subsequent changes.
        </p>

        {!canSubmit &&
          !reloadRequired &&
          !isSubmitting && (

            <div className="mt-5 rounded-xl bg-slate-50 p-4">

              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Required Before Submission
              </p>

              <div className="mt-3 space-y-2 text-sm text-slate-600">

                {[
                  {
                    label:
                      "Eligible parent organization",
                    passed:
                      organizationBlockers.length === 0,
                  },
                  {
                    label:
                      "Program name",
                    passed:
                      form.name.trim().length > 0,
                  },
                  {
                    label:
                      "Online experience selected",
                    passed:
                      form.program_type.length > 0,
                  },
                  {
                    label:
                      "Administrative reason",
                    passed:
                      changeReason.trim().length >= 10 &&
                      changeReason.trim().length <= 5000,
                  },
                  {
                    label:
                      "Administrative confirmation",
                    passed: confirmed,
                  },
                ].map((requirement) => (

                  <div
                    key={requirement.label}
                    className="flex items-center gap-3"
                  >

                    <span
                      aria-hidden="true"
                      className={
                        requirement.passed
                          ? "font-bold text-emerald-700"
                          : "font-bold text-slate-400"
                      }
                    >
                      {requirement.passed
                        ? "✓"
                        : "○"}
                    </span>

                    {requirement.label}

                  </div>

                ))}

              </div>

            </div>

          )}

        <div className="mt-6 flex flex-wrap gap-3">

          {reloadRequired ? (

            <>

              <Link
                href="/admin/programs"
                className={primaryButton}
              >
                Check Program Management
              </Link>

              <button
                type="button"
                onClick={() =>
                  window.location.reload()
                }
                className={secondaryButton}
              >
                Reload Creation Page
              </button>

            </>

          ) : (

            <>

              <button
                type="submit"
                disabled={!canSubmit}
                className={primaryButton}
              >
                {isSubmitting
                  ? "Creating Program..."
                  : "Create Unpublished Program"}
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={resetForm}
                className={secondaryButton}
              >
                Reset Form
              </button>

              {!isSubmitting && (

                <Link
                  href="/admin/programs"
                  className={secondaryButton}
                >
                  Cancel
                </Link>

              )}

            </>

          )}

        </div>

        <p className="mt-5 text-xs leading-6 text-slate-500">
          IdeaBulb.AI · Protected Program Creation
        </p>

      </section>

    </form>
  );
}
