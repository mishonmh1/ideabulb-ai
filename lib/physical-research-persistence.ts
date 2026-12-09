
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
  type PhysicalAnalysisResult,
  type PhysicalAnalysisFinding,
} from "@/lib/physical-research-providers";

// =====================================================
// IDEABULB.AI
// P6.6.3B - PHYSICAL RESEARCH PERSISTENCE
//
// Transactional research storage.
// Worker lease validation.
// Duplicate protection.
// Human review required.
//
// No automatic approval or publication.
// =====================================================

// =====================================================
// CONFIGURATION
// =====================================================

const PERSISTENCE_LIMITS = {
  maximumFindings: 50,
  maximumPayloadBytes: 500000,
  maximumModelLength: 150,
  maximumProposedValueLength: 2000,
  minimumQuoteLength: 20,
  maximumQuoteLength: 1000,
  minimumExplanationLength: 20,
  maximumExplanationLength: 5000,
} as const;

const CONGREGATION_FIELDS = new Set([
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
]);

const CONFIDENCE_LEVELS = new Set([
  "high",
  "moderate",
  "low",
]);

const AFFIRMATION_VALUES = new Set([
  "affirming",
  "non_affirming",
  "mixed",
]);

// =====================================================
// TYPES
// =====================================================

export interface PersistPhysicalResearchInput {
  assignment: PhysicalPipelineInput;
  analysis: PhysicalAnalysisResult;
}

export interface PhysicalResearchPersistenceResult {
  success: true;

  queueId: string;
  congregationId: string;
  verificationRunId: string;

  evidenceCreated: number;
  findingsCreated: number;
  evidenceLinksCreated: number;
  duplicatesSkipped: number;

  submittedFindings: number;
  unresolvedFields: string[];

  inputTokens: number | null;
  outputTokens: number | null;

  requiresHumanReview: true;
  canAutoApply: false;
  canAutoPublish: false;
  publicationModified: false;
}

export interface PhysicalResearchPersistenceSummary {
  verificationRunId: string;
  congregationId: string;

  processingStatus: string;
  processingStage: string;
  reviewStatus: string;

  analysisAvailable: boolean;
  analysisModel: string | null;

  totalFindings: number;
  totalEvidenceLinks: number;
  totalLinkedEvidence: number;

  pendingFindings: number;
  approvedFindings: number;
  rejectedFindings: number;
  additionalEvidenceFindings: number;

  requiresHumanReview: true;
  canAutoPublish: false;
}

// =====================================================
// GENERAL HELPERS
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

function normalizeText(
  value: unknown,
  minimumLength: number,
  maximumLength: number
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();

  if (
    text.length < minimumLength ||
    text.length > maximumLength ||
    text.includes("\u0000")
  ) {
    return null;
  }

  return text;
}

// =====================================================
// RESOLVE ASSIGNMENT FIELD SCOPE
// =====================================================

function resolveAllowedFields(
  researchScope: string,
  requestedFields: string[]
): Set<string> {
  if (requestedFields.length > 0) {
    return new Set(
      requestedFields.filter(
        (field) => CONGREGATION_FIELDS.has(field)
      )
    );
  }

  switch (researchScope) {
    case "identity":
      return new Set([
        "congregation_identity",
        "official_website",
      ]);

    case "denomination":
      return new Set([
        "religion",
        "denomination",
        "denomination_family",
      ]);

    case "affirmation":
      return new Set([
        "affirmation_status",
        "affirmation_details",
      ]);

    case "activity":
      return new Set([
        "congregation_activity",
      ]);

    case "spiritual_interests":
      return new Set([
        "congregation_interest",
      ]);

    case "locations":
    case "programs":
    case "targeted_fields":
      return new Set<string>();

    default:
      return new Set(CONGREGATION_FIELDS);
  }
}

// =====================================================
// VALIDATE INDIVIDUAL RESEARCH FINDING
//
// Reject invalid findings instead of silently
// truncating or changing research evidence.
// =====================================================

