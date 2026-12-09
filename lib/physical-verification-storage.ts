
import "server-only";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  isPhysicalUuid,
  normalizePhysicalStorageText,
  normalizePhysicalStorageUrl,
  type PhysicalStorageResult,
  type PhysicalResearchScope,
  type PhysicalResearchTrigger,
} from "@/lib/physical-research-storage";

import {
  getPhysicalEvidenceField,
  type PhysicalEvidenceField,
  type PhysicalEvidenceTargetScope,
} from "@/lib/physical-evidence-storage";

// =====================================================
// IDEABULB.AI
// P6.4 - PHYSICAL VERIFICATION STORAGE
//
// Research runs, source retrieval, findings,
// evidence relationships and research history.
//
// No automatic approval or publication.
// =====================================================

// =====================================================
// VERIFICATION TYPES
// =====================================================

export type PhysicalRunStatus =
  | "pending"
  | "running"
  | "completed"
  | "partial"
  | "unavailable"
  | "failed"
  | "cancelled";

export type PhysicalRunStage =
  | "queued"
  | "discovering_sources"
  | "researching_websites"
  | "extracting_evidence"
  | "analyzing_evidence"
  | "validating_findings"
  | "saving_results"
  | "finished";

export type PhysicalRunReviewStatus =
  | "pending"
  | "in_review"
  | "approved"
  | "rejected"
  | "needs_more_evidence";

export type PhysicalRunRecommendation =
  | "ready_for_review"
  | "needs_more_evidence"
  | "needs_manual_review"
  | "conflicting_evidence"
  | "research_unavailable";

export type PhysicalFindingEvidenceStatus =
  | "supported"
  | "partially_supported"
  | "conflicting"
  | "unverified"
  | "insufficient";

export type PhysicalFindingConfidence =
  | "high"
  | "moderate"
  | "low"
  | "unknown";

export type PhysicalFindingOrigin =
  | "ai_assisted"
  | "rule_based"
  | "manual"
  | "import";

export type PhysicalFindingReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "needs_more_evidence";

export type PhysicalRetrievalStatus =
  | "pending"
  | "retrieved"
  | "partial"
  | "unavailable"
  | "restricted"
  | "failed"
  | "skipped";

export type PhysicalRetrievalMethod =
  | "website_fetch"
  | "directory_lookup"
  | "provider_lookup"
  | "web_search"
  | "manual"
  | "direct_confirmation"
  | "import";

export type PhysicalFindingEvidenceRelationship =
  | "supports"
  | "contradicts"
  | "context_only"
  | "insufficient";

// =====================================================
// DATABASE RECORDS
// =====================================================

export interface PhysicalVerificationRunRecord {
  id: string;
  congregation_id: string;
  research_scope: PhysicalResearchScope;
  trigger_type: PhysicalResearchTrigger;
  initiated_by: string | null;
  requested_fields: string[];
  research_reason: string;
  processing_status: PhysicalRunStatus;
  processing_stage: PhysicalRunStage;
  attempt_number: number;
  discovery_provider: string | null;
  analysis_provider: string | null;
  analysis_model: string | null;
  analysis_available: boolean;
  sources_discovered: number;
  sources_researched: number;
  sources_failed: number;
  findings_generated: number;
  evidence_records_generated: number;
  duration_ms: number | null;
  started_at: string | null;
  completed_at: string | null;
  recommendation: PhysicalRunRecommendation | null;
  supported_fields: string[];
  unresolved_fields: string[];
  conflicting_fields: string[];
  warnings: string[];
  failure_code: string | null;
  failure_message: string | null;
  review_status: PhysicalRunReviewStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  requires_human_review: true;
  can_auto_publish: false;
  created_at: string;
  updated_at: string;
}

