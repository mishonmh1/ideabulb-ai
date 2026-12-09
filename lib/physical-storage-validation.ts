
import "server-only";

import {
  isPhysicalUuid,
  physicalStorageSuccess,
  physicalStorageFailure,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

// =====================================================
// IDEABULB.AI
// P6.7 - PHYSICAL STORAGE VALIDATION
//
// Shared validation for physical directory operations.
// No database writes.
// No external API requests.
// No automatic approval or publication.
// =====================================================

export const PHYSICAL_STORAGE_LIMITS = {
  maximumNameLength: 250,
  maximumDescriptionLength: 5000,
  maximumUrlLength: 2048,
  maximumPageSize: 100,
  maximumOffset: 10000,
  minimumRadiusMiles: 1,
  maximumRadiusMiles: 100,
  maximumRequestedFields: 27,
  maximumEvidenceQuoteLength: 1000,
  maximumClaimLength: 2000,
  maximumWarningCount: 50,
} as const;

// =====================================================
// TYPES
// =====================================================

export interface PhysicalPaginationInput {
  limit?: number;
  offset?: number;
}

export interface PhysicalValidatedPagination {
  limit: number;
  offset: number;
}

export interface PhysicalGeographicInput {
  latitude: number;
  longitude: number;
  radiusMiles?: number;
}

export interface PhysicalValidatedGeography {
  latitude: number;
  longitude: number;
  radiusMiles: number;
}

export type PhysicalValidationErrorCategory =
  | "invalid_input"
  | "not_found"
  | "permission_denied"
  | "conflict"
  | "rate_limited"
  | "temporarily_unavailable"
  | "database_error"
  | "unknown";

export interface PhysicalSafeError {
  category: PhysicalValidationErrorCategory;
  message: string;
  httpStatus: number;
  retryable: boolean;
  requiresInspection: boolean;
}

// =====================================================
// SUPPORTED EVIDENCE FIELDS
// =====================================================

export const PHYSICAL_VALID_EVIDENCE_FIELDS = [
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
] as const;

export type PhysicalValidatedEvidenceField =
  typeof PHYSICAL_VALID_EVIDENCE_FIELDS[number];

const evidenceFieldSet = new Set<string>(
  PHYSICAL_VALID_EVIDENCE_FIELDS
);

// =====================================================
// IDENTIFIER VALIDATION
// =====================================================

export function validatePhysicalStorageId(
  value: unknown
): PhysicalStorageResult<string> {
  if (
    typeof value !== "string" ||
    !isPhysicalUuid(value)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A valid physical directory identifier is required."
    );
  }

  return physicalStorageSuccess(
    value.toLowerCase()
  );
}

// =====================================================
// PAGINATION VALIDATION
// =====================================================

export function validatePhysicalPagination(
  input: PhysicalPaginationInput = {}
): PhysicalStorageResult<
  PhysicalValidatedPagination
> {
  const limit = input.limit ?? 25;
  const offset = input.offset ?? 0;

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit >
      PHYSICAL_STORAGE_LIMITS.maximumPageSize
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Page size must be between 1 and 100."
    );
  }

  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset >
      PHYSICAL_STORAGE_LIMITS.maximumOffset
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Pagination offset is outside the supported range."
    );
  }

  return physicalStorageSuccess({
    limit,
    offset,
  });
}

// =====================================================
// GEOGRAPHIC SEARCH VALIDATION
// =====================================================

export function validatePhysicalGeography(
  input: PhysicalGeographicInput
): PhysicalStorageResult<
  PhysicalValidatedGeography
> {
  if (!input) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Geographic search information is required."
    );
  }

  const {
    latitude,
    longitude,
  } = input;

  const radiusMiles =
    input.radiusMiles ?? 25;

  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid search latitude."
    );
  }

  if (
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid search longitude."
    );
  }

  if (
    typeof radiusMiles !== "number" ||
    !Number.isFinite(radiusMiles) ||
    radiusMiles <
      PHYSICAL_STORAGE_LIMITS.minimumRadiusMiles ||
    radiusMiles >
      PHYSICAL_STORAGE_LIMITS.maximumRadiusMiles
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Search radius must be between 1 and 100 miles."
    );
  }

  return physicalStorageSuccess({
    latitude,
    longitude,
    radiusMiles,
  });
}

// =====================================================
// TEXT VALIDATION
//
// Reject oversized values instead of silently
// truncating research evidence.
// =====================================================