function validateFinding(
  input: unknown,
  allowedFields: Set<string>
): PhysicalAnalysisFinding | null {
  const finding = asRecord(input);

  if (!finding) return null;

  const sourceId = finding.sourceId;

  if (
    typeof sourceId !== "string" ||
    !isPhysicalUuid(sourceId)
  ) {
    return null;
  }

  const fieldCode = normalizeText(
    finding.fieldCode,
    1,
    80
  );

  if (
    !fieldCode ||
    !allowedFields.has(fieldCode)
  ) {
    return null;
  }

  const proposedValue = normalizeText(
    finding.proposedValue,
    1,
    PERSISTENCE_LIMITS.maximumProposedValueLength
  );

  const evidenceQuote = normalizeText(
    finding.evidenceQuote,
    PERSISTENCE_LIMITS.minimumQuoteLength,
    PERSISTENCE_LIMITS.maximumQuoteLength
  );

  const explanation = normalizeText(
    finding.explanation,
    PERSISTENCE_LIMITS.minimumExplanationLength,
    PERSISTENCE_LIMITS.maximumExplanationLength
  );

  const confidenceLevel =
    finding.confidenceLevel;

  if (
    !proposedValue ||
    !evidenceQuote ||
    !explanation ||
    typeof confidenceLevel !== "string" ||
    !CONFIDENCE_LEVELS.has(confidenceLevel)
  ) {
    return null;
  }

  if (
    fieldCode === "affirmation_status" &&
    !AFFIRMATION_VALUES.has(proposedValue)
  ) {
    return null;
  }

  return {
    sourceId: sourceId.toLowerCase(),

    fieldCode,

    proposedValue,

    evidenceQuote,

    explanation,

    confidenceLevel:
      confidenceLevel as
        | "high"
        | "moderate"
        | "low",
  };
}

// =====================================================
// VALIDATE COMPLETE ANALYSIS PAYLOAD
// =====================================================

function validateAnalysisPayload(
  analysis: PhysicalAnalysisResult,
  allowedFields: Set<string>
): PhysicalStorageResult<{
  model: string;
  findings: PhysicalAnalysisFinding[];
  unresolvedFields: string[];
  inputTokens: number | null;
  outputTokens: number | null;
}> {
  if (
    !analysis ||
    analysis.requiresHumanReview !== true ||
    analysis.canAutoApply !== false ||
    analysis.canAutoPublish !== false
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Research analysis must require human review."
    );
  }

  const model = normalizeText(
    analysis.model,
    1,
    PERSISTENCE_LIMITS.maximumModelLength
  );

  if (!model) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research analysis model."
    );
  }

  if (
    !Array.isArray(analysis.findings) ||
    analysis.findings.length >
      PERSISTENCE_LIMITS.maximumFindings
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research finding count."
    );
  }

  if (analysis.findings.length === 0) {
    return physicalStorageFailure(
      "CONFLICT",
      "No supported research proposals are available for persistence."
    );
  }

  if (
    !Array.isArray(analysis.unresolvedFields) ||
    analysis.unresolvedFields.length > 50
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid unresolved research fields."
    );
  }

  if (
    !validTokenCount(analysis.inputTokens) ||
    !validTokenCount(analysis.outputTokens)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research token usage."
    );
  }

  const findings: PhysicalAnalysisFinding[] = [];

  for (
    let index = 0;
    index < analysis.findings.length;
    index++
  ) {
    const finding = validateFinding(
      analysis.findings[index],
      allowedFields
    );

    if (!finding) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        `Research finding ${index + 1} failed persistence validation.`
      );
    }

    findings.push(finding);
  }

  const unresolvedFields: string[] = [];

  for (const field of analysis.unresolvedFields) {
    if (
      typeof field !== "string" ||
      !allowedFields.has(field)
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Unresolved field is outside the research assignment."
      );
    }

    unresolvedFields.push(field);
  }

  const payloadBytes = Buffer.byteLength(
    JSON.stringify(findings),
    "utf8"
  );

  if (
    payloadBytes >
    PERSISTENCE_LIMITS.maximumPayloadBytes
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Research persistence payload exceeds the supported size."
    );
  }

  return physicalStorageSuccess({
    model,

    findings,

    unresolvedFields: [
      ...new Set(unresolvedFields),
    ],

    inputTokens: analysis.inputTokens,

    outputTokens: analysis.outputTokens,
  });
}

// =====================================================
// VALIDATE DATABASE PERSISTENCE RESPONSE
// =====================================================

function validatePersistenceResponse(
  value: unknown,
  expected: {
    queueId: string;
    congregationId: string;
    verificationRunId: string;
    submittedFindings: number;
  }
) {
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
    result.requiresHumanReview !== true ||
    result.canAutoApply !== false ||
    result.canAutoPublish !== false ||
    result.publicationModified !== false
  ) {
    return null;
  }

  const evidenceCreated =
    result.evidenceCreated;

  const findingsCreated =
    result.findingsCreated;

  const evidenceLinksCreated =
    result.evidenceLinksCreated;

  const duplicatesSkipped =
    result.duplicatesSkipped;

  if (
    !validCount(evidenceCreated) ||
    !validCount(findingsCreated) ||
    !validCount(evidenceLinksCreated) ||
    !validCount(duplicatesSkipped)
  ) {
    return null;
  }

  if (
    evidenceCreated !== findingsCreated ||
    evidenceLinksCreated !== findingsCreated ||
    findingsCreated + duplicatesSkipped !==
      expected.submittedFindings
  ) {
    return null;
  }

  return {
    evidenceCreated,
    findingsCreated,
    evidenceLinksCreated,
    duplicatesSkipped,
  };
}

