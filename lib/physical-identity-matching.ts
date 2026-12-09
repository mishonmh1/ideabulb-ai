
import "server-only";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

import type {
  PhysicalGoogleDiscoveryCandidate,
} from "@/lib/physical-google-discovery";

import type {
  PhysicalDirectoryResult,
} from "@/lib/physical-directory-search";

// =====================================================
// IDEABULB.AI
// FIX 4 - PHYSICAL IDENTITY MATCHING
//
// Separate identity matching from public visibility.
//
// Existing unpublished congregations remain eligible
// for live discovery display.
//
// Possible campus relationships do not automatically
// create duplicate congregation records.
//
// No database writes.
// No automatic record creation.
// No automatic publication.
// =====================================================

// =====================================================
// CONFIGURATION
// =====================================================

export const PHYSICAL_IDENTITY_MATCHING_CONFIG = {
  maximumCandidates: 20,

  maximumVerifiedResults: 100,

  maximumDomainMatches: 100,

  maximumNameMatches: 100,

  maximumCampusMatches: 100,

  nearbyLocationMiles: 0.15,

  automaticMergeEnabled: false,

  automaticRecordCreationEnabled: false,

  automaticPublicationEnabled: false,
} as const;

// =====================================================
// TYPES
// =====================================================

export type PhysicalIdentityMatchStatus =
  | "unmatched"
  | "matched_verified_location"
  | "matched_existing_location"
  | "matched_unpublished_location"
  | "possible_existing_congregation"
  | "possible_additional_campus"
  | "possible_duplicate"
  | "duplicate_discovery"
  | "identity_conflict"
  | "identity_check_unavailable";

export type PhysicalIdentityMatchMethod =
  | "google_place_id"
  | "verified_result_place_id"
  | "website_domain"
  | "name_and_location"
  | "name_only"
  | "duplicate_input"
  | "none";

export interface PhysicalIdentityMatchingInput {
  candidates:
    PhysicalGoogleDiscoveryCandidate[];

  verifiedResults:
    PhysicalDirectoryResult[];
}

export interface PhysicalIdentityMatch {
  candidate:
    PhysicalGoogleDiscoveryCandidate;

  status:
    PhysicalIdentityMatchStatus;

  matchedBy:
    PhysicalIdentityMatchMethod;

  congregationId: string | null;

  locationId: string | null;

  possibleCongregationIds: string[];

  possibleLocationIds: string[];

  existingRecordFound: boolean;

  alreadyDisplayedAsVerified: boolean;

  eligibleForDiscoveryDisplay: boolean;

  eligibleForNewRecordConsideration: boolean;

  suppressFromDiscoveryResults: boolean;

  requiresIdentityReview: boolean;

  requiresHumanReview: true;

  canAutoMerge: false;

  canAutoPublish: false;

  reason: string;
}

export interface PhysicalIdentityMatchingReport {
  matches: PhysicalIdentityMatch[];

  inventoryMayBeIncomplete: boolean;

  statistics: {
    candidatesReceived: number;

    candidatesProcessed: number;

    unmatchedCandidates: number;

    existingLocations: number;

    unpublishedLocations: number;

    verifiedDuplicates: number;

    possibleDuplicates: number;

    possibleAdditionalCampuses: number;

    duplicateDiscoveries: number;

    identityConflicts: number;

    eligibleForDiscoveryDisplay: number;

    eligibleForNewRecordConsideration: number;

    unavailableIdentityChecks: number;
  };

  databaseModified: false;

  researchTriggered: false;

  publicationModified: false;

  requiresHumanReview: true;

  canAutoPublish: false;
}

// =====================================================
// INTERNAL DATABASE RECORDS
// =====================================================

interface IdentityCongregation {
  id: string;

  name: string;

  domain: string | null;

  website: string | null;

  is_published: boolean;

  verification_status: string;

  activity_status: string;
}

interface IdentityLocation {
  id: string;

  congregation_id: string;

  campus_name: string | null;

  google_place_id: string | null;

  latitude: number;

  longitude: number;

  is_published: boolean;

  verification_status: string;

  activity_status: string;
}

interface IdentityInventory {
  congregations: IdentityCongregation[];

  locations: IdentityLocation[];

  incomplete: boolean;
}

