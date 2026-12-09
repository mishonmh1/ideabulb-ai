
"use client";

import {
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";

/* =====================================================
   IDEABULB — INDIVIDUAL FINDING REVIEW CONTROLS
   ===================================================== */

type ReviewAction =
  | "approve"
  | "reject"
  | "correct"
  | "request_more_evidence";

type FindingReviewControlsProps = {
  findingId: string;
  fieldName: string;
  proposedValue: string;
  evidenceStatus: string;
  reviewStatus: string;
  approvedValue: string | null;
  updatedAt: string;
  canReview: boolean;
  runReviewStatus: string;
  runProcessingStatus: string;
};

const ACTION_DETAILS = {
  approve: {
    label: "Approve",
    heading: "Approve this finding",
    description:
      "Confirm that the proposed value accurately represents the supporting evidence.",
    buttonClass:
      "border-green-700 bg-green-700 text-white hover:bg-green-800",
  },

  reject: {
    label: "Reject",
    heading: "Reject this finding",
    description:
      "Explain why the proposed value is inaccurate, unsupported, or unsuitable for the directory.",
    buttonClass:
      "border-red-700 bg-red-700 text-white hover:bg-red-800",
  },

  correct: {
    label: "Correct",
    heading: "Correct this finding",
    description:
      "Enter an accurate replacement value supported by the existing evidence.",
    buttonClass:
      "border-[#DCAA25] bg-[#DCAA25] text-[#14213D] hover:bg-[#c99a20]",
  },

  request_more_evidence: {
    label: "Request More Evidence",
    heading: "Request additional evidence",
    description:
      "Identify what information or supporting documentation is still needed.",
    buttonClass:
      "border-[#14213D] bg-[#14213D] text-white hover:bg-[#243451]",
  },
} as const;

const MINISTRY_INTERESTS = [
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
];

const ONLINE_EXPERIENCES = [
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
];

/* =====================================================
   FIELD-SPECIFIC CORRECTION OPTIONS
   ===================================================== */

function getCorrectionOptions(
  fieldName: string
): string[] | null {

  switch (fieldName) {

    case "ministry_interests":
      return MINISTRY_INTERESTS;

    case "online_experiences":
      return ONLINE_EXPERIENCES;

    case "affirmation_status":
      return [
        "affirming",
        "non_affirming",
        "mixed",
      ];

    case "activity_status":
      return [
        "active",
        "inactive",
      ];

    default:
      return null;

  }

}

function formatLabel(value: string) {

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );

}

/* =====================================================
   MAIN REVIEW COMPONENT
   ===================================================== */

