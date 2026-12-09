
import "server-only";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  isPhysicalUuid,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

import {
  validatePhysicalPipelineAssignment,
  refreshPhysicalPipelineLease,
  type PhysicalPipelineInput,
} from "@/lib/physical-research-pipeline";

import {
  executePhysicalResearch,
  type PhysicalExecutionOutcome,
  type PhysicalResearchExecutionResult,
} from "@/lib/physical-research-executor";

// =====================================================
// IDEABULB.AI
// P6.6.4C - PHYSICAL RESEARCH FINALIZATION
//
// Connects research execution to transactional
// verification and queue completion.
//
// Preserves administrative review requirements.
// Never automatically applies or publishes findings.
// =====================================================

// =====================================================
// CONFIGURATION
// =====================================================

const FINALIZATION_LIMITS = {
  maximumWarnings: 50,
  maximumWarningLength: 500,
  maximumUnresolvedFields: 27,
} as const;

const VALID_OUTCOMES = new Set<string>([
  "research_saved",
  "partial_research_saved",
  "no_authorized_sources",
  "no_readable_documents",
  "no_supported_findings",
  "execution_failed",
]);

const VALID_PROCESSING_STATUSES = new Set([
  "completed",
  "partial",
  "failed",
]);

const VALID_QUEUE_STATUSES = new Set([
  "completed",
  "retry_wait",
  "failed",
]);

const VALID_RECOMMENDATIONS = new Set([
  "ready_for_review",
  "needs_more_evidence",
  "needs_manual_review",
  "conflicting_evidence",
  "research_unavailable",
]);

const VALID_EVIDENCE_FIELDS = new Set([
  "congregation_identity",
  "official_website",
  "religion",
  "denomination",
  "denomination_family",
  "congregation_type",
  "affirmation_status",
  "affirmation_details",
  "congregation_activity",
  "congregation_interest",
  "location_identity",
  "physical_address",
  "geographic_coordinates",
  "location_activity",
  "service_schedule",
  "location_contact",
  "program_identity",
  "program_type",
  "program_activity",
  "program_delivery",
  "program_schedule",
  "program_location",
  "program_access",
  "program_participation",
  "program_audience",
  "program_accessibility",
  "program_interest",
]);

// =====================================================
// TYPES
// =====================================================

export type PhysicalFinalProcessingStatus =
  | "completed"
  | "partial"
  | "failed";

export type PhysicalFinalQueueStatus =
  | "completed"
  | "retry_wait"
  | "failed";

export type PhysicalFinalRecommendation =
  | "ready_for_review"
  | "needs_more_evidence"
  | "needs_manual_review"
  | "conflicting_evidence"
  | "research_unavailable";

export interface FinalizePhysicalResearchInput {
  assignment: PhysicalPipelineInput;

  execution: PhysicalResearchExecutionResult;
}

export interface PhysicalResearchFinalizationResult {
  success: true;

  queueId: string;
  congregationId: string;
  verificationRunId: string;
  attemptId: string;

  executionOutcome: PhysicalExecutionOutcome;

  researchSuccessful: boolean;

  processingStatus: PhysicalFinalProcessingStatus;

  processingStage: "finished";

  queueStatus: PhysicalFinalQueueStatus;

  recommendation: PhysicalFinalRecommendation;

  sourcesDiscovered: number;
  sourcesResearched: number;
  sourcesFailed: number;

  findingsGenerated: number;
  evidenceRecordsGenerated: number;

  supportedFields: string[];
  unresolvedFields: string[];
  conflictingFields: string[];

  warnings: string[];

  retryRecommended: boolean;
  retryScheduled: boolean;

  durationMs: number;
  completedAt: string;

  requiresHumanReview: true;
  canAutoApply: false;
  canAutoPublish: false;
  publicationModified: false;
}

export interface PhysicalResearchWorkerResult {
  execution: PhysicalResearchExecutionResult;

  finalization: PhysicalResearchFinalizationResult;

  requiresHumanReview: true;
  canAutoApply: false;
  canAutoPublish: false;
  publicationModified: false;
}

interface FinalizationPayload {
  outcome: PhysicalExecutionOutcome;

  retryRecommended: boolean;

  unresolvedFields: string[];

  warnings: string[];

  inputTokens: number | null;

  outputTokens: number | null;
}

interface ExpectedFinalizationIdentity {
  queueId: string;

  congregationId: string;

  verificationRunId: string;

  attemptId: string;

  executionOutcome: PhysicalExecutionOutcome;
}