export interface PhysicalVerificationRunSourceRecord {
  id: string;
  congregation_id: string;
  verification_run_id: string;
  source_id: string;
  retrieval_status: PhysicalRetrievalStatus;
  retrieval_method: PhysicalRetrievalMethod;
  requested_url: string | null;
  final_url: string | null;
  http_status: number | null;
  retrieved_at: string | null;
  duration_ms: number | null;
  content_type: string | null;
  content_length: number | null;
  content_fingerprint: string | null;
  extracted_summary: string | null;
  failure_code: string | null;
  failure_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhysicalVerificationFindingRecord {
  id: string;
  congregation_id: string;
  verification_run_id: string;
  target_scope: PhysicalEvidenceTargetScope;
  field_code: PhysicalEvidenceField;
  location_id: string | null;
  program_id: string | null;
  program_interest_id: string | null;
  current_value: string | null;
  proposed_value: string;
  evidence_status: PhysicalFindingEvidenceStatus;
  explanation: string;
  confidence_level: PhysicalFindingConfidence;
  finding_origin: PhysicalFindingOrigin;
  analysis_model: string | null;
  review_status: PhysicalFindingReviewStatus;
  approved_value: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  requires_human_review: true;
  can_auto_apply: false;
  created_at: string;
  updated_at: string;
}

export interface PhysicalFindingEvidenceLinkRecord {
  id: string;
  congregation_id: string;
  verification_run_id: string;
  finding_id: string;
  evidence_id: string;
  relationship_type: PhysicalFindingEvidenceRelationship;
  relationship_explanation: string | null;
  created_at: string;
}

// =====================================================
// STORAGE INPUTS
// =====================================================

export interface CreatePhysicalVerificationRunInput {
  congregationId: string;
  researchScope: PhysicalResearchScope;
  triggerType: PhysicalResearchTrigger;
  initiatedBy?: string | null;
  requestedFields?: PhysicalEvidenceField[];
  researchReason: string;
  attemptNumber?: number;
  discoveryProvider?: string | null;
  analysisProvider?: string | null;
  analysisModel?: string | null;
}

export interface SavePhysicalRunSourceInput {
  congregationId: string;
  verificationRunId: string;
  sourceId: string;
  retrievalStatus: PhysicalRetrievalStatus;
  retrievalMethod: PhysicalRetrievalMethod;
  requestedUrl?: string | null;
  finalUrl?: string | null;
  httpStatus?: number | null;
  retrievedAt?: string | null;
  durationMs?: number | null;
  contentType?: string | null;
  contentLength?: number | null;
  contentFingerprint?: string | null;
  extractedSummary?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
}

export interface CreatePhysicalFindingInput {
  congregationId: string;
  verificationRunId: string;
  targetScope: PhysicalEvidenceTargetScope;
  fieldCode: PhysicalEvidenceField;
  locationId?: string | null;
  programId?: string | null;
  programInterestId?: string | null;
  currentValue?: string | null;
  proposedValue: string;
  evidenceStatus: PhysicalFindingEvidenceStatus;
  explanation: string;
  confidenceLevel?: PhysicalFindingConfidence;
  findingOrigin?: PhysicalFindingOrigin;
  analysisModel?: string | null;
}

export interface LinkPhysicalFindingEvidenceInput {
  congregationId: string;
  verificationRunId: string;
  findingId: string;
  evidenceId: string;
  relationshipType: PhysicalFindingEvidenceRelationship;
  relationshipExplanation?: string | null;
}

export interface PhysicalVerificationRunDetails {
  run: PhysicalVerificationRunRecord;
  sources: PhysicalVerificationRunSourceRecord[];
  findings: PhysicalVerificationFindingRecord[];
  evidenceLinks: PhysicalFindingEvidenceLinkRecord[];
  requiresHumanReview: true;
  canAutoPublish: false;
}

// =====================================================
// VALIDATION CONSTANTS
// =====================================================

const RESEARCH_SCOPES = new Set<PhysicalResearchScope>([
  "full_profile",
  "identity",
  "denomination",
  "affirmation",
  "locations",
  "programs",
  "spiritual_interests",
  "activity",
  "scheduled_refresh",
  "targeted_fields",
]);

const STAGE_ORDER: PhysicalRunStage[] = [
  "queued",
  "discovering_sources",
  "researching_websites",
  "extracting_evidence",
  "analyzing_evidence",
  "validating_findings",
  "saving_results",
  "finished",
];

const RETRIEVAL_STATUSES =
  new Set<PhysicalRetrievalStatus>([
    "pending",
    "retrieved",
    "partial",
    "unavailable",
    "restricted",
    "failed",
    "skipped",
  ]);

const RETRIEVAL_METHODS =
  new Set<PhysicalRetrievalMethod>([
    "website_fetch",
    "directory_lookup",
    "provider_lookup",
    "web_search",
    "manual",
    "direct_confirmation",
    "import",
  ]);

const FINDING_STATUSES =
  new Set<PhysicalFindingEvidenceStatus>([
    "supported",
    "partially_supported",
    "conflicting",
    "unverified",
    "insufficient",
  ]);

const CONFIDENCE_LEVELS =
  new Set<PhysicalFindingConfidence>([
    "high",
    "moderate",
    "low",
    "unknown",
  ]);

const FINDING_ORIGINS =
  new Set<PhysicalFindingOrigin>([
    "ai_assisted",
    "rule_based",
    "manual",
    "import",
  ]);

const EVIDENCE_RELATIONSHIPS =
  new Set<PhysicalFindingEvidenceRelationship>([
    "supports",
    "contradicts",
    "context_only",
    "insufficient",
  ]);

// =====================================================
// VALIDATION HELPERS
// =====================================================

function optionalText(
  value: unknown,
  limit: number
): string | null {
  return normalizePhysicalStorageText(value, limit);
}

function invalidOptionalText(
  value: unknown,
  limit: number
): boolean {
  if (value == null) return false;

  if (
    typeof value === "string" &&
    value.trim() === ""
  ) {
    return false;
  }

  return optionalText(value, limit) === null;
}

function normalizeDate(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  const date = new Date(value);

  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

function validOptionalInteger(
  value: unknown,
  minimum = 0,
  maximum = Number.MAX_SAFE_INTEGER
): boolean {
  if (value == null) return true;

  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function validPagination(
  limit: number,
  offset: number
): boolean {
  return (
    Number.isInteger(limit) &&
    limit >= 1 &&
    limit <= 100 &&
    Number.isInteger(offset) &&
    offset >= 0 &&
    offset <= 10000
  );
}

function validFindingTarget(
  input: CreatePhysicalFindingInput
): boolean {
  const locationId = input.locationId ?? null;
  const programId = input.programId ?? null;
  const interestId = input.programInterestId ?? null;

  for (const id of [
    locationId,
    programId,
    interestId,
  ]) {
    if (id !== null && !isPhysicalUuid(id)) {
      return false;
    }
  }

  switch (input.targetScope) {
    case "congregation":
      return (
        locationId === null &&
        programId === null &&
        interestId === null
      );

    case "location":
      return (
        locationId !== null &&
        programId === null &&
        interestId === null
      );

    case "program":
      return (
        locationId === null &&
        programId !== null &&
        interestId === null
      );

    case "program_interest":
      return (
        locationId === null &&
        programId !== null &&
        interestId !== null
      );

    default:
      return false;
  }
}

// =====================================================
// GET VERIFICATION RUN
// =====================================================

export async function getPhysicalVerificationRun(
  runId: string
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord | null
  >
> {
  if (!isPhysicalUuid(runId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid verification run identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .select("*")
      .eq("id", runId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalVerificationRun"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalVerificationRun"
    );
  }
}

// =====================================================
// REQUIRE ACTIVE VERIFICATION RUN
// =====================================================

async function requireActivePhysicalRun(
  congregationId: string,
  runId: string
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !isPhysicalUuid(runId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation or run identifier."
    );
  }

  const result =
    await getPhysicalVerificationRun(runId);

  if (!result.success) return result;

  if (!result.data) {
    return physicalStorageFailure(
      "RECORD_NOT_FOUND",
      "Verification run does not exist."
    );
  }

  if (
    result.data.congregation_id.toLowerCase() !==
    congregationId.toLowerCase()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Verification run belongs to another congregation."
    );
  }

  if (
    result.data.processing_status !== "running" ||
    result.data.review_status !== "pending"
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Verification run is not accepting research results."
    );
  }

  return physicalStorageSuccess(result.data);
}

// =====================================================
// FIND ACTIVE VERIFICATION RUN
// =====================================================

export async function findActivePhysicalVerificationRun(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord | null
  >
> {
  if (!isPhysicalUuid(congregationId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .select("*")
      .eq("congregation_id", congregationId)
      .in("processing_status", [
        "pending",
        "running",
      ])
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "findActivePhysicalVerificationRun"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "findActivePhysicalVerificationRun"
    );
  }
}

// =====================================================
// CREATE PENDING VERIFICATION RUN
//
// Standalone administrative research only.
// Automated research must use the research queue.
// Calling endpoints must authenticate administrators.
// =====================================================

export async function createPhysicalVerificationRun(
  input: CreatePhysicalVerificationRunInput
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord
  >
> {
  if (
    !input ||
    !isPhysicalUuid(input.congregationId) ||
    !isPhysicalUuid(input.initiatedBy)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Valid congregation and administrator identifiers are required."
    );
  }

  if (!RESEARCH_SCOPES.has(input.researchScope)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research scope."
    );
  }

  if (
    input.triggerType !== "manual" &&
    input.triggerType !== "administrator_request"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Automated research must use the research queue."
    );
  }

  const reason = normalizePhysicalStorageText(
    input.researchReason,
    5000
  );

  if (!reason || reason.length < 10) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A valid research reason is required."
    );
  }

  const attemptNumber = input.attemptNumber ?? 1;

  if (
    !Number.isInteger(attemptNumber) ||
    attemptNumber < 1 ||
    attemptNumber > 20
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research attempt number."
    );
  }

  const requestedFields =
    input.requestedFields ?? [];

  if (
    !Array.isArray(requestedFields) ||
    requestedFields.length > 27 ||
    requestedFields.some(
      (field) =>
        typeof field !== "string" ||
        !field.trim()
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid requested research fields."
    );
  }

  const uniqueFields = [
    ...new Set(requestedFields),
  ].sort();

  if (
    input.researchScope === "targeted_fields" &&
    uniqueFields.length === 0
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Targeted research requires at least one field."
    );
  }

  if (
    invalidOptionalText(input.discoveryProvider, 150) ||
    invalidOptionalText(input.analysisProvider, 150) ||
    invalidOptionalText(input.analysisModel, 150)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research provider information."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .insert({
        congregation_id: input.congregationId,
        research_scope: input.researchScope,
        trigger_type: input.triggerType,
        initiated_by: input.initiatedBy,
        requested_fields: uniqueFields,
        research_reason: reason,
        processing_status: "pending",
        processing_stage: "queued",
        attempt_number: attemptNumber,

        discovery_provider:
          optionalText(input.discoveryProvider, 150),

        analysis_provider:
          optionalText(input.analysisProvider, 150),

        analysis_model:
          optionalText(input.analysisModel, 150),

        analysis_available: false,
        sources_discovered: 0,
        sources_researched: 0,
        sources_failed: 0,
        findings_generated: 0,
        evidence_records_generated: 0,
        supported_fields: [],
        unresolved_fields: [],
        conflicting_fields: [],
        warnings: [],
        review_status: "pending",
        requires_human_review: true,
        can_auto_publish: false,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "createPhysicalVerificationRun"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Verification run could not be created."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalVerificationRun"
    );
  }
}

