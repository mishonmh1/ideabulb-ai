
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
  getPhysicalCongregationSources,
  getPhysicalCongregationEvidence,
} from "@/lib/physical-evidence-storage";

import {
  getPhysicalVerificationRun,
} from "@/lib/physical-verification-storage";

import {
  getPhysicalCongregationPrograms,
  getPhysicalInterestCategories,
  getPhysicalProgramTypes,
} from "@/lib/physical-program-storage";

// =====================================================
// IDEABULB.AI
// P6.6.1 - PHYSICAL RESEARCH PIPELINE FOUNDATION
//
// Server-side research coordination.
//
// No automatic approval.
// No automatic publication.
// No external provider requests in this foundation.
// =====================================================

// =====================================================
// PIPELINE TYPES
// =====================================================

export type PhysicalPipelineStage =
  | "discovering_sources"
  | "researching_websites"
  | "extracting_evidence"
  | "analyzing_evidence"
  | "validating_findings"
  | "saving_results";

export type PhysicalPipelineProvider =
  | "brave"
  | "website"
  | "openai";

export interface PhysicalPipelineInput {
  queueId: string;
  leaseToken: string;
}

export interface PhysicalPipelineQueueRecord {
  id: string;
  congregation_id: string;
  verification_run_id: string | null;
  research_scope: string;
  requested_fields: string[];
  status: string;
  attempt_count: number;
  maximum_attempts: number;
  worker_id: string | null;
  lease_token: string | null;
  lease_expires_at: string | null;
}

export interface PhysicalPipelineAttemptRecord {
  id: string;
  congregation_id: string;
  queue_id: string;
  verification_run_id: string;
  attempt_number: number;
  worker_id: string;
  lease_token: string;
  status: string;
  brave_request_limit: number;
  website_request_limit: number;
  openai_request_limit: number;
  brave_requests: number;
  website_requests: number;
  openai_requests: number;
}

export interface PhysicalPipelineCongregation {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  religion: string;
  denomination: string;
  denomination_family: string;
  affirmation_status: string;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
}

export interface PhysicalPipelineLocation {
  id: string;
  congregation_id: string;
  campus_name: string | null;
  address_line_1: string;
  city: string;
  state: string;
  postal_code: string | null;
  latitude: number;
  longitude: number;
  website: string | null;
  is_primary: boolean;
}

export interface PhysicalPipelineBudget {
  limit: number;
  used: number;
  remaining: number;
}

export interface PhysicalPipelineContext {
  queueId: string;
  congregationId: string;
  verificationRunId: string;
  attemptId: string;
  attemptNumber: number;
  workerId: string;
  leaseExpiresAt: string;
  researchScope: string;
  requestedFields: string[];

  congregation: PhysicalPipelineCongregation;
  locations: PhysicalPipelineLocation[];

  budgets: {
    brave: PhysicalPipelineBudget;
    website: PhysicalPipelineBudget;
    openai: PhysicalPipelineBudget;
  };

  requiresHumanReview: true;
  canAutoPublish: false;
}

// =====================================================
// VALIDATION HELPERS
// =====================================================

function sameId(
  first: string | null | undefined,
  second: string | null | undefined
): boolean {
  return (
    typeof first === "string" &&
    typeof second === "string" &&
    first.toLowerCase() === second.toLowerCase()
  );
}

function validPipelineInput(
  input: PhysicalPipelineInput
): boolean {
  return Boolean(
    input &&
    isPhysicalUuid(input.queueId) &&
    isPhysicalUuid(input.leaseToken)
  );
}

function validLeaseExpiration(
  expiresAt: string | null
): boolean {
  if (!expiresAt) return false;

  const expiration =
    new Date(expiresAt).getTime();

  return (
    Number.isFinite(expiration) &&
    expiration > Date.now()
  );
}

function createBudget(
  limit: number,
  used: number
): PhysicalPipelineBudget {
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
  };
}

// =====================================================
// VALIDATE ACTIVE RESEARCH ASSIGNMENT
// =====================================================

export async function validatePhysicalPipelineAssignment(
  input: PhysicalPipelineInput
): Promise<
  PhysicalStorageResult<{
    queue: PhysicalPipelineQueueRecord;
    attempt: PhysicalPipelineAttemptRecord;
  }>
