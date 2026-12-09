
import "server-only";

import { randomUUID } from "node:crypto";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  isPhysicalUuid,
  isPhysicalCoordinate,
  normalizePhysicalState,
  normalizePhysicalStorageText,
  normalizePhysicalStorageUrl,
  type PhysicalStorageResult,
  type PhysicalActivityStatus,
  type PhysicalVerificationStatus,
  type PhysicalAffirmationStatus,
} from "@/lib/physical-research-storage";

// =====================================================
// IDEABULB.AI
// P6.2 - CONGREGATION AND CAMPUS STORAGE
// =====================================================

export type PhysicalCongregationType =
  | "church"
  | "cathedral"
  | "chapel"
  | "synagogue"
  | "mosque"
  | "temple"
  | "gurdwara"
  | "faith_community"
  | "ministry"
  | "interfaith_community"
  | "other";

export type PhysicalDiscoverySource =
  | "google_places"
  | "brave_search"
  | "official_directory"
  | "official_website"
  | "manual"
  | "community_submission"
  | "import";

export type PhysicalReligion =
  | "Christianity"
  | "Judaism"
  | "Islam"
  | "Buddhism"
  | "Hinduism"
  | "Sikhism"
  | "Unitarian Universalism"
  | "Interfaith"
  | "Other"
  | "Not Verified";

export type PhysicalDenominationVerificationStatus =
  | "unverified"
  | "name_based"
  | "evidence_supported"
  | "verified"
  | "conflicting";

export interface PhysicalCongregationRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string | null;
  domain: string | null;
  logo_url: string | null;
  religion: PhysicalReligion;
  denomination: string;
  denomination_family: string;
  denomination_details: string | null;
  denomination_verification_status:
    PhysicalDenominationVerificationStatus;
  congregation_type: PhysicalCongregationType;
  affirmation_status: PhysicalAffirmationStatus;
  affirmation_details: string | null;
  affirmation_reviewed_at: string | null;
  activity_status: PhysicalActivityStatus;
  verification_status: PhysicalVerificationStatus;
  discovery_source: PhysicalDiscoverySource;
  ministry_interests: string[];
  languages: string[];
  keywords: string[];
  last_researched_at: string | null;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhysicalLocationRecord {
  id: string;
  congregation_id: string;
  campus_name: string | null;
  is_primary: boolean;
  address_line_1: string;
  address_line_2: string | null;
  formatted_address: string | null;
  city: string;
  state: string;
  postal_code: string | null;
  country_code: string;
  latitude: number;
  longitude: number;
  google_place_id: string | null;
  google_maps_url: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  service_schedule: string | null;
  timezone: string | null;
  activity_status: PhysicalActivityStatus;
  verification_status: PhysicalVerificationStatus;
  last_reviewed_at: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

// =====================================================
// STORAGE INPUTS
// =====================================================

export interface CreatePhysicalCongregationInput {
  name: string;
  website?: string | null;
  description?: string | null;
  congregationType?: PhysicalCongregationType;
  discoverySource: PhysicalDiscoverySource;
}

export interface CreatePhysicalLocationInput {
  congregationId: string;
  campusName?: string | null;
  isPrimary?: boolean;
  addressLine1: string;
  addressLine2?: string | null;
  formattedAddress?: string | null;
  city: string;
  state: string;
  postalCode?: string | null;
  latitude: number;
  longitude: number;
  googlePlaceId?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  timezone?: string | null;
}

export interface PhysicalCongregationWithLocations {
  congregation: PhysicalCongregationRecord;
  locations: PhysicalLocationRecord[];
}

export interface PhysicalLocationStorageResponse {
  location: PhysicalLocationRecord;
  created: boolean;
  existingRecord: boolean;
}

export interface PhysicalIdentityMatch {
  congregation: PhysicalCongregationRecord;
  location: PhysicalLocationRecord;
  matchedBy: "google_place_id";
}

// =====================================================
// VALIDATION
// =====================================================

const CONGREGATION_TYPES =
  new Set<PhysicalCongregationType>([
    "church",
    "cathedral",
    "chapel",
    "synagogue",
    "mosque",
    "temple",
    "gurdwara",
    "faith_community",
    "ministry",
    "interfaith_community",
    "other",
  ]);

const DISCOVERY_SOURCES =
  new Set<PhysicalDiscoverySource>([
    "google_places",
    "brave_search",
    "official_directory",
    "official_website",
    "manual",
    "community_submission",
    "import",
  ]);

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
    normalizePhysicalStorageText(
      value,
      limit
    ) === null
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

// =====================================================
// SLUG AND DOMAIN
// =====================================================

export function createPhysicalCongregationSlug(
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

  return `${base || "community"}-${randomUUID()}`;
}

export function getPhysicalWebsiteDomain(
  website: unknown
): string | null {
  const normalized =
    normalizePhysicalStorageUrl(website);

  if (!normalized) return null;

  try {
    return new URL(normalized)
      .hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
  } catch {
    return null;
  }
}

// =====================================================
// GET CONGREGATION
// =====================================================

export async function getPhysicalCongregationById(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalCongregationRecord | null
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
      .select("*")
      .eq("id", congregationId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalCongregationById"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalCongregationRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCongregationById"
    );
  }
}