// =====================================================
// START STANDALONE VERIFICATION RUN
// =====================================================

export async function startPhysicalVerificationRun(
  runId: string
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord
  >
> {
  if (!isPhysicalUuid(runId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid verification run identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .update({
        processing_status: "running",
        processing_stage: "discovering_sources",
        started_at: new Date().toISOString(),
      })
      .eq("id", runId)
      .eq("processing_status", "pending")
      .eq("review_status", "pending")
      .in("trigger_type", [
        "manual",
        "administrator_request",
      ])
      .select("*")
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "startPhysicalVerificationRun"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "CONFLICT",
        "Verification run could not be started."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "startPhysicalVerificationRun"
    );
  }
}

// =====================================================
// UPDATE RESEARCH PROCESSING STAGE
// =====================================================

export async function updatePhysicalVerificationStage(
  congregationId: string,
  runId: string,
  stage: PhysicalRunStage
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord
  >
> {
  const nextIndex = STAGE_ORDER.indexOf(stage);

  if (
    nextIndex <= 0 ||
    stage === "finished"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid active research stage."
    );
  }

  const active = await requireActivePhysicalRun(
    congregationId,
    runId
  );

  if (!active.success) return active;

  const currentIndex = STAGE_ORDER.indexOf(
    active.data.processing_stage
  );

  if (
    currentIndex < 0 ||
    nextIndex < currentIndex
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Research stage cannot move backward."
    );
  }

  if (nextIndex === currentIndex) {
    return active;
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .update({
        processing_stage: stage,
      })
      .eq("id", runId)
      .eq("congregation_id", congregationId)
      .eq("processing_status", "running")
      .eq("review_status", "pending")
      .eq("updated_at", active.data.updated_at)
      .select("*")
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "updatePhysicalVerificationStage"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "CONFLICT",
        "Verification run changed during the update.",
        true
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "updatePhysicalVerificationStage"
    );
  }
}

