
"use client";

import { useRef, useState } from "react";

import type {
  ApplyFindingsPreview,
  PreviewChangeStatus,
  PreviewValue,
} from "@/lib/admin-apply-findings-preview";

import {
  validateApplyFindingsRequest,
  validateApplyFindingsResponse,
  formatApplyFindingsErrors,
  type ApplyFindingsResponse,
} from "@/lib/admin-apply-findings-validation";

/* =====================================================
   IDEABULB — APPLY APPROVED FINDINGS INTERFACE
   ===================================================== */

type ApplyApprovedFindingsProps = {
  preview: ApplyFindingsPreview;
};

type PreviewFilter =
  | "all"
  | PreviewChangeStatus;

type SubmissionStatus =
  | "idle"
  | "submitting"
  | "success"
  | "error";

/* =====================================================
   DISPLAY CONFIGURATION
   ===================================================== */

const STATUS_LABELS: Record<
  PreviewChangeStatus,
  string
> = {
  changed: "Proposed Change",
  unchanged: "Already Matches",
  confirmed: "Confirmed",
  preserved: "Preserved",
  blocked: "Blocked",
};

const STATUS_STYLES: Record<
  PreviewChangeStatus,
  string
> = {
  changed:
    "border-blue-200 bg-blue-50 text-blue-800",

  unchanged:
    "border-green-200 bg-green-50 text-green-800",

  confirmed:
    "border-green-200 bg-green-50 text-green-800",

  preserved:
    "border-slate-200 bg-slate-50 text-slate-600",

  blocked:
    "border-amber-200 bg-amber-50 text-amber-900",
};

const FILTERS: {
  value: PreviewFilter;
  label: string;
}[] = [
  { value: "all", label: "All Fields" },
  { value: "changed", label: "Changes" },
  { value: "confirmed", label: "Confirmed" },
  { value: "unchanged", label: "Already Matches" },
  { value: "preserved", label: "Preserved" },
  { value: "blocked", label: "Blocked" },
];

/* =====================================================
   DISPLAY HELPERS

   Keep formatting local to this client component.
   Do not import server-side directory modules.
   ===================================================== */

function formatValue(value: PreviewValue): string {
  if (typeof value === "boolean") {
    return value ? "Published" : "Unpublished";
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.join(", ")
      : "Not assigned";
  }

  const labels: Record<string, string> = {
    pending: "Pending Research",
    researched: "Researched",
    verified: "Verified",
    needs_review: "Needs Review",
    affirming: "Affirming",
    non_affirming: "Non-Affirming",
    mixed: "Mixed",
    unverified: "Not Verified",
    active: "Active",
    inactive: "Inactive",
    unknown: "Not Verified",
  };

  return labels[value] ?? (
    value.trim() || "Not recorded"
  );
}

