
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/* =====================================================
   IDEABULB — FINAL VERIFICATION CONTROLS
   ===================================================== */

type FinalAction =
  | "approve"
  | "reject"
  | "request_more_evidence";

type FinalVerificationControlsProps = {
  verificationRunId: string;
  organizationName: string;
  updatedAt: string;
  reviewStatus: string;
  processingStatus: string;
  analysisAvailable: boolean;
  requiresHumanReview: boolean;
  canAutoPublish: boolean;
  canFinalize: boolean;
  websiteChanged: boolean;
  organizationInactive: boolean;
  totalFindings: number;
  pendingFindings: number;
  approvedFindings: number;
  rejectedFindings: number;
  findingsNeedingEvidence: number;
  identityApproved: boolean;
  websiteApproved: boolean;
  conflictingApprovedValues: boolean;
  inactiveFindingApproved: boolean;
};

const ACTION_DETAILS = {
  approve: {
    label: "Approve Verification",
    heading: "Approve completed research",
    description:
      "Accept this verification record based on the completed individual findings and supporting evidence.",
    buttonClass:
      "border-green-700 bg-green-700 text-white hover:bg-green-800",
  },

  reject: {
    label: "Reject Verification",
    heading: "Reject this verification record",
    description:
      "Reject the overall research record because its findings are inaccurate, insufficient, or unsuitable.",
    buttonClass:
      "border-red-700 bg-red-700 text-white hover:bg-red-800",
  },

  request_more_evidence: {
    label: "Request Additional Research",
    heading: "Return for additional research",
    description:
      "Identify the outstanding questions or evidence that must be collected before verification can be completed.",
    buttonClass:
      "border-[#14213D] bg-[#14213D] text-white hover:bg-[#243451]",
  },
} as const;

