
/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE PROGRAM VALIDATION
   ===================================================== */

/* =====================================================
   VALIDATION LIMITS
   ===================================================== */

export const PROGRAM_LIMITS = {
  nameMinimum: 2,
  nameMaximum: 200,
  descriptionMaximum: 3000,
  participationUrlMaximum: 2048,
  platformMaximum: 120,
  scheduleMaximum: 500,
  timezoneMaximum: 100,
  maximumInterests: 8,
  reasonMinimum: 10,
  reasonMaximum: 5000,
  payloadBytes: 32768,
} as const;

/* =====================================================
   PROGRAM CLASSIFICATIONS
   ===================================================== */

export const PROGRAM_TYPES = [
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
] as const;

export const PROGRAM_INTERESTS = [
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
] as const;

export const PROGRAM_ACCESS_TYPES = [
  "free",
  "paid",
  "donation",
  "registration_required",
  "unknown",
] as const;

export const PROGRAM_ACCESS_LABELS = {
  free: "Free",
  paid: "Paid",
  donation: "Donation",
  registration_required: "Registration Required",
  unknown: "Not Verified",
} as const;

export const PROGRAM_VERIFICATION_STATUSES = [
  "pending",
  "researched",
  "verified",
  "needs_review",
] as const;

export const PROGRAM_VERIFICATION_LABELS = {
  pending: "Pending Research",
  researched: "Researched",
  verified: "Verified",
  needs_review: "Needs Review",
} as const;

export const PROGRAM_ACTIVITY_STATUSES = [
  "active",
  "inactive",
  "unknown",
] as const;

export const PROGRAM_ACTIVITY_LABELS = {
  active: "Active",
  inactive: "Inactive",
  unknown: "Not Verified",
} as const;

export const PROGRAM_HISTORY_ACTIONS = {
  create_program: "Program Created",
  update_program: "Program Updated",
  update_classifications: "Classifications Updated",
  apply_approved_findings: "Approved Findings Applied",
  verify_program: "Program Verified",
  request_additional_review: "Additional Review Requested",
  publish: "Program Published",
  unpublish: "Program Unpublished",
  mark_inactive: "Program Marked Inactive",
  reactivate: "Program Reactivated",
} as const;

/* =====================================================
   TYPES
   ===================================================== */

export type ProgramType =
  (typeof PROGRAM_TYPES)[number];

export type ProgramInterest =
  (typeof PROGRAM_INTERESTS)[number];

export type ProgramAccessType =
  (typeof PROGRAM_ACCESS_TYPES)[number];

export type ProgramVerificationStatus =
  (typeof PROGRAM_VERIFICATION_STATUSES)[number];

export type ProgramActivityStatus =
  (typeof PROGRAM_ACTIVITY_STATUSES)[number];

export type ProgramHistoryAction =
  keyof typeof PROGRAM_HISTORY_ACTIONS;

/* =====================================================
   EDITABLE AND PROTECTED FIELDS
   ===================================================== */

export const PROGRAM_EDITABLE_FIELDS = [
  "name",
  "description",
  "program_type",
  "ministry_interests",
  "participation_url",
  "platform",
  "schedule",
  "timezone",
  "access_type",
] as const;

export const PROGRAM_PROTECTED_FIELDS = [
  "id",
  "organization_id",
  "activity_status",
  "verification_status",
  "is_published",
  "last_reviewed_at",
  "created_at",
  "updated_at",
] as const;

export const PROGRAM_UPDATE_AUDIT_FIELDS = [
  ...PROGRAM_EDITABLE_FIELDS,
  "verification_status",
  "activity_status",
  "last_reviewed_at",
] as const;

export const PROGRAM_FIELD_LABELS: Record<string, string> = {
  id: "Program ID",
  organization_id: "Parent Organization",
  name: "Program Name",
  description: "Description",
  program_type: "Online Experience",
  ministry_interests: "Ministry Interests",
  participation_url: "Participation URL",
  platform: "Platform",
  schedule: "Schedule",
  timezone: "Time Zone",
  access_type: "Access Requirements",
  activity_status: "Activity Status",
  verification_status: "Verification Status",
  is_published: "Publication Status",
  last_reviewed_at: "Last Reviewed",
  created_at: "Date Created",
  updated_at: "Last Updated",
};

export type ProgramEditableField =
  (typeof PROGRAM_EDITABLE_FIELDS)[number];

export type ProgramUpdateAuditField =
  (typeof PROGRAM_UPDATE_AUDIT_FIELDS)[number];

/* =====================================================
   PROGRAM DATA STRUCTURES
   ===================================================== */