// =====================================================
// GENERAL VALIDATION HELPERS
// =====================================================

function asRecord(
  value: unknown
): Record<string, unknown> | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as Record<string, unknown>;
}

function sameId(
  first: unknown,
  second: unknown
): boolean {
  return (
    typeof first === "string" &&
    typeof second === "string" &&
    first.toLowerCase() === second.toLowerCase()
  );
}

function validCount(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function validTokenCount(
  value: unknown
): value is number | null {
  return value === null || validCount(value);
}

function validTimestamp(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  );
}

function validStringArray(
  value: unknown,
  maximumItems: number,
  maximumLength: number
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maximumItems &&
    value.every(
      (item) =>
        typeof item === "string" &&
        item.trim().length > 0 &&
        item.length <= maximumLength &&
        !item.includes("\u0000")
    )
  );
}

function validEvidenceFields(
  value: unknown
): value is string[] {
  return (
    validStringArray(
      value,
      FINALIZATION_LIMITS.maximumUnresolvedFields,
      80
    ) &&
    value.every(
      (field) =>
        VALID_EVIDENCE_FIELDS.has(field)
    )
  );
}

// =====================================================
// NORMALIZE EXECUTION WARNINGS
//
// Store controlled warning codes rather than
// arbitrary external content or provider errors.
// =====================================================

function normalizeExecutionWarnings(
  warnings: unknown
): string[] | null {
  if (
    !Array.isArray(warnings) ||
    warnings.length >
      FINALIZATION_LIMITS.maximumWarnings
  ) {
    return null;
  }

  const normalized: string[] = [];

  for (const item of warnings) {
    const warning = asRecord(item);

    if (!warning) {
      return null;
    }

    const code = warning.code;

    if (
      typeof code !== "string" ||
      !/^[A-Z][A-Z0-9_]{1,79}$/.test(code)
    ) {
      return null;
    }

    let value = code;

    if (warning.sourceId !== undefined) {
      if (
        typeof warning.sourceId !== "string" ||
        !isPhysicalUuid(warning.sourceId)
      ) {
        return null;
      }

      value +=
        `:source=${warning.sourceId.toLowerCase()}`;
    }

    if (
      value.length >
      FINALIZATION_LIMITS.maximumWarningLength
    ) {
      return null;
    }

    normalized.push(value);
  }

  return [...new Set(normalized)];
}

// =====================================================
// VALIDATE EXECUTION PAYLOAD
// =====================================================

function validateExecutionPayload(
  execution: PhysicalResearchExecutionResult
): PhysicalStorageResult<FinalizationPayload> {
  if (
    !execution ||
    execution.requiresFinalization !== true ||
    execution.requiresHumanReview !== true ||
    execution.canAutoApply !== false ||
    execution.canAutoPublish !== false ||
    execution.publicationModified !== false
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Research execution does not satisfy finalization requirements."
    );
  }

  if (
    !isPhysicalUuid(execution.queueId) ||
    !isPhysicalUuid(execution.congregationId) ||
    !isPhysicalUuid(execution.verificationRunId) ||
    !isPhysicalUuid(execution.attemptId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research execution identifiers."
    );
  }

  if (!VALID_OUTCOMES.has(execution.outcome)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported research execution outcome."
    );
  }

  if (
    typeof execution.retryRecommended !== "boolean"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research retry recommendation."
    );
  }

  if (
    !validEvidenceFields(
      execution.unresolvedFields
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid unresolved research fields."
    );
  }

  if (
    !validTokenCount(execution.inputTokens) ||
    !validTokenCount(execution.outputTokens)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research token usage."
    );
  }

  const warnings =
    normalizeExecutionWarnings(
      execution.warnings
    );

  if (!warnings) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research execution warnings."
    );
  }

  return physicalStorageSuccess({
    outcome: execution.outcome,

    retryRecommended:
      execution.retryRecommended,

    unresolvedFields: [
      ...new Set(execution.unresolvedFields),
    ],

    warnings,

    inputTokens: execution.inputTokens,

    outputTokens: execution.outputTokens,
  });
}

// =====================================================
// VALIDATE DATABASE FINALIZATION RESPONSE
//
// Confirm that the response belongs to the
// expected queue, congregation, run and attempt.
// =====================================================

