
import "server-only";

import { randomUUID } from "node:crypto";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  isPhysicalUuid,
  normalizePhysicalStorageText,
  normalizePhysicalStorageUrl,
  type PhysicalStorageResult,
  type PhysicalActivityStatus,
  type PhysicalVerificationStatus,
} from "@/lib/physical-research-storage";

// =====================================================
// IDEABULB.AI
// P6.5 - PROGRAM AND SPIRITUAL INTEREST STORAGE
// =====================================================

// =====================================================
// SPIRITUAL INTEREST CATEGORIES
// =====================================================

export type PhysicalInterestCode =
  | "bible_theology"
  | "worship_prayer"
  | "community_fellowship"
  | "spiritual_growth"
  | "faith_exploration"
  | "social_justice_service"
  | "meditation_reflection"
  | "lgbtq_spirituality";

export type PhysicalProgramType =
  | "worship_service"
  | "bible_study"
  | "religious_text_study"
  | "theological_discussion"
  | "religious_education"
  | "prayer_group"
  | "small_group"
  | "fellowship"
  | "spiritual_formation"
  | "mentoring"
  | "faith_exploration"
  | "social_justice"
  | "community_outreach"
  | "food_assistance"
  | "volunteer_service"
  | "meditation"
  | "contemplative_prayer"
  | "retreat"
  | "lgbtq_ministry"
  | "support_group"
  | "youth_ministry"
  | "young_adult_ministry"
  | "family_ministry"
  | "interfaith_dialogue"
  | "pastoral_care"
  | "workshop"
  | "community_event"
  | "other";

export type PhysicalProgramDeliveryMode =
  | "in_person"
  | "online"
  | "hybrid"
  | "unknown";

export type PhysicalProgramParticipationScope =
  | "open_to_public"
  | "members_only"
  | "invitation_only"
  | "restricted_group"
  | "unknown";

export type PhysicalProgramAccessType =
  | "free"
  | "paid"
  | "donation"
  | "unknown";

export type PhysicalProgramScheduleStatus =
  | "current"
  | "outdated"
  | "seasonal"
  | "unknown";

export type PhysicalProgramRecurrence =
  | "one_time"
  | "daily"
  | "weekly"
  | "biweekly"
  | "monthly"
  | "seasonal"
  | "ongoing"
  | "irregular"
  | "unknown";

export type PhysicalInterestClassificationStatus =
  | "unverified"
  | "evidence_supported"
  | "verified"
  | "conflicting"
  | "rejected";

export type PhysicalProgramDiscoverySource =
  | "manual"
  | "google_places"
  | "brave_search"
  | "official_directory"
  | "official_website"
  | "community_submission"
  | "import";

// =====================================================
// DATABASE RECORDS
// =====================================================

