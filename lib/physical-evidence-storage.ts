import "server-only";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

// =====================================================
// IDEABULB.AI
// P6.3 - EVIDENCE STORAGE FOUNDATION
// =====================================================

export type PhysicalEvidenceTargetScope =
  | "congregation"
  | "location"
  | "program"
  | "program_interest";

export type PhysicalEvidenceField =
  | "congregation_identity"
  | "official_website"
  | "religion"
  | "denomination"
  | "denomination_family"
  | "congregation_type"
  | "affirmation_status"
  | "affirmation_details"
  | "congregation_activity"
  | "congregation_interest"
  | "location_identity"
  | "physical_address"
  | "geographic_coordinates"
  | "location_activity"
  | "service_schedule"
  | "location_contact"
  | "program_identity"
  | "program_type"
  | "program_activity"
  | "program_delivery"
  | "program_schedule"
  | "program_location"
  | "program_access"
  | "program_participation"
  | "program_audience"
  | "program_accessibility"
  | "program_interest";

export interface PhysicalEvidenceFieldRecord {
  code: PhysicalEvidenceField;
  label: string;
  target_scope: PhysicalEvidenceTargetScope;
  description: string;
  default_review_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// =====================================================
// GET EVIDENCE FIELD
// =====================================================

export async function getPhysicalEvidenceField(
  fieldCode: PhysicalEvidenceField
): Promise<
  PhysicalStorageResult<
    PhysicalEvidenceFieldRecord | null
  >
> {
  if (
    typeof fieldCode !== "string" ||
    !fieldCode.trim()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence field."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_evidence_fields")
      .select("*")
      .eq("code", fieldCode)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalEvidenceField"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalEvidenceFieldRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalEvidenceField"
    );
  }
}

// =====================================================
// LIST ACTIVE EVIDENCE FIELDS
// =====================================================

export async function getPhysicalEvidenceFields(): Promise<
  PhysicalStorageResult<
    PhysicalEvidenceFieldRecord[]
  >
> {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_evidence_fields")
      .select("*")
      .eq("is_active", true)
      .order("target_scope")
      .order("code");

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalEvidenceFields"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalEvidenceFieldRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalEvidenceFields"
    );
  }
}
// =====================================================
// SOURCE AND EVIDENCE STORAGE
// =====================================================

export type PhysicalSourceAuthority =
  | "official_congregation"
  | "official_denomination"
  | "recognized_external"
  | "third_party"
  | "discovery_only"
  | "unverified";

export type PhysicalEvidenceDirection =
  | "supports"
  | "contradicts"
  | "context_only"
  | "insufficient";

export type PhysicalEvidenceStatus =
  | "unverified"
  | "partially_supported"
  | "supported"
  | "conflicting"
  | "insufficient";

export interface PhysicalSourceRecord {
  id: string;
  congregation_id: string;
  source_type: string;
  source_url: string | null;
  canonical_url: string | null;
  source_title: string | null;
  authority_status: PhysicalSourceAuthority;
  relationship_status: string;
  availability_status: string;
  storage_permission: string;
  review_status: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PhysicalEvidenceRecord {
  id: string;
  congregation_id: string;
  source_id: string;
  target_scope: PhysicalEvidenceTargetScope;
  field_code: PhysicalEvidenceField;
  location_id: string | null;
  program_id: string | null;
  program_interest_id: string | null;
  claimed_value: string;
  evidence_quote: string | null;
  evidence_summary: string;
  evidence_direction: PhysicalEvidenceDirection;
  evidence_status: PhysicalEvidenceStatus;
  review_status: string;
  observed_at: string;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreatePhysicalSourceInput {
  congregationId: string;
  sourceType: string;
  sourceUrl?: string | null;
  sourceTitle?: string | null;
}

export interface CreatePhysicalEvidenceInput {
  congregationId: string;
  sourceId: string;
  targetScope: PhysicalEvidenceTargetScope;
  fieldCode: PhysicalEvidenceField;
  locationId?: string | null;
  programId?: string | null;
  programInterestId?: string | null;
  claimedValue: string;
  evidenceQuote?: string | null;
  evidenceSummary: string;
  evidenceDirection: PhysicalEvidenceDirection;
  evidenceStatus: PhysicalEvidenceStatus;
  evidenceLocator?: string | null;
  analysisModel?: string | null;
}

// =====================================================
// VALIDATION HELPERS
// =====================================================

function validEvidenceUuid(value: unknown): boolean {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function validEvidenceText(
  value: unknown,
  minimum: number,
  maximum: number
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= minimum &&
    value.trim().length <= maximum
  );
}

function canonicalPhysicalSourceUrl(
  value: string
): string | null {
  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    url.hash = "";

    const normalized = url.toString();

    return normalized.length <= 2048
      ? normalized
      : null;
  } catch {
    return null;
  }
}

// =====================================================
// GET SOURCE
// =====================================================

export async function getPhysicalSource(
  sourceId: string
): Promise<
  PhysicalStorageResult<PhysicalSourceRecord | null>
> {
  if (!validEvidenceUuid(sourceId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_sources")
      .select("*")
      .eq("id", sourceId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalSource"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalSourceRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalSource"
    );
  }
}

// =====================================================
// CREATE RESEARCH SOURCE
//
// New sources remain unverified and pending review.
// =====================================================

export async function createPhysicalSource(
  input: CreatePhysicalSourceInput
): Promise<
  PhysicalStorageResult<PhysicalSourceRecord>
> {
  if (
    !input ||
    !validEvidenceUuid(input.congregationId) ||
    !validEvidenceText(input.sourceType, 1, 80)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research source information."
    );
  }

  const sourceType = input.sourceType.trim();

  const canonicalUrl =
    input.sourceUrl == null
      ? null
      : canonicalPhysicalSourceUrl(input.sourceUrl);

  if (
    input.sourceUrl != null &&
    !canonicalUrl
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid research source URL."
    );
  }