const CONGREGATION_COLUMNS = [
  "id",
  "name",
  "domain",
  "website",
  "is_published",
  "verification_status",
  "activity_status",
].join(",");

const LOCATION_COLUMNS = [
  "id",
  "congregation_id",
  "campus_name",
  "google_place_id",
  "latitude",
  "longitude",
  "is_published",
  "verification_status",
  "activity_status",
].join(",");

// =====================================================
// NORMALIZATION
// =====================================================

function normalizeName(
  value: unknown
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeDomain(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  try {
    const text = value.trim();

    const url = new URL(
      text.includes("://")
        ? text
        : `https://${text}`
    );

    if (
      !["http:", "https:"].includes(
        url.protocol
      ) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    const hostname = url.hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");

    if (
      !hostname ||
      hostname.length > 253 ||
      !hostname.includes(".")
    ) {
      return null;
    }

    // Shared hosting and social media domains
    // do not establish congregation identity.

    const sharedDomains = [
      "facebook.com",
      "instagram.com",
      "youtube.com",
      "youtu.be",
      "linktr.ee",
      "google.com",
      "maps.google.com",
      "wix.com",
      "wixsite.com",
      "wordpress.com",
      "blogspot.com",
      "weebly.com",
      "sites.google.com",
      "squarespace.com",
      "churchcenter.com",
      "planningcenteronline.com",
    ];

    if (
      sharedDomains.some(
        (domain) =>
          hostname === domain ||
          hostname.endsWith(`.${domain}`)
      )
    ) {
      return null;
    }

    return hostname;

  } catch {
    return null;
  }
}

function validCoordinates(
  latitude: unknown,
  longitude: unknown
): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function distanceMiles(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number {
  const radians = (value: number) =>
    value * Math.PI / 180;

  const deltaLatitude = radians(
    latitude2 - latitude1
  );

  const deltaLongitude = radians(
    longitude2 - longitude1
  );

  const a =
    Math.sin(deltaLatitude / 2) ** 2 +

    Math.cos(radians(latitude1)) *
    Math.cos(radians(latitude2)) *
    Math.sin(deltaLongitude / 2) ** 2;

  const clamped = Math.max(
    0,
    Math.min(1, a)
  );

  return (
    3958.7613 *
    2 *
    Math.atan2(
      Math.sqrt(clamped),
      Math.sqrt(1 - clamped)
    )
  );
}

function uniqueStrings(
  values: string[]
): string[] {
  return Array.from(
    new Set(values)
  );
}

function isValidCandidate(
  candidate:
    PhysicalGoogleDiscoveryCandidate
): boolean {
  return (
    Boolean(candidate) &&

    typeof candidate.googlePlaceId ===
      "string" &&

    candidate.googlePlaceId.trim().length > 0 &&

    candidate.googlePlaceId.length <= 512 &&

    typeof candidate.name === "string" &&

    candidate.name.trim().length > 0 &&

    candidate.name.length <= 500 &&

    validCoordinates(
      candidate.latitude,
      candidate.longitude
    ) &&

    candidate.source === "google_places" &&

    candidate.discoveryOnly === true &&

    candidate.verifiedMatch === false &&

    candidate.isPublished === false &&

    candidate.canAutoPublish === false
  );
}

// =====================================================
// VERIFIED LOCATION CHECK
// =====================================================

function isPublishedVerifiedLocation(
  location: IdentityLocation,
  congregation:
    IdentityCongregation | undefined
): boolean {
  return (
    location.is_published === true &&

    location.verification_status ===
      "verified" &&

    location.activity_status ===
      "active" &&

    congregation?.is_published === true &&

    congregation.verification_status ===
      "verified" &&

    congregation.activity_status ===
      "active"
  );
}

// =====================================================
// LOAD TARGETED IDENTITY INVENTORY
//
// Do not scan the entire physical directory.
//
// Look up only:
// - Relevant Google Place IDs
// - Matching website domains
// - Exact congregation names
// - Locations belonging to possible matches
// =====================================================

async function loadIdentityInventory(
  candidates:
    PhysicalGoogleDiscoveryCandidate[]
): Promise<
  PhysicalStorageResult<IdentityInventory>
> {
  try {
    const client =
      getPhysicalStorageClient();

    const congregations =
      new Map<
        string,
        IdentityCongregation
      >();

    const locations =
      new Map<
        string,
        IdentityLocation
      >();

    let incomplete = false;

    const placeIds =
      uniqueStrings(
        candidates.map(
          (candidate) =>
            candidate.googlePlaceId
        )
      );

    const domains =
      uniqueStrings(
        candidates
          .map(
            (candidate) =>
              normalizeDomain(
                candidate.website
              )
          )
          .filter(
            (domain): domain is string =>
              domain !== null
          )
      );

    const names =
      uniqueStrings(
        candidates.map(
          (candidate) =>
            candidate.name.trim()
        )
      );

    // ===============================================
    // 1. EXACT GOOGLE PLACE ID MATCHES
    // ===============================================

    if (placeIds.length > 0) {
      const { data, error } =
        await client
          .from("physical_locations")
          .select(LOCATION_COLUMNS)
          .in("google_place_id", placeIds)
          .limit(placeIds.length + 1);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "Load exact physical identity matches"
        );
      }

      const rows =
        (data ?? []) as unknown as
          IdentityLocation[];

      for (const location of rows) {
        locations.set(
          location.id,
          location
        );
      }
    }

    // ===============================================
    // 2. LOAD PARENT CONGREGATIONS
    // ===============================================

    const parentIds =
      uniqueStrings(
        Array.from(locations.values())
          .map(
            (location) =>
              location.congregation_id
          )
      );

    if (parentIds.length > 0) {
      const { data, error } =
        await client
          .from("physical_congregations")
          .select(CONGREGATION_COLUMNS)
          .in("id", parentIds);

      if (error) {
        return mapPhysicalStorageError(
          error,
          "Load physical identity parents"
        );
      }

      const rows =
        (data ?? []) as unknown as
          IdentityCongregation[];

      for (const congregation of rows) {
        congregations.set(
          congregation.id,
          congregation
        );
      }

      if (
        parentIds.some(
          (id) =>
            !congregations.has(id)
        )
      ) {
        incomplete = true;
      }
    }

    // ===============================================
    // 3. WEBSITE DOMAIN MATCHES
    // ===============================================

    if (domains.length > 0) {
      const domainVariants =
        uniqueStrings(
          domains.flatMap(
            (domain) => [
              domain,
              `www.${domain}`,
            ]
          )
        );

      const { data, error } =
        await client
          .from("physical_congregations")
          .select(CONGREGATION_COLUMNS)
          .in("domain", domainVariants)
          .order("id")
          .limit(
            PHYSICAL_IDENTITY_MATCHING_CONFIG
              .maximumDomainMatches + 1
          );

      if (error) {
        return mapPhysicalStorageError(
          error,
          "Load physical domain matches"
        );
      }

      const rows =
        (data ?? []) as unknown as
          IdentityCongregation[];

      if (
        rows.length >
        PHYSICAL_IDENTITY_MATCHING_CONFIG
          .maximumDomainMatches
      ) {
        incomplete = true;
      }

      for (
        const congregation
        of rows.slice(
          0,
          PHYSICAL_IDENTITY_MATCHING_CONFIG
            .maximumDomainMatches
        )
      ) {
        congregations.set(
          congregation.id,
          congregation
        );
      }
    }

    // ===============================================
    // 4. EXACT NAME MATCHES
    //
    // Names are weak identity signals.
    // They never authorize automatic merging.
    // ===============================================

    if (names.length > 0) {
      const { data, error } =
        await client
          .from("physical_congregations")
          .select(CONGREGATION_COLUMNS)
          .in("name", names)
          .order("id")
          .limit(
            PHYSICAL_IDENTITY_MATCHING_CONFIG
              .maximumNameMatches + 1
          );

      if (error) {
        return mapPhysicalStorageError(
          error,
          "Load physical name matches"
        );
      }

      const rows =
        (data ?? []) as unknown as
          IdentityCongregation[];

      if (
        rows.length >
        PHYSICAL_IDENTITY_MATCHING_CONFIG
          .maximumNameMatches
      ) {
        incomplete = true;
      }

      for (
        const congregation
        of rows.slice(
          0,
          PHYSICAL_IDENTITY_MATCHING_CONFIG
            .maximumNameMatches
        )
      ) {
        congregations.set(
          congregation.id,
          congregation
        );
      }
    }

    // ===============================================
    // 5. LOAD POSSIBLE CAMPUS LOCATIONS
    // ===============================================

    const congregationIds =
      Array.from(
        congregations.keys()
      );

    if (congregationIds.length > 0) {
      const { data, error } =
        await client
          .from("physical_locations")
          .select(LOCATION_COLUMNS)
          .in(
            "congregation_id",
            congregationIds
          )
          .order("id")
          .limit(
            PHYSICAL_IDENTITY_MATCHING_CONFIG
              .maximumCampusMatches + 1
          );

      if (error) {
        return mapPhysicalStorageError(
          error,
          "Load possible physical campuses"
        );
      }

      const rows =
        (data ?? []) as unknown as
          IdentityLocation[];

      if (
        rows.length >
        PHYSICAL_IDENTITY_MATCHING_CONFIG
          .maximumCampusMatches
      ) {
        incomplete = true;
      }

      for (
        const location
        of rows.slice(
          0,
          PHYSICAL_IDENTITY_MATCHING_CONFIG
            .maximumCampusMatches
        )
      ) {
        locations.set(
          location.id,
          location
        );
      }
    }

    return physicalStorageSuccess({
      congregations:
        Array.from(
          congregations.values()
        ),

      locations:
        Array.from(
          locations.values()
        ),

      incomplete,
    });

  } catch {
    return physicalStorageFailure(
      "DATABASE_ERROR",
      "Unable to load physical identity inventory."
    );
  }
}

// =====================================================
// CREATE CONSISTENT MATCH RESULT
// =====================================================

function createMatch(
  candidate:
    PhysicalGoogleDiscoveryCandidate,

  overrides:
    Partial<
      Omit<
        PhysicalIdentityMatch,
        "candidate"
      >
    > = {}
): PhysicalIdentityMatch {
  return {
    candidate,

    status: "unmatched",

    matchedBy: "none",

    congregationId: null,

    locationId: null,

    possibleCongregationIds: [],

    possibleLocationIds: [],

    existingRecordFound: false,

    alreadyDisplayedAsVerified: false,

    eligibleForDiscoveryDisplay: true,

    eligibleForNewRecordConsideration: true,

    suppressFromDiscoveryResults: false,

    requiresIdentityReview: true,

    reason:
      "No matching identity was found in the targeted directory inventory.",

    ...overrides,

    requiresHumanReview: true,

    canAutoMerge: false,

    canAutoPublish: false,
  };
}

// =====================================================
// MATCH INDIVIDUAL CANDIDATE
// =====================================================

function matchCandidate(
  candidate:
    PhysicalGoogleDiscoveryCandidate,

  inventory:
    IdentityInventory,

  verifiedResults:
    PhysicalDirectoryResult[]
): PhysicalIdentityMatch {
  // ===============================================
  // 1. ALREADY DISPLAYED VERIFIED RESULT
  // ===============================================

  const displayedVerified =
    verifiedResults.find(
      (result) =>
        result.googlePlaceId ===
        candidate.googlePlaceId
    );

  if (displayedVerified) {
    return createMatch(
      candidate,
      {
        status:
          "matched_verified_location",

        matchedBy:
          "verified_result_place_id",

        congregationId:
          displayedVerified.congregationId,

        locationId:
          displayedVerified.locationId,

        existingRecordFound: true,

        alreadyDisplayedAsVerified: true,

        eligibleForDiscoveryDisplay: false,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: true,

        requiresIdentityReview: false,

        reason:
          "This physical location is already displayed as a verified directory result.",
      }
    );
  }

  // ===============================================
  // 2. EXACT EXISTING GOOGLE PLACE ID
  // ===============================================

  const exactLocations =
    inventory.locations.filter(
      (location) =>
        location.google_place_id ===
        candidate.googlePlaceId
    );

  if (exactLocations.length > 1) {
    return createMatch(
      candidate,
      {
        status: "identity_conflict",

        matchedBy: "google_place_id",

        existingRecordFound: true,

        possibleCongregationIds:
          uniqueStrings(
            exactLocations.map(
              (location) =>
                location.congregation_id
            )
          ),

        possibleLocationIds:
          exactLocations.map(
            (location) => location.id
          ),

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        reason:
          "Multiple existing locations share the same provider identity and require administrative review.",
      }
    );
  }

  if (exactLocations.length === 1) {
    const location =
      exactLocations[0];

    const congregation =
      inventory.congregations.find(
        (item) =>
          item.id ===
          location.congregation_id
      );

    const publishedVerified =
      isPublishedVerifiedLocation(
        location,
        congregation
      );

    const displayed =
      verifiedResults.some(
        (result) =>
          result.locationId ===
          location.id
      );

    if (displayed) {
      return createMatch(
        candidate,
        {
          status:
            "matched_verified_location",

          matchedBy:
            "google_place_id",

          congregationId:
            location.congregation_id,

          locationId:
            location.id,

          existingRecordFound: true,

          alreadyDisplayedAsVerified: true,

          eligibleForDiscoveryDisplay:
            false,

          eligibleForNewRecordConsideration:
            false,

          suppressFromDiscoveryResults:
            true,

          requiresIdentityReview: false,

          reason:
            "The matched location is already present in the verified results.",
        }
      );
    }

    // CRITICAL CORRECTION:
    //
    // An existing database record does not mean
    // the location is currently visible to users.
    //
    // Keep the live discovery visible while
    // preventing duplicate record creation.

    return createMatch(
      candidate,
      {
        status:
          publishedVerified
            ? "matched_existing_location"
            : "matched_unpublished_location",

        matchedBy:
          "google_place_id",

        congregationId:
          location.congregation_id,

        locationId:
          location.id,

        existingRecordFound: true,

        alreadyDisplayedAsVerified: false,

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        requiresIdentityReview:
          !publishedVerified,

        reason:
          publishedVerified
            ? "An existing location was identified but is not displayed on the current verified results page."
            : "An unpublished or unverified location already exists. The live discovery may be displayed without creating a duplicate record.",
      }
    );
  }

  // ===============================================
  // 3. POSSIBLE WEBSITE DOMAIN MATCHES
  // ===============================================

  const candidateDomain =
    normalizeDomain(
      candidate.website
    );

  const domainMatches =
    candidateDomain
      ? inventory.congregations.filter(
          (congregation) =>
            normalizeDomain(
              congregation.domain
            ) === candidateDomain ||

            normalizeDomain(
              congregation.website
            ) === candidateDomain
        )
      : [];

  // ===============================================
  // 4. POSSIBLE NAME MATCHES
  // ===============================================

  const candidateName =
    normalizeName(
      candidate.name
    );

  const nameMatches =
    inventory.congregations.filter(
      (congregation) =>
        candidateName.length > 0 &&

        normalizeName(
          congregation.name
        ) === candidateName
    );

  const possibleParents =
    new Map<
      string,
      IdentityCongregation
    >();

  for (
    const congregation
    of [
      ...domainMatches,
      ...nameMatches,
    ]
  ) {
    possibleParents.set(
      congregation.id,
      congregation
    );
  }

  const possibleCongregationIds =
    Array.from(
      possibleParents.keys()
    );

  const possibleLocations =
    inventory.locations.filter(
      (location) =>
        possibleParents.has(
          location.congregation_id
        )
    );

  // ===============================================
  // 5. POSSIBLE SAME PHYSICAL LOCATION
  // ===============================================

  const nearbyLocations =
    possibleLocations.filter(
      (location) => {
        if (
          !validCoordinates(
            location.latitude,
            location.longitude
          )
        ) {
          return false;
        }

        const distance =
          distanceMiles(
            candidate.latitude,
            candidate.longitude,

            location.latitude,
            location.longitude
          );

        return (
          distance <=
          PHYSICAL_IDENTITY_MATCHING_CONFIG
            .nearbyLocationMiles
        );
      }
    );

  if (nearbyLocations.length > 0) {
    return createMatch(
      candidate,
      {
        status: "possible_duplicate",

        matchedBy:
          domainMatches.length > 0
            ? "website_domain"
            : "name_and_location",

        possibleCongregationIds,

        possibleLocationIds:
          nearbyLocations.map(
            (location) =>
              location.id
          ),

        existingRecordFound: true,

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        reason:
          "A nearby location has a similar congregation identity. The relationship requires review before any record creation or merge.",
      }
    );
  }

  // ===============================================
  // 6. POSSIBLE ADDITIONAL CAMPUS
  // ===============================================

  if (domainMatches.length > 0) {
    return createMatch(
      candidate,
      {
        status:
          possibleLocations.length > 0
            ? "possible_additional_campus"
            : "possible_existing_congregation",

        matchedBy:
          "website_domain",

        possibleCongregationIds,

        possibleLocationIds:
          possibleLocations.map(
            (location) =>
              location.id
          ),

        existingRecordFound: true,

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        reason:
          "The website domain matches an existing congregation. This may be another campus or a related organization.",
      }
    );
  }

  // ===============================================
  // 7. NAME-ONLY MATCH
  // ===============================================

  if (nameMatches.length > 0) {
    return createMatch(
      candidate,
      {
        status:
          "possible_existing_congregation",

        matchedBy:
          "name_only",

        possibleCongregationIds,

        possibleLocationIds:
          possibleLocations.map(
            (location) =>
              location.id
          ),

        existingRecordFound: true,

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        reason:
          "An existing congregation has a matching name. A name alone is not sufficient to establish a shared identity.",
      }
    );
  }

  // ===============================================
  // 8. INCOMPLETE IDENTITY INVENTORY
  // ===============================================

  if (inventory.incomplete) {
    return createMatch(
      candidate,
      {
        status:
          "identity_check_unavailable",

        eligibleForDiscoveryDisplay: true,

        eligibleForNewRecordConsideration:
          false,

        suppressFromDiscoveryResults: false,

        reason:
          "The targeted identity inventory was incomplete. Live discovery display does not authorize creating a new database record.",
      }
    );
  }

  // ===============================================
  // 9. NO EXISTING IDENTITY FOUND
  // ===============================================

  return createMatch(candidate);
}

// =====================================================
// MAIN IDENTITY MATCHING FUNCTION
// =====================================================

export async function matchPhysicalDiscoveryIdentities(
  input:
    PhysicalIdentityMatchingInput
): Promise<
  PhysicalStorageResult<
    PhysicalIdentityMatchingReport
  >
> {
  if (
    !input ||

    !Array.isArray(
      input.candidates
    ) ||

    !Array.isArray(
      input.verifiedResults
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid physical identity matching input."
    );
  }

  if (
    input.candidates.length >
      PHYSICAL_IDENTITY_MATCHING_CONFIG
        .maximumCandidates ||

    input.verifiedResults.length >
      PHYSICAL_IDENTITY_MATCHING_CONFIG
        .maximumVerifiedResults
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Physical identity matching limits were exceeded."
    );
  }

  if (
    input.candidates.some(
      (candidate) =>
        !isValidCandidate(candidate)
    )
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A physical discovery candidate is invalid."
    );
  }

  let inventory: IdentityInventory = {
    congregations: [],
    locations: [],
    incomplete: false,
  };

  if (input.candidates.length > 0) {
    const inventoryResult =
      await loadIdentityInventory(
        input.candidates
      );

    if (!inventoryResult.success) {
      return inventoryResult;
    }

    inventory =
      inventoryResult.data;
  }

  const matches:
    PhysicalIdentityMatch[] = [];

  const seenPlaceIds =
    new Set<string>();

  for (
    const candidate
    of input.candidates
  ) {
    if (
      seenPlaceIds.has(
        candidate.googlePlaceId
      )
    ) {
      matches.push(
        createMatch(
          candidate,
          {
            status:
              "duplicate_discovery",

            matchedBy:
              "duplicate_input",

            eligibleForDiscoveryDisplay:
              false,

            eligibleForNewRecordConsideration:
              false,

            suppressFromDiscoveryResults:
              true,

            requiresIdentityReview: false,

            reason:
              "The same Google Place ID has already been processed in this discovery request.",
          }
        )
      );

      continue;
    }

    seenPlaceIds.add(
      candidate.googlePlaceId
    );

    matches.push(
      matchCandidate(
        candidate,
        inventory,
        input.verifiedResults
      )
    );
  }

  return physicalStorageSuccess({
    matches,

    inventoryMayBeIncomplete:
      inventory.incomplete,

    statistics: {
      candidatesReceived:
        input.candidates.length,

      candidatesProcessed:
        matches.length,

      unmatchedCandidates:
        matches.filter(
          (match) =>
            match.status ===
            "unmatched"
        ).length,

      existingLocations:
        matches.filter(
          (match) =>
            match.status ===
              "matched_existing_location" ||

            match.status ===
              "matched_unpublished_location" ||

            match.status ===
              "matched_verified_location"
        ).length,

      unpublishedLocations:
        matches.filter(
          (match) =>
            match.status ===
            "matched_unpublished_location"
        ).length,

      verifiedDuplicates:
        matches.filter(
          (match) =>
            match.alreadyDisplayedAsVerified
        ).length,

      possibleDuplicates:
        matches.filter(
          (match) =>
            match.status ===
            "possible_duplicate"
        ).length,

      possibleAdditionalCampuses:
        matches.filter(
          (match) =>
            match.status ===
            "possible_additional_campus"
        ).length,

      duplicateDiscoveries:
        matches.filter(
          (match) =>
            match.status ===
            "duplicate_discovery"
        ).length,

      identityConflicts:
        matches.filter(
          (match) =>
            match.status ===
            "identity_conflict"
        ).length,

      eligibleForDiscoveryDisplay:
        matches.filter(
          (match) =>
            match.eligibleForDiscoveryDisplay
        ).length,

      eligibleForNewRecordConsideration:
        matches.filter(
          (match) =>
            match
              .eligibleForNewRecordConsideration
        ).length,

      unavailableIdentityChecks:
        matches.filter(
          (match) =>
            match.status ===
            "identity_check_unavailable"
        ).length,
    },

    databaseModified: false,

    researchTriggered: false,

    publicationModified: false,

    requiresHumanReview: true,

    canAutoPublish: false,
  });
}

