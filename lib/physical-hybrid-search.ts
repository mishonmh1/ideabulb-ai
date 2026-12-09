
import "server-only";

import {
  physicalStorageSuccess,
  physicalStorageFailure,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

import {
  validatePhysicalDirectorySearch,
  searchVerifiedPhysicalDirectory,
  type PhysicalDirectorySearchInput,
  type PhysicalDirectorySearchPreferences,
  type PhysicalDirectoryResult,
  type PhysicalDirectoryPagination,
} from "@/lib/physical-directory-search";

import {
  discoverPhysicalGooglePlaces,
  type PhysicalGoogleDiscoveryCandidate,
} from "@/lib/physical-google-discovery";

import {
  matchPhysicalDiscoveryIdentities,
} from "@/lib/physical-identity-matching";

// =====================================================
// IDEABULB.AI
// FIX 5 - PHYSICAL HYBRID SEARCH ENGINE
//
// Directory-first search.
// Controlled Google Places discovery.
// Independent identity and visibility decisions.
// Separate verified and unverified results.
//
// No automatic record creation.
// No automatic research scheduling.
// No automatic publication.
// =====================================================

// =====================================================
// CONFIGURATION
// =====================================================

export const PHYSICAL_HYBRID_SEARCH_CONFIG = {
  minimumVerifiedMatches: 10,

  maximumDiscoveryResults: 20,

  maximumDiscoveryRequests: 3,

  discoveryOnFirstPageOnly: true,

  discoveryForStrictFilters: false,

  directoryFirst: true,

  displayExistingUnpublishedDiscoveries: true,

  displayPossibleCampusDiscoveries: true,

  automaticResearchEnabled: false,

  automaticPublicationEnabled: false,
} as const;

// =====================================================
// TYPES
// =====================================================

export type PhysicalHybridDiscoveryMode =
  | "automatic"
  | "directory_only";

export type PhysicalHybridDiscoveryStatus =
  | "not_requested"
  | "not_needed"
  | "restricted_by_filters"
  | "restricted_by_pagination"
  | "disabled"
  | "completed"
  | "partial"
  | "unavailable";

export type PhysicalHybridSearchStatus =
  | "completed"
  | "partial";

export interface PhysicalHybridSearchInput
  extends PhysicalDirectorySearchInput {
  city: string;

  state: string;

  discoveryMode?: PhysicalHybridDiscoveryMode;
}

export interface PhysicalHybridSearchPolicy {
  allowExternalDiscovery: boolean;
}

export interface PhysicalHybridSearchWarning {
  code: string;

  message: string;
}

// =====================================================
// VERIFIED PUBLIC RESULT
// =====================================================

export interface PhysicalHybridVerifiedResult {
  id: string;

  congregationId: string;

  locationId: string;

  name: string;

  slug: string;

  description: string | null;

  logoUrl: string | null;

  campusName: string | null;

  isPrimary: boolean;

  address: string;

  city: string;

  state: string;

  postalCode: string | null;

  countryCode: "US";

  latitude: number;

  longitude: number;

  distanceMiles: number;

  website: string | null;

  mapsUrl: string | null;

  googlePlaceId: string | null;

  photoName: null;

  congregationType: string;

  religion: string;

  denomination: string;

  denominationFamily: string;

  affirmation:
    PhysicalDirectoryResult["affirmation"];

  verificationStatus: "verified";

  activityStatus: "active";

  lastReviewedAt: string;

  source: "ideabulb_directory";

  resultType: "verified";

  verifiedMatch: true;

  isPublished: true;

  matchingProgramCount: number;
}

// =====================================================
// UNVERIFIED PUBLIC DISCOVERY RESULT
//
// Never expose unpublished congregation IDs,
// internal identity reviews or research records.
// =====================================================

export interface PhysicalHybridDiscoveryResult {
  id: string;

  googlePlaceId: string;

  name: string;

  address: string;

  latitude: number;

  longitude: number;

  distanceMiles: number;

  website: string | null;

  mapsUrl: string | null;

  photoName: string | null;

  photoAttributions: {
    displayName: string;

    uri: string | null;
  }[];

  religion: "Not Verified";

  denomination: "Not Verified";

  denominationFamily: "Not Verified";

  affirmation: "unverified";

  interests: [];

  interestStatus: "unverified";

  verificationStatus: "pending";

  activityStatus: "unknown";

  source: "google_places";

  resultType: "discovery";

  discoveryOnly: true;

  verifiedMatch: false;

  isPublished: false;

  requiresResearch: true;

  requiresHumanReview: true;

  canAutoPublish: false;
}

// =====================================================
// SEARCH STATISTICS
// =====================================================

export interface PhysicalHybridSearchStatistics {
  verifiedResultsReturned: number;

  totalVerifiedLocations: number;

  totalVerifiedCongregations: number;

  discoveryResultsReturned: number;

  googleRequestsAttempted: number;

  googleRequestsCompleted: number;

  externalDiscoveryUsed: boolean;

  discoveryCoverageLimited: boolean;

  researchTriggered: false;

  databaseModified: false;

  publicationModified: false;
}

// =====================================================
// PUBLIC SEARCH RESPONSE
// =====================================================

export interface PhysicalHybridSearchResult {
  status: PhysicalHybridSearchStatus;

  preferences:
    PhysicalDirectorySearchPreferences & {
      city: string;

      state: string;

      discoveryMode:
        PhysicalHybridDiscoveryMode;
    };

  verifiedResults:
    PhysicalHybridVerifiedResult[];

  discoveryResults:
    PhysicalHybridDiscoveryResult[];

  pagination:
    PhysicalDirectoryPagination;

  discoveryStatus:
    PhysicalHybridDiscoveryStatus;

  discoveryAvailable: boolean;

  verifiedDirectoryUsed: true;

  strictFiltersApplied: boolean;

  statistics:
    PhysicalHybridSearchStatistics;

  warnings:
    PhysicalHybridSearchWarning[];

  requiresHumanReviewForDiscovery: true;

  canAutoPublish: false;

  searchedAt: string;
}

// =====================================================
// LOCATION VALIDATION
// =====================================================

const VALID_STATES = new Set([
  "AL", "AK", "AZ", "AR", "CA",
  "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO",
  "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH",
  "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT",
  "VA", "WA", "WV", "WI", "WY",
  "DC",
]);

function normalizeCity(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    value.length > 100 ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return null;
  }

  const normalized = value
    .trim()
    .replace(/\s+/g, " ");

  if (
    normalized.length < 2 ||
    !/^[\p{L}\p{M}\p{N} .'\u2019-]+$/u.test(
      normalized
    )
  ) {
    return null;
  }

  return normalized;
}