// =====================================================
// GET CAMPUS
// =====================================================

export async function getPhysicalLocationById(
  locationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalLocationRecord | null
  >
> {
  if (!isPhysicalUuid(locationId)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid location identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_locations")
      .select("*")
      .eq("id", locationId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalLocationById"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalLocationRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalLocationById"
    );
  }
}

// =====================================================
// FIND CAMPUS BY GOOGLE PLACE ID
// =====================================================

export async function findPhysicalLocationByPlaceId(
  googlePlaceId: string
): Promise<
  PhysicalStorageResult<
    PhysicalLocationRecord | null
  >
> {
  const placeId =
    normalizePhysicalStorageText(
      googlePlaceId,
      512
    );

  if (!placeId) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid Google Place identifier."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_locations")
      .select("*")
      .eq("google_place_id", placeId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "findPhysicalLocationByPlaceId"
      );
    }

    return physicalStorageSuccess(
      data as PhysicalLocationRecord | null
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "findPhysicalLocationByPlaceId"
    );
  }
}

// =====================================================
// FIND EXISTING CONGREGATION AND CAMPUS
// =====================================================

export async function findPhysicalIdentityByPlaceId(
  googlePlaceId: string
): Promise<
  PhysicalStorageResult<
    PhysicalIdentityMatch | null
  >
> {
  const location =
    await findPhysicalLocationByPlaceId(
      googlePlaceId
    );

  if (!location.success) return location;

  if (!location.data) {
    return physicalStorageSuccess(null);
  }

  const congregation =
    await getPhysicalCongregationById(
      location.data.congregation_id
    );

  if (!congregation.success) {
    return congregation;
  }

  if (!congregation.data) {
    return physicalStorageFailure(
      "RECORD_NOT_FOUND",
      "Parent congregation was not found."
    );
  }

  return physicalStorageSuccess({
    congregation: congregation.data,
    location: location.data,
    matchedBy: "google_place_id",
  });
}

// =====================================================
// FIND POSSIBLE WEBSITE DOMAIN MATCHES
// =====================================================

export async function findPhysicalCongregationsByDomain(
  website: string
): Promise<
  PhysicalStorageResult<
    PhysicalCongregationRecord[]
  >
> {
  const domain =
    getPhysicalWebsiteDomain(website);

  if (!domain) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation website."
    );
  }

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_congregations")
      .select("*")
      .eq("domain", domain)
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .limit(100);

    if (error) {
      return mapPhysicalStorageError(
        error,
        "findPhysicalCongregationsByDomain"
      );
    }

    return physicalStorageSuccess(
      (data ?? []) as PhysicalCongregationRecord[]
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "findPhysicalCongregationsByDomain"
    );
  }
}