// =====================================================
// LOCAL IDENTITY MATCHING SELF-CHECK
//
// No database calls.
// No Google Places calls.
// No Brave Search calls.
// No OpenAI calls.
// =====================================================

export function checkPhysicalIdentityMatching() {
  const checks = [
    {
      name:
        "Congregation names normalize consistently",

      passed:
        normalizeName(
          "First Baptist Church"
        ) ===
        normalizeName(
          " FIRST BAPTIST CHURCH "
        ),
    },

    {
      name:
        "Website domains normalize consistently",

      passed:
        normalizeDomain(
          "https://www.example.org/about"
        ) === "example.org",
    },

    {
      name:
        "Shared social media domains are excluded",

      passed:
        normalizeDomain(
          "https://facebook.com/example"
        ) === null,
    },

    {
      name:
        "Shared website hosting domains are excluded",

      passed:
        normalizeDomain(
          "https://example.wixsite.com"
        ) === null,
    },

    {
      name:
        "Identical coordinates have zero distance",

      passed:
        distanceMiles(
          29.4241,
          -98.4936,
          29.4241,
          -98.4936
        ) === 0,
    },

    {
      name:
        "Duplicate identity strings are removed",

      passed:
        uniqueStrings([
          "example",
          "example",
        ]).length === 1,
    },

    {
      name:
        "Automatic identity merging is disabled",

      passed:
        PHYSICAL_IDENTITY_MATCHING_CONFIG
          .automaticMergeEnabled === false,
    },

    {
      name:
        "Automatic publication is disabled",

      passed:
        PHYSICAL_IDENTITY_MATCHING_CONFIG
          .automaticPublicationEnabled === false,
    },
  ];

  return {
    success:
      checks.every(
        (check) =>
          check.passed
      ),

    totalChecks:
      checks.length,

    passedChecks:
      checks.filter(
        (check) =>
          check.passed
      ).length,

    failedChecks:
      checks.filter(
        (check) =>
          !check.passed
      ).length,

    checks,

    configuration:
      PHYSICAL_IDENTITY_MATCHING_CONFIG,

    databaseAccessUsed: false,

    externalProviderAccessUsed: false,

    databaseModified: false,

    researchTriggered: false,

    publicationModified: false,

    runtimeIntegrationTested: false,

    checkedAt:
      new Date().toISOString(),
  };
}