// =====================================================
// SAVE SOURCE RETRIEVAL RECORD
// =====================================================

export async function savePhysicalVerificationRunSource(
  input: SavePhysicalRunSourceInput
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunSourceRecord
  >
> {
  if (
    !input ||
    !isPhysicalUuid(input.sourceId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research source identifier."
    );
  }

  if (
    !RETRIEVAL_STATUSES.has(input.retrievalStatus) ||
    !RETRIEVAL_METHODS.has(input.retrievalMethod)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source retrieval classification."
    );
  }

  if (
    !validOptionalInteger(input.httpStatus, 100, 599) ||
    !validOptionalInteger(input.durationMs) ||
    !validOptionalInteger(input.contentLength)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source retrieval metadata."
    );
  }

  const requestedUrl =
    normalizePhysicalStorageUrl(input.requestedUrl);

  const finalUrl =
    normalizePhysicalStorageUrl(input.finalUrl);

  if (
    (input.requestedUrl != null && !requestedUrl) ||
    (input.finalUrl != null && !finalUrl)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source retrieval URL."
    );
  }

  const retrievedAt =
    input.retrievedAt == null
      ? null
      : normalizeDate(input.retrievedAt);

  if (
    input.retrievedAt != null &&
    !retrievedAt
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source retrieval date."
    );
  }

  if (
    retrievedAt &&
    new Date(retrievedAt).getTime() > Date.now()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Retrieval date cannot be in the future."
    );
  }

  if (
    (
      input.retrievalStatus === "retrieved" ||
      input.retrievalStatus === "partial"
    ) &&
    !retrievedAt
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Successful retrieval requires a timestamp."
    );
  }

  const fingerprint =
    input.contentFingerprint ?? null;

  if (
    fingerprint !== null &&
    (
      typeof fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/i.test(fingerprint)
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid SHA-256 fingerprint."
    );
  }

  if (
    invalidOptionalText(input.contentType, 250) ||
    invalidOptionalText(input.extractedSummary, 5000) ||
    invalidOptionalText(input.failureCode, 150) ||
    invalidOptionalText(input.failureMessage, 5000)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source retrieval details."
    );
  }

  const active = await requireActivePhysicalRun(
    input.congregationId,
    input.verificationRunId
  );

  if (!active.success) return active;

  try {
    const supabase = getPhysicalStorageClient();

    const {
      data: source,
      error: sourceError,
    } = await supabase
      .from("physical_sources")
      .select(
        "id,congregation_id,source_type,storage_permission,is_active,review_status"
      )
      .eq("id", input.sourceId)
      .eq("congregation_id", input.congregationId)
      .maybeSingle();

    if (sourceError) {
      return mapPhysicalStorageError(
        sourceError,
        "savePhysicalRunSource.source"
      );
    }

    if (
      !source ||
      !source.is_active ||
      source.review_status === "rejected"
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Research source is unavailable or ineligible."
      );
    }

    const contentAllowed =
      source.source_type !== "google_places" &&
      source.source_type !== "search_result" &&
      (
        source.storage_permission === "limited_excerpt" ||
        source.storage_permission === "authorized_content"
      );

    if (
      !contentAllowed &&
      input.extractedSummary
    ) {
      return physicalStorageFailure(
        "PERMISSION_DENIED",
        "Source does not permit extracted content storage."
      );
    }

    const { data, error } = await supabase
      .from("physical_verification_run_sources")
      .insert({
        congregation_id: input.congregationId,
        verification_run_id: input.verificationRunId,
        source_id: input.sourceId,
        retrieval_status: input.retrievalStatus,
        retrieval_method: input.retrievalMethod,
        requested_url: requestedUrl,
        final_url: finalUrl,
        http_status: input.httpStatus ?? null,
        retrieved_at: retrievedAt,
        duration_ms: input.durationMs ?? null,

        content_type:
          optionalText(input.contentType, 250),

        content_length:
          input.contentLength ?? null,

        content_fingerprint:
          contentAllowed
            ? fingerprint?.toLowerCase() ?? null
            : null,

        extracted_summary:
          contentAllowed
            ? optionalText(input.extractedSummary, 5000)
            : null,

        failure_code:
          optionalText(input.failureCode, 150),

        failure_message:
          input.failureCode || input.failureMessage
            ? "Source retrieval did not complete normally."
            : null,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "savePhysicalVerificationRunSource"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Source retrieval record could not be saved."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationRunSourceRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "savePhysicalVerificationRunSource"
    );
  }
}