// =====================================================
// PERSIST PHYSICAL RESEARCH FINDINGS
//
// All database writes occur inside the
// transactional Supabase function.
//
// Never insert evidence and findings separately.
// =====================================================

export async function persistPhysicalResearchFindings(
  input: PersistPhysicalResearchInput
): Promise<
  PhysicalStorageResult<
    PhysicalResearchPersistenceResult
  >
> {
  if (
    !input ||
    !input.assignment ||
    !isPhysicalUuid(input.assignment.queueId) ||
    !isPhysicalUuid(input.assignment.leaseToken)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research persistence assignment."
    );
  }

  try {
    // Confirm the active research assignment.

    const assignment =
      await validatePhysicalPipelineAssignment(
        input.assignment
      );

    if (!assignment.success) {
      return assignment;
    }

    const { queue, attempt } = assignment.data;

    if (!queue.verification_run_id) {
      return physicalStorageFailure(
        "CONFLICT",
        "Verification run is unavailable."
      );
    }

    if (attempt.openai_requests < 1) {
      return physicalStorageFailure(
        "CONFLICT",
        "No authorized OpenAI request was recorded."
      );
    }

    // Validate the research scope.

    const allowedFields =
      resolveAllowedFields(
        queue.research_scope,
        queue.requested_fields ?? []
      );

    if (allowedFields.size === 0) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Research assignment requires an unsupported evidence target."
      );
    }

    // Validate the complete analysis result.

    const analysis =
      validateAnalysisPayload(
        input.analysis,
        allowedFields
      );

    if (!analysis.success) {
      return analysis;
    }

    // Renew the lease before database persistence.

    const heartbeat =
      await refreshPhysicalPipelineLease(
        input.assignment
      );

    if (!heartbeat.success) {
      return heartbeat;
    }

    // Database function independently revalidates
    // the assignment and locks the necessary rows.

    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase.rpc(
      "persist_physical_research_findings",
      {
        p_queue_id: input.assignment.queueId,

        p_lease_token:
          input.assignment.leaseToken,

        p_analysis_model:
          analysis.data.model,

        p_findings:
          analysis.data.findings,
      }
    );

    if (error) {
      return mapPhysicalStorageError(
        error,
        "persistPhysicalResearchFindings"
      );
    }

    // Confirm that the database response belongs
    // to the expected research assignment.

    const result =
      validatePersistenceResponse(
        data,
        {
          queueId: queue.id,

          congregationId:
            queue.congregation_id,

          verificationRunId:
            queue.verification_run_id,

          submittedFindings:
            analysis.data.findings.length,
        }
      );

    if (!result) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Persistence response could not be confirmed. Check the verification run before retrying."
      );
    }

    return physicalStorageSuccess({
      success: true,

      queueId: queue.id,

      congregationId:
        queue.congregation_id,

      verificationRunId:
        queue.verification_run_id,

      evidenceCreated:
        result.evidenceCreated,

      findingsCreated:
        result.findingsCreated,

      evidenceLinksCreated:
        result.evidenceLinksCreated,

      duplicatesSkipped:
        result.duplicatesSkipped,

      submittedFindings:
        analysis.data.findings.length,

      unresolvedFields:
        analysis.data.unresolvedFields,

      inputTokens:
        analysis.data.inputTokens,

      outputTokens:
        analysis.data.outputTokens,

      requiresHumanReview: true,

      canAutoApply: false,

      canAutoPublish: false,

      publicationModified: false,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "persistPhysicalResearchFindings"
    );
  }
}

// =====================================================
// GET RESEARCH PERSISTENCE SUMMARY
//
// Read-only inspection of stored research.
// Internal server-side use only.
// =====================================================