export interface PhysicalInterestCategoryRecord {
  code: PhysicalInterestCode;
  label: string;
  description: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PhysicalProgramTypeRecord {
  code: PhysicalProgramType;
  label: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PhysicalProgramRecord {
  id: string;
  congregation_id: string;
  location_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  program_type: PhysicalProgramType;
  delivery_mode: PhysicalProgramDeliveryMode;
  participation_scope: PhysicalProgramParticipationScope;
  access_type: PhysicalProgramAccessType;
  registration_required: boolean | null;
  participation_url: string | null;
  registration_url: string | null;
  program_website: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  audience_tags: string[];
  languages: string[];
  keywords: string[];
  schedule_description: string | null;
  schedule_status: PhysicalProgramScheduleStatus;
  recurrence_type: PhysicalProgramRecurrence;
  timezone: string | null;
  starts_at: string | null;
  ends_at: string | null;
  schedule_reviewed_at: string | null;
  venue_name: string | null;
  venue_address: string | null;
  accessibility_details: string | null;
  discovery_source: PhysicalProgramDiscoverySource;
  activity_status: PhysicalActivityStatus;
  verification_status: PhysicalVerificationStatus;
  last_researched_at: string | null;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhysicalProgramInterestRecord {
  id: string;
  program_id: string;
  interest_code: PhysicalInterestCode;
  classification_status:
    PhysicalInterestClassificationStatus;
  classification_reason: string | null;
  evidence_summary: string | null;
  last_researched_at: string | null;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================
// STORAGE INPUTS
// =====================================================

export interface CreatePhysicalProgramInput {
  congregationId: string;
  locationId?: string | null;
  name: string;
  description?: string | null;
  programType?: PhysicalProgramType;
  deliveryMode?: PhysicalProgramDeliveryMode;
  participationScope?: PhysicalProgramParticipationScope;
  accessType?: PhysicalProgramAccessType;
  registrationRequired?: boolean | null;
  participationUrl?: string | null;
  registrationUrl?: string | null;
  programWebsite?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  audienceTags?: string[];
  languages?: string[];
  keywords?: string[];
  scheduleDescription?: string | null;
  recurrenceType?: PhysicalProgramRecurrence;
  timezone?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  accessibilityDetails?: string | null;
  discoverySource: PhysicalProgramDiscoverySource;
}

export interface CreatePhysicalProgramInterestInput {
  congregationId: string;
  programId: string;
  interestCode: PhysicalInterestCode;
  classificationReason?: string | null;
}

export interface PhysicalProgramWithInterests {
  program: PhysicalProgramRecord;
  interests: PhysicalProgramInterestRecord[];
  requiresHumanReview: true;
  canAutoPublish: false;
}

export interface PhysicalProgramCreationResult {
  program: PhysicalProgramRecord;
  created: boolean;
  existingRecord: boolean;
}

export interface PhysicalInterestCreationResult {
  classification: PhysicalProgramInterestRecord;
  created: boolean;
  existingRecord: boolean;
}

// =====================================================
// VALIDATION CONSTANTS
// =====================================================

const DELIVERY_MODES = new Set([
  "in_person",
  "online",
  "hybrid",
  "unknown",
]);

const PARTICIPATION_SCOPES = new Set([
  "open_to_public",
  "members_only",
  "invitation_only",
  "restricted_group",
  "unknown",
]);

const ACCESS_TYPES = new Set([
  "free",
  "paid",
  "donation",
  "unknown",
]);

const RECURRENCE_TYPES = new Set([
  "one_time",
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "seasonal",
  "ongoing",
  "irregular",
  "unknown",
]);

const DISCOVERY_SOURCES = new Set([
  "manual",
  "google_places",
  "brave_search",
  "official_directory",
  "official_website",
  "community_submission",
  "import",
]);

// =====================================================
// VALIDATION HELPERS
// =====================================================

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

  return (
    normalizePhysicalStorageText(value, limit) === null
  );
}

function invalidOptionalUrl(
  value: unknown
): boolean {
  if (value == null) return false;

  if (
    typeof value === "string" &&
    value.trim() === ""
  ) {
    return false;
  }

  return normalizePhysicalStorageUrl(value) === null;
}

function normalizeProgramDate(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  // Require an explicit timezone to avoid
  // interpreting local dates incorrectly.

  if (
    !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(
      value
    )
  ) {
    return null;
  }

  const date = new Date(value);

  return Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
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

function normalizeProgramTags(
  values: unknown,
  maximumItems: number
): string[] | null {
  if (values === undefined) return [];

  if (
    !Array.isArray(values) ||
    values.length > maximumItems
  ) {
    return null;
  }

  const normalized: string[] = [];

  for (const value of values) {
    const text = normalizePhysicalStorageText(
      value,
      150
    );

    if (!text) return null;

    normalized.push(text);
  }

  return [...new Set(normalized)];
}

function validTimezone(
  value: string | null
): boolean {
  if (!value) return true;

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: value,
    });

    return true;
  } catch {
    return false;
  }
}

function sameIdentifier(
  first: string,
  second: string
): boolean {
  return (
    first.toLowerCase() === second.toLowerCase()
  );
}

// =====================================================
// PROGRAM SLUG
// =====================================================

export function createPhysicalProgramSlug(
  name: string
): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 220)
    .replace(/-+$/g, "");

  return `${base || "program"}-${randomUUID()}`;
}