> {
  if (!validPipelineInput(input)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research queue or lease identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    // Confirm research processing is enabled.

    const {
      data: settings,
      error: settingsError,
    } = await supabase
      .from("physical_research_settings")
      .select("processing_enabled")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError) {
      return mapPhysicalStorageError(
        settingsError,
        "validatePhysicalPipelineAssignment.settings"
      );
    }

    if (
      !settings ||
      settings.processing_enabled !== true
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Physical research processing is disabled."
      );
    }

    // Confirm queue assignment and worker lease.

    const {
      data: queueData,
      error: queueError,
    } = await supabase
      .from("physical_research_queue")
      .select(`
        id,
        congregation_id,
        verification_run_id,
        research_scope,
        requested_fields,
        status,
        attempt_count,
        maximum_attempts,
        worker_id,
        lease_token,
        lease_expires_at
      `)
      .eq("id", input.queueId)
      .eq("lease_token", input.leaseToken)
      .eq("status", "processing")
      .maybeSingle();

    if (queueError) {
      return mapPhysicalStorageError(
        queueError,
        "validatePhysicalPipelineAssignment.queue"
      );
    }

    if (!queueData) {
      return physicalStorageFailure(
        "CONFLICT",
        "Research assignment is no longer active."
      );
    }

    const queue =
      queueData as PhysicalPipelineQueueRecord;

    if (
      !queue.worker_id ||
      !queue.verification_run_id ||
      !sameId(
        queue.lease_token,
        input.leaseToken
      ) ||
      !validLeaseExpiration(
        queue.lease_expires_at
      ) ||
      queue.attempt_count < 1 ||
      queue.attempt_count > queue.maximum_attempts
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Research assignment has an invalid or expired lease."
      );
    }

    // Confirm the corresponding research attempt.

    const {
      data: attemptData,
      error: attemptError,
    } = await supabase
      .from("physical_research_attempts")
      .select("*")
      .eq("queue_id", queue.id)
      .eq(
        "congregation_id",
        queue.congregation_id
      )
      .eq(
        "verification_run_id",
        queue.verification_run_id
      )
      .eq(
        "attempt_number",
        queue.attempt_count
      )
      .eq("lease_token", input.leaseToken)
      .eq("status", "running")
      .maybeSingle();

    if (attemptError) {
      return mapPhysicalStorageError(
        attemptError,
        "validatePhysicalPipelineAssignment.attempt"
      );
    }

    if (!attemptData) {
      return physicalStorageFailure(
        "CONFLICT",
        "Active research attempt was not found."
      );
    }

    const attempt =
      attemptData as PhysicalPipelineAttemptRecord;

    if (
      attempt.worker_id !== queue.worker_id
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Research worker assignment does not match."
      );
    }

    // Confirm verification run is still accepting
    // research findings.

    const run =
      await getPhysicalVerificationRun(
        queue.verification_run_id
      );

    if (!run.success) return run;

    if (
      !run.data ||
      !sameId(
        run.data.congregation_id,
        queue.congregation_id
      ) ||
      run.data.processing_status !== "running" ||
      run.data.review_status !== "pending" ||
      run.data.attempt_number !==
        queue.attempt_count
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Verification run is not accepting research."
      );
    }

    if (
      !validLeaseExpiration(
        queue.lease_expires_at
      )
    ) {
      return physicalStorageFailure(
        "CONFLICT",
        "Research lease expired during validation."
      );
    }

    return physicalStorageSuccess({
      queue,
      attempt,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "validatePhysicalPipelineAssignment"
    );
  }
}

// =====================================================
// LOAD CONGREGATION RESEARCH PROFILE
// =====================================================

export async function loadPhysicalPipelineCongregation(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalPipelineCongregation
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
      .from("physical_congregations")
      .select(`
        id,
        name,
        slug,
        website,
        religion,
        denomination,
        denomination_family,
        affirmation_status,
        activity_status,
        verification_status,
        is_published
      `)
      .eq("id", congregationId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "loadPhysicalPipelineCongregation"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Research congregation does not exist."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalPipelineCongregation
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "loadPhysicalPipelineCongregation"
    );
  }
}

// =====================================================
// LOAD CONGREGATION CAMPUSES
// =====================================================

export async function loadPhysicalPipelineLocations(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalPipelineLocation[]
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

    const locations: PhysicalPipelineLocation[] = [];

    for (
      let offset = 0;
      offset <= 10000;
      offset += 100
    ) {
      const { data, error } = await supabase
        .from("physical_locations")
        .select(`
          id,
          congregation_id,
          campus_name,
          address_line_1,
          city,
          state,
          postal_code,
          latitude,
          longitude,
          website,
          is_primary
        `)
        .eq("congregation_id", congregationId)
        .order("is_primary", {
          ascending: false,
        })
        .order("id")
        .range(offset, offset + 99);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "loadPhysicalPipelineLocations"
        );
      }

      const page =
        (data ?? []) as PhysicalPipelineLocation[];

      locations.push(...page);

      if (page.length < 100) {
        return physicalStorageSuccess(locations);
      }
    }

    return physicalStorageFailure(
      "DATABASE_ERROR",
      "Congregation campus count exceeds the supported limit."
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "loadPhysicalPipelineLocations"
    );
  }
}