export function validatePhysicalRequiredText(
  value: unknown,
  minimumLength: number,
  maximumLength: number
): PhysicalStorageResult<string> {
  if (
    !Number.isSafeInteger(minimumLength) ||
    !Number.isSafeInteger(maximumLength) ||
    minimumLength < 1 ||
    maximumLength < minimumLength
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid text validation configuration."
    );
  }

  if (
    typeof value !== "string" ||
    value.includes("\u0000")
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A valid text value is required."
    );
  }

  const normalized = value.trim();

  if (
    normalized.length < minimumLength ||
    normalized.length > maximumLength
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Text does not meet the permitted length requirements."
    );
  }

  return physicalStorageSuccess(normalized);
}

export function validatePhysicalOptionalText(
  value: unknown,
  maximumLength: number
): PhysicalStorageResult<string | null> {
  if (
    value === undefined ||
    value === null ||
    (
      typeof value === "string" &&
      value.trim() === ""
    )
  ) {
    return physicalStorageSuccess(null);
  }

  return validatePhysicalRequiredText(
    value,
    1,
    maximumLength
  );
}

// =====================================================
// WEBSITE URL VALIDATION
//
// Validates URLs for storage only.
//
// This does not authorize network retrieval.
// Secure website research must independently
// validate DNS, IP addresses and permissions.
// =====================================================

export function validatePhysicalStorageWebsite(
  value: unknown
): PhysicalStorageResult<string | null> {
  if (
    value === undefined ||
    value === null ||
    (
      typeof value === "string" &&
      value.trim() === ""
    )
  ) {
    return physicalStorageSuccess(null);
  }

  if (
    typeof value !== "string" ||
    value.length >
      PHYSICAL_STORAGE_LIMITS.maximumUrlLength ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid website URL."
    );
  }

  try {
    const url = new URL(value.trim());

    if (
      !["http:", "https:"].includes(
        url.protocol
      ) ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Website URLs must use HTTP or HTTPS without embedded credentials."
      );
    }

    url.hash = "";

    const normalized = url.toString();

    if (
      normalized.length >
      PHYSICAL_STORAGE_LIMITS.maximumUrlLength
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Normalized website URL exceeds the permitted length."
      );
    }

    return physicalStorageSuccess(
      normalized
    );

  } catch {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Website URL could not be validated."
    );
  }
}

// =====================================================
// EVIDENCE FIELD VALIDATION
// =====================================================

export function validatePhysicalRequestedFields(
  value: unknown,
  requireFields = false
): PhysicalStorageResult<
  PhysicalValidatedEvidenceField[]
> {
  if (
    !Array.isArray(value) ||
    value.length >
      PHYSICAL_STORAGE_LIMITS.maximumRequestedFields
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid requested research fields."
    );
  }

  const fields:
    PhysicalValidatedEvidenceField[] = [];

  for (const field of value) {
    if (
      typeof field !== "string" ||
      !evidenceFieldSet.has(field)
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "An unsupported research field was requested."
      );
    }

    fields.push(
      field as PhysicalValidatedEvidenceField
    );
  }

  const uniqueFields = [
    ...new Set(fields),
  ];

  if (
    requireFields &&
    uniqueFields.length === 0
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Targeted research requires at least one evidence field."
    );
  }

  return physicalStorageSuccess(
    uniqueFields
  );
}

// =====================================================
// EVIDENCE TARGET VALIDATION
// =====================================================

export interface PhysicalEvidenceTargetInput {
  targetScope:
    | "congregation"
    | "location"
    | "program"
    | "program_interest";

  fieldCode: string;

  locationId?: string | null;
  programId?: string | null;
  programInterestId?: string | null;
}

const FIELD_SCOPES: Record<
  PhysicalValidatedEvidenceField,
  PhysicalEvidenceTargetInput["targetScope"]
> = {
  congregation_identity: "congregation",
  official_website: "congregation",
  religion: "congregation",
  denomination: "congregation",
  denomination_family: "congregation",
  congregation_type: "congregation",
  affirmation_status: "congregation",
  affirmation_details: "congregation",
  congregation_activity: "congregation",
  congregation_interest: "congregation",

  location_identity: "location",
  physical_address: "location",
  geographic_coordinates: "location",
  location_activity: "location",
  service_schedule: "location",
  location_contact: "location",

  program_identity: "program",
  program_type: "program",
  program_activity: "program",
  program_delivery: "program",
  program_schedule: "program",
  program_location: "program",
  program_access: "program",
  program_participation: "program",
  program_audience: "program",
  program_accessibility: "program",

  program_interest: "program_interest",
};