function validateFinalizationResponse(
  value: unknown,
  expected: ExpectedFinalizationIdentity
): PhysicalResearchFinalizationResult | null {
  const result = asRecord(value);

  if (
    !result ||
    result.success !== true ||
    !sameId(result.queueId, expected.queueId) ||
    !sameId(
      result.congregationId,
      expected.congregationId
    ) ||
    !sameId(
      result.verificationRunId,
      expected.verificationRunId
    ) ||
    !sameId(
      result.attemptId,
      expected.attemptId
    ) ||
    result.executionOutcome !==
      expected.executionOutcome ||
    result.requiresHumanReview !== true ||
    result.canAutoApply !== false ||
    result.canAutoPublish !== false ||
    result.publicationModified !== false
  ) {
    return null;
  }

  const queueResult =
    asRecord(result.queueResult);

  if (
    !queueResult ||
    queueResult.success !== true ||
    !sameId(
      queueResult.queueId,
      expected.queueId
    ) ||
    !sameId(
      queueResult.verificationRunId,
      expected.verificationRunId
    ) ||
    queueResult.requiresHumanReview !== true ||
    queueResult.canAutoPublish !== false ||
    queueResult.publicationModified !== false
  ) {
    return null;
  }

  const processingStatus =
    result.processingStatus;

  const queueStatus =
    queueResult.status;

  const recommendation =
    result.recommendation;

  if (
    typeof processingStatus !== "string" ||
    !VALID_PROCESSING_STATUSES.has(
      processingStatus
    ) ||
    typeof queueStatus !== "string" ||
    !VALID_QUEUE_STATUSES.has(queueStatus) ||
    typeof recommendation !== "string" ||
    !VALID_RECOMMENDATIONS.has(
      recommendation
    ) ||
    result.processingStage !== "finished"
  ) {
    return null;
  }

  const researchSuccessful =
    result.researchSuccessful;

  const retryRecommended =
    result.retryRecommended;

  if (
    typeof researchSuccessful !== "boolean" ||
    typeof retryRecommended !== "boolean"
  ) {
    return null;
  }

  // Successful research must close the queue.

  if (
    researchSuccessful &&
    (
      queueStatus !== "completed" ||
      processingStatus === "failed" ||
      retryRecommended
    )
  ) {
    return null;
  }

  // Failed research cannot be marked completed.

  if (
    !researchSuccessful &&
    (
      processingStatus !== "failed" ||
      queueStatus === "completed"
    )
  ) {
    return null;
  }

  if (
    queueStatus === "retry_wait" &&
    !retryRecommended
  ) {
    return null;
  }

  const sourcesDiscovered =
    result.sourcesDiscovered;

  const sourcesResearched =
    result.sourcesResearched;

  const sourcesFailed =
    result.sourcesFailed;

  const findingsGenerated =
    result.findingsGenerated;

  const evidenceRecordsGenerated =
    result.evidenceRecordsGenerated;

  const durationMs =
    result.durationMs;

  const completedAt =
    result.completedAt;

  if (
    !validCount(sourcesDiscovered) ||
    !validCount(sourcesResearched) ||
    !validCount(sourcesFailed) ||
    !validCount(findingsGenerated) ||
    !validCount(evidenceRecordsGenerated) ||
    !validCount(durationMs) ||
    !validTimestamp(completedAt)
  ) {
    return null;
  }

  if (
    sourcesResearched + sourcesFailed >
      sourcesDiscovered
  ) {
    return null;
  }

  if (
    researchSuccessful &&
    (
      sourcesResearched < 1 ||
      findingsGenerated < 1 ||
      evidenceRecordsGenerated < 1
    )
  ) {
    return null;
  }

  const supportedFields =
    result.supportedFields;

  const unresolvedFields =
    result.unresolvedFields;

  const conflictingFields =
    result.conflictingFields;

  const warnings =
    result.warnings;

  if (
    !validEvidenceFields(supportedFields) ||
    !validEvidenceFields(unresolvedFields) ||
    !validEvidenceFields(conflictingFields) ||
    !validStringArray(
      warnings,
      FINALIZATION_LIMITS.maximumWarnings,
      FINALIZATION_LIMITS.maximumWarningLength
    )
  ) {
    return null;
  }

  return {
    success: true,

    queueId: expected.queueId,

    congregationId:
      expected.congregationId,

    verificationRunId:
      expected.verificationRunId,

    attemptId:
      expected.attemptId,

    executionOutcome:
      expected.executionOutcome,

    researchSuccessful,

    processingStatus:
      processingStatus as PhysicalFinalProcessingStatus,

    processingStage: "finished",

    queueStatus:
      queueStatus as PhysicalFinalQueueStatus,

    recommendation:
      recommendation as PhysicalFinalRecommendation,

    sourcesDiscovered,

    sourcesResearched,

    sourcesFailed,

    findingsGenerated,

    evidenceRecordsGenerated,

    supportedFields,

    unresolvedFields,

    conflictingFields,

    warnings,

    retryRecommended,

    retryScheduled:
      queueStatus === "retry_wait",

    durationMs,

    completedAt,

    requiresHumanReview: true,

    canAutoApply: false,

    canAutoPublish: false,

    publicationModified: false,
  };
}