// =====================================================
// PREPARE RESEARCH PIPELINE CONTEXT
// =====================================================

export async function preparePhysicalResearchPipeline(
  input: PhysicalPipelineInput
): Promise<
  PhysicalStorageResult<PhysicalPipelineContext>
> {
  const assignment =
    await validatePhysicalPipelineAssignment(
      input
    );

  if (!assignment.success) return assignment;

  const congregationId =
    assignment.data.queue.congregation_id;

  const [
    congregation,
    locations,
  ] = await Promise.all([
    loadPhysicalPipelineCongregation(
      congregationId
    ),

    loadPhysicalPipelineLocations(
      congregationId
    ),
  ]);

  if (!congregation.success) return congregation;

  if (!locations.success) return locations;

  // Revalidate after loading research context.

  const current =
    await validatePhysicalPipelineAssignment(
      input
    );

  if (!current.success) return current;

  const { queue, attempt } = current.data;

  if (
    !sameId(
      queue.congregation_id,
      congregationId
    ) ||
    !sameId(
      attempt.id,
      assignment.data.attempt.id
    )
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Research assignment changed while loading context."
    );
  }

  if (
    !queue.verification_run_id ||
    !queue.worker_id ||
    !queue.lease_expires_at
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Research assignment is incomplete."
    );
  }

  return physicalStorageSuccess({
    queueId: queue.id,

    congregationId: queue.congregation_id,

    verificationRunId:
      queue.verification_run_id,

    attemptId: attempt.id,

    attemptNumber:
      attempt.attempt_number,

    workerId: queue.worker_id,

    leaseExpiresAt:
      queue.lease_expires_at,

    researchScope:
      queue.research_scope,

    requestedFields:
      queue.requested_fields ?? [],

    congregation:
      congregation.data,

    locations:
      locations.data,

    budgets: {
      brave: createBudget(
        attempt.brave_request_limit,
        attempt.brave_requests
      ),

      website: createBudget(
        attempt.website_request_limit,
        attempt.website_requests
      ),

      openai: createBudget(
        attempt.openai_request_limit,
        attempt.openai_requests
      ),
    },

    requiresHumanReview: true,

    canAutoPublish: false,
  });
}

// =====================================================
// LOAD EXISTING RESEARCH INVENTORY
//
// Internal records only.
// Existing evidence is not automatically trusted.
// =====================================================

export async function loadPhysicalResearchInventory(
  input: PhysicalPipelineInput
) {
  const context =
    await preparePhysicalResearchPipeline(
      input
    );

  if (!context.success) return context;

  const congregationId =
    context.data.congregationId;

  const [
    sources,
    evidence,
    programs,
    categories,
    programTypes,
  ] = await Promise.all([
    getPhysicalCongregationSources(
      congregationId,
      100,
      0
    ),

    getPhysicalCongregationEvidence(
      congregationId,
      100,
      0
    ),

    getPhysicalCongregationPrograms(
      congregationId,
      100,
      0
    ),

    getPhysicalInterestCategories(),

    getPhysicalProgramTypes(),
  ]);

  if (!sources.success) return sources;

  if (!evidence.success) return evidence;

  if (!programs.success) return programs;

  if (!categories.success) return categories;

  if (!programTypes.success) return programTypes;

  const current =
    await validatePhysicalPipelineAssignment(
      input
    );

  if (!current.success) return current;

  if (
    !sameId(
      current.data.attempt.id,
      context.data.attemptId
    )
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Research assignment changed while loading inventory."
    );
  }

  return physicalStorageSuccess({
    context: context.data,

    existingSources: sources.data,

    existingEvidence: evidence.data,

    existingPrograms: programs.data,

    interestCategories: categories.data,

    programTypes: programTypes.data,

    inventoryLimits: {
      sources: 100,
      evidence: 100,
      programs: 100,
    },

    inventoryMayBeIncomplete:
      sources.data.length === 100 ||
      evidence.data.length === 100 ||
      programs.data.length === 100,

    requiresHumanReview: true as const,

    canAutoPublish: false as const,
  });
}

// =====================================================
// REFRESH WORKER LEASE
//
// Database RPC remains responsible for enforcing
// lease ownership and expiration.
// =====================================================