export function validatePhysicalEvidenceTarget(
  input: PhysicalEvidenceTargetInput
): PhysicalStorageResult<{
  targetScope:
    PhysicalEvidenceTargetInput["targetScope"];

  fieldCode: PhysicalValidatedEvidenceField;

  locationId: string | null;
  programId: string | null;
  programInterestId: string | null;
}> {
  if (
    !input ||
    !evidenceFieldSet.has(input.fieldCode)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid evidence target field."
    );
  }

  const fieldCode =
    input.fieldCode as
      PhysicalValidatedEvidenceField;

  if (
    FIELD_SCOPES[fieldCode] !==
    input.targetScope
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Evidence field does not match its target scope."
    );
  }

  const locationId =
    input.locationId ?? null;

  const programId =
    input.programId ?? null;

  const programInterestId =
    input.programInterestId ?? null;

  for (const id of [
    locationId,
    programId,
    programInterestId,
  ]) {
    if (
      id !== null &&
      (
        typeof id !== "string" ||
        !isPhysicalUuid(id)
      )
    ) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Invalid evidence target identifier."
      );
    }
  }

  let validTarget = false;

  switch (input.targetScope) {
    case "congregation":
      validTarget =
        locationId === null &&
        programId === null &&
        programInterestId === null;
      break;

    case "location":
      validTarget =
        locationId !== null &&
        programId === null &&
        programInterestId === null;
      break;

    case "program":
      validTarget =
        locationId === null &&
        programId !== null &&
        programInterestId === null;
      break;

    case "program_interest":
      validTarget =
        locationId === null &&
        programId !== null &&
        programInterestId !== null;
      break;
  }

  if (!validTarget) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Evidence identifiers do not match the selected target."
    );
  }

  return physicalStorageSuccess({
    targetScope: input.targetScope,
    fieldCode,
    locationId,
    programId,
    programInterestId,
  });
}

// =====================================================
// SAFE ERROR CLASSIFICATION
//
// Never expose raw database messages, SQL,
// credentials, provider responses or stack traces.
// =====================================================

export function classifyPhysicalStorageError(
  error: unknown,
  operationType:
    | "read"
    | "write"
    | "research" = "read"
): PhysicalSafeError {
  const record =
    error &&
    typeof error === "object"
      ? error as Record<string, unknown>
      : {};

  const code =
    typeof record.code === "string"
      ? record.code
      : "";

  const status =
    typeof record.status === "number"
      ? record.status
      : null;

  const isRead =
    operationType === "read";

  switch (code) {
    case "INVALID_INPUT":
    case "22023":
    case "22P02":
    case "23502":
    case "23514":
      return {
        category: "invalid_input",
        message:
          "The supplied information is invalid.",
        httpStatus: 400,
        retryable: false,
        requiresInspection: false,
      };

    case "RECORD_NOT_FOUND":
      return {
        category: "not_found",
        message:
          "The requested directory record was not found.",
        httpStatus: 404,
        retryable: false,
        requiresInspection: false,
      };

    case "PERMISSION_DENIED":
    case "42501":
      return {
        category: "permission_denied",
        message:
          "This operation is not authorized.",
        httpStatus: 403,
        retryable: false,
        requiresInspection: false,
      };

    case "CONFLICT":
    case "23505":
    case "23503":
      return {
        category: "conflict",
        message:
          "The operation conflicts with an existing record or its current status.",
        httpStatus: 409,
        retryable: false,
        requiresInspection: !isRead,
      };

    case "40001":
    case "40P01":
    case "57014":
    case "08000":
    case "08003":
    case "08006":
    case "57P01":
      return {
        category:
          "temporarily_unavailable",
        message:
          "The directory service is temporarily unavailable.",
        httpStatus: 503,
        retryable: isRead,
        requiresInspection: !isRead,
      };
  }

  if (status === 429) {
    return {
      category: "rate_limited",
      message:
        "The request limit has been reached.",
      httpStatus: 429,
      retryable: isRead,
      requiresInspection: !isRead,
    };
  }

  if (
    status === 401 ||
    status === 403
  ) {
    return {
      category: "permission_denied",
      message:
        "This operation is not authorized.",
      httpStatus: 403,
      retryable: false,
      requiresInspection: false,
    };
  }

  return {
    category:
      code === "DATABASE_ERROR"
        ? "database_error"
        : "unknown",

    message:
      "The directory operation could not be confirmed.",

    httpStatus: 500,

    retryable: false,

    requiresInspection: !isRead,
  };
}

