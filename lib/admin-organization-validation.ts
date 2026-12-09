
/* =====================================================
   IDEABULB
   ADMINISTRATIVE ORGANIZATION VALIDATION
   ===================================================== */

export const ORGANIZATION_UPDATE_LIMITS = {
  description: 3000,
  logoUrl: 2048,
  keywords: 30,
  keywordLength: 80,
  reasonMinimum: 10,
  reasonMaximum: 5000,
  payloadBytes: 32768,
} as const;

/* =====================================================
   ALLOWED AND PROTECTED FIELDS
   ===================================================== */

export const EDITABLE_ORGANIZATION_FIELDS = [
  "description",
  "logo_url",
  "keywords",
] as const;

export const PROTECTED_ORGANIZATION_FIELDS = [
  "id",
  "name",
  "slug",
  "website",
  "domain",
  "denomination",
  "organization_type",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "affirmation_details",
  "activity_status",
  "verification_status",
  "is_published",
  "last_reviewed_at",
  "created_at",
  "updated_at",
] as const;

export type EditableOrganizationField =
  (typeof EDITABLE_ORGANIZATION_FIELDS)[number];

/* =====================================================
   TYPE DEFINITIONS
   ===================================================== */

export type OrganizationProfileChanges = {
  description?: string | null;
  logo_url?: string | null;
  keywords?: string[];
};

export type OrganizationUpdateRequest = {
  organizationId: string;
  expectedUpdatedAt: string;
  changeReason: string;
  changes: OrganizationProfileChanges;
};

export type OrganizationValidationIssue = {
  field: string;
  message: string;
};

export type ValidationResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      errors: OrganizationValidationIssue[];
    };

export type EditableOrganizationProfile = {
  description: string | null;
  logo_url: string | null;
  keywords: string[];
};

export type OrganizationEditingState = {
  is_published: boolean;
  verification_status: string;
  activeResearchInProgress?: boolean;
};

export type OrganizationEditingEligibility = {
  eligible: boolean;
  blockers: string[];
};

export type OrganizationUpdateResponse = {
  success: true;
  organizationId: string;
  organizationName: string;
  historyId: string;
  action: "update_profile";
  changedFields: EditableOrganizationField[];
  updatedAt: string;
  verificationStatus: string;
  isPublished: false;
  verificationModified: false;
  publicationModified: false;
  requiresSeparateVerification: true;
  canAutoPublish: false;
};

/* =====================================================
   VALIDATION HELPERS
   ===================================================== */

function success<T>(data: T): ValidationResult<T> {
  return {
    success: true,
    data,
  };
}

function failure(
  field: string,
  message: string
): ValidationResult<never> {
  return {
    success: false,
    errors: [
      {
        field,
        message,
      },
    ],
  };
}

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

function hasOwn(
  object: object,
  key: string
): boolean {
  return Object.prototype.hasOwnProperty.call(
    object,
    key
  );
}

function characterLength(value: string): number {
  return Array.from(value).length;
}

function hasUnsafeControlCharacters(
  value: string
): boolean {

  // Allow ordinary line breaks and tabs.
  // Reject other control characters.

  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u.test(
    value
  );
}

function isEditableField(
  value: string
): value is EditableOrganizationField {

  return (
    EDITABLE_ORGANIZATION_FIELDS as readonly string[]
  ).includes(value);
}

/* =====================================================
   ORGANIZATION IDENTIFIER VALIDATION
   ===================================================== */

