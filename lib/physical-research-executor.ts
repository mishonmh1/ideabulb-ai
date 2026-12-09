
import "server-only";

import {
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

import {
  validatePhysicalPipelineAssignment,
  loadPhysicalResearchInventory,
  refreshPhysicalPipelineLease,
  type PhysicalPipelineInput,
} from "@/lib/physical-research-pipeline";

import {
  analyzePhysicalResearchDocuments,
  type PhysicalResearchDocument,
} from "@/lib/physical-research-providers";

import {
  researchSecurePhysicalWebsite,
} from "@/lib/physical-secure-website-research";

import {
  updatePhysicalVerificationStage,
  savePhysicalVerificationRunSource,
} from "@/lib/physical-verification-storage";

import {
  persistPhysicalResearchFindings,
  type PhysicalResearchPersistenceResult,
} from "@/lib/physical-research-persistence";

// =====================================================
// IDEABULB.AI
// P6.6.4A - PHYSICAL RESEARCH EXECUTOR
//
// Coordinates authorized website research,
// AI analysis and permanent research storage.
//
// No automatic approval.
// No automatic publication.
// =====================================================

// =====================================================
// CONFIGURATION
// =====================================================

const EXECUTION_LIMITS = {
  maximumSources: 5,
  maximumDocuments: 5,
  maximumDocumentCharacters: 12000,
  maximumTotalDocumentCharacters: 60000,
  maximumExecutionMs: 180000,
  minimumRemainingTimeForAnalysisMs: 55000,
  minimumRemainingTimeForWebsiteMs: 70000,
} as const;

// =====================================================
// TYPES
// =====================================================

export type PhysicalExecutionOutcome =
  | "research_saved"
  | "partial_research_saved"
  | "no_authorized_sources"
  | "no_readable_documents"
  | "no_supported_findings"
  | "execution_failed";

export type PhysicalExecutionStage =
  | "preparing"
  | "discovering_sources"
  | "researching_websites"
  | "extracting_evidence"
  | "analyzing_evidence"
  | "validating_findings"
  | "saving_results";

export interface PhysicalResearchExecutorInput {
  assignment: PhysicalPipelineInput;
}

export interface PhysicalExecutionWarning {
  code: string;
  message: string;
  sourceId?: string;
}

export interface PhysicalResearchExecutionResult {
  queueId: string;
  congregationId: string;
  verificationRunId: string;
  attemptId: string;

  outcome: PhysicalExecutionOutcome;

  lastStage: PhysicalExecutionStage;

  sourcesAvailable: number;
  sourcesAttempted: number;
  sourcesRetrieved: number;
  sourcesFailed: number;
  sourcesSkipped: number;

  findingsGenerated: number;
  findingsSaved: number;
  evidenceSaved: number;
  duplicatesSkipped: number;

  unresolvedFields: string[];

  inputTokens: number | null;
  outputTokens: number | null;

  warnings: PhysicalExecutionWarning[];

  retryRecommended: boolean;

  startedAt: string;
  finishedAt: string;
  durationMs: number;

  requiresFinalization: true;
  requiresHumanReview: true;
  canAutoApply: false;
  canAutoPublish: false;
  publicationModified: false;
}

// =====================================================
// SOURCE ELIGIBILITY
// =====================================================

interface ResearchSourceCandidate {
  id: string;
  source_type: string;
  source_url: string | null;
  canonical_url: string | null;
  authority_status: string;
  relationship_status: string;
  availability_status: string;
  storage_permission: string;
  review_status: string;
  is_active: boolean;
}

function isEligibleResearchSource(
  source: ResearchSourceCandidate
): boolean {
  if (
    source.is_active !== true ||
    source.review_status !== "approved" ||
    source.relationship_status !== "confirmed" ||
    source.storage_permission !== "authorized_content"
  ) {
    return false;
  }

  if (
    ![
      "official_congregation",
      "official_denomination",
    ].includes(source.authority_status)
  ) {
    return false;
  }

  if (
    [
      "google_places",
      "search_result",
    ].includes(source.source_type)
  ) {
    return false;
  }

  if (
    [
      "removed",
      "restricted",
      "unavailable",
    ].includes(source.availability_status)
  ) {
    return false;
  }

  const website =
    source.canonical_url ?? source.source_url;

  if (!website) return false;

  try {
    const url = new URL(website);

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// =====================================================
// RESEARCH SOURCE PRIORITIZATION
//
// Prioritize relevant official sources according
// to the assigned research scope.
// =====================================================

function getSourcePriority(
  source: ResearchSourceCandidate,
  researchScope: string
): number {
  const scopePriorities: Record<string, string[]> = {
    identity: [
      "official_website",
      "about_page",
      "contact_page",
      "campus_page",
    ],

    denomination: [
      "affiliation_statement",
      "denominational_directory",
      "belief_statement",
      "about_page",
      "official_website",
    ],

    affirmation: [
      "affirmation_statement",
      "inclusion_policy",
      "belief_statement",
      "about_page",
      "ministry_page",
      "official_website",
    ],

    activity: [
      "event_calendar",
      "worship_schedule",
      "program_page",
      "official_website",
    ],

    programs: [
      "program_page",
      "ministry_page",
      "event_calendar",
      "official_website",
    ],

    spiritual_interests: [
      "ministry_page",
      "program_page",
      "event_calendar",
      "about_page",
    ],

    locations: [
      "campus_page",
      "contact_page",
      "official_website",
    ],
  };

  const priorities =
    scopePriorities[researchScope] ?? [
      "official_website",
      "about_page",
      "belief_statement",
      "affiliation_statement",
      "affirmation_statement",
      "inclusion_policy",
      "ministry_page",
      "program_page",
    ];

  const position =
    priorities.indexOf(source.source_type);

  const relevance =
    position === -1
      ? 10
      : 100 - position * 10;

  const authority =
    source.authority_status ===
    "official_congregation"
      ? 20
      : 10;

  return relevance + authority;
}

// =====================================================
// SELECT AUTHORIZED RESEARCH SOURCES
// =====================================================

function selectResearchSources<
  T extends ResearchSourceCandidate
>(
  sources: T[],
  researchScope: string,
  maximumSources: number
): T[] {
  const seen = new Set<string>();

  return sources
    .filter(isEligibleResearchSource)
    .sort(
      (first, second) =>
        getSourcePriority(
          second,
          researchScope
        ) -
        getSourcePriority(
          first,
          researchScope
        )
    )
    .filter((source) => {
      const url =
        source.canonical_url ??
        source.source_url;

      if (!url || seen.has(url)) {
        return false;
      }

      seen.add(url);

      return true;
    })
    .slice(0, maximumSources);
}

// =====================================================
// SUPPORTED ANALYSIS SCOPE
// =====================================================

const SUPPORTED_FIELDS = new Set([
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

function supportsResearchScope(
  scope: string,
  requestedFields: string[]
): boolean {
  if (requestedFields.length > 0) {
    return requestedFields.every(
      (field) => SUPPORTED_FIELDS.has(field)
    );
  }

  return ![
    "locations",
    "programs",
    "targeted_fields",
  ].includes(scope);
}

// =====================================================
// EXECUTION TIME MANAGEMENT
// =====================================================

function remainingExecutionTime(
  startedAt: number
): number {
  return Math.max(
    0,
    EXECUTION_LIMITS.maximumExecutionMs -
      (Date.now() - startedAt)
  );
}

// =====================================================
// MAIN RESEARCH EXECUTOR
//
// Does not claim jobs.
// Requires an existing active assignment.
//
// Does not finalize the queue or verification run.
// Returns a structured execution outcome for the
// transactional finalization component.
// =====================================================

export async function executePhysicalResearch(
  input: PhysicalResearchExecutorInput
): Promise<
  PhysicalStorageResult<
    PhysicalResearchExecutionResult
  >
> {
  const startedAt = Date.now();

  if (!input || !input.assignment) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Research execution assignment is required."
    );
  }

  try {
    // =================================================
    // PREPARE RESEARCH INVENTORY
    // =================================================

    const inventory =
      await loadPhysicalResearchInventory(
        input.assignment
      );

    if (!inventory.success) {
      return inventory;
    }

    const context = inventory.data.context;

    let lastStage: PhysicalExecutionStage =
      "preparing";

    let sourcesAvailable = 0;
    let sourcesAttempted = 0;
    let sourcesRetrieved = 0;
    let sourcesFailed = 0;
    let sourcesSkipped = 0;

    let findingsGenerated = 0;

    let inputTokens: number | null = null;
    let outputTokens: number | null = null;

    let unresolvedFields: string[] = [];

    let persistence:
      | PhysicalResearchPersistenceResult
      | null = null;

    const warnings: PhysicalExecutionWarning[] = [];

    const documents: PhysicalResearchDocument[] = [];

    let totalDocumentCharacters = 0;

    // =================================================
    // BUILD STRUCTURED EXECUTION OUTCOME
    // =================================================

    function completeExecution(
      outcome: PhysicalExecutionOutcome,
      retryRecommended: boolean
    ): PhysicalStorageResult<
      PhysicalResearchExecutionResult
    > {
      return physicalStorageSuccess({
        queueId: context.queueId,

        congregationId:
          context.congregationId,

        verificationRunId:
          context.verificationRunId,

        attemptId:
          context.attemptId,

        outcome,

        lastStage,

        sourcesAvailable,

        sourcesAttempted,

        sourcesRetrieved,

        sourcesFailed,

        sourcesSkipped,

        findingsGenerated,

        findingsSaved:
          persistence?.findingsCreated ?? 0,

        evidenceSaved:
          persistence?.evidenceCreated ?? 0,

        duplicatesSkipped:
          persistence?.duplicatesSkipped ?? 0,

        unresolvedFields,

        inputTokens,

        outputTokens,

        warnings,

        retryRecommended,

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
      });
    }

    // =================================================
    // VALIDATE RESEARCH SCOPE
    // =================================================

    if (
      !supportsResearchScope(
        context.researchScope,
        context.requestedFields
      )
    ) {
      warnings.push({
        code: "UNSUPPORTED_RESEARCH_SCOPE",

        message:
          "This executor currently supports congregation-level findings only.",
      });

      return completeExecution(
        "execution_failed",
        false
      );
    }

    if (inventory.data.inventoryMayBeIncomplete) {
      warnings.push({
        code: "INVENTORY_LIMIT_REACHED",

        message:
          "Existing research inventory may contain additional records.",
      });
    }

    // =================================================
    // CONFIRM ACTIVE ASSIGNMENT
    // =================================================

    const initialAssignment =
      await validatePhysicalPipelineAssignment(
        input.assignment
      );

    if (!initialAssignment.success) {
      return initialAssignment;
    }

    // =================================================
    // SELECT AUTHORIZED SOURCES
    // =================================================

    lastStage = "discovering_sources";

    sourcesAvailable =
      inventory.data.existingSources.filter(
        isEligibleResearchSource
      ).length;

    const selectedSources =
      selectResearchSources(
        inventory.data.existingSources,
        context.researchScope,
        Math.min(
          EXECUTION_LIMITS.maximumSources,
          context.budgets.website.remaining
        )
      );

    if (sourcesAvailable === 0) {
      warnings.push({
        code: "NO_AUTHORIZED_SOURCES",

        message:
          "Official sources require administrative authorization before content research.",
      });

      return completeExecution(
        "no_authorized_sources",
        false
      );
    }

    if (selectedSources.length === 0) {
      warnings.push({
        code: "WEBSITE_BUDGET_EXHAUSTED",

        message:
          "No website research requests remain for this attempt.",
      });

      return completeExecution(
        "execution_failed",
        false
      );
    }

    if (context.budgets.openai.remaining < 1) {
      warnings.push({
        code: "ANALYSIS_BUDGET_EXHAUSTED",

        message:
          "No OpenAI analysis requests remain for this attempt.",
      });

      return completeExecution(
        "execution_failed",
        false
      );
    }

    // =================================================
    // ADVANCE TO WEBSITE RESEARCH
    // =================================================

    const websiteStage =
      await updatePhysicalVerificationStage(
        context.congregationId,
        context.verificationRunId,
        "researching_websites"
      );

    if (!websiteStage.success) {
      return websiteStage;
    }

    lastStage = "researching_websites";

    // =================================================
    // RETRIEVE AUTHORIZED WEBSITE DOCUMENTS
    // =================================================

    for (
      let index = 0;
      index < selectedSources.length;
      index++
    ) {
      const source = selectedSources[index];

      if (
        documents.length >=
        EXECUTION_LIMITS.maximumDocuments
      ) {
        sourcesSkipped +=
          selectedSources.length - index;

        break;
      }

      if (
        remainingExecutionTime(startedAt) <
        EXECUTION_LIMITS.minimumRemainingTimeForWebsiteMs
      ) {
        sourcesSkipped +=
          selectedSources.length - index;

        warnings.push({
          code: "EXECUTION_TIME_LIMIT",

          message:
            "Additional website research was skipped to preserve analysis time.",
        });

        break;
      }

      const current =
        await validatePhysicalPipelineAssignment(
          input.assignment
        );

      if (!current.success) {
        return current;
      }

      const attempt = current.data.attempt;

      if (
        attempt.website_requests >=
        attempt.website_request_limit
      ) {
        sourcesSkipped +=
          selectedSources.length - index;

        warnings.push({
          code: "WEBSITE_BUDGET_REACHED",

          message:
            "Website research request limit was reached.",
        });

        break;
      }

      sourcesAttempted++;

      const retrieved =
        await researchSecurePhysicalWebsite({
          assignment: input.assignment,

          sourceId: source.id,
        });

      // =================================================
      // HANDLE UNSUCCESSFUL WEBSITE RETRIEVAL
      // =================================================

      if (!retrieved.success) {
        sourcesFailed++;

        warnings.push({
          code: "WEBSITE_RETRIEVAL_FAILED",

          message:
            "An authorized website could not be retrieved.",

          sourceId: source.id,
        });

        const active =
          await validatePhysicalPipelineAssignment(
            input.assignment
          );

        if (!active.success) {
          return active;
        }

        const failedSource =
          await savePhysicalVerificationRunSource({
            congregationId:
              context.congregationId,

            verificationRunId:
              context.verificationRunId,

            sourceId: source.id,

            retrievalStatus: "failed",

            retrievalMethod: "website_fetch",

            requestedUrl:
              source.canonical_url ??
              source.source_url ??
              undefined,

            failureCode:
              "WEBSITE_RETRIEVAL_FAILED",

            failureMessage:
              "Authorized website retrieval was unsuccessful.",
          });

        if (!failedSource.success) {
          return failedSource;
        }

        continue;
      }

      // =================================================
      // REGISTER SUCCESSFULLY RETRIEVED SOURCE
      // =================================================

      const active =
        await validatePhysicalPipelineAssignment(
          input.assignment
        );

      if (!active.success) {
        return active;
      }

      const savedSource =
        await savePhysicalVerificationRunSource({
          congregationId:
            context.congregationId,

          verificationRunId:
            context.verificationRunId,

          sourceId: source.id,

          retrievalStatus: "retrieved",

          retrievalMethod: "website_fetch",

          requestedUrl:
            retrieved.data.requestedUrl,

          finalUrl:
            retrieved.data.finalUrl,

          httpStatus:
            retrieved.data.httpStatus,

          retrievedAt:
            retrieved.data.retrievedAt,

          durationMs:
            retrieved.data.durationMs,

          contentType:
            retrieved.data.contentType,

          contentLength:
            retrieved.data.contentLength,

          contentFingerprint:
            retrieved.data.contentFingerprint,
        });

      if (!savedSource.success) {
        return savedSource;
      }

      sourcesRetrieved++;

      const document =
        retrieved.data.document;

      if (
        document.content.length >
        EXECUTION_LIMITS.maximumDocumentCharacters
      ) {
        warnings.push({
          code: "DOCUMENT_SIZE_LIMIT",

          message:
            "Retrieved document exceeded the analysis size limit.",

          sourceId: source.id,
        });

        continue;
      }

      if (
        totalDocumentCharacters +
          document.content.length >
        EXECUTION_LIMITS.maximumTotalDocumentCharacters
      ) {
        warnings.push({
          code: "TOTAL_DOCUMENT_LIMIT",

          message:
            "Additional document content exceeded the analysis budget.",

          sourceId: source.id,
        });

        continue;
      }

      documents.push(document);

      totalDocumentCharacters +=
        document.content.length;
    }

    // =================================================
    // CONFIRM READABLE DOCUMENTS EXIST
    // =================================================

    if (documents.length === 0) {
      warnings.push({
        code: "NO_READABLE_DOCUMENTS",

        message:
          "No eligible website documents were available for analysis.",
      });

      return completeExecution(
        "no_readable_documents",
        sourcesFailed > 0
      );
    }

    // =================================================
    // ADVANCE TO EVIDENCE EXTRACTION
    // =================================================

    const extractionStage =
      await updatePhysicalVerificationStage(
        context.congregationId,
        context.verificationRunId,
        "extracting_evidence"
      );

    if (!extractionStage.success) {
      return extractionStage;
    }

    lastStage = "extracting_evidence";

    // =================================================
    // CONFIRM TIME AND LEASE FOR ANALYSIS
    // =================================================

    if (
      remainingExecutionTime(startedAt) <
      EXECUTION_LIMITS.minimumRemainingTimeForAnalysisMs
    ) {
      warnings.push({
        code: "INSUFFICIENT_ANALYSIS_TIME",

        message:
          "Research attempt did not have sufficient time remaining for analysis.",
      });

      return completeExecution(
        "execution_failed",
        true
      );
    }

    const heartbeat =
      await refreshPhysicalPipelineLease(
        input.assignment
      );

    if (!heartbeat.success) {
      return heartbeat;
    }

    // =================================================
    // ADVANCE TO AI ANALYSIS
    // =================================================

    const analysisStage =
      await updatePhysicalVerificationStage(
        context.congregationId,
        context.verificationRunId,
        "analyzing_evidence"
      );

    if (!analysisStage.success) {
      return analysisStage;
    }

    lastStage = "analyzing_evidence";

    // =================================================
    // ANALYZE RETRIEVED DOCUMENTS
    // =================================================

    const analysis =
      await analyzePhysicalResearchDocuments({
        assignment: input.assignment,

        documents,
      });

    if (!analysis.success) {
      warnings.push({
        code: "ANALYSIS_FAILED",

        message:
          "Research evidence could not be analyzed.",
      });

      return completeExecution(
        "execution_failed",
        true
      );
    }

    inputTokens =
      analysis.data.inputTokens;

    outputTokens =
      analysis.data.outputTokens;

    unresolvedFields =
      analysis.data.unresolvedFields;

    findingsGenerated =
      analysis.data.findings.length;

    // =================================================
    // VALIDATE PROPOSED FINDINGS
    // =================================================

    const validationStage =
      await updatePhysicalVerificationStage(
        context.congregationId,
        context.verificationRunId,
        "validating_findings"
      );

    if (!validationStage.success) {
      return validationStage;
    }

    lastStage = "validating_findings";

    // Align provider findings with the database
    // persistence requirement of 20 characters.

    const validFindings =
      analysis.data.findings.filter(
        (finding) =>
          finding.explanation.trim().length >= 20
      );

    if (
      validFindings.length <
      analysis.data.findings.length
    ) {
      warnings.push({
        code: "INSUFFICIENT_FINDING_EXPLANATION",

        message:
          "Some findings were excluded because their explanations did not meet storage requirements.",
      });
    }

    const retainedFields = new Set(
      validFindings.map(
        (finding) => finding.fieldCode
      )
    );

    unresolvedFields = [
      ...new Set([
        ...unresolvedFields,

        ...analysis.data.findings
          .filter(
            (finding) =>
              !retainedFields.has(
                finding.fieldCode
              )
          )
          .map(
            (finding) => finding.fieldCode
          ),
      ]),
    ];

    if (validFindings.length === 0) {
      warnings.push({
        code: "NO_SUPPORTED_FINDINGS",

        message:
          "Research did not produce sufficient evidence for proposed findings.",
      });

      return completeExecution(
        "no_supported_findings",
        false
      );
    }

    // =================================================
    // IDENTIFY COMPETING PROPOSED VALUES
    //
    // Preserve competing claims.
    // Do not automatically select a winning claim.
    // =================================================

    const proposedValues =
      new Map<string, Set<string>>();

    for (const finding of validFindings) {
      const values =
        proposedValues.get(
          finding.fieldCode
        ) ?? new Set<string>();

      values.add(
        finding.proposedValue
          .trim()
          .toLowerCase()
      );

      proposedValues.set(
        finding.fieldCode,
        values
      );
    }

    for (
      const [fieldCode, values]
      of proposedValues
    ) {
      if (values.size > 1) {
        warnings.push({
          code: "COMPETING_PROPOSED_VALUES",

          message:
            `Multiple proposed values require review for ${fieldCode}.`,
        });
      }
    }

    // =================================================
    // ADVANCE TO PERMANENT STORAGE
    // =================================================

    const savingStage =
      await updatePhysicalVerificationStage(
        context.congregationId,
        context.verificationRunId,
        "saving_results"
      );

    if (!savingStage.success) {
      return savingStage;
    }

    lastStage = "saving_results";

    // =================================================
    // SAVE RESEARCH FINDINGS ATOMICALLY
    // =================================================

    const saved =
      await persistPhysicalResearchFindings({
        assignment: input.assignment,

        analysis: {
          ...analysis.data,

          findings: validFindings,

          unresolvedFields,
        },
      });

    if (!saved.success) {
      // Do not assume that a failed response means
      // the database transaction did not commit.

      return saved;
    }

    persistence = saved.data;

    // =================================================
    // RETURN EXECUTION OUTCOME
    // =================================================

    const partialResearch =
      unresolvedFields.length > 0 ||
      sourcesFailed > 0 ||
      sourcesSkipped > 0 ||
      warnings.length > 0;

    return completeExecution(
      partialResearch
        ? "partial_research_saved"
        : "research_saved",

      false
    );

  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "executePhysicalResearch"
    );
  }
}

// =====================================================
// EXECUTOR CONFIGURATION CHECK
//
// Does not execute research.
// Does not claim jobs.
// Does not consume API credits.
// =====================================================

export function checkPhysicalResearchExecutor() {
  return {
    executorAvailable: true,

    authorizedWebsiteResearchIntegrated: true,

    sourceRetrievalRegistrationIntegrated: true,

    openaiAnalysisIntegrated: true,

    transactionalPersistenceIntegrated: true,

    braveDiscoveryIntegrated: false,

    automaticSourceAuthorizationEnabled: false,

    automaticQueueFinalizationIntegrated: false,

    congregationLevelAnalysisSupported: true,

    campusLevelAnalysisSupported: false,

    programLevelAnalysisSupported: false,

    maximumSources:
      EXECUTION_LIMITS.maximumSources,

    maximumDocuments:
      EXECUTION_LIMITS.maximumDocuments,

    maximumExecutionMs:
      EXECUTION_LIMITS.maximumExecutionMs,

    requiresHumanReview: true,

    canAutoApply: false,

    canAutoPublish: false,

    checkedAt: new Date().toISOString(),
  };
}