  if (
    !canonicalUrl &&
    ![
      "direct_confirmation",
      "community_submission",
      "other",
    ].includes(sourceType)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "This source type requires a URL."
    );
  }

  if (
    input.sourceTitle != null &&
    !validEvidenceText(input.sourceTitle, 1, 500)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source title."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data: type, error: typeError } =
      await supabase
        .from("physical_source_types")
        .select("code")
        .eq("code", sourceType)
        .eq("is_active", true)
        .maybeSingle();

    if (typeError) {
      return mapPhysicalStorageError(
        typeError,
        "createPhysicalSource.type"
      );
    }

    if (!type) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Unsupported research source type."
      );
    }

    if (canonicalUrl) {
      const { data: existing, error } =
        await supabase
          .from("physical_sources")
          .select("*")
          .eq(
            "congregation_id",
            input.congregationId
          )
          .eq("canonical_url", canonicalUrl)
          .maybeSingle();

      if (error) {
        return mapPhysicalStorageError(
          error,
          "createPhysicalSource.lookup"
        );
      }

      if (existing) {
        if (
          !existing.is_active ||
          existing.review_status === "rejected" ||
          existing.source_type !== sourceType
        ) {
          return physicalStorageFailure(
            "CONFLICT",
            "Existing source requires administrative review."
          );
        }

        return physicalStorageSuccess(
          existing as PhysicalSourceRecord
        );
      }
    }

    const discoveryOnly = [
      "google_places",
      "search_result",
    ].includes(sourceType);

    const { data, error } = await supabase
      .from("physical_sources")
      .insert({
        congregation_id: input.congregationId,
        source_type: sourceType,
        source_url: canonicalUrl,
        canonical_url: canonicalUrl,

        source_title: discoveryOnly
          ? null
          : input.sourceTitle?.trim() ?? null,

        source_domain: canonicalUrl
          ? new URL(canonicalUrl).hostname
          : null,

        authority_status: discoveryOnly
          ? "discovery_only"
          : "unverified",

        relationship_status: "unverified",
        availability_status: "unknown",
        storage_permission: "reference_only",
        review_status: "pending",
        is_active: true,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "createPhysicalSource"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalSourceRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalSource"
    );
  }
}

// =====================================================
// CREATE PENDING EVIDENCE
//
// Evidence does not automatically verify a congregation.
// =====================================================

export async function createPhysicalEvidence(
  input: CreatePhysicalEvidenceInput
): Promise<
  PhysicalStorageResult<PhysicalEvidenceRecord>