function formatStatus(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

/* =====================================================
   FINAL VERIFICATION COMPONENT
   ===================================================== */

export default function FinalVerificationControls({
  verificationRunId,
  organizationName,
  updatedAt,
  reviewStatus,
  processingStatus,
  analysisAvailable,
  requiresHumanReview,
  canAutoPublish,
  canFinalize,
  websiteChanged,
  organizationInactive,
  totalFindings,
  pendingFindings,
  approvedFindings,
  rejectedFindings,
  findingsNeedingEvidence,
  identityApproved,
  websiteApproved,
  conflictingApprovedValues,
  inactiveFindingApproved,
}: FinalVerificationControlsProps) {

  const router = useRouter();

  const submittingRef = useRef(false);

  const [action, setAction] =
    useState<FinalAction | null>(null);

  const [reviewNotes, setReviewNotes] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [saved, setSaved] =
    useState(false);

  const [stale, setStale] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  /* ===================================================
     VERIFICATION ELIGIBILITY
     =================================================== */

  const runIsOpen = [
    "pending",
    "in_review",
    "needs_more_evidence",
  ].includes(reviewStatus);

  const researchFinished = [
    "completed",
    "partial",
    "failed",
    "unavailable",
  ].includes(processingStatus);

  const researchSupportsApproval = [
    "completed",
    "partial",
  ].includes(processingStatus);

  const controlsDisabled =
    submitting || saved || stale;

  const reviewAvailable =
    canFinalize &&
    runIsOpen &&
    researchFinished;

  /* ===================================================
     APPROVAL READINESS CHECKLIST
     =================================================== */

  const requirements = [

    {
      label: "Research completed or partially completed",
      passed: researchSupportsApproval,
    },

    {
      label: "AI research analysis available",
      passed: analysisAvailable,
    },

    {
      label: "Verification findings available",
      passed: totalFindings > 0,
    },

    {
      label: "All pending findings reviewed",
      passed: pendingFindings === 0,
    },

    {
      label: "Outstanding evidence requests resolved",
      passed: findingsNeedingEvidence === 0,
    },

    {
      label: "Organization identity approved",
      passed: identityApproved,
    },

    {
      label: "Current official website approved",
      passed: websiteApproved && !websiteChanged,
    },

    {
      label: "No conflicting approved values",
      passed: !conflictingApprovedValues,
    },

    {
      label: "Organization not identified as inactive",
      passed:
        !organizationInactive &&
        !inactiveFindingApproved,
    },

    {
      label: "Human review and publication safeguards intact",
      passed:
        requiresHumanReview &&
        !canAutoPublish,
    },

  ];

  const passedRequirements =
    requirements.filter(
      (requirement) => requirement.passed
    ).length;

  const approvalReady =
    requirements.every(
      (requirement) => requirement.passed
    );

  const normalizedNotes =
    reviewNotes.trim();

  const notesAreValid =
    normalizedNotes.length >= 10 &&
    normalizedNotes.length <= 5000;

  const canSubmit =
    reviewAvailable &&
    action !== null &&
    notesAreValid &&
    confirmed &&
    !controlsDisabled &&
    (
      action !== "approve" ||
      approvalReady
    );

  /* ===================================================
     SELECT FINAL ACTION
     =================================================== */

  function selectAction(nextAction: FinalAction) {

    if (
      !reviewAvailable ||
      controlsDisabled
    ) {
      return;
    }

    if (
      nextAction === "approve" &&
      !approvalReady
    ) {
      return;
    }

    setAction(nextAction);
    setReviewNotes("");
    setConfirmed(false);
    setError("");
    setSuccess("");

  }

  function cancelReview() {

    if (submittingRef.current) {
      return;
    }

    setAction(null);
    setReviewNotes("");
    setConfirmed(false);
    setError("");

  }

  /* ===================================================
     SUBMIT FINAL VERIFICATION DECISION
     =================================================== */

  async function submitReview() {

    if (
      !canSubmit ||
      !action ||
      submittingRef.current
    ) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {

      const response = await fetch(
        "/api/admin/verification/review",
        {
          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({

            scope: "verification",

            verificationRunId,

            action,

            reviewNotes: normalizedNotes,

            // Preserve the original database timestamp.
            expectedUpdatedAt: updatedAt,

          }),
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        data.success !== true
      ) {

        if (response.status === 409) {

          setStale(true);

          setError(
            typeof data.error === "string"
              ? `${data.error} Refresh the verification record before continuing.`
              : "The verification record has changed. Refresh the page before continuing."
          );

          return;

        }

        if (response.status >= 500) {

          setStale(true);

          setError(
            "The final review outcome could not be confirmed. Refresh the page before trying again."
          );

          return;

        }

        setError(
          typeof data.error === "string"
            ? data.error
            : "The final verification decision could not be saved."
        );

        return;

      }

      const expectedStatus =
        action === "approve"
          ? "approved"
          : action === "reject"
            ? "rejected"
            : "needs_more_evidence";

      if (
        data.scope !== "verification" ||
        data.verificationRunId !== verificationRunId ||
        data.action !== action ||
        data.reviewStatus !== expectedStatus ||
        data.organizationModified !== false ||
        data.publicationModified !== false ||
        data.requiresSeparatePublicationApproval !== true
      ) {

        setStale(true);

        setError(
          "The verification response could not be confirmed. Refresh the record before continuing."
        );

        return;

      }

      setSaved(true);

      setSuccess(
        `Final verification decision saved: ${formatStatus(
          expectedStatus
        )}.`
      );

      setAction(null);
      setReviewNotes("");
      setConfirmed(false);

      router.refresh();

    } catch {

      setStale(true);

      setError(
        "The connection was interrupted. Your decision may have been saved. Refresh the record before trying again."
      );

    } finally {

      submittingRef.current = false;

      setSubmitting(false);

    }

  }

  /* ===================================================
     FINAL VERIFICATION INTERFACE
     =================================================== */

  return (

    <section className="mt-6 rounded-2xl border border-[#14213D]/15 bg-[#F8F5ED] p-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <p className="text-xs font-bold uppercase tracking-widest text-[#14213D]/60">
            Administrative Decision
          </p>

          <h3 className="mt-2 text-2xl font-black text-[#14213D]">
            Final Verification Review
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Complete the human review process for{" "}
            <strong className="text-[#14213D]">
              {organizationName}
            </strong>.
          </p>

        </div>

        <span className="rounded-full border border-[#14213D]/15 bg-white px-4 py-2 text-xs font-semibold text-[#14213D]">

          {formatStatus(reviewStatus)}

        </span>

      </div>

      {/* FINDING STATISTICS */}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">

        {[
          {
            label: "Total Findings",
            value: totalFindings,
            color: "text-[#14213D]",
          },
          {
            label: "Pending",
            value: pendingFindings,
            color: "text-amber-700",
          },
          {
            label: "Approved",
            value: approvedFindings,
            color: "text-green-700",
          },
          {
            label: "Rejected",
            value: rejectedFindings,
            color: "text-red-700",
          },
          {
            label: "Need Evidence",
            value: findingsNeedingEvidence,
            color: "text-amber-700",
          },
        ].map((item) => (

          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >

            <p className="text-xs font-semibold text-slate-500">

              {item.label}

            </p>

            <p className={`mt-2 text-2xl font-black ${item.color}`}>

              {item.value}

            </p>

          </div>

        ))}

      </div>

      {/* APPROVAL READINESS */}

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <h4 className="font-bold text-[#14213D]">
            Approval Readiness
          </h4>

          <span className="text-sm font-semibold text-[#14213D]">

            {passedRequirements}/{requirements.length} Requirements Met

          </span>

        </div>

        <div
          role="progressbar"
          aria-label="Approval readiness"
          aria-valuemin={0}
          aria-valuemax={requirements.length}
          aria-valuenow={passedRequirements}
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
        >

          <div
            className="h-full rounded-full bg-[#DCAA25] transition-all"
            style={{
              width: `${
                passedRequirements /
                requirements.length *
                100
              }%`,
            }}
          />

        </div>

        <div className="mt-5 space-y-3">

          {requirements.map((requirement) => (

            <div
              key={requirement.label}
              className="flex items-start gap-3"
            >

              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  requirement.passed
                    ? "bg-green-100 text-green-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >

                {requirement.passed ? "✓" : "!"}

              </span>

              <div>

                <p className="text-sm font-medium text-[#14213D]">

                  {requirement.label}

                </p>

                <p className="mt-1 text-xs text-slate-500">

                  {requirement.passed
                    ? "Requirement satisfied"
                    : "Requires attention"}

                </p>

              </div>

            </div>

          ))}

        </div>

        <div className={`mt-5 rounded-lg border p-4 ${
          approvalReady
            ? "border-green-200 bg-green-50"
            : "border-amber-200 bg-amber-50"
        }`}>

          <p className={`text-sm font-semibold ${
            approvalReady
              ? "text-green-800"
              : "text-amber-900"
          }`}>

            {approvalReady
              ? "Displayed approval requirements are satisfied."
              : "This record is not ready for final approval."}

          </p>

          <p className="mt-2 text-xs leading-5 text-slate-600">

            Final approval remains subject to server-side
            validation, current research status, and
            administrative permissions.

          </p>

        </div>

      </div>

      {/* ADMINISTRATIVE RESTRICTIONS */}

      {!canFinalize && (

        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">

          <p className="font-semibold text-[#14213D]">
            Finalization Permission Required
          </p>

          <p className="mt-2 text-sm text-slate-600">
            Only administrators and super administrators
            may finalize verification records.
          </p>

        </div>

      )}

      {!runIsOpen && (

        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">

          <p className="font-semibold text-[#14213D]">
            Verification Finalized
          </p>

          <p className="mt-2 text-sm text-slate-600">
            This verification record is closed to
            further administrative review.
          </p>

        </div>

      )}

      {!researchFinished && (

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">

          <p className="text-sm text-amber-900">
            Research must finish before a final
            verification decision can be submitted.
          </p>

        </div>

      )}

      {/* FINAL ACTION BUTTONS */}

      {reviewAvailable && (

        <div className="mt-6 flex flex-wrap gap-3">

          {(
            Object.keys(ACTION_DETAILS) as FinalAction[]
          ).map((finalAction) => {

            const details =
              ACTION_DETAILS[finalAction];

            const disabled =
              controlsDisabled ||
              (
                finalAction === "approve" &&
                !approvalReady
              );

            return (

              <button
                key={finalAction}
                type="button"
                disabled={disabled}
                aria-pressed={action === finalAction}
                onClick={() => selectAction(finalAction)}
                className={`rounded-lg border px-5 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  action === finalAction
                    ? details.buttonClass
                    : "border-slate-300 bg-white text-[#14213D] hover:border-[#14213D]"
                }`}
              >

                {details.label}

              </button>

            );

          })}

        </div>

      )}

      {/* FINAL REVIEW FORM */}

      {action && reviewAvailable && !saved && (

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">

          <h4 className="text-lg font-bold text-[#14213D]">

            {ACTION_DETAILS[action].heading}

          </h4>

          <p className="mt-2 text-sm leading-6 text-slate-600">

            {ACTION_DETAILS[action].description}

          </p>

          {action !== "request_more_evidence" && (

            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">

              <p className="text-sm font-semibold text-amber-900">
                Final Decision
              </p>

              <p className="mt-1 text-sm leading-6 text-amber-800">
                This decision closes the current
                verification record. Further changes
                will require a separate research record.
              </p>

            </div>

          )}

          {action === "request_more_evidence" && (

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">

              <p className="text-sm leading-6 text-slate-600">
                This action records the need for additional
                research. It does not automatically launch
                another AI research request.
              </p>

            </div>

          )}

          {/* REVIEW NOTES */}

          <div className="mt-5">

            <label
              htmlFor={`final-review-notes-${verificationRunId}`}
              className="block text-sm font-semibold text-[#14213D]"
            >
              Final review justification — required
            </label>

            <textarea
              id={`final-review-notes-${verificationRunId}`}
              value={reviewNotes}
              rows={5}
              maxLength={5000}
              disabled={controlsDisabled}
              onChange={(event) => {
                setReviewNotes(event.target.value);
                setConfirmed(false);
              }}
              placeholder="Explain your final decision, the evidence reviewed, and any remaining concerns..."
              className="mt-2 w-full resize-y rounded-lg border border-slate-300 p-3 text-sm text-[#14213D] focus:border-[#DCAA25] focus:outline-none"
            />

            <div className="mt-2 flex justify-between text-xs text-slate-500">

              <span>Minimum 10 characters</span>

              <span>{reviewNotes.length}/5000</span>

            </div>

          </div>

          {/* HUMAN CONFIRMATION */}

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCAA25]/40 bg-[#F8F5ED] p-4">

            <input
              type="checkbox"
              checked={confirmed}
              disabled={controlsDisabled}
              onChange={(event) =>
                setConfirmed(event.target.checked)
              }
              className="mt-1 h-4 w-4 shrink-0 accent-[#14213D]"
            />

            <span className="text-sm leading-6 text-[#14213D]">

              I have evaluated the available evidence
              and individual findings. I accept
              responsibility for this administrative
              decision and understand that verification
              does not authorize publication.

            </span>

          </label>

          {/* SUBMIT OR CANCEL */}

          <div className="mt-5 flex flex-wrap gap-3">

            <button
              type="button"
              disabled={!canSubmit}
              onClick={submitReview}
              className={`rounded-lg border px-5 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${ACTION_DETAILS[action].buttonClass}`}
            >

              {submitting
                ? "Saving final decision..."
                : `Confirm ${ACTION_DETAILS[action].label}`}

            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={cancelReview}
              className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >

              Cancel

            </button>

          </div>

        </div>

      )}

      {/* ERROR RESPONSE */}

      {error && (

        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4"
        >

          <p className="text-sm font-semibold text-red-800">

            {error}

          </p>

        </div>

      )}

      {/* SUCCESS RESPONSE */}

      {success && (

        <div
          role="status"
          className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4"
        >

          <p className="font-semibold text-green-800">

            {success}

          </p>

          <p className="mt-2 text-sm leading-6 text-green-700">
            Your decision has been recorded in
            administrative review history.
            Organization information and publication
            status remain unchanged.
          </p>

        </div>

      )}

      {/* REFRESH PROTECTION */}

      {(stale || saved) && (

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 rounded-lg border border-[#14213D] bg-white px-5 py-3 text-sm font-semibold text-[#14213D] hover:bg-slate-50"
        >

          Refresh Verification Record

        </button>

      )}

      {/* PUBLICATION SAFEGUARDS */}

      <div className="mt-6 rounded-xl bg-[#14213D] p-5 text-white">

        <p className="font-bold text-[#DCAA25]">
          Publication Protection
        </p>

        <p className="mt-2 text-sm leading-6 text-white/80">
          Final verification approval accepts the
          research record only. It does not modify
          the organization's directory information,
          publish the organization, or make it
          visible to IdeaBulb users.
        </p>

        <p className="mt-3 text-sm font-semibold">
          Separate publication authorization is required.
        </p>

      </div>

    </section>

  );

}