// =====================================================
// PUBLICATION SAFETY VALIDATION
//
// Necessary conditions only.
// This does not grant publication permission
// or replace evidence and database review rules.
// =====================================================

export interface PhysicalPublicationCandidate {
  verificationStatus: string;
  activityStatus: string;
  lastReviewedAt: string | null;
  hasUnresolvedConflicts: boolean;
  requiresHumanReview: boolean;
  humanReviewCompleted: boolean;
}

export function validatePhysicalPublicationCandidate(
  input: PhysicalPublicationCandidate
): PhysicalStorageResult<{
  basicRequirementsSatisfied: true;
  publicationAuthorized: false;
}> {
  if (
    !input ||
    input.verificationStatus !== "verified" ||
    input.activityStatus !== "active" ||
    input.requiresHumanReview !== true ||
    input.humanReviewCompleted !== true ||
    input.hasUnresolvedConflicts !== false ||
    typeof input.lastReviewedAt !== "string"
  ) {
    return physicalStorageFailure(
      "PERMISSION_DENIED",
      "The record does not satisfy basic publication requirements."
    );
  }

  const reviewedAt =
    Date.parse(input.lastReviewedAt);

  if (
    !Number.isFinite(reviewedAt) ||
    reviewedAt > Date.now()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A valid completed review date is required."
    );
  }

  return physicalStorageSuccess({
    basicRequirementsSatisfied: true,
    publicationAuthorized: false,
  });
}

// =====================================================
// LOCAL VALIDATION SELF-CHECK
//
// No database calls.
// No provider calls.
// No API credits consumed.
// =====================================================

export function checkPhysicalStorageValidation() {
  const checks = [
    {
      name: "Valid pagination accepted",
      passed:
        validatePhysicalPagination({
          limit: 25,
          offset: 0,
        }).success,
    },
    {
      name: "Oversized pagination rejected",
      passed:
        !validatePhysicalPagination({
          limit: 101,
        }).success,
    },
    {
      name: "Valid coordinates accepted",
      passed:
        validatePhysicalGeography({
          latitude: 29.4241,
          longitude: -98.4936,
          radiusMiles: 25,
        }).success,
    },
    {
      name: "Invalid latitude rejected",
      passed:
        !validatePhysicalGeography({
          latitude: 100,
          longitude: -98.4936,
        }).success,
    },
    {
      name: "Invalid radius rejected",
      passed:
        !validatePhysicalGeography({
          latitude: 29.4241,
          longitude: -98.4936,
          radiusMiles: 101,
        }).success,
    },
    {
      name: "Unsupported website protocol rejected",
      passed:
        !validatePhysicalStorageWebsite(
          "javascript:alert(1)"
        ).success,
    },
    {
      name: "Embedded URL credentials rejected",
      passed:
        !validatePhysicalStorageWebsite(
          "https://user:password@example.com"
        ).success,
    },
    {
      name: "Unsupported evidence field rejected",
      passed:
        !validatePhysicalRequestedFields([
          "unsupported_field",
        ]).success,
    },
    {
      name: "Mismatched evidence scope rejected",
      passed:
        !validatePhysicalEvidenceTarget({
          targetScope: "location",
          fieldCode: "affirmation_status",
        }).success,
    },
    {
      name: "Unverified publication rejected",
      passed:
        !validatePhysicalPublicationCandidate({
          verificationStatus: "pending",
          activityStatus: "unknown",
          lastReviewedAt: null,
          hasUnresolvedConflicts: true,
          requiresHumanReview: true,
          humanReviewCompleted: false,
        }).success,
    },
    {
      name: "Uncertain writes cannot automatically retry",
      passed:
        classifyPhysicalStorageError(
          { code: "08006" },
          "write"
        ).retryable === false,
    },
  ];

  return {
    success:
      checks.every(
        (check) => check.passed
      ),

    totalChecks: checks.length,

    passedChecks:
      checks.filter(
        (check) => check.passed
      ).length,

    failedChecks:
      checks.filter(
        (check) => !check.passed
      ).length,

    checks,

    databaseAccessUsed: false,

    externalProviderAccessUsed: false,

    publicationModified: false,

    checkedAt: new Date().toISOString(),
  };
}