export async function refreshPhysicalPipelineLease(
  input: PhysicalPipelineInput
): Promise<PhysicalStorageResult<boolean>> {
  if (!validPipelineInput(input)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research lease information."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase.rpc(
      "heartbeat_physical_research_job",
      {
        p_queue_id: input.queueId,

        p_lease_token: input.leaseToken,
      }
    );

    if (error) {
      return mapPhysicalStorageError(
        error,
        "refreshPhysicalPipelineLease"
      );
    }

    if (data !== true) {
      return physicalStorageFailure(
        "CONFLICT",
        "Research lease could not be renewed."
      );
    }

    return physicalStorageSuccess(true);
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "refreshPhysicalPipelineLease"
    );
  }
}

// =====================================================
// RESERVE EXTERNAL PROVIDER REQUEST
//
// Must be called immediately before each actual
// Brave, website, or OpenAI request.
//
// Database enforces request budgets.
// =====================================================

export async function reservePhysicalPipelineRequest(
  input: PhysicalPipelineInput,
  provider: PhysicalPipelineProvider
): Promise<
  PhysicalStorageResult<{
    allowed: true;
    provider: PhysicalPipelineProvider;
    used: number;
    limit: number;
    remaining: number;
  }>
> {
  if (
    !validPipelineInput(input) ||
    !["brave", "website", "openai"].includes(
      provider
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid provider reservation request."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase.rpc(
      "reserve_physical_research_request",
      {
        p_queue_id: input.queueId,

        p_lease_token: input.leaseToken,

        p_provider: provider,
      }
    );

    if (error) {
      return mapPhysicalStorageError(
        error,
        "reservePhysicalPipelineRequest"
      );
    }

    if (!data || data.allowed !== true) {
      return physicalStorageFailure(
        "CONFLICT",
        "Provider request was not authorized by the research queue."
      );
    }

    if (
      !Number.isSafeInteger(data.used) ||
      !Number.isSafeInteger(data.limit) ||
      !Number.isSafeInteger(data.remaining) ||
      data.used < 0 ||
      data.limit < 0 ||
      data.remaining < 0 ||
      data.used > data.limit ||
      data.remaining !== data.limit - data.used
    ) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Invalid provider reservation response."
      );
    }

    return physicalStorageSuccess({
      allowed: true,

      provider,

      used: data.used,

      limit: data.limit,

      remaining: data.remaining,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "reservePhysicalPipelineRequest"
    );
  }
}

// =====================================================
// PIPELINE HEALTH CHECK
//
// Read-only.
// Does not claim jobs.
// Does not reserve provider requests.
// Does not modify publication.
// =====================================================

export async function checkPhysicalResearchPipeline(): Promise<
  PhysicalStorageResult<{
    databaseConnected: true;
    queueAvailable: true;
    verificationAvailable: true;
    attemptStorageAvailable: true;
    processingEnabled: boolean;
    automaticDiscoveryEnabled: boolean;
    automaticRefreshEnabled: boolean;
    requiresHumanReview: true;
    canAutoPublish: false;
    checkedAt: string;
  }>
> {
  try {
    const supabase = getPhysicalStorageClient();

    const [
      settings,
      queue,
      attempts,
      runs,
    ] = await Promise.all([
      supabase
        .from("physical_research_settings")
        .select(`
          processing_enabled,
          automatic_discovery_enabled,
          automatic_refresh_enabled
        `)
        .eq("id", 1)
        .single(),

      supabase
        .from("physical_research_queue")
        .select("id")
        .limit(1),

      supabase
        .from("physical_research_attempts")
        .select("id")
        .limit(1),

      supabase
        .from("physical_verification_runs")
        .select("id")
        .limit(1),
    ]);

    if (settings.error) {
      return mapPhysicalStorageError(
        settings.error,
        "checkPhysicalResearchPipeline.settings"
      );
    }

    if (queue.error) {
      return mapPhysicalStorageError(
        queue.error,
        "checkPhysicalResearchPipeline.queue"
      );
    }

    if (attempts.error) {
      return mapPhysicalStorageError(
        attempts.error,
        "checkPhysicalResearchPipeline.attempts"
      );
    }

    if (runs.error) {
      return mapPhysicalStorageError(
        runs.error,
        "checkPhysicalResearchPipeline.runs"
      );
    }

    if (!settings.data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Research settings are unavailable."
      );
    }

    return physicalStorageSuccess({
      databaseConnected: true,

      queueAvailable: true,

      verificationAvailable: true,

      attemptStorageAvailable: true,

      processingEnabled:
        settings.data.processing_enabled,

      automaticDiscoveryEnabled:
        settings.data.automatic_discovery_enabled,

      automaticRefreshEnabled:
        settings.data.automatic_refresh_enabled,

      requiresHumanReview: true,

      canAutoPublish: false,

      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "checkPhysicalResearchPipeline"
    );
  }
}