function normalizeState(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const state =
    value.trim().toUpperCase();

  return VALID_STATES.has(state)
    ? state
    : null;
}

// =====================================================
// STRICT FILTER DETECTION
// =====================================================

export function hasStrictPhysicalSearchFilters(
  preferences:
    PhysicalDirectorySearchPreferences
): boolean {
  return (
    preferences.tradition !==
      "all_traditions" ||

    preferences.interest !==
      "all_interests" ||

    preferences.affirmation !==
      "all_communities"
  );
}

// =====================================================
// DISCOVERY AUTHORIZATION
// =====================================================

export function determinePhysicalDiscoveryStatus(
  preferences:
    PhysicalDirectorySearchPreferences,

  pagination:
    PhysicalDirectoryPagination,

  discoveryMode:
    PhysicalHybridDiscoveryMode,

  policy:
    PhysicalHybridSearchPolicy
): PhysicalHybridDiscoveryStatus | "eligible" {
  if (
    discoveryMode ===
    "directory_only"
  ) {
    return "not_requested";
  }

  if (
    hasStrictPhysicalSearchFilters(
      preferences
    )
  ) {
    return "restricted_by_filters";
  }

  if (preferences.offset !== 0) {
    return "restricted_by_pagination";
  }

  if (
    policy.allowExternalDiscovery !== true
  ) {
    return "disabled";
  }

  if (
    process.env.PHYSICAL_DISCOVERY_ENABLED ===
    "false"
  ) {
    return "disabled";
  }

  if (
    pagination.totalLocations >=
    PHYSICAL_HYBRID_SEARCH_CONFIG
      .minimumVerifiedMatches
  ) {
    return "not_needed";
  }

  return "eligible";
}

// =====================================================
// MAP VERIFIED DIRECTORY RESULT
// =====================================================

