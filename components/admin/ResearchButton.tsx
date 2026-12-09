
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ResearchButtonProps = {
  organizationId: string;
  organizationName: string;
  queueStatus: string;
};

type ResearchResponse = {
  success: boolean;
  error?: string;
  message?: string;
  processingStatus?: string;
  evidenceSaved?: number;
  findingsSaved?: number;
  durationSeconds?: number;
  warnings?: string[];
};

export default function ResearchButton({
  organizationId,
  organizationName,
  queueStatus,
}: ResearchButtonProps) {

  const router = useRouter();

  const running = useRef(false);

  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] =
    useState<ResearchResponse | null>(null);

  const eligible = [
    "awaiting_research",
    "research_failed",
    "needs_more_evidence",
  ].includes(queueStatus);

  async function startResearch() {

    if (running.current || !eligible || completed) {
      return;
    }

    const confirmed = window.confirm(
      `Start AI research for ${organizationName}?\n\n` +
      "IdeaBulb will investigate the organization's website, " +
      "collect supporting evidence and generate verification findings.\n\n" +
      "This operation may consume OpenAI credits. " +
      "No information will be automatically published."
    );

    if (!confirmed) return;

    running.current = true;

    setLoading(true);
    setError("");
    setResult(null);

    try {

      const response = await fetch(
        "/api/admin/research/run",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({
            organizationId,
          }),
        }
      );

      const data: ResearchResponse =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Research could not be completed."
        );
      }

      setResult(data);
      setCompleted(true);

      router.refresh();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "An unexpected research error occurred."
      );

    } finally {

      running.current = false;
      setLoading(false);

    }

  }

  return (
    <div className="w-full">

      <button
        type="button"
        onClick={startResearch}
        disabled={loading || !eligible || completed}
        className="rounded-full bg-[#14213D] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#243653] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading
          ? "Research in Progress..."
          : completed
            ? "Research Saved"
            : queueStatus === "awaiting_review"
              ? "Awaiting Human Review"
              : queueStatus === "research_in_progress"
                ? "Research Already Running"
                : queueStatus === "review_completed"
                  ? "Review Completed"
                  : queueStatus === "awaiting_research"
                    ? "Start Research"
                    : "Retry Research"}
      </button>

      {loading && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-[#DCAA25]/30 bg-[#F8F5ED] p-5"
        >

          <div className="flex items-center gap-3">

            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#DCAA25] border-t-transparent" />

            <p className="font-bold text-[#14213D]">
              IdeaBulb is researching this organization.
            </p>

          </div>

          <p className="mt-3 text-sm leading-6 text-[#14213D]/65">
            Website evidence is being collected and
            analyzed. This may take up to two minutes.
            Please keep this page open.
          </p>

        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5"
        >
          <p className="font-bold text-red-800">
            Research Unavailable
          </p>

          <p className="mt-2 text-sm text-red-700">
            {error}
          </p>
        </div>
      )}

      {result && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-[#14213D]/10 bg-[#F8F5ED] p-5"
        >

          <p className="font-black text-[#14213D]">
            Research Record Saved
          </p>

          <p className="mt-2 text-sm text-[#14213D]/70">
            Processing status:{" "}
            <strong>
              {result.processingStatus || "Unknown"}
            </strong>
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">

            {[
              {
                label: "Evidence Pages",
                value: result.evidenceSaved ?? 0,
              },
              {
                label: "AI Findings",
                value: result.findingsSaved ?? 0,
              },
              {
                label: "Duration",
                value:
                  `${result.durationSeconds ?? 0}s`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-white p-4"
              >

                <p className="text-xs font-bold text-[#14213D]/60">
                  {item.label}
                </p>

                <p className="mt-2 text-2xl font-black text-[#14213D]">
                  {item.value}
                </p>

              </div>
            ))}

          </div>

          {result.warnings &&
            result.warnings.length > 0 && (
              <div className="mt-4 rounded-xl bg-amber-50 p-4">

                <p className="text-sm font-bold text-amber-900">
                  Research Warnings
                </p>

                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">

                  {result.warnings.map((warning, index) => (
                    <li key={index}>
                      {warning}
                    </li>
                  ))}

                </ul>

              </div>
            )}

          <p className="mt-4 text-sm font-semibold text-[#14213D]/70">
            Human review is required. No organization
            information has been automatically published.
          </p>

        </div>
      )}

    </div>
  );
}