// =====================================================
// CREATE UNPUBLISHED CONGREGATION
//
// Only independently sourced or authorized
// persistent directory content may be supplied.
// =====================================================

export async function createPhysicalCongregation(
  input: CreatePhysicalCongregationInput
): Promise<
  PhysicalStorageResult<
    PhysicalCongregationRecord
  >
> {
  if (!input || typeof input !== "object") {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Congregation information is required."
    );
  }

  const name =
    normalizePhysicalStorageText(
      input.name,
      250
    );

  const congregationType =
    input.congregationType ?? "other";

  if (
    !name ||
    !CONGREGATION_TYPES.has(congregationType) ||
    !DISCOVERY_SOURCES.has(input.discoverySource)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid congregation information."
    );
  }

  if (
    invalidOptionalUrl(input.website) ||
    invalidOptionalText(input.description, 5000)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid website or description."
    );
  }

  const website =
    normalizePhysicalStorageUrl(input.website);

  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_congregations")
      .insert({
        name,

        slug:
          createPhysicalCongregationSlug(name),

        website,

        domain:
          getPhysicalWebsiteDomain(website),

        description:
          normalizePhysicalStorageText(
            input.description,
            5000
          ),

        congregation_type:
          congregationType,

        discovery_source:
          input.discoverySource,

        religion: "Not Verified",

        denomination: "Not Verified",

        denomination_family: "Not Verified",

        denomination_verification_status:
          "unverified",

        affirmation_status: "unverified",

        activity_status: "unknown",

        verification_status: "pending",

        ministry_interests: [],
        languages: [],
        keywords: [],

        last_researched_at: null,
        last_reviewed_at: null,
        next_review_at: null,

        is_published: false,
        published_at: null,
      })
      .select("*")
      .single();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "createPhysicalCongregation"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Congregation could not be created."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalCongregationRecord
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalCongregation"
    );
  }
}

// =====================================================
// GET CONGREGATION CAMPUSES
// =====================================================

export async function getPhysicalCongregationLocations(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalLocationRecord[]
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

    const locations: PhysicalLocationRecord[] = [];

    const pageSize = 100;

    for (
      let offset = 0;
      offset <= 10000;
      offset += pageSize
    ) {
      const { data, error } = await supabase
        .from("physical_locations")
        .select("*")
        .eq("congregation_id", congregationId)
        .order("is_primary", {
          ascending: false,
        })
        .order("created_at", {
          ascending: true,
        })
        .order("id", {
          ascending: true,
        })
        .range(
          offset,
          offset + pageSize - 1
        );

      if (error) {
        return mapPhysicalStorageError(
          error,
          "getPhysicalCongregationLocations"
        );
      }

      const page =
        (data ?? []) as PhysicalLocationRecord[];

      locations.push(...page);

      if (page.length < pageSize) {
        return physicalStorageSuccess(locations);
      }
    }

    return physicalStorageFailure(
      "DATABASE_ERROR",
      "Campus listing exceeds the supported limit."
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalCongregationLocations"
    );
  }
}

// =====================================================
// EXISTING CAMPUS OWNERSHIP CHECK
// =====================================================

function reuseExistingLocation(
  location: PhysicalLocationRecord,
  congregationId: string
): PhysicalStorageResult<
  PhysicalLocationStorageResponse
> {
  if (
    location.congregation_id.toLowerCase() !==
    congregationId.toLowerCase()
  ) {
    return physicalStorageFailure(
      "CONFLICT",
      "This campus belongs to another congregation."
    );
  }

  return physicalStorageSuccess({
    location,
    created: false,
    existingRecord: true,
  });
}

// =====================================================
// CREATE UNPUBLISHED CAMPUS
// =====================================================