> {
  if (
    !input ||
    !validEvidenceUuid(input.congregationId) ||
    !validEvidenceUuid(input.sourceId) ||
    !validEvidenceText(input.claimedValue, 1, 2000) ||
    !validEvidenceText(input.evidenceSummary, 20, 5000)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence information."
    );
  }

  const directions = [
    "supports",
    "contradicts",
    "context_only",
    "insufficient",
  ];

  const statuses = [
    "unverified",
    "partially_supported",
    "supported",
    "conflicting",
    "insufficient",
  ];

  if (
    !directions.includes(input.evidenceDirection) ||
    !statuses.includes(input.evidenceStatus)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence classification."
    );
  }

  if (
    (
      ["supported", "partially_supported"].includes(
        input.evidenceStatus
      ) &&
      input.evidenceDirection !== "supports"
    ) ||
    (
      input.evidenceStatus === "conflicting" &&
      input.evidenceDirection !== "contradicts"
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Evidence direction and status do not agree."
    );
  }

  const locationId = input.locationId ?? null;
  const programId = input.programId ?? null;
  const interestId = input.programInterestId ?? null;

  for (const id of [
    locationId,
    programId,
    interestId,
  ]) {
    if (id !== null && !validEvidenceUuid(id)) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Invalid evidence target identifier."
      );
    }
  }

  const validTarget =
    (
      input.targetScope === "congregation" &&
      !locationId &&
      !programId &&
      !interestId
    ) ||
    (
      input.targetScope === "location" &&
      !!locationId &&
      !programId &&
      !interestId
    ) ||
    (
      input.targetScope === "program" &&
      !locationId &&
      !!programId &&
      !interestId
    ) ||
    (
      input.targetScope === "program_interest" &&
      !locationId &&
      !!programId &&
      !!interestId
    );

  if (!validTarget) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Evidence target does not match its scope."
    );
  }

  if (
    input.evidenceQuote != null &&
    !validEvidenceText(input.evidenceQuote, 1, 1000)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence quotation."
    );
  }

  if (
    input.evidenceLocator != null &&
    !validEvidenceText(input.evidenceLocator, 1, 1000)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence locator."
    );
  }

  if (
    input.analysisModel != null &&
    !validEvidenceText(input.analysisModel, 1, 150)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid analysis model."
    );
  }

  try {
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
        "Evidence field does not match target scope."
      );
    }

    const source = await getPhysicalSource(
      input.sourceId
    );

    if (!source.success) return source;

    if (
      !source.data ||
      source.data.congregation_id.toLowerCase() !==
        input.congregationId.toLowerCase() ||
      !source.data.is_active ||
      source.data.review_status === "rejected"
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Source is unavailable or belongs to another congregation."
      );
    }

    if (
      ["google_places", "search_result"].includes(
        source.data.source_type
      ) ||
      source.data.authority_status === "discovery_only"
    ) {
      return physicalStorageFailure(
        "PERMISSION_DENIED",
        "Discovery results cannot be stored as verification evidence."
      );
    }

    if (
      ![
        "limited_excerpt",
        "authorized_content",
      ].includes(source.data.storage_permission)
    ) {
      return physicalStorageFailure(
        "PERMISSION_DENIED",
        "Source content storage has not been authorized."
      );
    }

    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_evidence")
      .insert({
        congregation_id: input.congregationId,
        source_id: input.sourceId,
        target_scope: input.targetScope,
        field_code: input.fieldCode,

        location_id: locationId,
        program_id: programId,
        program_interest_id: interestId,

        claimed_value: input.claimedValue.trim(),

        evidence_quote:
          input.evidenceQuote?.trim() ?? null,

        evidence_summary:
          input.evidenceSummary.trim(),

        evidence_locator:
          input.evidenceLocator?.trim() ?? null,

        evidence_direction:
          input.evidenceDirection,

        evidence_status:
          input.evidenceStatus,

        collection_method: "manual",

        analysis_method: input.analysisModel
          ? "ai_assisted"
          : "none",

        analysis_model:
          input.analysisModel?.trim() ?? null,

        observed_at: new Date().toISOString(),
        valid_until: null,
        review_status: "pending",
        is_active: true,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "createPhysicalEvidence"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalEvidenceRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalEvidence"
    );
  }
}

// =====================================================
// LIST CONGREGATION SOURCES
// =====================================================

export async function getPhysicalCongregationSources(
  congregationId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<PhysicalSourceRecord[]>
> {
  if (
    !validEvidenceUuid(congregationId) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 10000
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid source listing parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_sources")
      .select("*")
      .eq("congregation_id", congregationId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalCongregationSources"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalSourceRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCongregationSources"
    );
  }
}

// =====================================================
// LIST CONGREGATION EVIDENCE
// =====================================================

export async function getPhysicalCongregationEvidence(
  congregationId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<PhysicalEvidenceRecord[]>
> {
  if (
    !validEvidenceUuid(congregationId) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 10000
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence listing parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_evidence")
      .select("*")
      .eq("congregation_id", congregationId)
      .order("observed_at", { ascending: false })
      .order("id")
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalCongregationEvidence"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalEvidenceRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCongregationEvidence"
    );
  }
}