// =====================================================
// LIST ACTIVE SPIRITUAL INTEREST CATEGORIES
// =====================================================

export async function getPhysicalInterestCategories(): Promise<
  PhysicalStorageResult<
    PhysicalInterestCategoryRecord[]
  >
> {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_interest_categories")
      .select("*")
      .eq("is_active", true)
      .order("display_order")
      .order("code");

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalInterestCategories"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalInterestCategoryRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalInterestCategories"
    );
  }
}

// =====================================================
// GET SPIRITUAL INTEREST CATEGORY
// =====================================================

export async function getPhysicalInterestCategory(
  interestCode: PhysicalInterestCode
): Promise<
  PhysicalStorageResult<
    PhysicalInterestCategoryRecord | null
  >
> {
  if (
    typeof interestCode !== "string" ||
    !interestCode.trim()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid spiritual interest category."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_interest_categories")
      .select("*")
      .eq("code", interestCode)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalInterestCategory"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalInterestCategoryRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalInterestCategory"
    );
  }
}

// =====================================================
// LIST ACTIVE PROGRAM TYPES
// =====================================================

export async function getPhysicalProgramTypes(): Promise<
  PhysicalStorageResult<
    PhysicalProgramTypeRecord[]
  >
> {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_program_types")
      .select("*")
      .eq("is_active", true)
      .order("label")
      .order("code");

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalProgramTypes"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalProgramTypeRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalProgramTypes"
    );
  }
}

// =====================================================
// GET PROGRAM TYPE
// =====================================================

export async function getPhysicalProgramType(
  programType: PhysicalProgramType
): Promise<
  PhysicalStorageResult<
    PhysicalProgramTypeRecord | null
  >
> {
  if (
    typeof programType !== "string" ||
    !programType.trim()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program type."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_program_types")
      .select("*")
      .eq("code", programType)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalProgramType"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalProgramTypeRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalProgramType"
    );
  }
}

// =====================================================
// GET PROGRAM BY IDENTIFIER
// =====================================================

export async function getPhysicalProgram(
  programId: string
): Promise<
  PhysicalStorageResult<
    PhysicalProgramRecord | null
  >
> {
  if (!isPhysicalUuid(programId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_programs")
      .select("*")
      .eq("id", programId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalProgram"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalProgramRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalProgram"
    );
  }
}

// =====================================================
// VERIFY PROGRAM OWNERSHIP
// =====================================================

async function requireOwnedPhysicalProgram(
  congregationId: string,
  programId: string
): Promise<
  PhysicalStorageResult<
    PhysicalProgramRecord
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !isPhysicalUuid(programId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation or program identifier."
    );
  }

  const result = await getPhysicalProgram(programId);

  if (!result.success) return result;

  if (!result.data) {
    return physicalStorageFailure(
      "RECORD_NOT_FOUND",
      "Program does not exist."
    );
  }

  if (
    !sameIdentifier(
      result.data.congregation_id,
      congregationId
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Program belongs to another congregation."
    );
  }

  return physicalStorageSuccess(result.data);
}

// =====================================================
// FIND EXISTING PROGRAM
//
// Exact case-insensitive name and campus matching.
// No automatic cross-campus merging.
// =====================================================

export async function findExistingPhysicalProgram(
  congregationId: string,
  locationId: string | null,
  name: string
): Promise<
  PhysicalStorageResult<
    PhysicalProgramRecord | null
  >