export async function createPhysicalLocation(
  input: CreatePhysicalLocationInput
): Promise<
  PhysicalStorageResult<
    PhysicalLocationStorageResponse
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

  const addressLine1 =
    normalizePhysicalStorageText(
      input.addressLine1,
      500
    );

  const city =
    normalizePhysicalStorageText(
      input.city,
      150
    );

  const state =
    normalizePhysicalState(input.state);

  if (
    !addressLine1 ||
    !city ||
    !state ||
    !isPhysicalCoordinate(
      input.latitude,
      input.longitude
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid campus address or coordinates."
    );
  }

  if (
    input.isPrimary !== undefined &&
    typeof input.isPrimary !== "boolean"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid primary campus designation."
    );
  }

  const optionalFields: Array<
    [unknown, number]
  > = [
    [input.campusName, 250],
    [input.addressLine2, 500],
    [input.formattedAddress, 1000],
    [input.postalCode, 20],
    [input.googlePlaceId, 512],
    [input.phone, 100],
    [input.email, 320],
    [input.timezone, 100],
  ];

  if (
    optionalFields.some(
      ([value, limit]) =>
        invalidOptionalText(value, limit)
    ) ||
    invalidOptionalUrl(input.website)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid optional campus information."
    );
  }

  const placeId =
    normalizePhysicalStorageText(
      input.googlePlaceId,
      512
    );

  try {
    const congregation =
      await getPhysicalCongregationById(
        input.congregationId
      );

    if (!congregation.success) {
      return congregation;
    }

    if (!congregation.data) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Parent congregation does not exist."
      );
    }

    if (placeId) {
      const existing =
        await findPhysicalLocationByPlaceId(
          placeId
        );

      if (!existing.success) return existing;

      if (existing.data) {
        return reuseExistingLocation(
          existing.data,
          input.congregationId
        );
      }
    }

    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_locations")
      .insert({
        congregation_id:
          input.congregationId,

        campus_name:
          normalizePhysicalStorageText(
            input.campusName,
            250
          ),

        is_primary:
          input.isPrimary ?? false,

        address_line_1:
          addressLine1,

        address_line_2:
          normalizePhysicalStorageText(
            input.addressLine2,
            500
          ),

        formatted_address:
          normalizePhysicalStorageText(
            input.formattedAddress,
            1000
          ),

        city,
        state,

        postal_code:
          normalizePhysicalStorageText(
            input.postalCode,
            20
          ),

        country_code: "US",

        latitude:
          input.latitude,

        longitude:
          input.longitude,

        google_place_id:
          placeId,

        website:
          normalizePhysicalStorageUrl(
            input.website
          ),

        phone:
          normalizePhysicalStorageText(
            input.phone,
            100
          ),

        email:
          normalizePhysicalStorageText(
            input.email,
            320
          ),

        timezone:
          normalizePhysicalStorageText(
            input.timezone,
            100
          ),

        activity_status: "unknown",

        verification_status: "pending",

        last_reviewed_at: null,

        is_published: false,
      })
      .select("*")
      .single();

    if (error) {
      if (
        error.code === "23505" &&
        placeId
      ) {
        const existing =
          await findPhysicalLocationByPlaceId(
            placeId
          );

        if (!existing.success) {
          return existing;
        }

        if (existing.data) {
          return reuseExistingLocation(
            existing.data,
            input.congregationId
          );
        }
      }

      return mapPhysicalStorageError(
        error,
        "createPhysicalLocation"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Campus could not be created."
      );
    }

    return physicalStorageSuccess({
      location:
        data as PhysicalLocationRecord,

      created: true,

      existingRecord: false,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "createPhysicalLocation"
    );
  }
}

// =====================================================
// GET CONGREGATION WITH ALL CAMPUSES
// =====================================================

export async function getPhysicalCongregationWithLocations(
  congregationId: string
): Promise<
  PhysicalStorageResult<
    PhysicalCongregationWithLocations | null
  >
> {
  const congregation =
    await getPhysicalCongregationById(
      congregationId
    );

  if (!congregation.success) {
    return congregation;
  }

  if (!congregation.data) {
    return physicalStorageSuccess(null);
  }

  const locations =
    await getPhysicalCongregationLocations(
      congregationId
    );

  if (!locations.success) {
    return locations;
  }

  return physicalStorageSuccess({
    congregation: congregation.data,
    locations: locations.data,
  });
}
