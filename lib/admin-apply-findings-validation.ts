
/* =====================================================
   IDEABULB — APPLY APPROVED FINDINGS VALIDATION
   ===================================================== */

import {
  isValidOrganizationId,
  isValidOrganizationTimestamp,
  validateOrganizationChangeReason,
} from "@/lib/admin-organization-validation";

/* =====================================================
   CONFIGURATION
   ===================================================== */

export const APPLY_FINDINGS_LIMITS = {
  reasonMinimum: 10,
  reasonMaximum: 5000,
  payloadBytes: 32768,
  maximumFindings: 50,
} as const;

export const APPLICABLE_FINDING_FIELDS = [
  "organization_identity",
  "official_website",
  "denomination",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "activity_status",
] as const;

export const DEFERRED_FINDING_FIELDS = [
  "participation_url",
  "platform_affiliation",
  "schedule",
] as const;

export const APPLY_FINDINGS_CHANGED_FIELDS = [
  "denomination",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "activity_status",
  "verification_status",
  "last_reviewed_at",
] as const;

/* =====================================================
   TYPES
   ===================================================== */

export type ApplicableFindingField =
  (typeof APPLICABLE_FINDING_FIELDS)[number];

export type DeferredFindingField =
  (typeof DEFERRED_FINDING_FIELDS)[number];

export type ApplyFindingsChangedField =
  (typeof APPLY_FINDINGS_CHANGED_FIELDS)[number];

export type ApplyFindingsRequest = {
  organizationId: string;
  verificationRunId: string;
  expectedUpdatedAt: string;
  changeReason: string;
};

export type ApplyFindingsIssue = {
  field: string;
  message: string;
};

export type ApplyFindingsValidationResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      errors: ApplyFindingsIssue[];
    };