function mapVerifiedResult(
  result: PhysicalDirectoryResult
): PhysicalHybridVerifiedResult {
  return {
    id: result.id,

    congregationId:
      result.congregationId,

    locationId:
      result.locationId,

    name:
      result.name,

    slug:
      result.slug,

    description:
      result.description,

    logoUrl:
      result.logoUrl,

    campusName:
      result.campusName,

    isPrimary:
      result.isPrimary,

    address:
      result.address,

    city:
      result.city,

    state:
      result.state,

    postalCode:
      result.postalCode,

    countryCode: "US",

    latitude:
      result.latitude,

    longitude:
      result.longitude,

    distanceMiles:
      result.distanceMiles,

    website:
      result.website,

    mapsUrl:
      result.mapsUrl,

    googlePlaceId:
      result.googlePlaceId,

    photoName: null,

    congregationType:
      result.congregationType,

    religion:
      result.religion,

    denomination:
      result.denomination,

    denominationFamily:
      result.denominationFamily,

    affirmation:
      result.affirmation,

    verificationStatus: "verified",

    activityStatus: "active",

    lastReviewedAt:
      result.lastReviewedAt,

    source: "ideabulb_directory",

    resultType: "verified",

    verifiedMatch: true,

    isPublished: true,

    matchingProgramCount:
      result.matchingPrograms.length,
  };
}

// =====================================================
// MAP UNVERIFIED DISCOVERY RESULT
// =====================================================

function mapDiscoveryResult(
  candidate:
    PhysicalGoogleDiscoveryCandidate
): PhysicalHybridDiscoveryResult {
  return {
    id:
      candidate.id,

    googlePlaceId:
      candidate.googlePlaceId,

    name:
      candidate.name,

    address:
      candidate.address,

    latitude:
      candidate.latitude,

    longitude:
      candidate.longitude,

    distanceMiles:
      candidate.distanceMiles,

    website:
      candidate.website,

    mapsUrl:
      candidate.mapsUrl,

    photoName:
      candidate.photoName,

    photoAttributions:
      candidate.photoAttributions.map(
        (attribution) => ({
          displayName:
            attribution.displayName,

          uri:
            attribution.uri,
        })
      ),

    religion: "Not Verified",

    denomination: "Not Verified",

    denominationFamily: "Not Verified",

    affirmation: "unverified",

    interests: [],

    interestStatus: "unverified",

    verificationStatus: "pending",

    activityStatus: "unknown",

    source: "google_places",

    resultType: "discovery",

    discoveryOnly: true,

    verifiedMatch: false,

    isPublished: false,

    requiresResearch: true,

    requiresHumanReview: true,

    canAutoPublish: false,
  };
}

// =====================================================
// DISCOVERY VISIBILITY
//
// Identity matching is NOT record registration.
//
// A community can already exist in Supabase
// without being published in the directory.
//
// Such a community may still appear as a live
// Google discovery without exposing its
// unpublished database record.
// =====================================================

interface DiscoveryVisibilityDecision {
  eligibleForDiscoveryDisplay: boolean;

  suppressFromDiscoveryResults: boolean;

  alreadyDisplayedAsVerified: boolean;
}

function canDisplayDiscovery(
  match: DiscoveryVisibilityDecision
): boolean {
  return (
    match.eligibleForDiscoveryDisplay === true &&

    match.suppressFromDiscoveryResults === false &&

    match.alreadyDisplayedAsVerified === false
  );
}

// =====================================================
// MAIN HYBRID SEARCH
// =====================================================

export async function searchPhysicalHybrid(
  input: PhysicalHybridSearchInput,

  policy: PhysicalHybridSearchPolicy = {
    allowExternalDiscovery: false,
  }
): Promise<
  PhysicalStorageResult<
    PhysicalHybridSearchResult
  >