export type ProgramProfile = {
  name: string;
  description: string | null;
  program_type: ProgramType;
  ministry_interests: ProgramInterest[];
  participation_url: string | null;
  platform: string | null;
  schedule: string | null;
  timezone: string | null;
  access_type: ProgramAccessType;
};

export type ProgramProfileChanges =
  Partial<ProgramProfile>;

/*
  Existing database records may contain older program
  categories. Preserve those values unless an administrator
  explicitly changes them.
*/

export type ExistingProgramProfile = {
  name: string;
  description: string | null;
  program_type: string;
  ministry_interests: string[];
  participation_url: string | null;
  platform: string | null;
  schedule: string | null;
  timezone: string | null;
  access_type: string;
};

/* =====================================================
   API REQUEST TYPES
   ===================================================== */

export type ProgramCreateRequest = {
  organizationId: string;
  program: ProgramProfile;
  changeReason: string;
};

export type ProgramUpdateRequest = {
  programId: string;
  expectedUpdatedAt: string;
  changes: ProgramProfileChanges;
  changeReason: string;
};

/* =====================================================
   API RESPONSE TYPES
   ===================================================== */

export type ProgramCreateResponse = {
  success: true;
  action: "create_program";

  programId: string;
  programName: string;

  organizationId: string;
  organizationName: string;

  historyId: string;
  programType: ProgramType;

  verificationStatus: "pending";
  activityStatus: "unknown";

  isPublished: false;
  updatedAt: string;

  organizationModified: false;
  requiresHumanReview: true;
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

export type ProgramUpdateResponse = {
  success: true;

  action:
    | "update_program"
    | "update_classifications";

  programId: string;
  programName: string;

  organizationId: string;
  organizationName: string;

  historyId: string;

  changedFields: ProgramUpdateAuditField[];
  changedFieldCount: number;

  previousVerificationStatus:
    | "pending"
    | "researched"
    | "needs_review";

  verificationStatus:
    | "pending"
    | "needs_review";

  previousActivityStatus:
    | "active"
    | "unknown";

  activityStatus: "unknown";

  isPublished: false;
  updatedAt: string;

  organizationModified: false;
  publicationModified: false;

  requiresHumanReview: true;
  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
};

/* =====================================================
   VALIDATION RESULTS
   ===================================================== */

export type ProgramValidationError = {
  field: string;
  message: string;
};

export type ProgramValidationResult<T> =
  | {
      valid: true;
      data: T;
    }
  | {
      valid: false;
      errors: ProgramValidationError[];
    };

function valid<T>(
  data: T
): ProgramValidationResult<T> {
  return {
    valid: true,
    data,
  };
}

function invalid<T>(
  field: string,
  message: string
): ProgramValidationResult<T> {
  return {
    valid: false,
    errors: [
      {
        field,
        message,
      },
    ],
  };
}

/* =====================================================
   GENERAL VALIDATION UTILITIES
   ===================================================== */

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function hasOwn(
  value: object,
  key: string
): boolean {
  return Object.prototype.hasOwnProperty.call(
    value,
    key
  );
}

function isAllowedValue<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return (
    typeof value === "string" &&
    allowed.includes(value as T)
  );
}

function characterLength(value: string) {
  return Array.from(value).length;
}