> {
  const normalizedName =
    normalizePhysicalStorageText(name, 250);

  if (
    !isPhysicalUuid(congregationId) ||
    !normalizedName ||
    (
      locationId !== null &&
      !isPhysicalUuid(locationId)
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program lookup parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    for (
      let offset = 0;
      offset <= 10000;
      offset += 100
    ) {
      let query = supabase
        .from("physical_programs")
        .select("*")
        .eq("congregation_id", congregationId);

      query = locationId
        ? query.eq("location_id", locationId)
        : query.is("location_id", null);

      const { data, error } = await query
        .order("id")
        .range(offset, offset + 99);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "findExistingPhysicalProgram"
        );
      }

      const programs =
        (data ?? []) as PhysicalProgramRecord[];

      const existing = programs.find(
        (program) =>
          program.name.trim().toLowerCase() ===
          normalizedName.toLowerCase()
      );

      if (existing) {
        return physicalStorageSuccess(existing);
      }

      if (programs.length < 100) {
        return physicalStorageSuccess(null);
      }
    }

    return physicalStorageFailure(
      "DATABASE_ERROR",
      "Program lookup exceeded the supported limit."
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "findExistingPhysicalProgram"
    );
  }
}

// =====================================================
// CREATE UNPUBLISHED PROGRAM
//
// Only independently sourced or authorized
// persistent content may be supplied.
//
// Research does not establish publication eligibility.
// =====================================================

export async function createPhysicalProgram(
  input: CreatePhysicalProgramInput
): Promise<
  PhysicalStorageResult<
    PhysicalProgramCreationResult
  >