> {
  if (!input) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Physical search preferences are required."
    );
  }

  // ===================================================
  // STEP 1 - VALIDATE LOCATION
  // ===================================================

  const normalizedCity =
    normalizeCity(input.city);

  const normalizedState =
    normalizeState(input.state);

  if (
    !normalizedCity ||
    !normalizedState
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "A valid city and US state are required."
    );
  }

  // Explicit string types prevent the previous
  // string | null TypeScript error.

  const city: string =
    normalizedCity;

  const state: string =
    normalizedState;

  const discoveryMode:
    PhysicalHybridDiscoveryMode =
      input.discoveryMode ??
      "automatic";

  if (
    discoveryMode !== "automatic" &&
    discoveryMode !== "directory_only"
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported physical discovery mode."
    );
  }

  // ===================================================
  // STEP 2 - VALIDATE DIRECTORY PREFERENCES
  // ===================================================

  const validated =
    validatePhysicalDirectorySearch(
      input
    );

  if (!validated.success) {
    return validated;
  }

  const preferences =
    validated.data;

  const strictFiltersApplied =
    hasStrictPhysicalSearchFilters(
      preferences
    );

  // ===================================================
  // STEP 3 - SEARCH VERIFIED DIRECTORY
  // ===================================================

  const directory =
    await searchVerifiedPhysicalDirectory(
      preferences
    );

  if (!directory.success) {
    return directory;
  }

  const verifiedResults =
    directory.data.results.map(
      mapVerifiedResult
    );

  const pagination =
    directory.data.pagination;

  const discoveryResults:
    PhysicalHybridDiscoveryResult[] = [];

  const warnings:
    PhysicalHybridSearchWarning[] = [];

  let searchStatus:
    PhysicalHybridSearchStatus =
      "completed";

  let discoveryStatus:
    PhysicalHybridDiscoveryStatus =
      "not_requested";

  let discoveryAvailable = false;

  let googleRequestsAttempted = 0;

  let googleRequestsCompleted = 0;

  let externalDiscoveryUsed = false;

  let discoveryCoverageLimited = false;

  // ===================================================
  // RESPONSE BUILDER
  // ===================================================

  function completeSearch():
    PhysicalStorageResult<
      PhysicalHybridSearchResult
    > {
    const discoveryAuthorized =
      policy.allowExternalDiscovery === true &&

      process.env.PHYSICAL_DISCOVERY_ENABLED !==
        "false" &&

      discoveryMode === "automatic" &&

      preferences.offset === 0 &&

      !strictFiltersApplied;

    const publicDiscoveryResults =
      discoveryAuthorized
        ? discoveryResults
        : [];

    const response:
      PhysicalHybridSearchResult = {
        status:
          searchStatus,

        preferences: {
          ...preferences,

          city,

          state,

          discoveryMode,
        },

        verifiedResults,

        discoveryResults:
          publicDiscoveryResults,

        pagination,

        discoveryStatus,

        discoveryAvailable,

        verifiedDirectoryUsed: true,

        strictFiltersApplied,

        statistics: {
          verifiedResultsReturned:
            verifiedResults.length,

          totalVerifiedLocations:
            pagination.totalLocations,

          totalVerifiedCongregations:
            pagination.totalCongregations,

          discoveryResultsReturned:
            publicDiscoveryResults.length,

          googleRequestsAttempted,

          googleRequestsCompleted,

          externalDiscoveryUsed,

          discoveryCoverageLimited,

          researchTriggered: false,

          databaseModified: false,

          publicationModified: false,
        },

        warnings,

        requiresHumanReviewForDiscovery:
          true,

        canAutoPublish: false,

        searchedAt:
          new Date().toISOString(),
      };

    return physicalStorageSuccess(
      response
    );
  }

  // ===================================================
  // STEP 4 - DETERMINE DISCOVERY ELIGIBILITY
  // ===================================================

  const decision =
    determinePhysicalDiscoveryStatus(
      preferences,

      pagination,

      discoveryMode,

      policy
    );

  if (decision !== "eligible") {
    discoveryStatus =
      decision;

    if (
      decision ===
        "restricted_by_filters" &&

      verifiedResults.length === 0
    ) {
      warnings.push({
        code:
          "NO_VERIFIED_FILTER_MATCHES",

        message:
          "No verified communities currently match your selected preferences. Unverified communities have not been substituted.",
      });
    }

    if (
      decision === "disabled" &&

      verifiedResults.length === 0
    ) {
      warnings.push({
        code:
          "EXTERNAL_DISCOVERY_DISABLED",

        message:
          "The verified directory returned no matches, and live discovery is currently disabled.",
      });
    }

    if (
      decision === "not_requested" &&

      verifiedResults.length === 0
    ) {
      warnings.push({
        code:
          "DIRECTORY_ONLY_NO_MATCHES",

        message:
          "No verified directory matches were found. Live discovery was not requested.",
      });
    }

    return completeSearch();
  }

  // ===================================================
  // STEP 5 - GOOGLE PLACES DISCOVERY
  // ===================================================

  try {
    const discovery =
      await discoverPhysicalGooglePlaces({
        ...preferences,

        city,

        state,
      });

    if (!discovery.success) {
      searchStatus = "partial";

      discoveryStatus = "unavailable";

      discoveryCoverageLimited = true;

      warnings.push({
        code:
          "EXTERNAL_DISCOVERY_UNAVAILABLE",

        message:
          "Live community discovery could not be completed. Verified directory results remain available.",
      });

      return completeSearch();
    }

    const discoveryData =
      discovery.data;

    googleRequestsAttempted =
      discoveryData.requestsAttempted;

    googleRequestsCompleted =
      discoveryData.requestsCompleted;

    externalDiscoveryUsed =
      discoveryData.externalDiscoveryUsed;

    discoveryCoverageLimited =
      discoveryData.coverageLimited;

    discoveryAvailable =
      discoveryData.providerAvailable;

    discoveryStatus =
      discoveryData.status;

    // Secondary budget validation.
    // The Google discovery module enforces the
    // actual request budget before each fetch.

    if (
      googleRequestsAttempted >
        PHYSICAL_HYBRID_SEARCH_CONFIG
          .maximumDiscoveryRequests ||

      googleRequestsCompleted >
        googleRequestsAttempted
    ) {
      searchStatus = "partial";

      discoveryStatus = "unavailable";

      discoveryAvailable = false;

      discoveryCoverageLimited = true;

      warnings.push({
        code:
          "DISCOVERY_BUDGET_VALIDATION_FAILED",

        message:
          "Live discovery results could not be safely processed.",
      });

      return completeSearch();
    }

    if (
      discoveryData.status ===
      "unavailable"
    ) {
      searchStatus = "partial";

      warnings.push({
        code:
          "EXTERNAL_DISCOVERY_UNAVAILABLE",

        message:
          "Live community discovery is temporarily unavailable.",
      });

      return completeSearch();
    }

    if (
      discoveryData.status ===
      "partial"
    ) {
      searchStatus = "partial";

      warnings.push({
        code:
          "DISCOVERY_COVERAGE_LIMITED",

        message:
          "Live community discovery returned limited results.",
      });
    }

    if (
      discoveryData.candidates.length === 0
    ) {
      warnings.push({
        code:
          "NO_LIVE_DISCOVERY_RESULTS",

        message:
          "The available live discovery searches returned no eligible communities within the selected radius.",
      });

      return completeSearch();
    }

    // =================================================
    // STEP 6 - CHECK EXISTING IDENTITIES
    // =================================================

    const identities =
      await matchPhysicalDiscoveryIdentities({
        candidates:
          discoveryData.candidates,

        verifiedResults:
          directory.data.results,
      });

    if (!identities.success) {
      searchStatus = "partial";

      discoveryStatus = "unavailable";

      discoveryCoverageLimited = true;

      warnings.push({
        code:
          "DISCOVERY_IDENTITY_CHECK_UNAVAILABLE",

        message:
          "Additional communities could not be checked against existing directory identities.",
      });

      return completeSearch();
    }

    // An incomplete inventory does not establish
    // that a community is a new congregation.
    //
    // It also does not require hiding every
    // live discovery from the user.
    //
    // No registration or database writes occur.

    if (
      identities.data.inventoryMayBeIncomplete
    ) {
      searchStatus = "partial";

      discoveryStatus = "partial";

      discoveryCoverageLimited = true;

      warnings.push({
        code:
          "DISCOVERY_IDENTITY_CHECK_LIMITED",

        message:
          "Some live discoveries could not be fully checked for duplicate identities.",
      });
    }

    // =================================================
    // STEP 7 - REMOVE CONFIRMED DISPLAY DUPLICATES
    // =================================================

    const verifiedPlaceIds =
      new Set<string>(
        verifiedResults
          .map(
            (result) =>
              result.googlePlaceId
          )
          .filter(
            (id): id is string =>
              typeof id === "string" &&
              id.length > 0
          )
      );

    const seenDiscoveryIds =
      new Set<string>();

    // CRITICAL CORRECTION:
    //
    // The previous implementation required:
    //
    // match.status === "unmatched"
    //
    // AND
    //
    // eligibleForNewRecordConsideration === true
    //
    // This incorrectly removed unpublished
    // communities and possible campus matches.
    //
    // Public visibility is now independent
    // of eligibility for database registration.

    const eligibleCandidates =
      identities.data.matches
        .filter(
          canDisplayDiscovery
        )
        .map(
          (match) =>
            match.candidate
        )
        .sort(
          (first, second) =>
            first.distanceMiles -
              second.distanceMiles ||

            first.googlePlaceId.localeCompare(
              second.googlePlaceId
            )
        );

    // =================================================
    // STEP 8 - BUILD PUBLIC DISCOVERY RESULTS
    // =================================================

    for (
      const candidate
      of eligibleCandidates
    ) {
      if (
        discoveryResults.length >=
        PHYSICAL_HYBRID_SEARCH_CONFIG
          .maximumDiscoveryResults
      ) {
        discoveryCoverageLimited = true;

        break;
      }

      if (
        verifiedPlaceIds.has(
          candidate.googlePlaceId
        ) ||

        seenDiscoveryIds.has(
          candidate.googlePlaceId
        )
      ) {
        continue;
      }

      // Final geographic safety check.

      if (
        !Number.isFinite(
          candidate.distanceMiles
        ) ||

        candidate.distanceMiles < 0 ||

        candidate.distanceMiles >
          preferences.radiusMiles
      ) {
        continue;
      }

      seenDiscoveryIds.add(
        candidate.googlePlaceId
      );

      discoveryResults.push(
        mapDiscoveryResult(
          candidate
        )
      );
    }

    // =================================================
    // STEP 9 - PUBLIC DISCOVERY NOTICES
    // =================================================

    if (
      discoveryResults.length > 0
    ) {
      warnings.push({
        code:
          "UNVERIFIED_DISCOVERY_RESULTS",

        message:
          "Additional communities were discovered through Google Maps. Their religious affiliations, spiritual interests and affirmation status have not been independently verified by IdeaBulb.",
      });
    }

    if (
      discoveryResults.length === 0 &&

      discoveryData.candidates.length > 0
    ) {
      warnings.push({
        code:
          "DISCOVERY_RESULTS_FILTERED",

        message:
          "Live discovery returned communities, but none were eligible for additional display after identity and geographic checks.",
      });
    }

    if (
      discoveryCoverageLimited &&
      discoveryResults.length > 0
    ) {
      warnings.push({
        code:
          "DISCOVERY_NOT_EXHAUSTIVE",

        message:
          "Live discovery provides a limited selection of nearby communities and is not a complete directory.",
      });
    }

    // =================================================
    // STEP 10 - RETURN SEPARATE RESULT GROUPS
    // =================================================

    return completeSearch();

  } catch {
    // Preserve verified results if optional
    // discovery encounters an unexpected error.

    searchStatus = "partial";

    discoveryStatus = "unavailable";

    discoveryCoverageLimited = true;

    discoveryResults.length = 0;

    warnings.push({
      code:
        "HYBRID_DISCOVERY_INTERRUPTED",

      message:
        "Live community discovery could not be completed. Verified directory results remain available.",
    });

    return completeSearch();
  }
}