// =====================================================
// FINALIZE PHYSICAL RESEARCH EXECUTION
//
// Database independently validates the lease,
// reconciles counters and closes the assignment.
//
// Never update the queue and verification run
// through separate TypeScript operations.
// =====================================================

export async function finalizePhysicalResearchExecution(
  input: FinalizePhysicalResearchInput
): Promise<
  PhysicalStorageResult<
    PhysicalResearchFinalizationResult
  >
> {
  if (
    !input ||
    !input.assignment ||
    !isPhysicalUuid(
      input.assignment.queueId
    ) ||
    !isPhysicalUuid(
      input.assignment.leaseToken
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research finalization assignment."
    );
  }

  try {
    const payload =
      validateExecutionPayload(
        input.execution
      );

    if (!payload.success) {
      return payload;
    }

    // Confirm active worker assignment.

    const assignment =
      await validatePhysicalPipelineAssignment(
        input.assignment
      );

    if (!assignment.success) {
      return assignment;
    }

    const { queue, attempt } =
      assignment.data;

    if (!queue.verification_run_id) {
      return physicalStorageFailure(
        "CONFLICT",
        "Verification run is unavailable."
      );
    }

    // Prevent finalizing a different research run.

    if (
      !sameId(
        input.execution.queueId,
        queue.id
      ) ||
      !sameId(
        input.execution.congregationId,
        queue.congregation_id
      ) ||
      !sameId(
        input.execution.verificationRunId,
        queue.verification_run_id
      ) ||
      !sameId(
        input.execution.attemptId,
        attempt.id
      )
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Execution result does not belong to the active research assignment."
      );
    }

    // Renew lease before finalization.

    const heartbeat =
      await refreshPhysicalPipelineLease(
        input.assignment
      );

    if (!heartbeat.success) {
      return heartbeat;
    }

    const supabase =
      getPhysicalStorageClient();

    // Transactional database finalization.

    const { data, error } =
      await supabase.rpc(
        "finalize_physical_research_execution",
        {
          p_queue_id:
            input.assignment.queueId,

          p_lease_token:
            input.assignment.leaseToken,

          p_outcome:
            payload.data.outcome,

          p_retry_recommended:
            payload.data.retryRecommended,

          p_unresolved_fields:
            payload.data.unresolvedFields,

          p_warnings:
            payload.data.warnings,

          p_input_tokens:
            payload.data.inputTokens,

          p_output_tokens:
            payload.data.outputTokens,
        }
      );

    if (error) {
      return mapPhysicalStorageError(
        error,
        "finalizePhysicalResearchExecution"
      );
    }

    const result =
      validateFinalizationResponse(
        data,
        {
          queueId: queue.id,

          congregationId:
            queue.congregation_id,

          verificationRunId:
            queue.verification_run_id,

          attemptId:
            attempt.id,

          executionOutcome:
            payload.data.outcome,
        }
      );

    if (!result) {
      // A malformed response does not establish
      // whether the transaction committed.

      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Research finalization could not be confirmed. Inspect the queue and verification run before retrying."
      );
    }

    return physicalStorageSuccess(result);

  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "finalizePhysicalResearchExecution"
    );
  }
}

// =====================================================
// BUILD CONTROLLED FAILURE EXECUTION
//
// Used when the executor returns a storage failure
// instead of a structured research outcome.
//
// Database finalization reconciles existing findings,
// so a failed response cannot automatically discard
// successfully persisted research.
// =====================================================

