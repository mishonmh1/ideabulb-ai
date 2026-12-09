
"use client";

import {
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  ORGANIZATION_UPDATE_LIMITS,
  validateOrganizationProfileChanges,
  validateOrganizationChangeReason,
  validateOrganizationUpdateRequest,
  validateOrganizationUpdateResponse,
  buildOrganizationProfileChanges,
  getChangedOrganizationFields,
  getOrganizationEditingEligibility,
  formatOrganizationValidationErrors,
  type EditableOrganizationField,
  type EditableOrganizationProfile,
  type OrganizationProfileChanges,
} from "@/lib/admin-organization-validation";

/* =====================================================
   IDEABULB
   ADMINISTRATIVE ORGANIZATION EDITOR
   ===================================================== */

type OrganizationEditorProps = {
  organizationId: string;
  organizationName: string;
  description: string | null;
  logoUrl: string | null;
  keywords: string[];
  updatedAt: string;
  verificationStatus: string;
  isPublished: boolean;
  activeResearchInProgress: boolean;
  canEdit: boolean;
};

type Feedback = {
  type: "success" | "error";
  message: string;
  historyId?: string;
};

const FIELD_LABELS: Record<
  EditableOrganizationField,
  string
> = {
  description: "Organization Description",
  logo_url: "Organization Logo URL",
  keywords: "Discovery Keywords",
};

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 " +
  "bg-white px-4 py-3 text-sm text-[#14213D] " +
  "outline-none transition focus:border-[#DCAA25] " +
  "focus:ring-2 focus:ring-[#DCAA25]/20 " +
  "disabled:cursor-not-allowed disabled:bg-slate-100";

const LABEL_CLASS =
  "mb-2 block text-sm font-bold text-[#14213D]";

/* =====================================================
   HELPERS
   ===================================================== */

function characterCount(value: string): number {
  return Array.from(value).length;
}

function parseKeywords(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function formatValue(value: unknown): string {

  if (Array.isArray(value)) {
    return value.length
      ? value.join(", ")
      : "No keywords provided";
  }

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not provided";
  }

  return String(value);
}

function isObject(
  value: unknown
): value is Record<string, unknown> {

  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );

}

/* =====================================================
   CHANGE PREVIEW
   ===================================================== */

function ChangePreview({
  field,
  previousValue,
  proposedValue,
}: {
  field: EditableOrganizationField;
  previousValue: unknown;
  proposedValue: unknown;
}) {

  return (

    <div className="rounded-xl border border-slate-200 p-4">

      <h4 className="mb-3 text-sm font-bold text-[#14213D]">
        {FIELD_LABELS[field]}
      </h4>

      <div className="grid gap-3 md:grid-cols-2">

        <div className="min-w-0 rounded-lg bg-slate-100 p-4">

          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            Previous Value
          </p>

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
            {formatValue(previousValue)}
          </p>

        </div>

        <div className="min-w-0 rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#927018]">
            Proposed Value
          </p>

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#14213D]">
            {formatValue(proposedValue)}
          </p>

        </div>

      </div>

    </div>

  );

}

/* =====================================================
   PROTECTED FIELDS
   ===================================================== */

function ProtectedFields() {

  const fields = [

    "Organization name and identity",

    "Official website and domain",

    "Christian tradition",

    "Organization type",

    "Ministry interests",

    "Online experiences",

    "LGBTQ+ affirmation status",

    "Organization activity status",

    "Verification status",

    "Publication status",

  ];

  return (

    <div className="rounded-xl border border-slate-200 bg-white p-5">

      <div className="mb-4">

        <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
          Verification Safeguards
        </p>

        <h3 className="mt-1 text-lg font-bold text-[#14213D]">
          Protected Organization Information
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          These fields cannot be changed through general
          profile editing. They require separate evidence,
          verification or publication workflows.
        </p>

      </div>

      <div className="grid gap-2 sm:grid-cols-2">

        {fields.map((field) => (

          <div
            key={field}
            className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3"
          >

            <span className="text-sm text-slate-600">
              {field}
            </span>

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              className="h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            >

              <rect
                x="5"
                y="10"
                width="14"
                height="11"
                rx="2"
              />

              <path d="M8 10V7a4 4 0 0 1 8 0v3" />

            </svg>

          </div>

        ))}

      </div>

    </div>

  );

}