function formatField(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

/* =====================================================
   SHARED DISPLAY COMPONENTS
   ===================================================== */

function StatusBadge({
  status,
}: {
  status: PreviewChangeStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

function MetricCard({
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

      <p className="mt-3 text-3xl font-black text-[#14213D]">
        {value}
      </p>

      <div className="mt-3 h-1 w-8 rounded-full bg-[#DCAA25]" />

    </article>
  );
}

function InformationList({
  title,
  items,
  warning = false,
}: {
  title: string;
  items: string[];
  warning?: boolean;
}) {
  if (!items.length) return null;

  return (
    <div
      className={`rounded-xl border p-5 ${
        warning
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <h3 className="text-sm font-black">
        {title}
      </h3>

      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">

        {items.map((item, index) => (
          <li key={`${index}-${item}`}>
            {item}
          </li>
        ))}

      </ul>
    </div>
  );
}

/* =====================================================
   MAIN COMPONENT
   ===================================================== */

export default function ApplyApprovedFindings({
  preview,
}: ApplyApprovedFindingsProps) {
  const [filter, setFilter] =
    useState<PreviewFilter>("all");

  const [changeReason, setChangeReason] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [submissionStatus, setSubmissionStatus] =
    useState<SubmissionStatus>("idle");

  const [errorMessage, setErrorMessage] =
    useState("");

  const [refreshRequired, setRefreshRequired] =
    useState(false);

  const [result, setResult] =
    useState<ApplyFindingsResponse | null>(null);

  const submissionLock = useRef(false);

  const submitting =
    submissionStatus === "submitting";

  const succeeded =
    submissionStatus === "success";

  const reasonLength =
    changeReason.trim().length;

  const reasonValid =
    reasonLength >= 10 &&
    reasonLength <= 5000;

  const canSubmit =
    preview.eligible &&
    !preview.alreadyApplied &&
    !preview.currentPublicationStatus &&
    Boolean(preview.verificationRunId) &&
    reasonValid &&
    confirmed &&
    !submitting &&
    !succeeded &&
    !refreshRequired;

  const visibleRows = preview.rows.filter(
    (row) =>
      filter === "all" ||
      row.status === filter
  );

  const controlsDisabled =
    !preview.eligible ||
    preview.alreadyApplied ||
    submitting ||
    succeeded ||
    refreshRequired;

  /* ===============================================
     RESET FORM
     =============================================== */

  function resetForm() {
    if (
      submitting ||
      succeeded ||
      refreshRequired
    ) {
      return;
    }

    setChangeReason("");
    setConfirmed(false);
    setErrorMessage("");
    setSubmissionStatus("idle");
  }

  /* ===============================================
     APPLY APPROVED FINDINGS
     =============================================== */

  async function applyFindings() {
    if (
      !canSubmit ||
      submissionLock.current ||
      !preview.verificationRunId
    ) {
      return;
    }

    const validation =
      validateApplyFindingsRequest({
        organizationId:
          preview.organizationId,

        verificationRunId:
          preview.verificationRunId,

        expectedUpdatedAt:
          preview.expectedUpdatedAt,

        changeReason,
      });

    if (!validation.success) {
      setErrorMessage(
        formatApplyFindingsErrors(
          validation.errors
        )
      );

      setSubmissionStatus("error");

      return;
    }

    const proceed = window.confirm(
      `Apply the approved verification findings for ${preview.organizationName}?\n\nThe organization will remain unpublished. This action will create a permanent administrative audit record.`
    );

    if (!proceed) return;

    submissionLock.current = true;

    setSubmissionStatus("submitting");

    setErrorMessage("");

    try {
      const response = await fetch(
        "/api/admin/organizations/apply-findings",
        {
          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(
            validation.data
          ),
        }
      );

      let body: unknown;

      try {
        body = await response.json();
      } catch {
        setErrorMessage(
          "The application result could not be confirmed. Refresh the organization before trying again."
        );

        setRefreshRequired(true);

        setSubmissionStatus("error");

        return;
      }

      if (!response.ok) {
        const errorBody =
          typeof body === "object" &&
          body !== null
            ? body as Record<string, unknown>
            : {};

        setErrorMessage(
          typeof errorBody.error === "string"
            ? errorBody.error
            : "Approved findings could not be applied."
        );

        if (
          errorBody.refreshRequired === true ||
          response.status === 409 ||
          response.status >= 500
        ) {
          setRefreshRequired(true);
        }

        setConfirmed(false);

        setSubmissionStatus("error");

        return;
      }

      const responseValidation =
        validateApplyFindingsResponse(body);

      if (!responseValidation.success) {
        setErrorMessage(
          "The database response could not be verified. Refresh before attempting another operation."
        );

        setRefreshRequired(true);

        setSubmissionStatus("error");

        return;
      }

      const applicationResult =
        responseValidation.data;

      if (
        applicationResult.organizationId.toLowerCase() !==
          preview.organizationId.toLowerCase() ||

        applicationResult.verificationRunId.toLowerCase() !==
          preview.verificationRunId.toLowerCase()
      ) {
        setErrorMessage(
          "The returned organization or verification record does not match this preview. Refresh before continuing."
        );

        setRefreshRequired(true);

        setSubmissionStatus("error");

        return;
      }

      setResult(applicationResult);

      setConfirmed(false);

      setSubmissionStatus("success");

      setRefreshRequired(true);

    } catch {
      setErrorMessage(
        "The request was interrupted. The database may have completed the operation. Refresh the organization before trying again."
      );

      setConfirmed(false);

      setRefreshRequired(true);

      setSubmissionStatus("error");

    } finally {
      submissionLock.current = false;
    }
  }

  /* ===============================================
     COMPONENT INTERFACE
     =============================================== */

  return (
    <div className="overflow-hidden rounded-2xl border border-[#14213D]/10 bg-white text-[#14213D] shadow-sm">

      {/* HEADER */}

      <header className="bg-[#14213D] p-6 text-white lg:p-8">

        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#DCAA25]">
          IdeaBulb Verification Management
        </p>

        <h2 className="mt-3 text-2xl font-black sm:text-3xl">
          Apply Approved Findings
        </h2>

        <p className="mt-3 max-w-3xl text-sm leading-7 text-white/75">
          Review human-approved verification findings
          and transfer supported information into the
          organization directory.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">

          <span className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-bold">
            Human Approval Required
          </span>

          <span className="rounded-full border border-[#DCAA25]/40 bg-[#DCAA25]/10 px-3 py-1.5 text-xs font-bold text-[#DCAA25]">
            Automatic Publication Disabled
          </span>

        </div>

      </header>

      <div className="space-y-7 p-5 sm:p-7">

        {/* ORGANIZATION INFORMATION */}

        <section className="rounded-xl bg-[#F8F5ED] p-5">

          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Organization
          </p>

          <h3 className="mt-2 break-words text-xl font-black">
            {preview.organizationName}
          </h3>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">

            <div className="rounded-lg bg-white p-4">

              <p className="text-xs font-bold text-slate-500">
                Current Verification Status
              </p>

              <p className="mt-2 font-black">
                {formatValue(
                  preview.currentVerificationStatus
                )}
              </p>

            </div>

            <div className="rounded-lg bg-white p-4">

              <p className="text-xs font-bold text-slate-500">
                Proposed Verification Status
              </p>

              <p className="mt-2 font-black">
                {formatValue(
                  preview.proposedVerificationStatus
                )}
              </p>

            </div>

          </div>

        </section>

        {/* APPLICATION ELIGIBILITY */}

        <section
          className={`rounded-xl border p-5 ${
            succeeded || preview.alreadyApplied
              ? "border-green-200 bg-green-50"
              : preview.eligible
                ? "border-green-200 bg-green-50"
                : "border-amber-200 bg-amber-50"
          }`}
        >

          <h3 className="text-sm font-black">

            {succeeded
              ? "Approved Findings Applied"
              : preview.alreadyApplied
                ? "Verification Already Applied"
                : preview.eligible
                  ? "Ready to Request Application"
                  : "Application Requirements Outstanding"}

          </h3>

          <p className="mt-2 text-sm leading-6">

            {succeeded
              ? "Refresh the organization to view the updated directory profile."
              : preview.alreadyApplied
                ? "This verification run has already been applied to the organization."
                : preview.eligible
                  ? "The current preview satisfies the visible application requirements. Final validation will occur in Supabase."
                  : "The requirements listed below must be resolved before findings can be applied."}

          </p>

        </section>

        {/* PREVIEW STATISTICS */}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">

          <MetricCard
            label="Applicable Findings"
            value={preview.applicableFindingCount}
          />

          <MetricCard
            label="Proposed Changes"
            value={preview.changedFieldCount}
          />

          <MetricCard
            label="Confirmed Fields"
            value={preview.confirmedFieldCount}
          />

          <MetricCard
            label="Deferred Findings"
            value={preview.deferredFindings.length}
          />

        </section>

        {/* BLOCKERS */}

        {!succeeded && (
          <InformationList
            title="Application Requirements"
            items={preview.blockers}
            warning
          />
        )}

        {/* WARNINGS */}

        <InformationList
          title="Important Verification Notes"
          items={preview.warnings}
        />

        {/* BEFORE AND AFTER COMPARISON */}

        <section className="rounded-xl border border-slate-200 p-4 sm:p-5">

          <h3 className="text-lg font-black">
            Before-and-After Comparison
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Compare existing directory information with
            the proposed values from approved findings.
            This preview does not modify the database.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">

            {FILTERS.map((item) => (

              <button
                key={item.value}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() =>
                  setFilter(item.value)
                }
                className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                  filter === item.value
                    ? "border-[#14213D] bg-[#14213D] text-white"
                    : "border-slate-200 bg-[#F8F5ED] hover:border-[#DCAA25]"
                }`}
              >
                {item.label}
              </button>

            ))}

          </div>

          <div className="mt-5 overflow-x-auto">

            <table className="w-full min-w-[700px] text-left text-sm">

              <thead className="bg-[#F8F5ED]">

                <tr>

                  <th scope="col" className="p-4 text-xs font-black">
                    Directory Field
                  </th>

                  <th scope="col" className="p-4 text-xs font-black">
                    Current Value
                  </th>

                  <th scope="col" className="p-4 text-xs font-black">
                    Proposed Value
                  </th>

                  <th scope="col" className="p-4 text-xs font-black">
                    Status
                  </th>

                </tr>

              </thead>

              <tbody>

                {visibleRows.map((row) => (

                  <tr
                    key={row.field}
                    className="border-b border-slate-200 align-top"
                  >

                    <td className="max-w-[250px] p-4">

                      <p className="font-black">
                        {row.label}
                      </p>

                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        {row.explanation}
                      </p>

                    </td>

                    <td className="max-w-[260px] break-words p-4 leading-6 text-slate-600">

                      {formatValue(
                        row.currentValue
                      )}

                    </td>

                    <td
                      className={`max-w-[260px] break-words p-4 leading-6 ${
                        row.status === "changed"
                          ? "font-bold text-green-800"
                          : "text-[#14213D]"
                      }`}
                    >

                      {formatValue(
                        row.proposedValue
                      )}

                    </td>

                    <td className="p-4">

                      <StatusBadge
                        status={row.status}
                      />

                      {row.findingIds.length > 0 && (

                        <p className="mt-2 text-xs text-slate-500">
                          {row.findingIds.length} approved finding(s)
                        </p>

                      )}

                    </td>

                  </tr>

                ))}

                {visibleRows.length === 0 && (

                  <tr>

                    <td
                      colSpan={4}
                      className="p-8 text-center text-sm text-slate-500"
                    >
                      No fields match this filter.
                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </section>

        {/* DEFERRED PROGRAM FINDINGS */}

        <section className="rounded-xl border border-slate-200 p-5">

          <h3 className="text-lg font-black">
            Deferred Program & Connection Findings
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Participation links, platforms and schedules
            require separate program management.
          </p>

          {preview.deferredFindings.length === 0 ? (

            <p className="mt-5 rounded-lg bg-[#F8F5ED] p-4 text-sm text-slate-500">
              No approved program-specific findings
              are available.
            </p>

          ) : (

            <div className="mt-5 grid gap-3 lg:grid-cols-2">

              {preview.deferredFindings.map(
                (finding) => (

                  <article
                    key={finding.id}
                    className="rounded-xl bg-[#F8F5ED] p-4"
                  >

                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">
                      {finding.label}
                    </p>

                    <p className="mt-3 whitespace-pre-wrap break-all text-sm font-bold leading-6">
                      {finding.approvedValue}
                    </p>

                    <p className="mt-3 text-xs leading-5 text-slate-600">
                      {finding.explanation}
                    </p>

                  </article>

                )
              )}

            </div>

          )}

        </section>

        {/* PUBLICATION SAFEGUARDS */}

        <section className="rounded-xl bg-[#14213D] p-6 text-white">

          <h3 className="text-lg font-black text-[#DCAA25]">
            Publication Protection
          </h3>

          <p className="mt-3 text-sm leading-7 text-white/80">
            Applying approved findings is not the same
            as publishing an organization. Public
            directory visibility requires a separate
            administrative decision.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">

            <div className="rounded-lg border border-white/15 bg-white/5 p-4">

              <p className="text-xs text-white/60">
                Current Publication Status
              </p>

              <p className="mt-2 font-black">
                {formatValue(
                  preview.currentPublicationStatus
                )}
              </p>

            </div>

            <div className="rounded-lg border border-white/15 bg-white/5 p-4">

              <p className="text-xs text-white/60">
                Proposed Publication Status
              </p>

              <p className="mt-2 font-black">
                {formatValue(
                  preview.proposedPublicationStatus
                )}
              </p>

            </div>

            <div className="rounded-lg border border-white/15 bg-white/5 p-4">

              <p className="text-xs text-white/60">
                Automatic Publication
              </p>

              <p className="mt-2 font-black">
                Disabled
              </p>

            </div>

            <div className="rounded-lg border border-white/15 bg-white/5 p-4">

              <p className="text-xs text-white/60">
                Separate Publication Approval
              </p>

              <p className="mt-2 font-black">
                Required
              </p>

            </div>

          </div>

        </section>

        {/* ADMINISTRATIVE AUTHORIZATION */}

        <section className="rounded-xl border border-slate-200 p-5">

          <h3 className="text-lg font-black">
            Administrative Authorization
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Explain why the approved findings should
            be applied. Your reason will be stored
            in the permanent organization audit history.
          </p>

          <label
            htmlFor={`apply-reason-${preview.organizationId}`}
            className="mt-5 block text-sm font-bold"
          >
            Administrative Change Reason
          </label>

          <textarea
            id={`apply-reason-${preview.organizationId}`}
            value={changeReason}
            onChange={(event) => {
              setChangeReason(event.target.value);
              setConfirmed(false);
            }}
            disabled={controlsDisabled}
            maxLength={5000}
            rows={5}
            placeholder="Explain why these approved verification findings should be transferred into the organization directory..."
            className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-4 text-sm leading-6 outline-none focus:border-[#DCAA25] focus:ring-2 focus:ring-[#DCAA25]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
          />

          <div className="mt-2 flex flex-wrap justify-between gap-2">

            <p className="text-xs text-slate-500">
              Minimum 10 characters.
            </p>

            <p className="text-xs text-slate-500">
              {reasonLength.toLocaleString()} / 5,000
            </p>

          </div>

          <label className="mt-5 flex items-start gap-3 rounded-xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-4">

            <input
              type="checkbox"
              checked={confirmed}
              disabled={controlsDisabled}
              onChange={(event) =>
                setConfirmed(
                  event.target.checked
                )
              }
              className="mt-1 h-4 w-4 shrink-0 accent-[#14213D]"
            />

            <span className="text-sm leading-6">

              <strong>
                I authorize the application of these
                approved verification findings.
              </strong>

              <span className="mt-2 block text-xs leading-6 text-slate-600">
                I have reviewed the proposed changes
                and supporting verification records.
                I understand that this action creates
                a permanent audit record and does not
                authorize public directory publication.
              </span>

            </span>

          </label>

          {/* ACTION BUTTONS */}

          <div className="mt-6 flex flex-wrap gap-3">

            <button
              type="button"
              disabled={!canSubmit}
              onClick={applyFindings}
              className="rounded-lg bg-[#14213D] px-6 py-3 text-sm font-black text-white transition hover:bg-[#243451] disabled:cursor-not-allowed disabled:opacity-40"
            >

              {submitting
                ? "Applying Approved Findings..."
                : succeeded
                  ? "Findings Applied"
                  : "Apply Approved Findings"}

            </button>

            <button
              type="button"
              disabled={
                controlsDisabled
              }
              onClick={resetForm}
              className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-bold hover:bg-[#F8F5ED] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>

            {refreshRequired && (

              <button
                type="button"
                onClick={() =>
                  window.location.reload()
                }
                className="rounded-lg bg-[#DCAA25] px-5 py-3 text-sm font-black text-[#14213D]"
              >
                Refresh Organization
              </button>

            )}

          </div>

          {submitting && (

            <p
              role="status"
              aria-live="polite"
              className="mt-4 text-sm text-slate-600"
            >
              Applying approved findings and recording
              the administrative audit history.
              Please wait.
            </p>

          )}

          {!preview.eligible && !succeeded && (

            <p className="mt-4 text-xs leading-6 text-slate-500">
              Application is disabled until all
              outstanding requirements are resolved.
            </p>

          )}

        </section>

        {/* ERROR RESPONSE */}

        {submissionStatus === "error" && (

          <section
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900"
          >

            <h3 className="font-black">
              Application Not Confirmed
            </h3>

            <p className="mt-3 text-sm leading-7">
              {errorMessage}
            </p>

            {refreshRequired && (

              <p className="mt-3 text-xs font-bold">
                Refresh the organization before
                attempting another application.
              </p>

            )}

          </section>

        )}

        {/* SUCCESS RESPONSE */}

        {succeeded && result && (

          <section
            role="status"
            aria-live="polite"
            className="rounded-xl border border-green-200 bg-green-50 p-6 text-green-900"
          >

            <h3 className="text-lg font-black">
              Approved Findings Successfully Applied
            </h3>

            <p className="mt-3 text-sm leading-7">
              The database confirmed that approved
              verification findings were applied.
              The organization remains unpublished.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">

              <div className="rounded-lg bg-white p-4">

                <p className="text-xs font-bold text-slate-500">
                  Applied Findings
                </p>

                <p className="mt-2 text-2xl font-black">
                  {result.appliedFindingCount}
                </p>

              </div>

              <div className="rounded-lg bg-white p-4">

                <p className="text-xs font-bold text-slate-500">
                  Verification Status
                </p>

                <p className="mt-2 font-black">
                  {formatValue(
                    result.verificationStatus
                  )}
                </p>

              </div>

              <div className="rounded-lg bg-white p-4 sm:col-span-2">

                <p className="text-xs font-bold text-slate-500">
                  Audit Record ID
                </p>

                <p className="mt-2 break-all font-mono text-xs">
                  {result.historyId}
                </p>

              </div>

            </div>

            <div className="mt-5">

              <p className="text-xs font-black uppercase tracking-wide">
                Updated Directory Fields
              </p>

              <div className="mt-3 flex flex-wrap gap-2">

                {result.changedFields.map(
                  (field) => (

                    <span
                      key={field}
                      className="rounded-lg border border-green-200 bg-white px-3 py-2 text-xs font-bold"
                    >
                      {formatField(field)}
                    </span>

                  )
                )}

              </div>

            </div>

            <button
              type="button"
              onClick={() =>
                window.location.reload()
              }
              className="mt-6 rounded-lg bg-[#14213D] px-5 py-3 text-sm font-black text-white"
            >
              Refresh Organization
            </button>

          </section>

        )}

        {/* FOOTER */}

        <footer className="border-t border-slate-200 pt-5">

          <p className="text-center text-xs font-bold uppercase tracking-widest text-[#14213D]/50">
            IdeaBulb.AI — Responsible Verification
          </p>

          <p className="mt-2 text-center text-xs leading-6 text-slate-500">
            Evidence-based discovery. Human oversight.
            Accountable directory management.
          </p>

        </footer>

      </div>

    </div>
  );
}