// =====================================================
// CREATE PROPOSED VERIFICATION FINDING
// =====================================================

export async function createPhysicalVerificationFinding(
  input: CreatePhysicalFindingInput
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationFindingRecord
  >
> {
  if (!input || !validFindingTarget(input)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid verification finding target."
    );
  }

  if (!FINDING_STATUSES.has(input.evidenceStatus)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finding evidence status."
    );
  }

  const confidence =
    input.confidenceLevel ?? "unknown";

  const origin =
    input.findingOrigin ?? "ai_assisted";

  if (
    !CONFIDENCE_LEVELS.has(confidence) ||
    !FINDING_ORIGINS.has(origin)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finding confidence or origin."
    );
  }

  const proposedValue =
    normalizePhysicalStorageText(
      input.proposedValue,
      2000
    );

  const explanation =
    normalizePhysicalStorageText(
      input.explanation,
      5000
    );

  const analysisModel =
    optionalText(input.analysisModel, 150);

  if (
    !proposedValue ||
    !explanation ||
    explanation.length < 10
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A proposed value and explanation are required."
    );
  }

  if (
    origin === "ai_assisted" &&
    !analysisModel
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "AI-assisted findings require an analysis model."
    );
  }

  if (
    invalidOptionalText(input.currentValue, 2000) ||
    invalidOptionalText(input.analysisModel, 150)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finding metadata."
    );
  }

  const active = await requireActivePhysicalRun(
    input.congregationId,
    input.verificationRunId
  );

  if (!active.success) return active;

  const field = await getPhysicalEvidenceField(
    input.fieldCode
  );

  if (!field.success) return field;

  if (
    !field.data ||
    field.data.target_scope !== input.targetScope
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Finding field does not match the target scope."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_findings")
      .insert({
        congregation_id: input.congregationId,
        verification_run_id: input.verificationRunId,
        target_scope: input.targetScope,
        field_code: input.fieldCode,
        location_id: input.locationId ?? null,
        program_id: input.programId ?? null,
        program_interest_id:
          input.programInterestId ?? null,

        current_value:
          optionalText(input.currentValue, 2000),

        proposed_value: proposedValue,
        evidence_status: input.evidenceStatus,
        explanation,
        confidence_level: confidence,
        finding_origin: origin,
        analysis_model: analysisModel,
        review_status: "pending",
        approved_value: null,
        reviewed_by: null,
        reviewed_at: null,
        review_notes: null,
        requires_human_review: true,
        can_auto_apply: false,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "createPhysicalVerificationFinding"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Verification finding could not be created."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalVerificationFindingRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalVerificationFinding"
    );
  }
}