> {
  if (
    !input ||
    !isPhysicalUuid(input.congregationId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation identifier."
    );
  }

  const locationId = input.locationId ?? null;

  if (
    locationId !== null &&
    !isPhysicalUuid(locationId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid campus identifier."
    );
  }

  const name =
    normalizePhysicalStorageText(
      input.name,
      250
    );

  const programType =
    input.programType ?? "other";

  const deliveryMode =
    input.deliveryMode ?? "unknown";

  const participationScope =
    input.participationScope ?? "unknown";

  const accessType =
    input.accessType ?? "unknown";

  const recurrenceType =
    input.recurrenceType ?? "unknown";

  if (
    !name ||
    !DELIVERY_MODES.has(deliveryMode) ||
    !PARTICIPATION_SCOPES.has(participationScope) ||
    !ACCESS_TYPES.has(accessType) ||
    !RECURRENCE_TYPES.has(recurrenceType) ||
    !DISCOVERY_SOURCES.has(input.discoverySource)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program information."
    );
  }

  if (input.discoverySource === "google_places") {
    return physicalStorageFailure(
      "PERMISSION_DENIED",
      "Google Places discovery alone cannot establish a program."
    );
  }

  if (
    input.registrationRequired != null &&
    typeof input.registrationRequired !== "boolean"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid registration requirement."
    );
  }

  const optionalFields: Array<
    [unknown, number]
  > = [
    [input.description, 5000],
    [input.contactName, 250],
    [input.contactEmail, 320],
    [input.contactPhone, 100],
    [input.scheduleDescription, 2000],
    [input.timezone, 100],
    [input.venueName, 250],
    [input.venueAddress, 1000],
    [input.accessibilityDetails, 2000],
  ];

  if (
    optionalFields.some(
      ([value, limit]) =>
        invalidOptionalText(value, limit)
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid optional program information."
    );
  }

  if (
    invalidOptionalUrl(input.participationUrl) ||
    invalidOptionalUrl(input.registrationUrl) ||
    invalidOptionalUrl(input.programWebsite)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program URL."
    );
  }

  const audienceTags = normalizeProgramTags(
    input.audienceTags,
    30
  );

  const languages = normalizeProgramTags(
    input.languages,
    20
  );

  const keywords = normalizeProgramTags(
    input.keywords,
    50
  );

  if (
    audienceTags === null ||
    languages === null ||
    keywords === null
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program tags or languages."
    );
  }

  const startsAt =
    input.startsAt == null
      ? null
      : normalizeProgramDate(input.startsAt);

  const endsAt =
    input.endsAt == null
      ? null
      : normalizeProgramDate(input.endsAt);

  if (
    (input.startsAt != null && !startsAt) ||
    (input.endsAt != null && !endsAt)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Program dates require valid timestamps and timezones."
    );
  }

  if (
    startsAt &&
    endsAt &&
    new Date(endsAt).getTime() <=
      new Date(startsAt).getTime()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Program end date must follow its start date."
    );
  }

  const timezone =
    normalizePhysicalStorageText(
      input.timezone,
      100
    );

  if (!validTimezone(timezone)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program timezone."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    // Confirm parent congregation exists.

    const {
      data: congregation,
      error: congregationError,
    } = await supabase
      .from("physical_congregations")
      .select("id")
      .eq("id", input.congregationId)
      .maybeSingle();

    if (congregationError) {
      return mapPhysicalStorageError(
        congregationError,
        "createPhysicalProgram.congregation"
      );
    }

    if (!congregation) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Parent congregation does not exist."
      );
    }

    // Confirm campus belongs to the congregation.

    if (locationId) {
      const {
        data: location,
        error: locationError,
      } = await supabase
        .from("physical_locations")
        .select("id")
        .eq("id", locationId)
        .eq(
          "congregation_id",
          input.congregationId
        )
        .maybeSingle();

      if (locationError) {
        return mapPhysicalStorageError(
          locationError,
          "createPhysicalProgram.location"
        );
      }

      if (!location) {
        return physicalStorageFailure(
          "INVALID_INPUT",
          "Campus does not belong to this congregation."
        );
      }
    }

    // Confirm program type is active.

    const type =
      await getPhysicalProgramType(programType);

    if (!type.success) return type;

    if (!type.data) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Unsupported or inactive program type."
      );
    }

    // Prevent duplicate program records.

    const existing =
      await findExistingPhysicalProgram(
        input.congregationId,
        locationId,
        name
      );

    if (!existing.success) return existing;

    if (existing.data) {
      return physicalStorageSuccess({
        program: existing.data,
        created: false,
        existingRecord: true,
      });
    }

    const { data, error } = await supabase
      .from("physical_programs")
      .insert({
        congregation_id:
          input.congregationId,

        location_id: locationId,

        name,

        slug: createPhysicalProgramSlug(name),

        description:
          normalizePhysicalStorageText(
            input.description,
            5000
          ),

        program_type: programType,

        delivery_mode: deliveryMode,

        participation_scope: participationScope,

        access_type: accessType,

        registration_required:
          input.registrationRequired ?? null,

        participation_url:
          normalizePhysicalStorageUrl(
            input.participationUrl
          ),

        registration_url:
          normalizePhysicalStorageUrl(
            input.registrationUrl
          ),

        program_website:
          normalizePhysicalStorageUrl(
            input.programWebsite
          ),

        contact_name:
          normalizePhysicalStorageText(
            input.contactName,
            250
          ),

        contact_email:
          normalizePhysicalStorageText(
            input.contactEmail,
            320
          ),

        contact_phone:
          normalizePhysicalStorageText(
            input.contactPhone,
            100
          ),

        audience_tags: audienceTags,

        languages,

        keywords,

        schedule_description:
          normalizePhysicalStorageText(
            input.scheduleDescription,
            2000
          ),

        schedule_status: "unknown",

        recurrence_type: recurrenceType,

        timezone,

        starts_at: startsAt,

        ends_at: endsAt,

        schedule_reviewed_at: null,

        venue_name:
          normalizePhysicalStorageText(
            input.venueName,
            250
          ),

        venue_address:
          normalizePhysicalStorageText(
            input.venueAddress,
            1000
          ),

        accessibility_details:
          normalizePhysicalStorageText(
            input.accessibilityDetails,
            2000
          ),

        discovery_source:
          input.discoverySource,

        activity_status: "unknown",

        verification_status: "pending",

        last_researched_at: null,

        last_reviewed_at: null,

        next_review_at: null,

        is_published: false,

        published_at: null,
      })
      .select("*")
      .single();

    if (error) {
      // Handle concurrent duplicate creation.

      if (error.code === "23505") {
        const duplicate =
          await findExistingPhysicalProgram(
            input.congregationId,
            locationId,
            name
          );

        if (!duplicate.success) {
          return duplicate;
        }

        if (duplicate.data) {
          return physicalStorageSuccess({
            program: duplicate.data,
            created: false,
            existingRecord: true,
          });
        }
      }

      return mapPhysicalStorageError(
        error,
        "createPhysicalProgram"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Program could not be created."
      );
    }

    return physicalStorageSuccess({
      program: data as PhysicalProgramRecord,
      created: true,
      existingRecord: false,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalProgram"
    );
  }
}

