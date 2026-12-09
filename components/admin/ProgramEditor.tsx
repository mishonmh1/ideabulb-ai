
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  PROGRAM_TYPES,
  PROGRAM_INTERESTS,
  PROGRAM_ACCESS_LABELS,
  validateProgramUpdateRequest,
} from "@/lib/admin-program-validation";

import type {
  AdminProgram,
} from "@/lib/admin-programs";

/* =====================================================
   IDEABULB.AI
   PROTECTED ADMINISTRATIVE PROGRAM EDITOR
   ===================================================== */

type ProgramEditorProps = {
  program: AdminProgram;
  organizationName: string;
  canEdit: boolean;
  eligible: boolean;
  blockers: string[];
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

const FIELD_LABELS: Record<
  keyof ProgramForm,
  string
> = {
  name: "Program Name",
  description: "Program Description",
  program_type: "Online Experience",
  ministry_interests: "Ministry Interests",
  participation_url: "Participation URL",
  platform: "Platform",
  schedule: "Schedule",
  timezone: "Time Zone",
  access_type: "Access Requirements",
};

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#14213D] outline-none transition focus:border-[#DCAA25] focus:ring-2 focus:ring-[#DCAA25]/20 disabled:bg-slate-100 disabled:text-slate-400";

const labelClass =
  "mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500";

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-[#14213D] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243553] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-[#14213D]/20 bg-white px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED] disabled:opacity-50";

/* =====================================================
   FORM UTILITIES
   ===================================================== */

function buildInitialForm(
  program: AdminProgram
): ProgramForm {
  return {
    name: program.name,
    description: program.description ?? "",
    program_type: program.program_type,
    ministry_interests: [
      ...program.ministry_interests,
    ],
    participation_url:
      program.participation_url ?? "",
    platform: program.platform ?? "",
    schedule: program.schedule ?? "",
    timezone: program.timezone ?? "",
    access_type: program.access_type,
  };
}

function normalizeValue(
  value: string | string[]
): string | string[] | null {
  if (Array.isArray(value)) {
    return [...new Set(value)].sort();
  }

  return value.trim() || null;
}

function formatValue(
  value: unknown
): string {
  if (value === null || value === undefined) {
    return "Not recorded";
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.join(", ")
      : "None";
  }

  return String(value) || "Not recorded";
}

function buildChanges(
  initial: ProgramForm,
  current: ProgramForm
) {
  const changes: Record<string, unknown> = {};

  const differences: {
    field: keyof ProgramForm;
    label: string;
    previousValue: unknown;
    newValue: unknown;
  }[] = [];

  for (const field of Object.keys(
    FIELD_LABELS
  ) as (keyof ProgramForm)[]) {
    const previousValue =
      normalizeValue(initial[field]);

    const newValue =
      normalizeValue(current[field]);

    if (
      JSON.stringify(previousValue) !==
      JSON.stringify(newValue)
    ) {
      changes[field] = newValue;

      differences.push({
        field,
        label: FIELD_LABELS[field],
        previousValue,
        newValue,
      });
    }
  }

  return {
    changes,
    differences,
  };
}

/* =====================================================
   PROGRAM EDITOR
   ===================================================== */

export default function ProgramEditor({
  program,
  organizationName,
  canEdit,
  eligible,
  blockers,
}: ProgramEditorProps) {
  const router = useRouter();

  const [initialForm] = useState(
    () => buildInitialForm(program)
  );

  const [form, setForm] =
    useState<ProgramForm>(
      () => buildInitialForm(program)
    );

  const [changeReason, setChangeReason] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [expanded, setExpanded] =
    useState(false);

  const [status, setStatus] =
    useState<SubmissionStatus>("idle");

  const [message, setMessage] =
    useState("");

  const [historyId, setHistoryId] =
    useState<string | null>(null);

  const [reloadRequired, setReloadRequired] =
    useState(false);

  const submissionLock = useRef(false);

  const {
    changes,
    differences,
  } = buildChanges(initialForm, form);

  const isSubmitting =
    status === "submitting";

  const disabled =
    !canEdit ||
    !eligible ||
    isSubmitting ||
    reloadRequired ||
    status === "success";

  const canSubmit =
    !disabled &&
    differences.length > 0 &&
    changeReason.trim().length >= 10 &&
    changeReason.trim().length <= 5000 &&
    confirmed;

  const programTypes = [
    ...new Set([
      ...PROGRAM_TYPES,
      initialForm.program_type,
    ]),
  ];

  const ministryInterests = [
    ...new Set([
      ...PROGRAM_INTERESTS,
      ...initialForm.ministry_interests,
    ]),
  ];

  /* ===================================================
     FIELD UPDATES
     =================================================== */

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

    setConfirmed(false);

    if (status === "error") {
      setStatus("idle");
      setMessage("");
    }
  }

  function toggleInterest(
    interest: string
  ) {
    const selected =
      form.ministry_interests.includes(
        interest
      );

    updateField(
      "ministry_interests",
      selected
        ? form.ministry_interests.filter(
            (item) => item !== interest
          )
        : [
            ...form.ministry_interests,
            interest,
          ]
    );
  }

  function resetForm() {
    if (disabled) {
      return;
    }

    setForm({
      ...initialForm,
      ministry_interests: [
        ...initialForm.ministry_interests,
      ],
    });

    setChangeReason("");
    setConfirmed(false);
    setMessage("");
    setStatus("idle");
  }

  /* ===================================================
     PROTECTED SUBMISSION
     =================================================== */

  async function submitChanges(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canSubmit ||
      submissionLock.current
    ) {
      return;
    }

    const request = {
      programId: program.id,
      expectedUpdatedAt:
        program.updated_at,
      changes,
      changeReason:
        changeReason.trim(),
    };

    /*
      Client validation is an additional safeguard.
      The API and SQL remain authoritative.
    */

    try {
      const validation =
        validateProgramUpdateRequest(
          request
        );

      const result =
        validation as unknown as {
          success?: boolean;
          valid?: boolean;
          errors?: unknown;
        };

      if (
        result.success === false ||
        result.valid === false
      ) {
        setStatus("error");

        setMessage(
          "The proposed changes did not pass validation. Review the program fields and change reason."
        );

        return;
      }
    } catch {
      setStatus("error");

      setMessage(
        "The program information could not be validated."
      );

      return;
    }

    const approved = window.confirm(
      `Save ${differences.length} change(s) to "${program.name}"?\n\nThese changes will be recorded in administrative history. The program will not be automatically published.`
    );

    if (!approved) {
      return;
    }

    submissionLock.current = true;

    setStatus("submitting");
    setMessage("");
    setHistoryId(null);

    try {
      const response = await fetch(
        "/api/admin/programs/update",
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
        data = await response.json();
      } catch {
        setReloadRequired(true);

        throw new Error(
          "The server response could not be confirmed. Reload the program before attempting another update."
        );
      }

      if (!response.ok) {
        if (
          response.status === 409 ||
          response.status === 401 ||
          response.status === 403 ||
          response.status >= 500
        ) {
          setReloadRequired(true);
        }

        const errorMessage =
          typeof data.error === "string"
            ? data.error
            : typeof data.message === "string"
              ? data.message
              : "The program update could not be completed.";

        throw new Error(errorMessage);
      }

      /*
        Confirm the response belongs to this
        program and preserves publication safety.
      */

      if (
        data.success !== true ||
        data.programId !== program.id ||
        data.organizationId !==
          program.organization_id ||
        data.isPublished !== false ||
        data.canAutoPublish !== false ||
        typeof data.historyId !== "string"
      ) {
        setReloadRequired(true);

        throw new Error(
          "The update response could not be safely confirmed. Reload the program to inspect its current state."
        );
      }

      setHistoryId(data.historyId);

      setStatus("success");

      setMessage(
        "Program changes were saved and recorded in administrative history."
      );

      setConfirmed(false);
      setReloadRequired(true);

      router.refresh();
    } catch (error) {
      setStatus("error");

      if (error instanceof TypeError) {
        setReloadRequired(true);
      }

      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected program update error occurred."
      );
    } finally {
      submissionLock.current = false;
    }
  }

  /* ===================================================
     RESTRICTED ACCESS
     =================================================== */

  if (!canEdit || !eligible) {
    return (
      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6">

        <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
          Protected Program Record
        </p>

        <h3 className="mt-3 text-lg font-bold text-[#14213D]">
          Editing Unavailable
        </h3>

        <p className="mt-3 text-sm leading-7 text-slate-600">
          This program cannot currently be
          modified through the standard
          administrative editor.
        </p>

        {blockers.length > 0 && (
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-amber-800">

            {blockers.map(
              (blocker, index) => (
                <li key={index}>
                  {blocker}
                </li>
              )
            )}

          </ul>
        )}

      </div>
    );
  }

  /* ===================================================
     EDITOR INTERFACE
     =================================================== */

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">

      {/* EDITOR HEADER */}

      <div className="bg-[#14213D] p-6 text-white">

        <p className="text-xs font-bold uppercase tracking-widest text-[#DCAA25]">
          Administrative Editor
        </p>

        <h3 className="mt-3 text-xl font-bold">
          Edit Program Information
        </h3>

        <p className="mt-3 text-sm leading-7 text-white/70">
          Update program information,
          classifications and participation
          details. All changes require a
          documented administrative reason.
        </p>

        <p className="mt-4 text-xs text-white/60">
          Parent organization:{" "}
          {organizationName}
        </p>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() =>
            setExpanded(!expanded)
          }
          className="mt-5 rounded-xl bg-[#DCAA25] px-5 py-3 text-sm font-bold text-[#14213D]"
        >
          {expanded
            ? "Collapse Editor"
            : "Open Program Editor"}
        </button>

      </div>

      {expanded && (

        <form
          onSubmit={submitChanges}
          className="space-y-8 p-6 sm:p-8"
        >

          {/* PROGRAM PROFILE */}

          <section>

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              01 · Program Profile
            </p>

            <h4 className="mt-2 text-xl font-bold text-[#14213D]">
              General Information
            </h4>

            <div className="mt-5 space-y-5">

              <div>

                <label
                  htmlFor="edit-program-name"
                  className={labelClass}
                >
                  Program Name
                </label>

                <input
                  id="edit-program-name"
                  value={form.name}
                  disabled={disabled}
                  required
                  onChange={(event) =>
                    updateField(
                      "name",
                      event.target.value
                    )
                  }
                  className={fieldClass}
                />

              </div>

              <div>

                <label
                  htmlFor="edit-program-description"
                  className={labelClass}
                >
                  Program Description
                </label>

                <textarea
                  id="edit-program-description"
                  rows={5}
                  value={form.description}
                  disabled={disabled}
                  onChange={(event) =>
                    updateField(
                      "description",
                      event.target.value
                    )
                  }
                  className={fieldClass}
                  placeholder="Describe the program and what participants can expect."
                />

              </div>

            </div>

          </section>

          {/* CLASSIFICATIONS */}

          <section className="border-t border-slate-100 pt-7">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              02 · Discovery Intelligence
            </p>

            <h4 className="mt-2 text-xl font-bold text-[#14213D]">
              Program Classifications
            </h4>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">

              <div>

                <label
                  htmlFor="edit-program-type"
                  className={labelClass}
                >
                  Online Experience
                </label>

                <select
                  id="edit-program-type"
                  value={form.program_type}
                  disabled={disabled}
                  required
                  onChange={(event) =>
                    updateField(
                      "program_type",
                      event.target.value
                    )
                  }
                  className={fieldClass}
                >

                  {programTypes.map(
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
                  htmlFor="edit-program-access"
                  className={labelClass}
                >
                  Access Requirements
                </label>

                <select
                  id="edit-program-access"
                  value={form.access_type}
                  disabled={disabled}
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
              className="mt-6"
            >

              <legend className={labelClass}>
                Ministry Interests
              </legend>

              <p className="mb-4 text-xs leading-6 text-slate-500">
                Select only interests that
                accurately describe this
                particular program.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">

                {ministryInterests.map(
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
                          className="h-4 w-4 accent-[#14213D]"
                        />

                        {interest}

                      </label>
                    );
                  }
                )}

              </div>

            </fieldset>

            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-600">
              A self-paced course should not
              be classified as an interactive
              community unless participants
              can actually interact with
              other members.
            </p>

          </section>

          {/* PARTICIPATION DETAILS */}

          <section className="border-t border-slate-100 pt-7">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              03 · Digital Accessibility
            </p>

            <h4 className="mt-2 text-xl font-bold text-[#14213D]">
              Participation Details
            </h4>

            <div className="mt-5 space-y-5">

              <div>

                <label
                  htmlFor="edit-program-url"
                  className={labelClass}
                >
                  Participation URL
                </label>

                <input
                  id="edit-program-url"
                  type="url"
                  value={form.participation_url}
                  disabled={disabled}
                  onChange={(event) =>
                    updateField(
                      "participation_url",
                      event.target.value
                    )
                  }
                  className={fieldClass}
                  placeholder="https://..."
                />

                <p className="mt-2 text-xs text-slate-500">
                  Use the program's public
                  participation or information
                  page. Do not enter private
                  meeting credentials.
                </p>

              </div>

              <div>

                <label
                  htmlFor="edit-program-platform"
                  className={labelClass}
                >
                  Platform
                </label>

                <input
                  id="edit-program-platform"
                  value={form.platform}
                  disabled={disabled}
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
                    htmlFor="edit-program-schedule"
                    className={labelClass}
                  >
                    Schedule
                  </label>

                  <input
                    id="edit-program-schedule"
                    value={form.schedule}
                    disabled={disabled}
                    onChange={(event) =>
                      updateField(
                        "schedule",
                        event.target.value
                      )
                    }
                    className={fieldClass}
                    placeholder="Weekly, self-paced, monthly..."
                  />

                </div>

                <div>

                  <label
                    htmlFor="edit-program-timezone"
                    className={labelClass}
                  >
                    Time Zone
                  </label>

                  <input
                    id="edit-program-timezone"
                    value={form.timezone}
                    disabled={disabled}
                    onChange={(event) =>
                      updateField(
                        "timezone",
                        event.target.value
                      )
                    }
                    className={fieldClass}
                    placeholder="America/Chicago"
                  />

                </div>

              </div>

            </div>

          </section>

          {/* PROTECTED FIELDS */}

          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">

            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Protected Information
            </p>

            <h4 className="mt-2 text-lg font-bold text-[#14213D]">
              Verification & Publication
            </h4>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">

              {[
                [
                  "Parent Organization",
                  organizationName,
                ],
                [
                  "Verification Status",
                  program.verification_status,
                ],
                [
                  "Activity Status",
                  program.activity_status,
                ],
                [
                  "Publication Status",
                  program.is_published
                    ? "Published"
                    : "Unpublished",
                ],
              ].map(([label, value]) => (

                <div
                  key={label}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >

                  <p className="text-xs font-semibold text-slate-500">
                    {label}
                  </p>

                  <p className="mt-2 break-words text-sm font-bold text-[#14213D]">
                    {value}
                  </p>

                </div>

              ))}

            </div>

            <p className="mt-4 text-xs leading-6 text-slate-500">
              These fields cannot be directly
              edited here. The protected
              database workflow controls
              verification, activity and
              publication status.
            </p>

          </section>

          {/* CHANGE PREVIEW */}

          <section className="border-t border-slate-100 pt-7">

            <p className="text-xs font-bold uppercase tracking-widest text-[#9B7718]">
              04 · Administrative Accountability
            </p>

            <h4 className="mt-2 text-xl font-bold text-[#14213D]">
              Review Proposed Changes
            </h4>

            <p className="mt-3 text-sm text-slate-500">
              {differences.length} field
              {differences.length === 1
                ? ""
                : "s"}{" "}
              modified.
            </p>

            {differences.length === 0 ? (

              <div className="mt-5 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No changes have been made.
              </div>

            ) : (

              <div className="mt-5 space-y-4">

                {differences.map(
                  (difference) => (

                    <div
                      key={difference.field}
                      className="rounded-xl border border-slate-200 p-4"
                    >

                      <p className="mb-4 text-sm font-bold text-[#14213D]">
                        {difference.label}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-2">

                        <div className="min-w-0 rounded-lg bg-slate-50 p-4">

                          <p className="text-xs font-bold uppercase text-slate-500">
                            Current Value
                          </p>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                            {formatValue(
                              difference.previousValue
                            )}
                          </p>

                        </div>

                        <div className="min-w-0 rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

                          <p className="text-xs font-bold uppercase text-[#9B7718]">
                            Proposed Value
                          </p>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#14213D]">
                            {formatValue(
                              difference.newValue
                            )}
                          </p>

                        </div>

                      </div>

                    </div>

                  )
                )}

              </div>

            )}

          </section>

          {/* ADMINISTRATIVE REASON */}

          <section className="border-t border-slate-100 pt-7">

            <label
              htmlFor="program-change-reason"
              className={labelClass}
            >
              Reason for Change — Required
            </label>

            <textarea
              id="program-change-reason"
              rows={4}
              required
              minLength={10}
              maxLength={5000}
              disabled={disabled}
              value={changeReason}
              onChange={(event) => {
                setChangeReason(
                  event.target.value
                );

                setConfirmed(false);
              }}
              className={fieldClass}
              placeholder="Explain why these program details are being changed and what information supports the update."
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

            <label className="mt-5 flex items-start gap-3 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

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
                I have reviewed the proposed
                changes and understand that
                this action will be recorded
                in administrative history.
                Saving does not automatically
                authorize publication.
              </span>

            </label>

          </section>

          {/* SUBMISSION FEEDBACK */}

          {message && (

            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border p-5 ${
                status === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >

              <p className="text-sm font-bold">
                {status === "success"
                  ? "Program Updated"
                  : "Update Requires Attention"}
              </p>

              <p className="mt-2 text-sm leading-7">
                {message}
              </p>

              {historyId && (

                <p className="mt-3 break-all text-xs">
                  History ID: {historyId}
                </p>

              )}

            </div>

          )}

          {/* SUBMISSION CONTROLS */}

          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-6">

            {reloadRequired ? (

              <button
                type="button"
                onClick={() =>
                  window.location.reload()
                }
                className={primaryButton}
              >
                Reload Program Record
              </button>

            ) : (

              <>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={primaryButton}
                >
                  {isSubmitting
                    ? "Saving Changes..."
                    : "Save Program Changes"}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={resetForm}
                  className={secondaryButton}
                >
                  Reset Changes
                </button>

              </>

            )}

          </div>

          <p className="text-xs leading-6 text-slate-500">
            IdeaBulb records administrative
            changes for accountability.
            Program-specific evidence and
            separate publication approval
            remain required.
          </p>

        </form>

      )}

    </div>
  );
}