export function isValidOrganizationId(
  value: unknown
): value is string {

  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

/* =====================================================
   TIMESTAMP VALIDATION
   ===================================================== */

export function isValidOrganizationTimestamp(
  value: unknown
): value is string {

  if (
    typeof value !== "string" ||
    value.length > 40
  ) {
    return false;
  }

  // Preserve PostgreSQL microsecond precision.
  // Never convert the submitted timestamp to ISO
  // using JavaScript Date before sending it to SQL.

  const timestampPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

  if (!timestampPattern.test(value)) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

/* =====================================================
   DESCRIPTION VALIDATION
   ===================================================== */

export function validateOrganizationDescription(
  value: unknown
): ValidationResult<string | null> {

  if (value === null) {
    return success(null);
  }

  if (typeof value !== "string") {
    return failure(
      "description",
      "Organization description must be text or null."
    );
  }

  if (hasUnsafeControlCharacters(value)) {
    return failure(
      "description",
      "Description contains unsupported control characters."
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    return success(null);
  }

  if (
    characterLength(normalized) >
    ORGANIZATION_UPDATE_LIMITS.description
  ) {
    return failure(
      "description",
      "Organization description cannot exceed 3000 characters."
    );
  }

  return success(normalized);
}

/* =====================================================
   LOGO URL VALIDATION
   ===================================================== */

export function validateOrganizationLogoUrl(
  value: unknown
): ValidationResult<string | null> {

  if (value === null) {
    return success(null);
  }

  if (typeof value !== "string") {
    return failure(
      "logo_url",
      "Logo URL must be text or null."
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    return success(null);
  }

  if (
    normalized.length >
    ORGANIZATION_UPDATE_LIMITS.logoUrl
  ) {
    return failure(
      "logo_url",
      "Logo URL cannot exceed 2048 characters."
    );
  }

  if (
    /[\s\u0000-\u001F\u007F-\u009F\\@]/u.test(
      normalized
    )
  ) {
    return failure(
      "logo_url",
      "Logo URL contains unsupported characters."
    );
  }

  if (!normalized.startsWith("https://")) {
    return failure(
      "logo_url",
      "Logo URL must use HTTPS."
    );
  }

  try {

    const url = new URL(normalized);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) {
      return failure(
        "logo_url",
        "Logo URL must use HTTPS without credentials."
      );
    }

    if (url.port && url.port !== "443") {
      return failure(
        "logo_url",
        "Logo URL must use the standard HTTPS port."
      );
    }

    const hostname = url.hostname
      .toLowerCase()
      .replace(/\.$/, "");

    const blockedSuffixes = [
      ".localhost",
      ".local",
      ".internal",
      ".lan",
      ".home",
      ".test",
      ".invalid",
      ".example",
      ".onion",
    ];

    if (
      hostname === "localhost" ||
      !hostname.includes(".") ||
      blockedSuffixes.some(
        (suffix) => hostname.endsWith(suffix)
      )
    ) {
      return failure(
        "logo_url",
        "Logo URL must reference a public website domain."
      );
    }

    // Reject IPv4 and IPv6 literal addresses.
    // This is not a substitute for DNS verification.

    if (
      /^\d+(?:\.\d+){3}$/.test(hostname) ||
      hostname.includes(":") ||
      hostname.includes("[") ||
      hostname.includes("]")
    ) {
      return failure(
        "logo_url",
        "Direct IP addresses are not permitted in logo URLs."
      );
    }

    const validDomain = hostname
      .split(".")
      .every(
        (label) =>
          /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(
            label
          )
      );

    if (!validDomain) {
      return failure(
        "logo_url",
        "Logo URL contains an invalid website domain."
      );
    }

    url.hash = "";

    const finalUrl = url.href;

    if (
      finalUrl.length >
      ORGANIZATION_UPDATE_LIMITS.logoUrl
    ) {
      return failure(
        "logo_url",
        "Normalized logo URL exceeds the permitted length."
      );
    }

    return success(finalUrl);

  } catch {

    return failure(
      "logo_url",
      "Enter a valid HTTPS logo URL."
    );

  }
}

/* =====================================================
   DISCOVERY KEYWORD VALIDATION
   ===================================================== */

export function validateOrganizationKeywords(
  value: unknown
): ValidationResult<string[]> {

  if (!Array.isArray(value)) {
    return failure(
      "keywords",
      "Discovery keywords must be an array."
    );
  }

  if (
    value.length >
    ORGANIZATION_UPDATE_LIMITS.keywords
  ) {
    return failure(
      "keywords",
      "A maximum of 30 discovery keywords is permitted."
    );
  }

  const normalizedKeywords: string[] = [];

  const existingKeywords = new Set<string>();

  const errors: OrganizationValidationIssue[] = [];

  value.forEach((item, index) => {

    if (typeof item !== "string") {

      errors.push({
        field: `keywords.${index}`,
        message: "Every discovery keyword must be text.",
      });

      return;
    }

    if (hasUnsafeControlCharacters(item)) {

      errors.push({
        field: `keywords.${index}`,
        message:
          "Discovery keywords cannot contain unsupported control characters.",
      });

      return;
    }

    const normalized = item
      .trim()
      .replace(/\s+/gu, " ")
      .toLowerCase();

    const length = characterLength(normalized);

    if (
      length < 1 ||
      length >
        ORGANIZATION_UPDATE_LIMITS.keywordLength
    ) {

      errors.push({
        field: `keywords.${index}`,
        message:
          "Each discovery keyword must contain between 1 and 80 characters.",
      });

      return;
    }

    if (!existingKeywords.has(normalized)) {

      existingKeywords.add(normalized);

      normalizedKeywords.push(normalized);

    }

  });

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  return success(normalizedKeywords);
}

/* =====================================================
   CHANGE REASON VALIDATION
   ===================================================== */

export function validateOrganizationChangeReason(
  value: unknown
): ValidationResult<string> {

  if (typeof value !== "string") {
    return failure(
      "changeReason",
      "An administrative change reason is required."
    );
  }

  if (hasUnsafeControlCharacters(value)) {
    return failure(
      "changeReason",
      "Change reason contains unsupported control characters."
    );
  }

  const normalized = value.trim();

  const length = characterLength(normalized);

  if (
    length <
      ORGANIZATION_UPDATE_LIMITS.reasonMinimum ||
    length >
      ORGANIZATION_UPDATE_LIMITS.reasonMaximum
  ) {
    return failure(
      "changeReason",
      "Change reason must contain between 10 and 5000 characters."
    );
  }

  return success(normalized);
}

/* =====================================================
   PROFILE CHANGE VALIDATION
   ===================================================== */

export function validateOrganizationProfileChanges(
  value: unknown
): ValidationResult<OrganizationProfileChanges> {

  if (!isPlainObject(value)) {
    return failure(
      "changes",
      "Organization changes must be a JSON object."
    );
  }

  const fields = Object.keys(value);

  if (!fields.length) {
    return failure(
      "changes",
      "At least one organization change is required."
    );
  }

  const errors: OrganizationValidationIssue[] = [];

  const changes: OrganizationProfileChanges = {};

  for (const field of fields) {

    if (!isEditableField(field)) {

      errors.push({
        field: `changes.${field}`,
        message:
          `Field "${field}" cannot be modified through general organization editing.`,
      });

    }

  }

  if (hasOwn(value, "description")) {

    const result =
      validateOrganizationDescription(
        value.description
      );

    if (result.success) {

      changes.description = result.data;

    } else {

      errors.push(...result.errors);

    }

  }

  if (hasOwn(value, "logo_url")) {

    const result =
      validateOrganizationLogoUrl(
        value.logo_url
      );

    if (result.success) {

      changes.logo_url = result.data;

    } else {

      errors.push(...result.errors);

    }

  }

  if (hasOwn(value, "keywords")) {

    const result =
      validateOrganizationKeywords(
        value.keywords
      );

    if (result.success) {

      changes.keywords = result.data;

    } else {

      errors.push(...result.errors);

    }

  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  if (!Object.keys(changes).length) {
    return failure(
      "changes",
      "No permitted organization changes were provided."
    );
  }

  return success(changes);
}

/* =====================================================
   COMPLETE UPDATE REQUEST VALIDATION
   ===================================================== */

export function validateOrganizationUpdateRequest(
  value: unknown
): ValidationResult<OrganizationUpdateRequest> {

  if (!isPlainObject(value)) {
    return failure(
      "request",
      "Organization update request must be a JSON object."
    );
  }

  try {

    const payload = JSON.stringify(value);

    const payloadBytes =
      new TextEncoder().encode(payload).byteLength;

    if (
      payloadBytes >
      ORGANIZATION_UPDATE_LIMITS.payloadBytes
    ) {
      return failure(
        "request",
        "Organization update request exceeds the permitted size."
      );
    }

  } catch {

    return failure(
      "request",
      "Organization update request is not valid JSON."
    );

  }

  const allowedFields = [
    "organizationId",
    "expectedUpdatedAt",
    "changeReason",
    "changes",
  ];

  const errors: OrganizationValidationIssue[] = [];

  for (const field of Object.keys(value)) {

    if (!allowedFields.includes(field)) {

      errors.push({
        field,
        message:
          `Unexpected organization update request field: ${field}.`,
      });

    }

  }

  const organizationId = value.organizationId;

  const expectedUpdatedAt = value.expectedUpdatedAt;

  if (!isValidOrganizationId(organizationId)) {

    errors.push({
      field: "organizationId",
      message: "A valid organization identifier is required.",
    });

  }

  if (
    !isValidOrganizationTimestamp(
      expectedUpdatedAt
    )
  ) {

    errors.push({
      field: "expectedUpdatedAt",
      message:
        "A valid organization update timestamp is required.",
    });

  }

  const reasonResult =
    validateOrganizationChangeReason(
      value.changeReason
    );

  const changesResult =
    validateOrganizationProfileChanges(
      value.changes
    );

  if (!reasonResult.success) {
    errors.push(...reasonResult.errors);
  }

  if (!changesResult.success) {
    errors.push(...changesResult.errors);
  }

  if (
    errors.length > 0 ||
    !isValidOrganizationId(organizationId) ||
    !isValidOrganizationTimestamp(
      expectedUpdatedAt
    ) ||
    !reasonResult.success ||
    !changesResult.success
  ) {
    return {
      success: false,
      errors,
    };
  }

  return success({

    organizationId,

    expectedUpdatedAt,

    changeReason: reasonResult.data,

    changes: changesResult.data,

  });
}

/* =====================================================
   DETECT ACTUAL PROFILE CHANGES
   ===================================================== */

export function getChangedOrganizationFields(
  current: EditableOrganizationProfile,
  proposed: OrganizationProfileChanges
): EditableOrganizationField[] {

  const changedFields: EditableOrganizationField[] = [];

  if (
    proposed.description !== undefined &&
    proposed.description !== current.description
  ) {
    changedFields.push("description");
  }

  if (
    proposed.logo_url !== undefined &&
    proposed.logo_url !== current.logo_url
  ) {
    changedFields.push("logo_url");
  }

  if (
    proposed.keywords !== undefined &&
    JSON.stringify(proposed.keywords) !==
      JSON.stringify(current.keywords)
  ) {
    changedFields.push("keywords");
  }

  return changedFields;
}

export function buildOrganizationProfileChanges(
  current: EditableOrganizationProfile,
  proposed: OrganizationProfileChanges
): OrganizationProfileChanges {

  const fields = getChangedOrganizationFields(
    current,
    proposed
  );

  const changes: OrganizationProfileChanges = {};

  if (fields.includes("description")) {
    changes.description = proposed.description;
  }

  if (fields.includes("logo_url")) {
    changes.logo_url = proposed.logo_url;
  }

  if (fields.includes("keywords")) {
    changes.keywords = proposed.keywords;
  }

  return changes;
}

/* =====================================================
   ORGANIZATION EDITING ELIGIBILITY
   ===================================================== */

export function getOrganizationEditingEligibility(
  organization: OrganizationEditingState
): OrganizationEditingEligibility {

  const blockers: string[] = [];

  if (organization.is_published) {

    blockers.push(
      "Published organizations must be unpublished before general profile editing."
    );

  }

  if (
    organization.verification_status === "verified"
  ) {

    blockers.push(
      "Verified organization profiles require a separate review workflow."
    );

  }

  if (organization.activeResearchInProgress) {

    blockers.push(
      "Organization research is currently underway."
    );

  }

  return {

    eligible: blockers.length === 0,

    blockers,

  };
}

/* =====================================================
   DATABASE RESPONSE VALIDATION
   ===================================================== */

export function validateOrganizationUpdateResponse(
  value: unknown
): ValidationResult<OrganizationUpdateResponse> {

  if (!isPlainObject(value)) {
    return failure(
      "response",
      "Invalid organization update response."
    );
  }

  if (
    value.success !== true ||
    value.action !== "update_profile" ||
    !isValidOrganizationId(value.organizationId) ||
    !isValidOrganizationId(value.historyId) ||
    typeof value.organizationName !== "string" ||
    !value.organizationName.trim() ||
    !isValidOrganizationTimestamp(value.updatedAt)
  ) {
    return failure(
      "response",
      "Organization update could not be confirmed."
    );
  }

  if (
    value.verificationModified !== false ||
    value.publicationModified !== false ||
    value.requiresSeparateVerification !== true ||
    value.canAutoPublish !== false ||
    value.isPublished !== false
  ) {
    return failure(
      "response",
      "Organization update returned unexpected safety information."
    );
  }

  if (
    typeof value.verificationStatus !== "string" ||
    ![
      "pending",
      "researched",
      "needs_review",
    ].includes(value.verificationStatus)
  ) {
    return failure(
      "response",
      "Unexpected organization verification status."
    );
  }

  if (
    !Array.isArray(value.changedFields) ||
    value.changedFields.length < 1 ||
    value.changedFields.length >
      EDITABLE_ORGANIZATION_FIELDS.length ||
    !value.changedFields.every(
      (field): field is EditableOrganizationField =>
        typeof field === "string" &&
        isEditableField(field)
    ) ||
    new Set(value.changedFields).size !==
      value.changedFields.length
  ) {
    return failure(
      "response",
      "Organization update returned invalid changed fields."
    );
  }

  return success({

    success: true,

    organizationId: value.organizationId,

    organizationName: value.organizationName,

    historyId: value.historyId,

    action: "update_profile",

    changedFields:
      value.changedFields as EditableOrganizationField[],

    updatedAt: value.updatedAt,

    verificationStatus: value.verificationStatus,

    isPublished: false,

    verificationModified: false,

    publicationModified: false,

    requiresSeparateVerification: true,

    canAutoPublish: false,

  });
}

/* =====================================================
   USER-FRIENDLY VALIDATION MESSAGES
   ===================================================== */

export function formatOrganizationValidationErrors(
  errors: OrganizationValidationIssue[]
): string {

  return Array.from(

    new Set(
      errors.map((error) => error.message)
    )

  ).join(" ");

}