function buildFailedExecution(
  identity: {
    queueId: string;

    congregationId: string;

    verificationRunId: string;

    attemptId: string;
  },

  startedAt: number,

  requestedFields: string[]
): PhysicalResearchExecutionResult {
  return {
    queueId: identity.queueId,

    congregationId:
      identity.congregationId,

    verificationRunId:
      identity.verificationRunId,

    attemptId:
      identity.attemptId,

    outcome: "execution_failed",

    lastStage: "preparing",

    sourcesAvailable: 0,

    sourcesAttempted: 0,

    sourcesRetrieved: 0,

    sourcesFailed: 0,

    sourcesSkipped: 0,

    findingsGenerated: 0,

    findingsSaved: 0,

    evidenceSaved: 0,

    duplicatesSkipped: 0,

    unresolvedFields: [
      ...new Set(
        requestedFields.filter(
          (field) =>
            VALID_EVIDENCE_FIELDS.has(field)
        )
      ),
    ],

    inputTokens: null,

    outputTokens: null,

    warnings: [
      {
        code: "EXECUTOR_RESPONSE_FAILED",

        message:
          "Research execution returned an unsuccessful response. Stored research must be reconciled.",
      },
    ],

    // Unknown failures require inspection rather
    // than automatically repeating paid requests.

    retryRecommended: false,

    startedAt:
      new Date(startedAt).toISOString(),

    finishedAt:
      new Date().toISOString(),

    durationMs:
      Date.now() - startedAt,

    requiresFinalization: true,

    requiresHumanReview: true,

    canAutoApply: false,

    canAutoPublish: false,

    publicationModified: false,
  };
}

// =====================================================
// PROCESS AN ASSIGNED PHYSICAL RESEARCH JOB
//
// Single entry point for an already claimed job.
//
// 1. Validate active assignment.
// 2. Execute authorized research.
// 3. Reconcile unsuccessful responses.
// 4. Finalize verification and queue records.
// 5. Return administrative review outcome.
//
// Does not claim new jobs or schedule background work.
// =====================================================

export async function processAssignedPhysicalResearchJob(
  assignment: PhysicalPipelineInput
): Promise<
  PhysicalStorageResult<
    PhysicalResearchWorkerResult
  >
> {
  const startedAt = Date.now();

  if (
    !assignment ||
    !isPhysicalUuid(assignment.queueId) ||
    !isPhysicalUuid(assignment.leaseToken)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid assigned physical research job."
    );
  }

  try {
    // =================================================
    // VALIDATE ASSIGNMENT
    // =================================================

    const initial =
      await validatePhysicalPipelineAssignment(
        assignment
      );

    if (!initial.success) {
      return initial;
    }

    const { queue, attempt } =
      initial.data;

    if (!queue.verification_run_id) {
      return physicalStorageFailure(
        "CONFLICT",
        "Assigned verification run is unavailable."
      );
    }

    const identity = {
      queueId: queue.id,

      congregationId:
        queue.congregation_id,

      verificationRunId:
        queue.verification_run_id,

      attemptId:
        attempt.id,
    };

    // =================================================
    // REFRESH WORKER LEASE
    // =================================================

    const heartbeat =
      await refreshPhysicalPipelineLease(
        assignment
      );

    if (!heartbeat.success) {
      return heartbeat;
    }

    // =================================================
    // EXECUTE RESEARCH
    // =================================================

    const executed =
      await executePhysicalResearch({
        assignment,
      });

    let execution:
      PhysicalResearchExecutionResult;

    if (executed.success) {
      execution = executed.data;
    } else {
      // Confirm that the original assignment
      // still belongs to this worker.

      const active =
        await validatePhysicalPipelineAssignment(
          assignment
        );

      if (!active.success) {
        return active;
      }

      if (
        !sameId(
          active.data.queue.id,
          identity.queueId
        ) ||
        !sameId(
          active.data.queue.congregation_id,
          identity.congregationId
        ) ||
        !sameId(
          active.data.queue.verification_run_id,
          identity.verificationRunId
        ) ||
        !sameId(
          active.data.attempt.id,
          identity.attemptId
        )
      ) {
        return physicalStorageFailure(
          "CONFLICT",
          "Research assignment changed during execution."
        );
      }

      execution =
        buildFailedExecution(
          identity,

          startedAt,

          queue.requested_fields ?? []
        );
    }

    // =================================================
    // FINALIZE RESEARCH
    // =================================================

    const finalized =
      await finalizePhysicalResearchExecution({
        assignment,

        execution,
      });

    if (!finalized.success) {
      // Do not execute research again here.
      // Finalization may have committed before
      // the response was interrupted.

      return finalized;
    }

    // =================================================
    // RETURN COMPLETE WORKER RESULT
    // =================================================

    return physicalStorageSuccess({
      execution,

      finalization:
        finalized.data,

      requiresHumanReview: true,

      canAutoApply: false,

      canAutoPublish: false,

      publicationModified: false,
    });

  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "processAssignedPhysicalResearchJob"
    );
  }
}