// =====================================================
// LIST CONGREGATION PROGRAMS
//
// Internal storage access only.
// Not a public search function.
// =====================================================

export async function getPhysicalCongregationPrograms(
  congregationId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalProgramRecord[]
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program listing parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_programs")
      .select("*")
      .eq("congregation_id", congregationId)
      .order("name")
      .order("id")
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalCongregationPrograms"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalProgramRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCongregationPrograms"
    );
  }
}

// =====================================================
// LIST CAMPUS PROGRAMS
//
// Congregation-wide programs are not automatically
// assigned to every campus.
// =====================================================

export async function getPhysicalCampusPrograms(
  congregationId: string,
  locationId: string,
  limit = 100,
  offset = 0
): Promise<
  PhysicalStorageResult<
    PhysicalProgramRecord[]
  >
> {
  if (
    !isPhysicalUuid(congregationId) ||
    !isPhysicalUuid(locationId) ||
    !validPagination(limit, offset)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid campus program parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_programs")
      .select("*")
      .eq("congregation_id", congregationId)
      .eq("location_id", locationId)
      .order("name")
      .order("id")
      .range(offset, offset + limit - 1);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalCampusPrograms"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalProgramRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCampusPrograms"
    );
  }
}

// =====================================================
// GET EXISTING PROGRAM INTEREST CLASSIFICATION
// =====================================================

export async function getPhysicalProgramInterest(
  programId: string,
  interestCode: PhysicalInterestCode
): Promise<
  PhysicalStorageResult<
    PhysicalProgramInterestRecord | null
  >
> {
  if (
    !isPhysicalUuid(programId) ||
    typeof interestCode !== "string" ||
    !interestCode.trim()
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program interest parameters."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_program_interests")
      .select("*")
      .eq("program_id", programId)
      .eq("interest_code", interestCode)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalProgramInterest"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalProgramInterestRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalProgramInterest"
    );
  }
}

// =====================================================
// CREATE PROPOSED SPIRITUAL INTEREST CLASSIFICATION
//
// New classifications remain unverified.
// Program type alone is not verification evidence.
// =====================================================

export async function createPhysicalProgramInterest(
  input: CreatePhysicalProgramInterestInput
): Promise<
  PhysicalStorageResult<
    PhysicalInterestCreationResult
  >
> {
  if (
    !input ||
    !isPhysicalUuid(input.congregationId) ||
    !isPhysicalUuid(input.programId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program interest information."
    );
  }

  if (
    invalidOptionalText(
      input.classificationReason,
      3000
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid classification reason."
    );
  }

  const program =
    await requireOwnedPhysicalProgram(
      input.congregationId,
      input.programId
    );

  if (!program.success) return program;

  const category =
    await getPhysicalInterestCategory(
      input.interestCode
    );

  if (!category.success) return category;

  if (!category.data) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported or inactive spiritual interest."
    );
  }

  try {
    const existing =
      await getPhysicalProgramInterest(
        input.programId,
        input.interestCode
      );

    if (!existing.success) return existing;

    if (existing.data) {
      // Never overwrite a reviewed or rejected
      // classification during research.

      return physicalStorageSuccess({
        classification: existing.data,
        created: false,
        existingRecord: true,
      });
    }

    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_program_interests")
      .insert({
        program_id: input.programId,

        interest_code: input.interestCode,

        classification_status: "unverified",

        classification_reason:
          normalizePhysicalStorageText(
            input.classificationReason,
            3000
          ),

        evidence_summary: null,

        last_researched_at: null,

        last_reviewed_at: null,

        next_review_at: null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        const duplicate =
          await getPhysicalProgramInterest(
            input.programId,
            input.interestCode
          );

        if (!duplicate.success) {
          return duplicate;
        }

        if (duplicate.data) {
          return physicalStorageSuccess({
            classification: duplicate.data,
            created: false,
            existingRecord: true,
          });
        }
      }

      return mapPhysicalStorageError(
        error,
        "createPhysicalProgramInterest"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Interest classification could not be created."
      );
    }

    return physicalStorageSuccess({
      classification:
        data as PhysicalProgramInterestRecord,

      created: true,

      existingRecord: false,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalProgramInterest"
    );
  }
}