export default function FindingReviewControls({
  findingId,
  fieldName,
  proposedValue,
  evidenceStatus,
  reviewStatus,
  approvedValue,
  updatedAt,
  canReview,
  runReviewStatus,
  runProcessingStatus,
}: FindingReviewControlsProps) {

  const router = useRouter();

  const submittingRef = useRef(false);

  const [action, setAction] =
    useState<ReviewAction | null>(null);

  const [reviewNotes, setReviewNotes] =
    useState("");

  const [correctedValue, setCorrectedValue] =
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
     REVIEW ELIGIBILITY
     =================================================== */

  const runIsOpen = [
    "pending",
    "in_review",
    "needs_more_evidence",
  ].includes(runReviewStatus);

  const researchIsComplete = [
    "completed",
    "partial",
  ].includes(runProcessingStatus);

  const evidenceAllowsApproval = [
    "supported",
    "partially_supported",
  ].includes(evidenceStatus);

  const reviewAvailable =
    canReview &&
    runIsOpen &&
    researchIsComplete;

  const controlsDisabled =
    submitting || saved || stale;

  const correctionOptions =
    getCorrectionOptions(fieldName);

  const normalizedNotes =
    reviewNotes.trim();

  const normalizedCorrection =
    correctedValue.trim();

  const notesAreValid =
    normalizedNotes.length >= 10 &&
    normalizedNotes.length <= 5000;

  const correctionIsValid =
    action !== "correct" ||
    (
      normalizedCorrection.length >= 1 &&
      normalizedCorrection.length <= 500 &&
      normalizedCorrection !== proposedValue.trim()
    );

  const canSubmit =
    reviewAvailable &&
    action !== null &&
    notesAreValid &&
    correctionIsValid &&
    confirmed &&
    !controlsDisabled &&
    (
      action === "reject" ||
      action === "request_more_evidence" ||
      evidenceAllowsApproval
    );

  /* ===================================================
     SELECT REVIEW ACTION
     =================================================== */

  function selectAction(
    nextAction: ReviewAction
  ) {

    if (
      !reviewAvailable ||
      controlsDisabled
    ) {
      return;
    }

    if (
      (
        nextAction === "approve" ||
        nextAction === "correct"
      ) &&
      !evidenceAllowsApproval
    ) {
      return;
    }

    setAction(nextAction);

    setReviewNotes("");

    setCorrectedValue(
      nextAction === "correct"
        ? approvedValue || proposedValue
        : ""
    );

    setConfirmed(false);

    setError("");

    setSuccess("");

  }

  /* ===================================================
     CANCEL REVIEW
     =================================================== */

  function cancelReview() {

    if (submittingRef.current) {
      return;
    }

    setAction(null);

    setReviewNotes("");

    setCorrectedValue("");

    setConfirmed(false);

    setError("");

  }

  /* ===================================================
     SUBMIT SECURE REVIEW REQUEST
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

      const payload = {

        scope: "finding",

        findingId,

        action,

        reviewNotes: normalizedNotes,

        // Preserve the exact database timestamp.
        expectedUpdatedAt: updatedAt,

        ...(action === "correct"
          ? {
              correctedValue:
                normalizedCorrection,
            }
          : {}),

      };

      const response = await fetch(
        "/api/admin/verification/review",
        {

          method: "POST",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(payload),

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
            "This finding or verification record has changed. Refresh the page before submitting another decision."
          );

          return;

        }

        if (response.status >= 500) {

          setStale(true);

          setError(
            "The review outcome could not be confirmed. Refresh the page before trying again."
          );

          return;

        }

        setError(
          typeof data.error === "string"
            ? data.error
            : "The review could not be saved."
        );

        return;

      }

      if (
        data.scope !== "finding" ||
        data.findingId !== findingId ||
        data.action !== action ||
        data.organizationModified !== false ||
        data.publicationModified !== false
      ) {

        setStale(true);

        setError(
          "The review response could not be confirmed. Refresh the page before continuing."
        );

        return;

      }

      setSaved(true);

      setSuccess(
        `Finding review saved successfully. Status: ${formatLabel(
          data.reviewStatus
        )}.`
      );

      setAction(null);

      setReviewNotes("");

      setCorrectedValue("");

      setConfirmed(false);

      router.refresh();

    } catch {

      setStale(true);

      setError(
        "The connection was interrupted. Your decision may have been saved. Refresh the page before trying again."
      );

    } finally {

      submittingRef.current = false;

      setSubmitting(false);

    }

  }

  /* ===================================================
     READ-ONLY STATES
     =================================================== */

  if (!canReview) {

    return (

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">

        <p className="text-sm text-slate-600">
          Your administrative role does not permit
          review decisions.
        </p>

      </div>

    );

  }

  if (!runIsOpen) {

    return (

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">

        <p className="text-sm font-semibold text-[#14213D]">
          Verification finalized
        </p>

        <p className="mt-1 text-sm text-slate-600">
          Individual findings are protected from
          further review changes.
        </p>

      </div>

    );

  }

  if (!researchIsComplete) {

    return (

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">

        <p className="text-sm text-slate-600">
          Completed or partially completed research
          is required before reviewing findings.
        </p>

      </div>

    );

  }

  /* ===================================================
     REVIEW INTERFACE
     =================================================== */

  return (

    <section className="mt-6 rounded-xl border border-[#14213D]/15 bg-[#F8F5ED] p-5">

      <div className="flex flex-wrap items-start justify-between gap-3">

        <div>

          <h3 className="font-semibold text-[#14213D]">
            Administrative Review
          </h3>

          <p className="mt-1 text-sm text-slate-600">
            Evaluate this finding against its
            supporting evidence.
          </p>

        </div>

        <span className="rounded-full border border-[#14213D]/15 bg-white px-3 py-1 text-xs font-medium text-[#14213D]">

          {formatLabel(reviewStatus)}

        </span>

      </div>

      {/* EXISTING REVIEW DECISION */}

      {reviewStatus !== "pending" && (

        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">

          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Current human decision
          </p>

          <p className="mt-1 text-sm font-medium text-[#14213D]">

            {formatLabel(reviewStatus)}

          </p>

          {approvedValue && (

            <p className="mt-2 break-words text-sm text-slate-700">

              Approved value: {approvedValue}

            </p>

          )}

          <p className="mt-2 text-xs text-slate-500">
            Any revised decision will be recorded
            in administrative review history.
          </p>

        </div>

      )}

      {/* REVIEW ACTION BUTTONS */}

      <div className="mt-5 flex flex-wrap gap-2">

        {(
          Object.keys(ACTION_DETAILS) as ReviewAction[]
        ).map((reviewAction) => {

          const details =
            ACTION_DETAILS[reviewAction];

          const requiresEvidence =
            reviewAction === "approve" ||
            reviewAction === "correct";

          const disabled =
            controlsDisabled ||
            (
              requiresEvidence &&
              !evidenceAllowsApproval
            );

          return (

            <button

              key={reviewAction}

              type="button"

              disabled={disabled}

              aria-pressed={
                action === reviewAction
              }

              onClick={() =>
                selectAction(reviewAction)
              }

              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                action === reviewAction
                  ? details.buttonClass
                  : "border-slate-300 bg-white text-[#14213D] hover:border-[#14213D]"
              }`}

            >

              {details.label}

            </button>

          );

        })}

      </div>

      {/* EVIDENCE RESTRICTION NOTICE */}

      {!evidenceAllowsApproval && (

        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">

          <p className="text-sm text-amber-900">

            This finding is currently{" "}
            <strong>
              {formatLabel(evidenceStatus)}
            </strong>
            . Approval and correction require
            supported or partially supported evidence.

          </p>

          <p className="mt-1 text-xs text-amber-800">
            Reject the finding or request
            additional evidence.
          </p>

        </div>

      )}

      {/* SELECTED REVIEW FORM */}

      {action && !saved && (

        <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">

          <h4 className="font-semibold text-[#14213D]">

            {ACTION_DETAILS[action].heading}

          </h4>

          <p className="mt-2 text-sm text-slate-600">

            {ACTION_DETAILS[action].description}

          </p>

          {/* ORIGINAL AI VALUE */}

          <div className="mt-4 rounded-lg bg-slate-50 p-3">

            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Original AI finding
            </p>

            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[#14213D]">

              {proposedValue}

            </p>

          </div>

          {/* CORRECTED VALUE */}

          {action === "correct" && (

            <div className="mt-4">

              <label

                htmlFor={`correction-${findingId}`}

                className="block text-sm font-semibold text-[#14213D]"

              >

                Corrected value

              </label>

              {correctionOptions ? (

                <select

                  id={`correction-${findingId}`}

                  value={correctedValue}

                  disabled={controlsDisabled}

                  onChange={(event) => {

                    setCorrectedValue(
                      event.target.value
                    );

                    setConfirmed(false);

                  }}

                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-[#14213D]"

                >

                  <option value="">
                    Select a verified value
                  </option>

                  {correctionOptions.map(
                    (option) => (

                      <option

                        key={option}

                        value={option}

                      >

                        {option}

                      </option>

                    )
                  )}

                </select>

              ) : (

                <input

                  id={`correction-${findingId}`}

                  type="text"

                  value={correctedValue}

                  maxLength={500}

                  disabled={controlsDisabled}

                  onChange={(event) => {

                    setCorrectedValue(
                      event.target.value
                    );

                    setConfirmed(false);

                  }}

                  placeholder="Enter the evidence-supported value"

                  className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm text-[#14213D]"

                />

              )}

              <p className="mt-2 text-xs text-slate-500">

                The corrected value must differ
                from the original AI finding and
                be supported by the available evidence.

              </p>

            </div>

          )}

          {/* ADMINISTRATIVE REVIEW NOTES */}

          <div className="mt-5">

            <label

              htmlFor={`review-notes-${findingId}`}

              className="block text-sm font-semibold text-[#14213D]"

            >

              Review notes — required

            </label>

            <textarea

              id={`review-notes-${findingId}`}

              value={reviewNotes}

              rows={4}

              maxLength={5000}

              disabled={controlsDisabled}

              onChange={(event) => {

                setReviewNotes(
                  event.target.value
                );

                setConfirmed(false);

              }}

              placeholder="Explain your decision and identify the evidence supporting it..."

              className="mt-2 w-full resize-y rounded-lg border border-slate-300 p-3 text-sm text-[#14213D] focus:border-[#DCAA25] focus:outline-none"

            />

            <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500">

              <span>
                Minimum 10 characters
              </span>

              <span>

                {reviewNotes.length}/5000

              </span>

            </div>

          </div>

          {/* HUMAN ACCOUNTABILITY CONFIRMATION */}

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-[#DCAA25]/40 bg-[#F8F5ED] p-3">

            <input

              type="checkbox"

              checked={confirmed}

              disabled={controlsDisabled}

              onChange={(event) =>
                setConfirmed(event.target.checked)
              }

              className="mt-1 h-4 w-4 accent-[#14213D]"

            />

            <span className="text-sm leading-relaxed text-[#14213D]">

              I have reviewed the available evidence
              and confirm that this decision reflects
              my independent administrative judgment.

            </span>

          </label>

          {/* SUBMIT OR CANCEL */}

          <div className="mt-5 flex flex-wrap gap-3">

            <button

              type="button"

              disabled={!canSubmit}

              onClick={submitReview}

              className={`rounded-lg border px-5 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${ACTION_DETAILS[action].buttonClass}`}

            >

              {submitting
                ? "Saving decision..."
                : `Confirm ${ACTION_DETAILS[action].label}`}

            </button>

            <button

              type="button"

              disabled={submitting}

              onClick={cancelReview}

              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"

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

          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4"

        >

          <p className="text-sm font-medium text-red-800">

            {error}

          </p>

        </div>

      )}

      {/* SUCCESS RESPONSE */}

      {success && (

        <div

          role="status"

          className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4"

        >

          <p className="text-sm font-semibold text-green-800">

            {success}

          </p>

          <p className="mt-1 text-xs text-green-700">

            The decision has been recorded.
            Organization information and publication
            status remain unchanged.

          </p>

        </div>

      )}

      {/* REFRESH PROTECTION */}

      {(stale || saved) && (

        <button

          type="button"

          onClick={() =>
            window.location.reload()
          }

          className="mt-4 rounded-lg border border-[#14213D] bg-white px-4 py-2 text-sm font-semibold text-[#14213D] hover:bg-slate-50"

        >

          Refresh Review Record

        </button>

      )}

      {/* PUBLICATION SAFETY */}

      <div className="mt-5 border-t border-[#14213D]/10 pt-3">

        <p className="text-xs leading-relaxed text-slate-500">

          Administrative review decisions are recorded
          in protected review history. Reviewing a
          finding does not modify or publish the
          associated organization.

        </p>

      </div>

    </section>

  );

}