// =====================================================
// READ-ONLY FINALIZATION STATUS
//
// Allows internal inspection after an interrupted
// or uncertain finalization response.
//
// Does not restart research.
// Does not consume provider credits.
// =====================================================

export async function getPhysicalResearchFinalizationStatus(
  queueId: string,
  verificationRunId: string
): Promise<
  PhysicalStorageResult<{
    queueId: string;

    congregationId: string;

    verificationRunId: string;

    queueStatus: string;

    processingStatus: string;

    processingStage: string;

    reviewStatus: string;

    recommendation: string | null;

    findingsGenerated: number;

    evidenceRecordsGenerated: number;

    completedAt: string | null;

    queueCurrentlyReferencesRun: boolean;

    requiresHumanReview: true;

    canAutoPublish: false;
  }>
> {
  if (
    !isPhysicalUuid(queueId) ||
    !isPhysicalUuid(verificationRunId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finalization status identifiers."
    );
  }

  try {
    const supabase =
      getPhysicalStorageClient();

    const { data: queue, error: queueError } =
      await supabase
        .from("physical_research_queue")
        .select(`
          id,
          congregation_id,
          verification_run_id,
          status
        `)
        .eq("id", queueId)
        .maybeSingle();

    if (queueError) {
      return mapPhysicalStorageError(
        queueError,
        "getPhysicalResearchFinalizationStatus.queue"
      );
    }

    if (!queue) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Research queue record does not exist."
      );
    }

    // Confirm the requested verification run
    // belongs to an attempt for this queue.

    const {
      data: attempt,
      error: attemptError,
    } = await supabase
      .from("physical_research_attempts")
      .select("id")
      .eq("queue_id", queueId)
      .eq(
        "congregation_id",
        queue.congregation_id
      )
      .eq(
        "verification_run_id",
        verificationRunId
      )
      .maybeSingle();

    if (attemptError) {
      return mapPhysicalStorageError(
        attemptError,
        "getPhysicalResearchFinalizationStatus.attempt"
      );
    }

    if (!attempt) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Verification run is not associated with this queue."
      );
    }

    const { data: run, error: runError } =
      await supabase
        .from("physical_verification_runs")
        .select(`
          id,
          congregation_id,
          processing_status,
          processing_stage,
          review_status,
          recommendation,
          findings_generated,
          evidence_records_generated,
          completed_at
        `)
        .eq("id", verificationRunId)
        .eq(
          "congregation_id",
          queue.congregation_id
        )
        .maybeSingle();

    if (runError) {
      return mapPhysicalStorageError(
        runError,
        "getPhysicalResearchFinalizationStatus.run"
      );
    }

    if (!run) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Verification run does not exist."
      );
    }

    return physicalStorageSuccess({
      queueId: queue.id,

      congregationId:
        queue.congregation_id,

      verificationRunId:
        run.id,

      queueStatus:
        queue.status,

      processingStatus:
        run.processing_status,

      processingStage:
        run.processing_stage,

      reviewStatus:
        run.review_status,

      recommendation:
        run.recommendation,

      findingsGenerated:
        run.findings_generated,

      evidenceRecordsGenerated:
        run.evidence_records_generated,

      completedAt:
        run.completed_at,

      queueCurrentlyReferencesRun:
        sameId(
          queue.verification_run_id,
          run.id
        ),

      requiresHumanReview: true,

      canAutoPublish: false,
    });

  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalResearchFinalizationStatus"
    );
  }
}

// =====================================================
// FINALIZATION CONFIGURATION CHECK
//
// Configuration description only.
// Does not execute the database RPC.
// =====================================================

export function checkPhysicalResearchFinalization() {
  return {
    finalizationModuleAvailable: true,

    assignedJobExecutionIntegrated: true,

    transactionalFinalizationIntegrated: true,

    databaseCounterReconciliationIntegrated: true,

    tokenAccountingIntegrated: true,

    controlledWarningStorageIntegrated: true,

    uncertainFinalizationInspectionAvailable: true,

    automaticJobClaimingEnabled: false,

    automaticSchedulingEnabled: false,

    automaticSourceAuthorizationEnabled: false,

    automaticExecutionReplayEnabled: false,

    runtimeIntegrationTested: false,

    requiresHumanReview: true,

    canAutoApply: false,

    canAutoPublish: false,

    checkedAt: new Date().toISOString(),
  };
}