// =====================================================
// GET ALL PROGRAM INTEREST CLASSIFICATIONS
// =====================================================

export async function getPhysicalProgramInterests(
  programId: string
): Promise<
  PhysicalStorageResult<
    PhysicalProgramInterestRecord[]
  >
> {
  if (!isPhysicalUuid(programId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid program identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_program_interests")
      .select("*")
      .eq("program_id", programId)
      .order("interest_code")
      .order("id");

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalProgramInterests"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalProgramInterestRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalProgramInterests"
    );
  }
}

// =====================================================
// RECORD RESEARCH-SUPPORTED INTEREST CLASSIFICATION
//
// Requires a matching current evidence record.
//
// Does not verify or publish the classification.
// Reviewed classifications cannot be overwritten.
// =====================================================

export async function markPhysicalProgramInterestEvidenceSupported(
  congregationId: string,
  programId: string,
  interestCode: PhysicalInterestCode
): Promise<
  PhysicalStorageResult<
    PhysicalProgramInterestRecord
  >
> {
  const program =
    await requireOwnedPhysicalProgram(
      congregationId,
      programId
    );

  if (!program.success) return program;

  const category =
    await getPhysicalInterestCategory(
      interestCode
    );

  if (!category.success) return category;

  if (!category.data) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Spiritual interest is unavailable."
    );
  }

  const classification =
    await getPhysicalProgramInterest(
      programId,
      interestCode
    );

  if (!classification.success) {
    return classification;
  }

  if (!classification.data) {
    return physicalStorageFailure(
      "RECORD_NOT_FOUND",
      "Interest classification does not exist."
    );
  }

  if (
    ![
      "unverified",
      "evidence_supported",
    ].includes(
      classification.data.classification_status
    ) ||
    classification.data.last_reviewed_at !== null
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "Reviewed or conflicting classifications require administrative action."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    // Use the existing database evidence validation
    // function instead of trusting an AI classification.

    const {
      data: supported,
      error: evidenceError,
    } = await supabase.rpc(
      "physical_has_interest_evidence",
      {
        p_congregation_id: congregationId,
        p_program_id: programId,
        p_program_interest_id:
          classification.data.id,
        p_interest_code: interestCode,
      }
    );

    if (evidenceError) {
      return mapPhysicalStorageError(
        evidenceError,
        "markPhysicalProgramInterestEvidenceSupported.validation"
      );
    }

    if (supported !== true) {
      return physicalStorageFailure(
        "CONFLICT",
        "Current supporting evidence is required."
      );
    }

    const {
      data: evidence,
      error: summaryError,
    } = await supabase
      .from("physical_current_evidence")
      .select(
        "evidence_summary,claimed_value,authority_status"
      )
      .eq("congregation_id", congregationId)
      .eq("program_id", programId)
      .eq(
        "program_interest_id",
        classification.data.id
      )
      .eq("target_scope", "program_interest")
      .eq("field_code", "program_interest")
      .eq("evidence_direction", "supports")
      .eq("evidence_status", "supported")
      .in("authority_status", [
        "official_congregation",
        "official_denomination",
      ])
      .order("reviewed_at", {
        ascending: false,
      })
      .limit(100);

    if (summaryError) {
      return mapPhysicalStorageError(
        summaryError,
        "markPhysicalProgramInterestEvidenceSupported.evidence"
      );
    }

    const normalize = (value: string) =>
      value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const acceptedValues = new Set([
      normalize(interestCode),
      normalize(category.data.label),
    ]);

    const matchingEvidence = (evidence ?? []).find(
      (record) =>
        typeof record.claimed_value === "string" &&
        acceptedValues.has(
          normalize(record.claimed_value)
        )
    );

    const summary =
      normalizePhysicalStorageText(
        matchingEvidence?.evidence_summary,
        5000
      );

    if (!summary || summary.length < 20) {
      return physicalStorageFailure(
        "CONFLICT",
        "A sufficient supporting evidence summary is required."
      );
    }

    const { data, error } = await supabase
      .from("physical_program_interests")
      .update({
        classification_status:
          "evidence_supported",

        evidence_summary: summary,

        last_researched_at:
          new Date().toISOString(),
      })
      .eq("id", classification.data.id)
      .eq("program_id", programId)
      .eq(
        "updated_at",
        classification.data.updated_at
      )
      .is("last_reviewed_at", null)
      .in("classification_status", [
        "unverified",
        "evidence_supported",
      ])
      .select("*")
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "markPhysicalProgramInterestEvidenceSupported"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "CONFLICT",
        "Classification changed during research."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalProgramInterestRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "markPhysicalProgramInterestEvidenceSupported"
    );
  }
}