// =====================================================
// LOCAL HYBRID SEARCH SELF-CHECK
//
// No database requests.
// No Google Places requests.
// No Brave Search requests.
// No OpenAI requests.
// =====================================================

export function checkPhysicalHybridSearch() {
  const base:
    PhysicalDirectorySearchPreferences = {
      latitude: 29.4241,

      longitude: -98.4936,

      radiusMiles: 25,

      tradition: "all_traditions",

      interest: "all_interests",

      affirmation: "all_communities",

      limit: 25,

      offset: 0,
    };

  const emptyPagination:
    PhysicalDirectoryPagination = {
      totalLocations: 0,

      totalCongregations: 0,

      returnedResults: 0,

      hasMore: false,

      nextOffset: null,
    };

  const sufficientPagination:
    PhysicalDirectoryPagination = {
      totalLocations: 15,

      totalCongregations: 12,

      returnedResults: 15,

      hasMore: false,

      nextOffset: null,
    };

  const enabledPolicy = {
    allowExternalDiscovery: true,
  };

  const disabledPolicy = {
    allowExternalDiscovery: false,
  };

  const discoveryEnabled =
    process.env.PHYSICAL_DISCOVERY_ENABLED !==
    "false";

  const checks = [
    {
      name:
        "Broad search permits authorized discovery",

      passed:
        determinePhysicalDiscoveryStatus(
          base,

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === (
          discoveryEnabled
            ? "eligible"
            : "disabled"
        ),
    },

    {
      name:
        "Empty directory does not prevent authorized discovery",

      passed:
        determinePhysicalDiscoveryStatus(
          base,

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === (
          discoveryEnabled
            ? "eligible"
            : "disabled"
        ),
    },

    {
      name:
        "Server policy can disable discovery",

      passed:
        determinePhysicalDiscoveryStatus(
          base,

          emptyPagination,

          "automatic",

          disabledPolicy
        ) === "disabled",
    },

    {
      name:
        "Directory-only mode prevents discovery",

      passed:
        determinePhysicalDiscoveryStatus(
          base,

          emptyPagination,

          "directory_only",

          enabledPolicy
        ) === "not_requested",
    },

    {
      name:
        "Sufficient verified results prevent unnecessary discovery",

      passed:
        determinePhysicalDiscoveryStatus(
          base,

          sufficientPagination,

          "automatic",

          enabledPolicy
        ) === (
          discoveryEnabled
            ? "not_needed"
            : "disabled"
        ),
    },

    {
      name:
        "Affirming Only excludes unverified discoveries",

      passed:
        determinePhysicalDiscoveryStatus(
          {
            ...base,

            affirmation:
              "affirming_only",
          },

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === "restricted_by_filters",
    },

    {
      name:
        "Specific tradition requires verified matching",

      passed:
        determinePhysicalDiscoveryStatus(
          {
            ...base,

            tradition: "baptist",
          },

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === "restricted_by_filters",
    },

    {
      name:
        "Specific spiritual interest requires verified matching",

      passed:
        determinePhysicalDiscoveryStatus(
          {
            ...base,

            interest:
              "lgbtq_spirituality",
          },

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === "restricted_by_filters",
    },

    {
      name:
        "Later pages do not repeat Google requests",

      passed:
        determinePhysicalDiscoveryStatus(
          {
            ...base,

            offset: 25,
          },

          emptyPagination,

          "automatic",

          enabledPolicy
        ) === "restricted_by_pagination",
    },

    {
      name:
        "Eligible unpublished discoveries remain visible",

      passed:
        canDisplayDiscovery({
          eligibleForDiscoveryDisplay:
            true,

          suppressFromDiscoveryResults:
            false,

          alreadyDisplayedAsVerified:
            false,
        }),
    },

    {
      name:
        "Already displayed verified locations are excluded",

      passed:
        !canDisplayDiscovery({
          eligibleForDiscoveryDisplay:
            true,

          suppressFromDiscoveryResults:
            false,

          alreadyDisplayedAsVerified:
            true,
        }),
    },

    {
      name:
        "Suppressed discovery identities remain excluded",

      passed:
        !canDisplayDiscovery({
          eligibleForDiscoveryDisplay:
            true,

          suppressFromDiscoveryResults:
            true,

          alreadyDisplayedAsVerified:
            false,
        }),
    },

    {
      name:
        "Ineligible discoveries remain excluded",

      passed:
        !canDisplayDiscovery({
          eligibleForDiscoveryDisplay:
            false,

          suppressFromDiscoveryResults:
            false,

          alreadyDisplayedAsVerified:
            false,
        }),
    },

    {
      name:
        "Broad search does not require strict matching",

      passed:
        !hasStrictPhysicalSearchFilters(
          base
        ),
    },

    {
      name:
        "Combined spiritual preferences require strict matching",

      passed:
        hasStrictPhysicalSearchFilters({
          ...base,

          tradition: "christianity",

          interest: "bible_theology",

          affirmation: "affirming_only",
        }),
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
      PHYSICAL_HYBRID_SEARCH_CONFIG,

    databaseAccessUsed: false,

    externalProviderAccessUsed: false,

    researchTriggered: false,

    publicationModified: false,

    runtimeIntegrationTested: false,

    checkedAt:
      new Date().toISOString(),
  };
}