// =====================================================
// LINK EVIDENCE TO VERIFICATION FINDING
// =====================================================

export async function linkPhysicalFindingEvidence(
  input: LinkPhysicalFindingEvidenceInput
): Promise<
  PhysicalStorageResult<
    PhysicalFindingEvidenceLinkRecord
  >
> {
  if (
    !input ||
    !isPhysicalUuid(input.findingId) ||
    !isPhysicalUuid(input.evidenceId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finding or evidence identifier."
    );
  }

  if (
    !EVIDENCE_RELATIONSHIPS.has(
      input.relationshipType
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence relationship."
    );
  }

  if (
    invalidOptionalText(
      input.relationshipExplanation,
      3000
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence relationship explanation."
    );
  }

  const active = await requireActivePhysicalRun(
    input.congregationId,
    input.verificationRunId
  );

  if (!active.success) return active;

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_finding_evidence")
      .insert({
        congregation_id: input.congregationId,
        verification_run_id: input.verificationRunId,
        finding_id: input.findingId,
        evidence_id: input.evidenceId,
        relationship_type: input.relationshipType,

        relationship_explanation:
          optionalText(
            input.relationshipExplanation,
            3000
          ),
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "linkPhysicalFindingEvidence"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Finding evidence link could not be created."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalFindingEvidenceLinkRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "linkPhysicalFindingEvidence"
    );
  }
}