// =====================================================
// GET PROGRAM WITH SPIRITUAL INTERESTS
// =====================================================

export async function getPhysicalProgramWithInterests(
  congregationId: string,
  programId: string
): Promise<
  PhysicalStorageResult<
    PhysicalProgramWithInterests
  >
> {
  const program =
    await requireOwnedPhysicalProgram(
      congregationId,
      programId
    );

  if (!program.success) return program;

  const interests =
    await getPhysicalProgramInterests(
      programId
    );

  if (!interests.success) return interests;

  return physicalStorageSuccess({
    program: program.data,
    interests: interests.data,
    requiresHumanReview: true,
    canAutoPublish: false,
  });
}

// =====================================================
// PROGRAM STORAGE HEALTH CHECK
//
// Read-only database connectivity check.
// Does not create temporary or permanent records.
// =====================================================

export async function checkPhysicalProgramStorage(): Promise<
  PhysicalStorageResult<{
    databaseConnected: true;
    programStorageAvailable: true;
    interestStorageAvailable: true;
    activeProgramTypes: number;
    activeInterestCategories: number;
    automaticPublicationEnabled: false;
    checkedAt: string;
  }>
> {
  try {
    const supabase = getPhysicalStorageClient();

    const [
      categories,
      types,
      programs,
      interests,
    ] = await Promise.all([
      getPhysicalInterestCategories(),

      getPhysicalProgramTypes(),

      supabase
        .from("physical_programs")
        .select("id")
        .limit(1),

      supabase
        .from("physical_program_interests")
        .select("id")
        .limit(1),
    ]);

    if (!categories.success) return categories;

    if (!types.success) return types;

    if (programs.error) {
      return mapPhysicalStorageError(
        programs.error,
        "checkPhysicalProgramStorage.programs"
      );
    }

    if (interests.error) {
      return mapPhysicalStorageError(
        interests.error,
        "checkPhysicalProgramStorage.interests"
      );
    }

    return physicalStorageSuccess({
      databaseConnected: true,

      programStorageAvailable: true,

      interestStorageAvailable: true,

      activeProgramTypes: types.data.length,

      activeInterestCategories:
        categories.data.length,

      automaticPublicationEnabled: false,

      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "checkPhysicalProgramStorage"
    );
  }
}