function normalizeWhitespace(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function hasControlCharacters(value: string) {
  return /[\u0000-\u001F\u007F-\u009F]/.test(
    value
  );
}

function hasInvalidMultilineCharacters(
  value: string
) {
  return /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/.test(
    value
  );
}

function isNonEmptyString(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function validatePayloadSize(
  value: unknown
): boolean {
  try {
    const serialized = JSON.stringify(value);

    if (typeof serialized !== "string") {
      return false;
    }

    return (
      new TextEncoder().encode(serialized)
        .byteLength <= PROGRAM_LIMITS.payloadBytes
    );
  } catch {
    return false;
  }
}

/* =====================================================
   IDENTIFIER VALIDATION
   ===================================================== */

export function isValidProgramId(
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

export function isValidProgramTimestamp(
  value: unknown
): value is string {
  if (typeof value !== "string") {
    return false;
  }

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/
  );

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const leapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  if (
    day < 1 ||
    day > daysInMonth[month - 1]
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

/* =====================================================
   PROGRAM NAME
   ===================================================== */

export function validateProgramName(
  value: unknown
): ProgramValidationResult<string> {
  if (typeof value !== "string") {
    return invalid(
      "name",
      "A program name is required."
    );
  }

  const name = normalizeWhitespace(value);

  if (
    characterLength(name) <
      PROGRAM_LIMITS.nameMinimum ||
    characterLength(name) >
      PROGRAM_LIMITS.nameMaximum
  ) {
    return invalid(
      "name",
      "Program names must contain between 2 and 200 characters."
    );
  }

  if (hasControlCharacters(name)) {
    return invalid(
      "name",
      "Program name contains invalid characters."
    );
  }

  return valid(name);
}

/* =====================================================
   OPTIONAL TEXT VALIDATION
   ===================================================== */

function validateOptionalText(
  value: unknown,
  field: string,
  maximum: number,
  allowMultiline = false
): ProgramValidationResult<string | null> {
  if (
    value === undefined ||
    value === null
  ) {
    return valid(null);
  }

  if (typeof value !== "string") {
    return invalid(
      field,
      `${PROGRAM_FIELD_LABELS[field] ?? field} must contain text.`
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    return valid(null);
  }

  if (
    characterLength(normalized) > maximum
  ) {
    return invalid(
      field,
      `${PROGRAM_FIELD_LABELS[field] ?? field} cannot exceed ${maximum} characters.`
    );
  }

  const invalidCharacters = allowMultiline
    ? hasInvalidMultilineCharacters(normalized)
    : hasControlCharacters(normalized);

  if (invalidCharacters) {
    return invalid(
      field,
      "This field contains invalid characters."
    );
  }

  return valid(normalized);
}

export function validateProgramDescription(
  value: unknown
) {
  return validateOptionalText(
    value,
    "description",
    PROGRAM_LIMITS.descriptionMaximum,
    true
  );
}

export function validateProgramPlatform(
  value: unknown
) {
  return validateOptionalText(
    value,
    "platform",
    PROGRAM_LIMITS.platformMaximum
  );
}

export function validateProgramSchedule(
  value: unknown
) {
  return validateOptionalText(
    value,
    "schedule",
    PROGRAM_LIMITS.scheduleMaximum,
    true
  );
}

/* =====================================================
   PROGRAM TYPE
   ===================================================== */

export function validateProgramType(
  value: unknown
): ProgramValidationResult<ProgramType> {
  const normalized =
    typeof value === "string"
      ? value.trim()
      : value;

  if (
    !isAllowedValue(
      normalized,
      PROGRAM_TYPES
    )
  ) {
    return invalid(
      "program_type",
      "Select a supported online experience category."
    );
  }

  return valid(normalized);
}

/* =====================================================
   MINISTRY INTERESTS
   ===================================================== */

export function validateProgramInterests(
  value: unknown
): ProgramValidationResult<ProgramInterest[]> {
  if (!Array.isArray(value)) {
    return invalid(
      "ministry_interests",
      "Ministry interests must be an array."
    );
  }

  if (
    value.length >
    PROGRAM_LIMITS.maximumInterests
  ) {
    return invalid(
      "ministry_interests",
      "A maximum of eight ministry interests is permitted."
    );
  }

  const interests: ProgramInterest[] = [];

  for (const item of value) {
    const normalized =
      typeof item === "string"
        ? item.trim()
        : item;

    if (
      !isAllowedValue(
        normalized,
        PROGRAM_INTERESTS
      )
    ) {
      return invalid(
        "ministry_interests",
        "One or more ministry interests are unsupported."
      );
    }

    if (!interests.includes(normalized)) {
      interests.push(normalized);
    }
  }

  return valid(interests);
}

/* =====================================================
   PARTICIPATION URL
   ===================================================== */

export function validateProgramParticipationUrl(
  value: unknown
): ProgramValidationResult<string | null> {
  if (
    value === undefined ||
    value === null
  ) {
    return valid(null);
  }

  if (typeof value !== "string") {
    return invalid(
      "participation_url",
      "Participation URL must contain text."
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    return valid(null);
  }

  if (
    normalized.length >
    PROGRAM_LIMITS.participationUrlMaximum
  ) {
    return invalid(
      "participation_url",
      "Participation URLs cannot exceed 2048 characters."
    );
  }

  if (
    /[\s\u0000-\u001F\u007F-\u009F@\\]/.test(
      normalized
    )
  ) {
    return invalid(
      "participation_url",
      "Participation URL contains invalid characters."
    );
  }

  const sqlCompatiblePattern =
    /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,63}(?:[/?#][^\s]*)?$/;

  if (
    !sqlCompatiblePattern.test(normalized)
  ) {
    return invalid(
      "participation_url",
      "Enter a valid HTTPS participation link."
    );
  }

  try {
    const url = new URL(normalized);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port
    ) {
      return invalid(
        "participation_url",
        "Only standard HTTPS participation links are supported."
      );
    }

    const hostname =
      url.hostname.toLowerCase();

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
      blockedSuffixes.some((suffix) =>
        hostname.endsWith(suffix)
      )
    ) {
      return invalid(
        "participation_url",
        "A public website address is required."
      );
    }

    const labels = hostname.split(".");

    if (
      hostname.length > 253 ||
      labels.length < 2 ||
      labels.some(
        (label) =>
          !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(
            label
          )
      )
    ) {
      return invalid(
        "participation_url",
        "Participation URL contains an invalid domain."
      );
    }

    /*
      Preserve the supplied URL rather than removing
      query parameters or fragments that may be needed
      for legitimate participation links.
    */

    return valid(normalized);
  } catch {
    return invalid(
      "participation_url",
      "Enter a valid HTTPS participation link."
    );
  }
}

/* =====================================================
   TIME ZONE
   ===================================================== */

export function validateProgramTimezone(
  value: unknown
): ProgramValidationResult<string | null> {
  const result = validateOptionalText(
    value,
    "timezone",
    PROGRAM_LIMITS.timezoneMaximum
  );

  if (!result.valid) {
    return result;
  }

  if (result.data === null) {
    return valid(null);
  }

  const timezone = result.data;

  if (
    timezone !== "UTC" &&
    !/^[A-Za-z_+-]+(?:\/[A-Za-z0-9_+-]+)+$/.test(
      timezone
    )
  ) {
    return invalid(
      "timezone",
      "Use a recognized time zone such as America/Chicago or UTC."
    );
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
    });

    return valid(timezone);
  } catch {
    return invalid(
      "timezone",
      "Select a recognized time zone."
    );
  }
}

/* =====================================================
   ACCESS REQUIREMENTS
   ===================================================== */

export function validateProgramAccessType(
  value: unknown
): ProgramValidationResult<ProgramAccessType> {
  if (
    value === undefined ||
    value === null
  ) {
    return valid("unknown");
  }

  const normalized =
    typeof value === "string"
      ? value.trim() || "unknown"
      : value;

  if (
    !isAllowedValue(
      normalized,
      PROGRAM_ACCESS_TYPES
    )
  ) {
    return invalid(
      "access_type",
      "Select a supported access requirement."
    );
  }

  return valid(normalized);
}

/* =====================================================
   ADMINISTRATIVE CHANGE REASON
   ===================================================== */

export function validateProgramChangeReason(
  value: unknown
): ProgramValidationResult<string> {
  if (typeof value !== "string") {
    return invalid(
      "changeReason",
      "An administrative change reason is required."
    );
  }

  const reason = value.trim();

  if (
    characterLength(reason) <
      PROGRAM_LIMITS.reasonMinimum ||
    characterLength(reason) >
      PROGRAM_LIMITS.reasonMaximum
  ) {
    return invalid(
      "changeReason",
      "The change reason must contain between 10 and 5000 characters."
    );
  }

  if (
    hasInvalidMultilineCharacters(reason)
  ) {
    return invalid(
      "changeReason",
      "The change reason contains invalid characters."
    );
  }

  return valid(reason);
}

/* =====================================================
   PROTECTED FIELD VALIDATION
   ===================================================== */

function validateProgramFieldNames(
  value: Record<string, unknown>
): ProgramValidationError[] {
  const errors: ProgramValidationError[] = [];

  for (const key of Object.keys(value)) {
    if (
      !isAllowedValue(
        key,
        PROGRAM_EDITABLE_FIELDS
      )
    ) {
      errors.push({
        field: key,
        message:
          "Unsupported or protected program field.",
      });
    }
  }

  return errors;
}

/* =====================================================
   COMPLETE PROGRAM PROFILE VALIDATION
   ===================================================== */

export function validateProgramProfile(
  value: unknown
): ProgramValidationResult<ProgramProfile> {
  if (!isRecord(value)) {
    return invalid(
      "program",
      "Program information must be an object."
    );
  }

  if (!validatePayloadSize(value)) {
    return invalid(
      "program",
      "Program information exceeds the permitted size."
    );
  }

  const fieldErrors =
    validateProgramFieldNames(value);

  if (fieldErrors.length > 0) {
    return {
      valid: false,
      errors: fieldErrors,
    };
  }

  const name =
    validateProgramName(value.name);

  const description =
    validateProgramDescription(
      value.description
    );

  const programType =
    validateProgramType(
      value.program_type
    );

  const interests =
    validateProgramInterests(
      hasOwn(value, "ministry_interests")
        ? value.ministry_interests
        : []
    );

  const participationUrl =
    validateProgramParticipationUrl(
      value.participation_url
    );

  const platform =
    validateProgramPlatform(
      value.platform
    );

  const schedule =
    validateProgramSchedule(
      value.schedule
    );

  const timezone =
    validateProgramTimezone(
      value.timezone
    );

  const accessType =
    validateProgramAccessType(
      value.access_type
    );

  if (
    !name.valid ||
    !description.valid ||
    !programType.valid ||
    !interests.valid ||
    !participationUrl.valid ||
    !platform.valid ||
    !schedule.valid ||
    !timezone.valid ||
    !accessType.valid
  ) {
    const results = [
      name,
      description,
      programType,
      interests,
      participationUrl,
      platform,
      schedule,
      timezone,
      accessType,
    ];

    const errors: ProgramValidationError[] =
      [];

    for (const result of results) {
      if (!result.valid) {
        errors.push(...result.errors);
      }
    }

    return {
      valid: false,
      errors,
    };
  }

  return valid({
    name: name.data,
    description: description.data,
    program_type: programType.data,
    ministry_interests: interests.data,
    participation_url: participationUrl.data,
    platform: platform.data,
    schedule: schedule.data,
    timezone: timezone.data,
    access_type: accessType.data,
  });
}

/* =====================================================
   PARTIAL PROGRAM UPDATE VALIDATION
   ===================================================== */

export function validateProgramProfileChanges(
  value: unknown
): ProgramValidationResult<ProgramProfileChanges> {
  if (!isRecord(value)) {
    return invalid(
      "changes",
      "Program changes must be an object."
    );
  }

  if (Object.keys(value).length === 0) {
    return invalid(
      "changes",
      "At least one program change is required."
    );
  }

  if (!validatePayloadSize(value)) {
    return invalid(
      "changes",
      "Program changes exceed the permitted size."
    );
  }

  const errors =
    validateProgramFieldNames(value);

  const changes: ProgramProfileChanges = {};

  function assign<
    K extends ProgramEditableField
  >(
    field: K,
    result: ProgramValidationResult<
      ProgramProfile[K]
    >
  ) {
    if (result.valid) {
      changes[field] = result.data;
    } else {
      errors.push(...result.errors);
    }
  }

  if (hasOwn(value, "name")) {
    assign(
      "name",
      validateProgramName(value.name)
    );
  }

  if (hasOwn(value, "description")) {
    assign(
      "description",
      validateProgramDescription(
        value.description
      )
    );
  }

  if (hasOwn(value, "program_type")) {
    assign(
      "program_type",
      validateProgramType(
        value.program_type
      )
    );
  }

  if (hasOwn(value, "ministry_interests")) {
    assign(
      "ministry_interests",
      validateProgramInterests(
        value.ministry_interests
      )
    );
  }

  if (hasOwn(value, "participation_url")) {
    assign(
      "participation_url",
      validateProgramParticipationUrl(
        value.participation_url
      )
    );
  }

  if (hasOwn(value, "platform")) {
    assign(
      "platform",
      validateProgramPlatform(
        value.platform
      )
    );
  }

  if (hasOwn(value, "schedule")) {
    assign(
      "schedule",
      validateProgramSchedule(
        value.schedule
      )
    );
  }

  if (hasOwn(value, "timezone")) {
    assign(
      "timezone",
      validateProgramTimezone(
        value.timezone
      )
    );
  }

  if (hasOwn(value, "access_type")) {
    assign(
      "access_type",
      validateProgramAccessType(
        value.access_type
      )
    );
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    };
  }

  return valid(changes);
}

/* =====================================================
   REQUEST FIELD VALIDATION
   ===================================================== */

function validateRequestFields(
  value: Record<string, unknown>,
  allowedFields: readonly string[]
): ProgramValidationError[] {
  return Object.keys(value)
    .filter(
      (field) =>
        !allowedFields.includes(field)
    )
    .map((field) => ({
      field,
      message:
        "Unsupported or protected request field.",
    }));
}

/* =====================================================
   CREATE PROGRAM REQUEST
   ===================================================== */

export function validateProgramCreateRequest(
  value: unknown
): ProgramValidationResult<ProgramCreateRequest> {
  if (!isRecord(value)) {
    return invalid(
      "request",
      "Invalid program creation request."
    );
  }

  if (!validatePayloadSize(value)) {
    return invalid(
      "request",
      "The request exceeds the permitted size."
    );
  }

  const errors = validateRequestFields(
    value,
    [
      "organizationId",
      "program",
      "changeReason",
    ]
  );

  const organizationId =
    value.organizationId;

  const program =
    validateProgramProfile(value.program);

  const reason =
    validateProgramChangeReason(
      value.changeReason
    );

  if (!isValidProgramId(organizationId)) {
    errors.push({
      field: "organizationId",
      message:
        "A valid parent organization identifier is required.",
    });
  }

  if (!program.valid) {
    errors.push(...program.errors);
  }

  if (!reason.valid) {
    errors.push(...reason.errors);
  }

  if (
    errors.length > 0 ||
    !isValidProgramId(organizationId) ||
    !program.valid ||
    !reason.valid
  ) {
    return {
      valid: false,
      errors,
    };
  }

  return valid({
    organizationId,
    program: program.data,
    changeReason: reason.data,
  });
}

/* =====================================================
   UPDATE PROGRAM REQUEST
   ===================================================== */

export function validateProgramUpdateRequest(
  value: unknown
): ProgramValidationResult<ProgramUpdateRequest> {
  if (!isRecord(value)) {
    return invalid(
      "request",
      "Invalid program update request."
    );
  }

  if (!validatePayloadSize(value)) {
    return invalid(
      "request",
      "The request exceeds the permitted size."
    );
  }

  const errors = validateRequestFields(
    value,
    [
      "programId",
      "expectedUpdatedAt",
      "changes",
      "changeReason",
    ]
  );

  const programId = value.programId;

  const expectedUpdatedAt =
    value.expectedUpdatedAt;

  const changes =
    validateProgramProfileChanges(
      value.changes
    );

  const reason =
    validateProgramChangeReason(
      value.changeReason
    );

  if (!isValidProgramId(programId)) {
    errors.push({
      field: "programId",
      message:
        "A valid program identifier is required.",
    });
  }

  if (
    !isValidProgramTimestamp(
      expectedUpdatedAt
    )
  ) {
    errors.push({
      field: "expectedUpdatedAt",
      message:
        "The program timestamp is invalid. Refresh the record.",
    });
  }

  if (!changes.valid) {
    errors.push(...changes.errors);
  }

  if (!reason.valid) {
    errors.push(...reason.errors);
  }

  if (
    errors.length > 0 ||
    !isValidProgramId(programId) ||
    !isValidProgramTimestamp(
      expectedUpdatedAt
    ) ||
    !changes.valid ||
    !reason.valid
  ) {
    return {
      valid: false,
      errors,
    };
  }

  return valid({
    programId,

    // Preserve original database timestamp precision.
    expectedUpdatedAt,

    changes: changes.data,
    changeReason: reason.data,
  });
}

/* =====================================================
   CHANGE COMPARISON
   ===================================================== */

function sameStringSet(
  first: readonly string[],
  second: readonly string[]
): boolean {
  const firstSet = new Set(first);
  const secondSet = new Set(second);

  return (
    firstSet.size === secondSet.size &&
    Array.from(firstSet).every(
      (item) => secondSet.has(item)
    )
  );
}

export function getChangedProgramFields(
  current: ExistingProgramProfile,
  changes: ProgramProfileChanges
): ProgramEditableField[] {
  return PROGRAM_EDITABLE_FIELDS.filter(
    (field) => {
      if (!hasOwn(changes, field)) {
        return false;
      }

      const previous = current[field];
      const proposed = changes[field];

      if (
        Array.isArray(previous) &&
        Array.isArray(proposed)
      ) {
        return !sameStringSet(
          previous,
          proposed
        );
      }

      return previous !== proposed;
    }
  );
}

export function buildProgramProfileChanges(
  current: ExistingProgramProfile,
  proposed: unknown
): ProgramValidationResult<ProgramProfileChanges> {
  if (!isRecord(proposed)) {
    return invalid(
      "changes",
      "Proposed program information is invalid."
    );
  }

  const fieldErrors =
    validateProgramFieldNames(proposed);

  if (fieldErrors.length > 0) {
    return {
      valid: false,
      errors: fieldErrors,
    };
  }

  const candidates: Record<
    string,
    unknown
  > = {};

  for (const field of PROGRAM_EDITABLE_FIELDS) {
    if (!hasOwn(proposed, field)) {
      continue;
    }

    const previous = current[field];
    const next = proposed[field];

    /*
      Preserve unchanged legacy classifications
      without requiring them to pass the newer
      category allowlist.
    */

    if (
      Array.isArray(previous) &&
      Array.isArray(next) &&
      next.every(
        (item) => typeof item === "string"
      )
    ) {
      if (
        sameStringSet(
          previous,
          next as string[]
        )
      ) {
        continue;
      }
    } else if (previous === next) {
      continue;
    }

    candidates[field] = next;
  }

  if (
    Object.keys(candidates).length === 0
  ) {
    return invalid(
      "changes",
      "No actual program changes were detected."
    );
  }

  const validation =
    validateProgramProfileChanges(
      candidates
    );

  if (!validation.valid) {
    return validation;
  }

  const changedFields =
    getChangedProgramFields(
      current,
      validation.data
    );

  if (changedFields.length === 0) {
    return invalid(
      "changes",
      "No actual program changes were detected."
    );
  }

  const changes =
    Object.fromEntries(
      changedFields.map((field) => [
        field,
        validation.data[field],
      ])
    ) as ProgramProfileChanges;

  return valid(changes);
}

/* =====================================================
   PROGRAM CREATION ELIGIBILITY
   ===================================================== */

export type ProgramCreationEligibilityInput = {
  canCreate: boolean;
  organizationActivityStatus: string;
  activeResearchInProgress: boolean;
};

export type ProgramEligibility = {
  eligible: boolean;
  blockers: string[];
};

export function getProgramCreationEligibility(
  input: ProgramCreationEligibilityInput
): ProgramEligibility {
  const blockers: string[] = [];

  if (!input.canCreate) {
    blockers.push(
      "Authorized program management access is required."
    );
  }

  if (
    !isAllowedValue(
      input.organizationActivityStatus,
      PROGRAM_ACTIVITY_STATUSES
    )
  ) {
    blockers.push(
      "The organization activity status could not be confirmed."
    );
  } else if (
    input.organizationActivityStatus ===
    "inactive"
  ) {
    blockers.push(
      "Programs cannot be created for inactive organizations."
    );
  }

  if (input.activeResearchInProgress) {
    blockers.push(
      "Organization research is currently in progress."
    );
  }

  return {
    eligible: blockers.length === 0,
    blockers,
  };
}

/* =====================================================
   PROGRAM EDITING ELIGIBILITY
   ===================================================== */

export type ProgramEditingEligibilityInput = {
  canEdit: boolean;
  organizationActivityStatus: string;
  activeResearchInProgress: boolean;
  verificationStatus: string;
  activityStatus: string;
  isPublished: boolean;
};

export function getProgramEditingEligibility(
  input: ProgramEditingEligibilityInput
): ProgramEligibility {
  const base =
    getProgramCreationEligibility({
      canCreate: input.canEdit,
      organizationActivityStatus:
        input.organizationActivityStatus,
      activeResearchInProgress:
        input.activeResearchInProgress,
    });

  const blockers = [...base.blockers];

  if (input.isPublished) {
    blockers.push(
      "Published programs must be unpublished before editing."
    );
  }

  if (
    !isAllowedValue(
      input.verificationStatus,
      PROGRAM_VERIFICATION_STATUSES
    )
  ) {
    blockers.push(
      "The program verification status could not be confirmed."
    );
  } else if (
    input.verificationStatus === "verified"
  ) {
    blockers.push(
      "Verified programs must be returned for additional review before editing."
    );
  }

  if (
    !isAllowedValue(
      input.activityStatus,
      PROGRAM_ACTIVITY_STATUSES
    )
  ) {
    blockers.push(
      "The program activity status could not be confirmed."
    );
  } else if (
    input.activityStatus === "inactive"
  ) {
    blockers.push(
      "Inactive programs must be reactivated before editing."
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

function hasValidResponseIdentity(
  value: Record<string, unknown>
): boolean {
  return (
    isValidProgramId(value.programId) &&
    isValidProgramId(value.organizationId) &&
    isValidProgramId(value.historyId) &&
    isNonEmptyString(value.programName) &&
    isNonEmptyString(value.organizationName) &&
    isValidProgramTimestamp(value.updatedAt)
  );
}

function hasRequiredSafeguards(
  value: Record<string, unknown>
): boolean {
  return (
    value.success === true &&
    value.isPublished === false &&
    value.organizationModified === false &&
    value.requiresHumanReview === true &&
    value.requiresSeparatePublicationApproval ===
      true &&
    value.canAutoPublish === false
  );
}

/* =====================================================
   CREATE RESPONSE VALIDATION
   ===================================================== */

export function validateProgramCreateResponse(
  value: unknown
): ProgramValidationResult<ProgramCreateResponse> {
  if (
    !isRecord(value) ||
    !hasValidResponseIdentity(value) ||
    !hasRequiredSafeguards(value) ||
    value.action !== "create_program" ||
    !isAllowedValue(
      value.programType,
      PROGRAM_TYPES
    ) ||
    value.verificationStatus !== "pending" ||
    value.activityStatus !== "unknown"
  ) {
    return invalid(
      "response",
      "The program creation response did not satisfy the required safeguards."
    );
  }

  return valid(
    value as unknown as ProgramCreateResponse
  );
}

/* =====================================================
   UPDATE RESPONSE VALIDATION
   ===================================================== */

export function validateProgramUpdateResponse(
  value: unknown
): ProgramValidationResult<ProgramUpdateResponse> {
  if (
    !isRecord(value) ||
    !hasValidResponseIdentity(value) ||
    !hasRequiredSafeguards(value)
  ) {
    return invalid(
      "response",
      "The program update response did not satisfy the required safeguards."
    );
  }

  if (
    value.action !== "update_program" &&
    value.action !== "update_classifications"
  ) {
    return invalid(
      "response",
      "Unexpected program update action."
    );
  }

  if (
    value.publicationModified !== false ||
    value.activityStatus !== "unknown"
  ) {
    return invalid(
      "response",
      "Unexpected program publication or activity status."
    );
  }

  if (
    value.previousActivityStatus !== "active" &&
    value.previousActivityStatus !== "unknown"
  ) {
    return invalid(
      "response",
      "Unexpected previous activity status."
    );
  }

  if (
    value.previousVerificationStatus !== "pending" &&
    value.previousVerificationStatus !== "researched" &&
    value.previousVerificationStatus !== "needs_review"
  ) {
    return invalid(
      "response",
      "Unexpected previous verification status."
    );
  }

  const expectedVerificationStatus =
    value.previousVerificationStatus ===
    "researched"
      ? "needs_review"
      : value.previousVerificationStatus;

  if (
    value.verificationStatus !==
    expectedVerificationStatus
  ) {
    return invalid(
      "response",
      "Unexpected program verification transition."
    );
  }

  if (
    !Array.isArray(value.changedFields) ||
    value.changedFields.length === 0 ||
    value.changedFields.length >
      PROGRAM_UPDATE_AUDIT_FIELDS.length ||
    value.changedFieldCount !==
      value.changedFields.length
  ) {
    return invalid(
      "response",
      "Invalid program change history information."
    );
  }

  const changedFields = value.changedFields;

  if (
    new Set(changedFields).size !==
      changedFields.length ||
    !changedFields.every((field) =>
      isAllowedValue(
        field,
        PROGRAM_UPDATE_AUDIT_FIELDS
      )
    )
  ) {
    return invalid(
      "response",
      "Unexpected or duplicate changed program fields."
    );
  }

  const editableChanges =
    changedFields.filter((field) =>
      isAllowedValue(
        field,
        PROGRAM_EDITABLE_FIELDS
      )
    );

  if (editableChanges.length === 0) {
    return invalid(
      "response",
      "No actual editable program changes were recorded."
    );
  }

  const classificationOnly =
    editableChanges.every(
      (field) =>
        field === "program_type" ||
        field === "ministry_interests"
    );

  const expectedAction =
    classificationOnly
      ? "update_classifications"
      : "update_program";

  if (value.action !== expectedAction) {
    return invalid(
      "response",
      "The program audit action does not match the recorded changes."
    );
  }

  if (
    value.previousVerificationStatus ===
      "researched" &&
    !changedFields.includes(
      "verification_status"
    )
  ) {
    return invalid(
      "response",
      "The verification status change was not recorded."
    );
  }

  if (
    value.previousActivityStatus ===
      "active" &&
    !changedFields.includes(
      "activity_status"
    )
  ) {
    return invalid(
      "response",
      "The activity status change was not recorded."
    );
  }

  return valid(
    value as unknown as ProgramUpdateResponse
  );
}

/* =====================================================
   DISPLAY UTILITIES
   ===================================================== */

export function formatProgramField(
  field: string
): string {
  return (
    PROGRAM_FIELD_LABELS[field] ??
    field
      .replace(/_/g, " ")
      .replace(
        /\b\w/g,
        (letter) => letter.toUpperCase()
      )
  );
}

export function formatProgramValidationErrors(
  errors: ProgramValidationError[]
): string {
  return errors
    .map((error) => error.message)
    .join(" ");
}

export function formatProgramValue(
  value: unknown
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not recorded";
  }

  if (Array.isArray(value)) {
    return value.length > 0
      ? value.map(String).join(", ")
      : "None assigned";
  }

  if (typeof value === "boolean") {
    return value
      ? "Yes"
      : "No";
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(
        value,
        null,
        2
      );
    } catch {
      return "Value unavailable";
    }
  }

  return String(value);
}