// =====================================================
// GET CONGREGATION VERIFICATION HISTORY
// =====================================================

export async function getPhysicalVerificationHistory(
  congregationId: string,
  limit = 50,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunRecord[]
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid verification history parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_runs")
      .select("*")
      .eq("congregation_id", congregationId)
      .order("created_at", {
        ascending: false,
      })
      .order("id", {
        ascending: true,
      })
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalVerificationHistory"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalVerificationRunRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalVerificationHistory"
    );
  }
}

// =====================================================
// GET VERIFICATION RUN SOURCES
// =====================================================

export async function getPhysicalVerificationRunSources(
  runId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunSourceRecord[]
  >
> {
  if (
    !isPhysicalUuid(runId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid run source parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_run_sources")
      .select("*")
      .eq("verification_run_id", runId)
      .order("created_at", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalVerificationRunSources"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalVerificationRunSourceRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalVerificationRunSources"
    );
  }
}

// =====================================================
// GET VERIFICATION FINDINGS
// =====================================================

export async function getPhysicalVerificationFindings(
  runId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationFindingRecord[]
  >
> {
  if (
    !isPhysicalUuid(runId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid verification finding parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_findings")
      .select("*")
      .eq("verification_run_id", runId)
      .order("field_code", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalVerificationFindings"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalVerificationFindingRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalVerificationFindings"
    );
  }
}

// =====================================================
// GET FINDING EVIDENCE LINKS
// =====================================================

export async function getPhysicalFindingEvidenceLinks(
  runId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalFindingEvidenceLinkRecord[]
  >
> {
  if (
    !isPhysicalUuid(runId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid finding evidence parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_verification_finding_evidence")
      .select("*")
      .eq("verification_run_id", runId)
      .order("created_at", {
        ascending: true,
      })
      .order("id", {
        ascending: true,
      })
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalFindingEvidenceLinks"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalFindingEvidenceLinkRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalFindingEvidenceLinks"
    );
  }
}

// =====================================================
// COLLECT PAGINATED RESEARCH RECORDS
// =====================================================

async function collectPhysicalRunRecords<T>(
  fetchPage: (
    limit: number,
    offset: number
  ) => Promise<PhysicalStorageResult<T[]>>
): Promise<PhysicalStorageResult<T[]>> {
  const records: T[] = [];
  const pageSize = 100;

  for (
    let offset = 0;
    offset <= 10000;
    offset += pageSize
  ) {
    const page = await fetchPage(
      pageSize,
      offset
    );

    if (!page.success) return page;

    records.push(...page.data);

    if (page.data.length < pageSize) {
      return physicalStorageSuccess(records);
    }
  }

  return physicalStorageFailure(
    "DATABASE_ERROR",
    "Verification details exceed the supported record limit."
  );
}

// =====================================================
// GET COMPLETE VERIFICATION RUN DETAILS
// =====================================================

export async function getPhysicalVerificationRunDetails(
  runId: string
): Promise<
  PhysicalStorageResult<
    PhysicalVerificationRunDetails | null
  >
> {
  const run = await getPhysicalVerificationRun(
    runId
  );

  if (!run.success) return run;

  if (!run.data) {
    return physicalStorageSuccess(null);
  }

  const [
    sources,
    findings,
    evidenceLinks,
  ] = await Promise.all([
    collectPhysicalRunRecords(
      (limit, offset) =>
        getPhysicalVerificationRunSources(
          runId,
          limit,
          offset
        )
    ),

    collectPhysicalRunRecords(
      (limit, offset) =>
        getPhysicalVerificationFindings(
          runId,
          limit,
          offset
        )
    ),

    collectPhysicalRunRecords(
      (limit, offset) =>
        getPhysicalFindingEvidenceLinks(
          runId,
          limit,
          offset
        )
    ),
  ]);

  if (!sources.success) return sources;

  if (!findings.success) return findings;

  if (!evidenceLinks.success) return evidenceLinks;

  return physicalStorageSuccess({
    run: run.data,
    sources: sources.data,
    findings: findings.data,
    evidenceLinks: evidenceLinks.data,
    requiresHumanReview: true,
    canAutoPublish: false,
  });
}