export type ApplyFindingsResponse = {
  success: true;
  organizationId: string;
  organizationName: string;
  verificationRunId: string;
  historyId: string;
  action: "apply_approved_findings";
  appliedFindingIds: string[];
  appliedFindingCount: number;
  changedFields: ApplyFindingsChangedField[];
  previousVerificationStatus:
    | "pending"
    | "researched"
    | "verified"
    | "needs_review";
  verificationStatus: "verified";
  updatedAt: string;
  isPublished: false;
  publicationModified: false;
  programsModified: false;
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

export type ApplyFindingsEligibilityInput = {
  canApply: boolean;
  isPublished: boolean;
  organizationInactive: boolean;
  activeResearchInProgress: boolean;
  latestVerificationExists: boolean;
  latestVerificationApproved: boolean;
  researchWebsiteMatches: boolean;
  researchAnalysisAvailable: boolean;
  identityApproved: boolean;
  websiteApproved: boolean;
  allFindingsReviewed: boolean;
  noOutstandingEvidenceRequests: boolean;
  noConflictingApprovedValues: boolean;
  noApprovedInactiveFinding: boolean;
  humanReviewSafeguardsIntact: boolean;
  alreadyApplied: boolean;
};

export type ApplyFindingsEligibility = {
  eligible: boolean;
  blockers: string[];
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

/* =====================================================
   INTERNAL HELPERS
   ===================================================== */

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function failure(
  field: string,
  message: string
): ApplyFindingsValidationResult<never> {
  return {
    success: false,
    errors: [{ field, message }],
  };
}

function isChangedField(
  value: unknown
): value is ApplyFindingsChangedField {
  return (
    typeof value === "string" &&
    (
      APPLY_FINDINGS_CHANGED_FIELDS as readonly string[]
    ).includes(value)
  );
}

export function isApplicableFindingField(
  value: unknown
): value is ApplicableFindingField {
  return (
    typeof value === "string" &&
    (
      APPLICABLE_FINDING_FIELDS as readonly string[]
    ).includes(value)
  );
}

export function isDeferredFindingField(
  value: unknown
): value is DeferredFindingField {
  return (
    typeof value === "string" &&
    (
      DEFERRED_FINDING_FIELDS as readonly string[]
    ).includes(value)
  );
}

/* =====================================================
   REQUEST VALIDATION
   ===================================================== */

export function validateApplyFindingsRequest(
  input: unknown
): ApplyFindingsValidationResult<ApplyFindingsRequest> {
  if (!isPlainObject(input)) {
    return failure(
      "request",
      "Request must be a valid object."
    );
  }

  const allowedFields = [
    "organizationId",
    "verificationRunId",
    "expectedUpdatedAt",
    "changeReason",
  ];

  const errors: ApplyFindingsIssue[] = [];

  for (const key of Object.keys(input)) {
    if (!allowedFields.includes(key)) {
      errors.push({
        field: key,
        message: "Unexpected request field.",
      });
    }
  }

  try {
    const payloadBytes = new TextEncoder().encode(
      JSON.stringify(input)
    ).length;

    if (
      payloadBytes >
      APPLY_FINDINGS_LIMITS.payloadBytes
    ) {
      errors.push({
        field: "request",
        message: "Request exceeds the allowed size.",
      });
    }
  } catch {
    return failure(
      "request",
      "Request could not be processed."
    );
  }

  const organizationId =
    typeof input.organizationId === "string"
      ? input.organizationId.trim()
      : "";

  const verificationRunId =
    typeof input.verificationRunId === "string"
      ? input.verificationRunId.trim()
      : "";

  const expectedUpdatedAt =
    typeof input.expectedUpdatedAt === "string"
      ? input.expectedUpdatedAt.trim()
      : "";

  const changeReason =
    typeof input.changeReason === "string"
      ? input.changeReason.trim()
      : "";

  if (!isValidOrganizationId(organizationId)) {
    errors.push({
      field: "organizationId",
      message: "A valid organization ID is required.",
    });
  }

  if (!isValidOrganizationId(verificationRunId)) {
    errors.push({
      field: "verificationRunId",
      message: "A valid verification run ID is required.",
    });
  }

  if (
    !isValidOrganizationTimestamp(expectedUpdatedAt)
  ) {
    errors.push({
      field: "expectedUpdatedAt",
      message:
        "A valid organization update timestamp is required.",
    });
  }

  const reasonValidation =
    validateOrganizationChangeReason(changeReason);

  if (!reasonValidation.success) {
    errors.push({
      field: "changeReason",
      message:
        "Provide an administrative reason containing between 10 and 5000 characters.",
    });
  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  return {
    success: true,
    data: {
      organizationId,
      verificationRunId,
      expectedUpdatedAt,
      changeReason,
    },
  };
}

/* =====================================================
   APPLICATION ELIGIBILITY
   ===================================================== */

export function getApplyFindingsEligibility(
  input: ApplyFindingsEligibilityInput
): ApplyFindingsEligibility {
  const blockers: string[] = [];

  if (!input.canApply) {
    blockers.push(
      "You do not have permission to apply approved findings."
    );
  }

  if (input.isPublished) {
    blockers.push(
      "Published organizations require a separate unpublication workflow."
    );
  }

  if (input.organizationInactive) {
    blockers.push(
      "Inactive organizations require a separate reactivation workflow."
    );
  }

  if (input.activeResearchInProgress) {
    blockers.push(
      "Organization research is currently underway."
    );
  }

  if (!input.latestVerificationExists) {
    blockers.push(
      "No verification research is available."
    );
  } else {
    if (!input.latestVerificationApproved) {
      blockers.push(
        "The latest verification requires final human approval."
      );
    }

    if (!input.researchWebsiteMatches) {
      blockers.push(
        "The research website does not match the current organization website."
      );
    }

    if (!input.researchAnalysisAvailable) {
      blockers.push(
        "Completed verification analysis is required."
      );
    }

    if (!input.identityApproved) {
      blockers.push(
        "Organization identity must be approved."
      );
    }

    if (!input.websiteApproved) {
      blockers.push(
        "The official website must be approved."
      );
    }

    if (!input.allFindingsReviewed) {
      blockers.push(
        "All individual findings must be reviewed."
      );
    }

    if (!input.noOutstandingEvidenceRequests) {
      blockers.push(
        "Outstanding evidence requests must be resolved."
      );
    }

    if (!input.noConflictingApprovedValues) {
      blockers.push(
        "Conflicting approved values must be resolved."
      );
    }

    if (!input.noApprovedInactiveFinding) {
      blockers.push(
        "An approved finding identifies the organization as inactive."
      );
    }

    if (!input.humanReviewSafeguardsIntact) {
      blockers.push(
        "Required human review safeguards are not satisfied."
      );
    }
  }

  if (input.alreadyApplied) {
    blockers.push(
      "This verification run has already been applied."
    );
  }

  return {
    eligible: blockers.length === 0,
    blockers,
    requiresSeparatePublicationApproval: true,
    canAutoPublish: false,
  };
}

/* =====================================================
   DATABASE RESPONSE VALIDATION
   ===================================================== */

export function validateApplyFindingsResponse(
  input: unknown
): ApplyFindingsValidationResult<ApplyFindingsResponse> {
  if (!isPlainObject(input)) {
    return failure(
      "response",
      "Invalid database response."
    );
  }

  const errors: ApplyFindingsIssue[] = [];

  if (input.success !== true) {
    errors.push({
      field: "success",
      message: "Application success was not confirmed.",
    });
  }

  const idFields = [
    "organizationId",
    "verificationRunId",
    "historyId",
  ] as const;

  for (const field of idFields) {
    const value = input[field];

    if (
      typeof value !== "string" ||
      !isValidOrganizationId(value)
    ) {
      errors.push({
        field,
        message: `Invalid ${field}.`,
      });
    }
  }

  if (
    typeof input.organizationName !== "string" ||
    !input.organizationName.trim()
  ) {
    errors.push({
      field: "organizationName",
      message: "Organization name is missing.",
    });
  }

  if (
    input.action !== "apply_approved_findings"
  ) {
    errors.push({
      field: "action",
      message: "Unexpected database action.",
    });
  }

  const appliedIds = input.appliedFindingIds;

  if (
    !Array.isArray(appliedIds) ||
    appliedIds.length < 2 ||
    appliedIds.length >
      APPLY_FINDINGS_LIMITS.maximumFindings ||
    !appliedIds.every(
      (id: unknown) =>
        typeof id === "string" &&
        isValidOrganizationId(id)
    ) ||
    new Set(appliedIds).size !== appliedIds.length
  ) {
    errors.push({
      field: "appliedFindingIds",
      message: "Applied finding references are invalid.",
    });
  }

  if (
    typeof input.appliedFindingCount !== "number" ||
    !Number.isInteger(input.appliedFindingCount) ||
    !Array.isArray(appliedIds) ||
    input.appliedFindingCount !== appliedIds.length
  ) {
    errors.push({
      field: "appliedFindingCount",
      message: "Applied finding count is inconsistent.",
    });
  }

  const changedFields = input.changedFields;

  if (
    !Array.isArray(changedFields) ||
    changedFields.length === 0 ||
    !changedFields.every(isChangedField) ||
    new Set(changedFields).size !== changedFields.length ||
    !changedFields.includes("last_reviewed_at")
  ) {
    errors.push({
      field: "changedFields",
      message:
        "Database response contains invalid or protected fields.",
    });
  }

  const allowedPreviousStatuses = [
    "pending",
    "researched",
    "verified",
    "needs_review",
  ];

  if (
    typeof input.previousVerificationStatus !==
      "string" ||
    !allowedPreviousStatuses.includes(
      input.previousVerificationStatus
    )
  ) {
    errors.push({
      field: "previousVerificationStatus",
      message: "Invalid previous verification status.",
    });
  }

  if (input.verificationStatus !== "verified") {
    errors.push({
      field: "verificationStatus",
      message:
        "Verified organization status was not confirmed.",
    });
  }

  if (
    Array.isArray(changedFields) &&
    input.previousVerificationStatus !== "verified" &&
    !changedFields.includes("verification_status")
  ) {
    errors.push({
      field: "changedFields",
      message:
        "Expected verification status change is missing.",
    });
  }

  if (
    typeof input.updatedAt !== "string" ||
    !isValidOrganizationTimestamp(input.updatedAt)
  ) {
    errors.push({
      field: "updatedAt",
      message: "Invalid organization update timestamp.",
    });
  }

  if (input.isPublished !== false) {
    errors.push({
      field: "isPublished",
      message:
        "Organization must remain unpublished.",
    });
  }

  if (input.publicationModified !== false) {
    errors.push({
      field: "publicationModified",
      message:
        "Publication status must not be modified.",
    });
  }

  if (input.programsModified !== false) {
    errors.push({
      field: "programsModified",
      message:
        "Program records must not be modified.",
    });
  }

  if (
    input.requiresSeparatePublicationApproval !== true
  ) {
    errors.push({
      field: "requiresSeparatePublicationApproval",
      message:
        "Separate publication approval must remain required.",
    });
  }

  if (input.canAutoPublish !== false) {
    errors.push({
      field: "canAutoPublish",
      message:
        "Automatic publication must remain disabled.",
    });
  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  return {
    success: true,
    data: input as unknown as ApplyFindingsResponse,
  };
}

/* =====================================================
   ERROR FORMATTING
   ===================================================== */

export function formatApplyFindingsErrors(
  errors: ApplyFindingsIssue[]
): string {
  return Array.from(
    new Set(
      errors.map((error) => error.message)
    )
  ).join(" ");
}