export async function getPhysicalResearchPersistenceSummary(
  congregationId: string,
  verificationRunId: string
): Promise<
  PhysicalStorageResult<
    PhysicalResearchPersistenceSummary
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !isPhysicalUuid(verificationRunId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research summary identifiers."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data: run, error: runError } =
      await supabase
        .from("physical_verification_runs")
        .select(`
          id,
          congregation_id,
          processing_status,
          processing_stage,
          review_status,
          analysis_available,
          analysis_model
        `)
        .eq("id", verificationRunId)
        .eq("congregation_id", congregationId)
        .maybeSingle();

    if (runError) {
      return mapPhysicalStorageError(
        runError,
        "getPhysicalResearchPersistenceSummary.run"
      );
    }

    if (!run) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Verification run does not exist."
      );
    }

    // Retrieve findings and their review status.

    const findings: Array<{
      id: string;
      review_status: string;
    }> = [];

    for (
      let offset = 0;
      offset <= 10000;
      offset += 100
    ) {
      const { data, error } = await supabase
        .from("physical_verification_findings")
        .select("id,review_status")
        .eq("congregation_id", congregationId)
        .eq(
          "verification_run_id",
          verificationRunId
        )
        .order("id")
        .range(offset, offset + 99);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "getPhysicalResearchPersistenceSummary.findings"
        );
      }

      const page = data ?? [];

      findings.push(...page);

      if (page.length < 100) {
        break;
      }

      if (offset === 10000) {
        return physicalStorageFailure(
          "DATABASE_ERROR",
          "Research finding count exceeds the summary limit."
        );
      }
    }

    // Retrieve evidence relationships.

    const evidenceIds = new Set<string>();

    let totalEvidenceLinks = 0;

    for (
      let offset = 0;
      offset <= 10000;
      offset += 100
    ) {
      const { data, error } = await supabase
        .from(
          "physical_verification_finding_evidence"
        )
        .select("id,evidence_id")
        .eq("congregation_id", congregationId)
        .eq(
          "verification_run_id",
          verificationRunId
        )
        .order("id")
        .range(offset, offset + 99);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "getPhysicalResearchPersistenceSummary.evidence"
        );
      }

      const page = data ?? [];

      totalEvidenceLinks += page.length;

      for (const link of page) {
        evidenceIds.add(link.evidence_id);
      }

      if (page.length < 100) {
        break;
      }

      if (offset === 10000) {
        return physicalStorageFailure(
          "DATABASE_ERROR",
          "Evidence relationship count exceeds the summary limit."
        );
      }
    }

    return physicalStorageSuccess({
      verificationRunId: run.id,

      congregationId:
        run.congregation_id,

      processingStatus:
        run.processing_status,

      processingStage:
        run.processing_stage,

      reviewStatus:
        run.review_status,

      analysisAvailable:
        run.analysis_available,

      analysisModel:
        run.analysis_model,

      totalFindings:
        findings.length,

      totalEvidenceLinks,

      totalLinkedEvidence:
        evidenceIds.size,

      pendingFindings:
        findings.filter(
          (finding) =>
            finding.review_status === "pending"
        ).length,

      approvedFindings:
        findings.filter(
          (finding) =>
            finding.review_status === "approved"
        ).length,

      rejectedFindings:
        findings.filter(
          (finding) =>
            finding.review_status === "rejected"
        ).length,

      additionalEvidenceFindings:
        findings.filter(
          (finding) =>
            finding.review_status ===
            "needs_more_evidence"
        ).length,

      requiresHumanReview: true,

      canAutoPublish: false,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalResearchPersistenceSummary"
    );
  }
}

// =====================================================
// PERSISTENCE STORAGE HEALTH CHECK
//
// Read-only.
// Does not create records.
// Does not claim research jobs.
// Does not consume provider requests.
// =====================================================

export async function checkPhysicalResearchPersistence(): Promise<
  PhysicalStorageResult<{
    databaseConnected: true;
    evidenceStorageAvailable: true;
    findingStorageAvailable: true;
    evidenceLinkStorageAvailable: true;
    verificationStorageAvailable: true;
    persistenceRpcRuntimeTested: false;
    requiresHumanReview: true;
    canAutoPublish: false;
    checkedAt: string;
  }>
> {
  try {
    const supabase = getPhysicalStorageClient();

    const [
      evidence,
      findings,
      links,
      runs,
    ] = await Promise.all([
      supabase
        .from("physical_evidence")
        .select("id")
        .limit(1),

      supabase
        .from("physical_verification_findings")
        .select("id")
        .limit(1),

      supabase
        .from(
          "physical_verification_finding_evidence"
        )
        .select("id")
        .limit(1),

      supabase
        .from("physical_verification_runs")
        .select("id")
        .limit(1),
    ]);

    if (evidence.error) {
      return mapPhysicalStorageError(
        evidence.error,
        "checkPhysicalResearchPersistence.evidence"
      );
    }

    if (findings.error) {
      return mapPhysicalStorageError(
        findings.error,
        "checkPhysicalResearchPersistence.findings"
      );
    }

    if (links.error) {
      return mapPhysicalStorageError(
        links.error,
        "checkPhysicalResearchPersistence.links"
      );
    }

    if (runs.error) {
      return mapPhysicalStorageError(
        runs.error,
        "checkPhysicalResearchPersistence.runs"
      );
    }

    return physicalStorageSuccess({
      databaseConnected: true,

      evidenceStorageAvailable: true,

      findingStorageAvailable: true,

      evidenceLinkStorageAvailable: true,

      verificationStorageAvailable: true,

      persistenceRpcRuntimeTested: false,

      requiresHumanReview: true,

      canAutoPublish: false,

      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "checkPhysicalResearchPersistence"
    );
  }
}