/* =====================================================
   MAIN ORGANIZATION EDITOR
   ===================================================== */

export default function OrganizationEditor({
  organizationId,
  organizationName,
  description,
  logoUrl,
  keywords,
  updatedAt,
  verificationStatus,
  isPublished,
  activeResearchInProgress,
  canEdit,
}: OrganizationEditorProps) {

  const router = useRouter();

  const submittingRef = useRef(false);

  const original: EditableOrganizationProfile = {
    description,
    logo_url: logoUrl,
    keywords,
  };

  const [descriptionInput, setDescriptionInput] =
    useState(description ?? "");

  const [logoInput, setLogoInput] =
    useState(logoUrl ?? "");

  const [keywordInput, setKeywordInput] =
    useState(keywords.join("\n"));

  const [changeReason, setChangeReason] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  /* ===================================================
     EDITING ELIGIBILITY
     =================================================== */

  const eligibility =
    getOrganizationEditingEligibility({

      is_published: isPublished,

      verification_status: verificationStatus,

      activeResearchInProgress,

    });

  const blockers = [

    ...(!canEdit

      ? [
          "Your administrative role does not permit organization editing.",
        ]

      : []),

    ...eligibility.blockers,

  ];

  const eligible =
    canEdit && eligibility.eligible;

  const locked =
    !eligible ||
    saving ||
    refreshRequired;

  /* ===================================================
     PREPARE CHANGED FIELDS
     =================================================== */

  const proposed: OrganizationProfileChanges = {};

  // Only normalize and submit fields the administrator
  // has actually edited.

  if (
    descriptionInput !== (description ?? "")
  ) {

    proposed.description = descriptionInput;

  }

  if (
    logoInput !== (logoUrl ?? "")
  ) {

    proposed.logo_url = logoInput;

  }

  if (
    keywordInput !== keywords.join("\n")
  ) {

    proposed.keywords =
      parseKeywords(keywordInput);

  }

  const hasInputChanges =
    Object.keys(proposed).length > 0;

  const profileValidation =
    hasInputChanges

      ? validateOrganizationProfileChanges(
          proposed
        )

      : null;

  const changes: OrganizationProfileChanges =

    profileValidation?.success

      ? buildOrganizationProfileChanges(
          original,
          profileValidation.data
        )

      : {};

  const changedFields =
    getChangedOrganizationFields(
      original,
      changes
    );

  const reasonValidation =
    validateOrganizationChangeReason(
      changeReason
    );

  const keywordCount =
    parseKeywords(keywordInput).length;

  const canSave =

    !locked &&

    changedFields.length > 0 &&

    profileValidation?.success === true &&

    reasonValidation.success &&

    confirmed;

  /* ===================================================
     INPUT CHANGE HANDLING
     =================================================== */

  function clearConfirmation() {

    setConfirmed(false);

    setFeedback(null);

  }

  function resetChanges() {

    if (locked) return;

    setDescriptionInput(description ?? "");

    setLogoInput(logoUrl ?? "");

    setKeywordInput(keywords.join("\n"));

    setChangeReason("");

    setConfirmed(false);

    setFeedback(null);

  }

  /* ===================================================
     SAVE ORGANIZATION
     =================================================== */

  async function saveOrganization() {

    if (
      !canSave ||
      submittingRef.current
    ) {
      return;
    }

    const requestValidation =
      validateOrganizationUpdateRequest({

        organizationId,

        expectedUpdatedAt: updatedAt,

        changeReason,

        changes,

      });

    if (!requestValidation.success) {

      setFeedback({

        type: "error",

        message:
          formatOrganizationValidationErrors(
            requestValidation.errors
          ),

      });

      return;

    }

    submittingRef.current = true;

    setSaving(true);

    setFeedback(null);

    try {

      const response = await fetch(

        "/api/admin/organizations/update",

        {

          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify(
            requestValidation.data
          ),

        }

      );

      const data: unknown =
        await response.json();

      /* ===============================================
         HANDLE REJECTED OR UNCERTAIN REQUESTS
         =============================================== */

      if (!response.ok) {

        const errorMessage =

          isObject(data) &&
          typeof data.error === "string"

            ? data.error

            : "Organization update was unsuccessful.";

        const requiresRefresh =

          response.status === 401 ||

          response.status === 403 ||

          response.status === 404 ||

          response.status === 409 ||

          response.status >= 500 ||

          (
            isObject(data) &&
            data.refreshRequired === true
          );

        setFeedback({

          type: "error",

          message: errorMessage,

        });

        setConfirmed(false);

        if (requiresRefresh) {

          setRefreshRequired(true);

        }

        return;

      }

      /* ===============================================
         CONFIRM DATABASE RESPONSE
         =============================================== */

      const result =
        validateOrganizationUpdateResponse(
          data
        );

      if (

        !result.success ||

        result.data.organizationId.toLowerCase()
          !== organizationId.toLowerCase() ||

        !result.data.changedFields.every(
          (field) =>
            changedFields.includes(field)
        )

      ) {

        setFeedback({

          type: "error",

          message:
            "The update could not be safely confirmed. Refresh the organization before trying again.",

        });

        setRefreshRequired(true);

        setConfirmed(false);

        return;

      }

      /* ===============================================
         CONFIRMED SUCCESS
         =============================================== */

      setFeedback({

        type: "success",

        message:
          "Organization profile updated successfully. The administrative audit record has been created. Verification and publication statuses remain unchanged.",

        historyId: result.data.historyId,

      });

      setConfirmed(false);

      // Prevent another submission using the old
      // database timestamp.

      setRefreshRequired(true);

    } catch {

      // A network failure does not prove that the
      // database transaction failed.

      setFeedback({

        type: "error",

        message:
          "The update outcome could not be confirmed. Refresh the organization and check its current information before submitting again.",

      });

      setRefreshRequired(true);

      setConfirmed(false);

    } finally {

      submittingRef.current = false;

      setSaving(false);

    }

  }

  /* ===================================================
     ORGANIZATION EDITOR INTERFACE
     =================================================== */

  return (

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8F5ED]">

      {/* HEADER */}

      <div className="bg-[#14213D] px-6 py-6 sm:px-8">

        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#DCAA25]">
          Organization Management
        </p>

        <h2 className="mt-2 text-2xl font-bold text-white">
          Edit Organization Profile
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-200">
          Update descriptive information for{" "}
          {organizationName}. All authorized changes
          are recorded in the administrative audit history.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">

          <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-white">

            {isPublished
              ? "Published"
              : "Unpublished"}

          </span>

          <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-semibold capitalize text-white">

            {verificationStatus.replace(/_/g, " ")}

          </span>

          <span className="rounded-full bg-[#DCAA25] px-3 py-1 text-xs font-bold text-[#14213D]">

            {eligible
              ? "Editing Available"
              : "Editing Restricted"}

          </span>

        </div>

      </div>

      <div className="space-y-5 p-4 sm:p-6">

        {/* ELIGIBILITY WARNINGS */}

        {!eligible && (

          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-5"
          >

            <h3 className="font-bold text-amber-900">
              Organization Editing Restricted
            </h3>

            <ul className="mt-3 space-y-2">

              {blockers.map((blocker) => (

                <li
                  key={blocker}
                  className="text-sm leading-relaxed text-amber-800"
                >
                  {blocker}
                </li>

              ))}

            </ul>

          </div>

        )}

        {/* EDITABLE INFORMATION */}

        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-5">

          <div>

            <p className="text-xs font-bold uppercase tracking-widest text-[#927018]">
              General Profile Information
            </p>

            <h3 className="mt-1 text-lg font-bold text-[#14213D]">
              Editable Fields
            </h3>

          </div>

          {/* DESCRIPTION */}

          <div>

            <label
              htmlFor={`description-${organizationId}`}
              className={LABEL_CLASS}
            >
              Organization Description
            </label>

            <textarea

              id={`description-${organizationId}`}

              value={descriptionInput}

              onChange={(event) => {

                setDescriptionInput(
                  event.target.value
                );

                clearConfirmation();

              }}

              disabled={locked}

              rows={6}

              className={INPUT_CLASS}

              placeholder="Describe the organization, its mission and its online ministry."

            />

            <div className="mt-2 flex flex-wrap justify-between gap-2">

              <p className="text-xs text-slate-500">
                Use accurate, neutral descriptions.
              </p>

              <p className="text-xs text-slate-500">

                {characterCount(descriptionInput)}

                /{ORGANIZATION_UPDATE_LIMITS.description}

              </p>

            </div>

          </div>

          {/* LOGO URL */}

          <div>

            <label
              htmlFor={`logo-${organizationId}`}
              className={LABEL_CLASS}
            >
              Organization Logo URL
            </label>

            <input

              id={`logo-${organizationId}`}

              type="url"

              value={logoInput}

              onChange={(event) => {

                setLogoInput(
                  event.target.value
                );

                clearConfirmation();

              }}

              disabled={locked}

              className={INPUT_CLASS}

              placeholder="https://organization.org/logo.png"

            />

            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Enter a trusted HTTPS image address.
              Leave blank to remove the stored logo URL.
              External images are not automatically loaded
              or verified by this editor.
            </p>

          </div>

          {/* DISCOVERY KEYWORDS */}

          <div>

            <label
              htmlFor={`keywords-${organizationId}`}
              className={LABEL_CLASS}
            >
              Discovery Keywords
            </label>

            <textarea

              id={`keywords-${organizationId}`}

              value={keywordInput}

              onChange={(event) => {

                setKeywordInput(
                  event.target.value
                );

                clearConfirmation();

              }}

              disabled={locked}

              rows={6}

              className={INPUT_CLASS}

              placeholder={
                "Christian community\nBible study\nSpiritual growth"
              }

            />

            <div className="mt-2 flex flex-wrap justify-between gap-2">

              <p className="text-xs text-slate-500">
                Enter one keyword or phrase per line.
              </p>

              <p className="text-xs text-slate-500">

                {keywordCount}

                /{ORGANIZATION_UPDATE_LIMITS.keywords}

              </p>

            </div>

            <div className="mt-3 flex flex-wrap gap-2">

              {Array.from(

                new Set(

                  parseKeywords(keywordInput)
                    .map((keyword) =>
                      keyword.toLowerCase()
                    )

                )

              ).slice(0, 30).map((keyword) => (

                <span

                  key={keyword}

                  className="max-w-full break-words rounded-lg border border-[#DCAA25]/30 bg-[#F8F5ED] px-3 py-1.5 text-xs font-medium text-[#14213D]"

                >

                  {keyword}

                </span>

              ))}

            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Keywords help IdeaBulb discover relevant
              organizations. They do not establish
              denomination, affirmation or verified
              ministry classifications.
            </p>

          </div>

          {/* FIELD VALIDATION */}

          {profileValidation &&
            !profileValidation.success && (

            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-4"
            >

              <p className="text-sm font-bold text-red-800">
                Please correct the following:
              </p>

              <ul className="mt-2 list-disc space-y-1 pl-5">

                {profileValidation.errors.map(
                  (error, index) => (

                    <li

                      key={`${error.field}-${index}`}

                      className="text-sm text-red-700"

                    >

                      {error.message}

                    </li>

                  )
                )}

              </ul>

            </div>

          )}

        </div>

        {/* PROTECTED INFORMATION */}

        <ProtectedFields />

        {/* BEFORE AND AFTER PREVIEW */}

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <p className="text-xs font-bold uppercase tracking-widest text-[#927018]">
                Administrative Accountability
              </p>

              <h3 className="mt-1 text-lg font-bold text-[#14213D]">
                Review Proposed Changes
              </h3>

            </div>

            <span className="rounded-full bg-[#F8F5ED] px-3 py-1 text-xs font-bold text-[#14213D]">

              {changedFields.length} changed{" "}

              {changedFields.length === 1
                ? "field"
                : "fields"}

            </span>

          </div>

          {changedFields.length === 0 ? (

            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">

              <p className="text-sm font-medium text-slate-500">
                No valid profile changes detected.
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Modify an editable field to preview
                the proposed update.
              </p>

            </div>

          ) : (

            changedFields.map((field) => (

              <ChangePreview

                key={field}

                field={field}

                previousValue={original[field]}

                proposedValue={changes[field]}

              />

            ))

          )}

        </div>

        {/* ADMINISTRATIVE REASON */}

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">

          <div>

            <h3 className="text-lg font-bold text-[#14213D]">
              Administrative Change Reason
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Explain why these changes are necessary.
              Your explanation will become part of the
              permanent organization audit record.
            </p>

          </div>

          <div>

            <label
              htmlFor={`reason-${organizationId}`}
              className={LABEL_CLASS}
            >
              Reason for Change *
            </label>

            <textarea

              id={`reason-${organizationId}`}

              value={changeReason}

              onChange={(event) => {

                setChangeReason(
                  event.target.value
                );

                clearConfirmation();

              }}

              disabled={locked}

              rows={4}

              className={INPUT_CLASS}

              placeholder="Explain the reason for this organization update..."

            />

            <p className="mt-2 text-xs text-slate-500">

              {characterCount(changeReason.trim())}

              /{ORGANIZATION_UPDATE_LIMITS.reasonMaximum}

              {" — minimum "}

              {ORGANIZATION_UPDATE_LIMITS.reasonMinimum}

              {" characters"}

            </p>

            {changeReason.length > 0 &&
              !reasonValidation.success && (

              <p className="mt-2 text-xs text-red-700">

                {formatOrganizationValidationErrors(
                  reasonValidation.errors
                )}

              </p>

            )}

          </div>

          {/* HUMAN CONFIRMATION */}

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCAA25]/40 bg-[#F8F5ED] p-4">

            <input

              type="checkbox"

              checked={confirmed}

              disabled={

                locked ||

                changedFields.length === 0 ||

                !reasonValidation.success

              }

              onChange={(event) =>

                setConfirmed(
                  event.target.checked
                )

              }

              className="mt-1 h-4 w-4 shrink-0 accent-[#14213D]"

            />

            <span className="text-sm leading-relaxed text-[#14213D]">
              I confirm that these organization changes
              are accurate and appropriate. I understand
              that my administrative identity, change
              reason and the previous and updated values
              will be recorded in the audit history.
            </span>

          </label>

        </div>

        {/* API FEEDBACK */}

        {feedback && (

          <div

            role={
              feedback.type === "error"
                ? "alert"
                : "status"
            }

            className={

              feedback.type === "success"

                ? "rounded-xl border border-emerald-200 bg-emerald-50 p-5"

                : "rounded-xl border border-red-200 bg-red-50 p-5"

            }

          >

            <h3 className="font-bold text-[#14213D]">

              {feedback.type === "success"

                ? "Organization Updated"

                : "Update Requires Attention"}

            </h3>

            <p className="mt-2 text-sm leading-relaxed text-slate-700">

              {feedback.message}

            </p>

            {feedback.historyId && (

              <div className="mt-3">

                <p className="text-xs font-bold uppercase text-slate-500">
                  Audit Record ID
                </p>

                <p className="mt-1 break-all font-mono text-xs text-slate-700">

                  {feedback.historyId}

                </p>

              </div>

            )}

          </div>

        )}

        {/* ACTION BUTTONS */}

        <div className="rounded-xl border border-slate-200 bg-white p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <button

              type="button"

              disabled={
                locked || !hasInputChanges
              }

              onClick={resetChanges}

              className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-[#14213D] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"

            >

              Reset Changes

            </button>

            {refreshRequired ? (

              <button

                type="button"

                onClick={() => {

                  // A full reload also resets local
                  // state if the timestamp is unchanged.

                  window.location.reload();

                }}

                className="rounded-lg bg-[#14213D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#243451]"

              >

                Refresh Organization

              </button>

            ) : (

              <button

                type="button"

                disabled={!canSave}

                onClick={saveOrganization}

                className="rounded-lg bg-[#14213D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#243451] disabled:cursor-not-allowed disabled:opacity-40"

              >

                {saving

                  ? "Saving Organization..."

                  : "Save Organization"}

              </button>

            )}

          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">

            <p className="text-xs leading-relaxed text-slate-500">
              Saving this profile does not approve
              verification findings, verify the
              organization or publish it to IdeaBulb.
              Those actions require separate
              administrative authorization.
            </p>

          </div>

        </div>

      </div>

    </section>

  );

}
