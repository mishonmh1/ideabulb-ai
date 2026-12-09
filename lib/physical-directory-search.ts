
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
  validatePhysicalPagination,
  validatePhysicalGeography,
  validatePhysicalStorageWebsite,
} from "@/lib/physical-storage-validation";

// =====================================================
// IDEABULB.AI
// P7.1 - VERIFIED PHYSICAL DIRECTORY SEARCH
//
// Searches IdeaBulb's verified congregation directory.
//
// No Google Places requests.
// No Brave Search requests.
// No OpenAI requests.
// No database writes.
// No automatic publication.
// =====================================================

// =====================================================
// SEARCH CONFIGURATION
// =====================================================

export const PHYSICAL_DIRECTORY_SEARCH_DEFAULTS = {
  radiusMiles: 25,
  limit: 25,
  offset: 0,
  tradition: "All Traditions",
  interest: "All Interests",
  affirmation: "All Communities",
} as const;

// =====================================================
// SUPPORTED SEARCH FILTERS
// =====================================================

export const PHYSICAL_DIRECTORY_TRADITIONS = [
  "All Traditions",
  "Christianity",
  "Judaism",
  "Islam",
  "Buddhism",
  "Hinduism",
  "Sikhism",
  "Unitarian Universalism",
  "Interfaith",
  "AME",
  "AME Zion",
  "Church of Christ",
  "COGIC",
  "Episcopal",
  "Metropolitan Community Church",
  "Nondenominational",
  "Seventh-day Adventist",
  "United Church of Christ",
  "Anglican",
  "Baptist",
  "Catholic",
  "Lutheran",
  "Methodist",
  "Orthodox Christianity",
  "Pentecostal",
  "Presbyterian",
  "Other Christian Traditions",
] as const;

export const PHYSICAL_DIRECTORY_INTERESTS = [
  "All Interests",
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
] as const;

export const PHYSICAL_DIRECTORY_AFFIRMATION_FILTERS = [
  "All Communities",
  "Affirming Only",
] as const;

// =====================================================
// TYPES
// =====================================================

export type PhysicalDirectoryAffirmationStatus =
  | "affirming"
  | "non_affirming"
  | "mixed"
  | "unverified";

export interface PhysicalDirectorySearchInput {
  latitude: number;
  longitude: number;

  radiusMiles?: number;

  tradition?: string;
  interest?: string;
  affirmation?: string;

  limit?: number;
  offset?: number;
}

export interface PhysicalDirectorySearchPreferences {
  latitude: number;
  longitude: number;

  radiusMiles: number;

  tradition: string;
  interest: string;
  affirmation: string;

  limit: number;
  offset: number;
}

export interface PhysicalDirectoryResult {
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
  googlePlaceId: string | null;
  mapsUrl: string | null;

  photoName: null;

  congregationType: string;

  religion: string;
  denomination: string;
  denominationFamily: string;

  affirmation: PhysicalDirectoryAffirmationStatus;

  verificationStatus: "verified";
  activityStatus: "active";

  lastReviewedAt: string;

  interests: unknown[];
  matchingPrograms: unknown[];

  source: "ideabulb_directory";

  isPublished: true;
  externalDiscoveryUsed: false;
}

export interface PhysicalDirectoryPagination {
  totalLocations: number;
  totalCongregations: number;

  returnedResults: number;

  hasMore: boolean;
  nextOffset: number | null;
}

export interface PhysicalDirectorySearchResult {
  preferences: PhysicalDirectorySearchPreferences;

  results: PhysicalDirectoryResult[];

  pagination: PhysicalDirectoryPagination;

  source: "ideabulb_directory";

  verifiedDirectoryUsed: true;

  externalDiscoveryUsed: false;

  researchTriggered: false;

  publicationModified: false;

  searchedAt: string;
}

// =====================================================
// SEARCH FILTER NORMALIZATION
// =====================================================

function normalizeFilter(
  value: string
): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

const TRADITION_CODES: Record<string, string> = {
  "all traditions": "all_traditions",
  "christianity": "christianity",
  "judaism": "judaism",
  "islam": "islam",
  "buddhism": "buddhism",
  "hinduism": "hinduism",
  "sikhism": "sikhism",
  "unitarian universalism": "unitarian_universalism",
  "interfaith": "interfaith",
  "ame": "ame",
  "ame zion": "ame_zion",
  "church of christ": "church_of_christ",
  "cogic": "cogic",
  "episcopal": "episcopal",
  "metropolitan community church":
    "metropolitan_community_church",
  "nondenominational": "nondenominational",
  "seventh day adventist": "seventh_day_adventist",
  "united church of christ": "united_church_of_christ",
  "anglican": "anglican",
  "baptist": "baptist",
  "catholic": "catholic",
  "lutheran": "lutheran",
  "methodist": "methodist",
  "orthodox christianity": "orthodox_christianity",
  "pentecostal": "pentecostal",
  "presbyterian": "presbyterian",
  "other christian traditions":
    "other_christian_traditions",
};

const INTEREST_CODES: Record<string, string> = {
  "all interests": "all_interests",
  "bible and theology": "bible_theology",
  "worship and prayer": "worship_prayer",
  "community and fellowship": "community_fellowship",
  "spiritual growth": "spiritual_growth",
  "faith exploration": "faith_exploration",
  "social justice and service": "social_justice_service",
  "meditation and reflection": "meditation_reflection",
  "lgbtq spirituality": "lgbtq_spirituality",
};

const AFFIRMATION_CODES: Record<string, string> = {
  "all communities": "all_communities",
  "affirming only": "affirming_only",
};

// =====================================================
// FILTER RESOLUTION
//
// Unknown filters must fail validation.
// Never silently broaden a user's search.
// =====================================================

function resolveFilter(
  value: unknown,
  defaultValue: string,
  codes: Record<string, string>
): string | null {
  const selected =
    value === undefined
      ? defaultValue
      : value;

  if (
    typeof selected !== "string" ||
    selected.length > 100 ||
    selected.trim().length === 0
  ) {
    return null;
  }

  const normalized =
    normalizeFilter(selected);

  for (
    const [label, code]
    of Object.entries(codes)
  ) {
    if (
      normalized === label ||
      normalized === normalizeFilter(code)
    ) {
      return code;
    }
  }

  return null;
}

// =====================================================
// VALIDATE SEARCH PREFERENCES
// =====================================================

export function validatePhysicalDirectorySearch(
  input: PhysicalDirectorySearchInput
): PhysicalStorageResult<
  PhysicalDirectorySearchPreferences
> {
  if (!input) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Physical directory search preferences are required."
    );
  }

  const geography =
    validatePhysicalGeography({
      latitude: input.latitude,
      longitude: input.longitude,
      radiusMiles: input.radiusMiles,
    });

  if (!geography.success) {
    return geography;
  }

  const pagination =
    validatePhysicalPagination({
      limit: input.limit,
      offset: input.offset,
    });

  if (!pagination.success) {
    return pagination;
  }

  const tradition = resolveFilter(
    input.tradition,
    PHYSICAL_DIRECTORY_SEARCH_DEFAULTS.tradition,
    TRADITION_CODES
  );

  if (!tradition) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported religious tradition."
    );
  }

  const interest = resolveFilter(
    input.interest,
    PHYSICAL_DIRECTORY_SEARCH_DEFAULTS.interest,
    INTEREST_CODES
  );

  if (!interest) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported spiritual interest."
    );
  }

  const affirmation = resolveFilter(
    input.affirmation,
    PHYSICAL_DIRECTORY_SEARCH_DEFAULTS.affirmation,
    AFFIRMATION_CODES
  );

  if (!affirmation) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Unsupported affirmation preference."
    );
  }

  return physicalStorageSuccess({
    latitude: geography.data.latitude,

    longitude: geography.data.longitude,

    radiusMiles: geography.data.radiusMiles,

    tradition,

    interest,

    affirmation,

    limit: pagination.data.limit,

    offset: pagination.data.offset,
  });
}

// =====================================================
// RESPONSE VALIDATION HELPERS
// =====================================================

function asRecord(
  value: unknown
): Record<string, unknown> | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as Record<string, unknown>;
}

function validText(
  value: unknown,
  maximumLength = 5000
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maximumLength &&
    !value.includes("\u0000")
  );
}

function nullableText(
  value: unknown,
  maximumLength = 5000
): string | null {
  return validText(value, maximumLength)
    ? value
    : null;
}

function safeWebsite(
  value: unknown
): string | null {
  const validated =
    validatePhysicalStorageWebsite(value);

  return validated.success
    ? validated.data
    : null;
}

function validCount(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function validNumber(
  value: unknown,
  minimum: number,
  maximum: number
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function validReviewDate(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    Date.parse(value) <= Date.now()
  );
}

const VALID_AFFIRMATION_STATUSES =
  new Set<string>([
    "affirming",
    "non_affirming",
    "mixed",
    "unverified",
  ]);

// =====================================================
// GEOGRAPHIC DISTANCE
//
// Independently validate that a returned campus
// falls within the requested geographic radius.
// =====================================================

function calculateDistanceMiles(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number {
  const radians =
    (degrees: number) =>
      degrees * Math.PI / 180;

  const latitudeDifference =
    radians(latitude2 - latitude1);

  const longitudeDifference =
    radians(longitude2 - longitude1);

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(latitude1)) *
    Math.cos(radians(latitude2)) *
    Math.sin(longitudeDifference / 2) ** 2;

  const bounded =
    Math.min(1, Math.max(0, a));

  return (
    3958.7613 *
    2 *
    Math.asin(Math.sqrt(bounded))
  );
}

// =====================================================
// VALIDATE VERIFIED DIRECTORY RESULT
//
// A result must satisfy the publication contract.
//
// Affirming Only never accepts an unverified,
// mixed or non-affirming congregation.
// =====================================================

function validateDirectoryResult(
  value: unknown,
  preferences: PhysicalDirectorySearchPreferences
): PhysicalDirectoryResult | null {
  const row = asRecord(value);

  if (!row) {
    return null;
  }

  if (
    typeof row.id !== "string" ||
    !isPhysicalUuid(row.id) ||
    typeof row.congregationId !== "string" ||
    !isPhysicalUuid(row.congregationId) ||
    typeof row.locationId !== "string" ||
    !isPhysicalUuid(row.locationId) ||
    row.id.toLowerCase() !==
      row.locationId.toLowerCase()
  ) {
    return null;
  }

  // Only verified and published directory records.

  if (
    row.source !== "ideabulb_directory" ||
    row.isPublished !== true ||
    row.externalDiscoveryUsed !== false ||
    row.verificationStatus !== "verified" ||
    row.activityStatus !== "active" ||
    row.countryCode !== "US"
  ) {
    return null;
  }

  if (
    !validText(row.name, 250) ||
    !validText(row.slug, 500) ||
    !validText(row.address, 1000) ||
    !validText(row.city, 150) ||
    !validText(row.state, 100) ||
    !validText(row.congregationType, 100) ||
    !validText(row.religion, 250) ||
    !validText(row.denomination, 250) ||
    !validText(row.denominationFamily, 250) ||
    typeof row.isPrimary !== "boolean" ||
    !validReviewDate(row.lastReviewedAt)
  ) {
    return null;
  }

  // Validate geographic coordinates.

  if (
    !validNumber(row.latitude, -90, 90) ||
    !validNumber(row.longitude, -180, 180) ||
    !validNumber(row.distanceMiles, 0, 101)
  ) {
    return null;
  }

  const calculatedDistance =
    calculateDistanceMiles(
      preferences.latitude,
      preferences.longitude,
      row.latitude,
      row.longitude
    );

  // Small tolerance for rounding differences
  // between the database and application.

  if (
    calculatedDistance >
      preferences.radiusMiles + 0.05 ||
    row.distanceMiles >
      preferences.radiusMiles + 0.05 ||
    Math.abs(
      calculatedDistance - row.distanceMiles
    ) > 0.1
  ) {
    return null;
  }

  // Validate affirmation classification.

  if (
    typeof row.affirmation !== "string" ||
    !VALID_AFFIRMATION_STATUSES.has(
      row.affirmation
    )
  ) {
    return null;
  }

  if (
    preferences.affirmation === "affirming_only" &&
    row.affirmation !== "affirming"
  ) {
    return null;
  }

  // Interest matching requires verified programs
  // supplied by the database search function.

  if (
    !Array.isArray(row.interests) ||
    !Array.isArray(row.matchingPrograms)
  ) {
    return null;
  }

  if (
    preferences.interest !== "all_interests" &&
    row.matchingPrograms.length === 0
  ) {
    return null;
  }

  return {
    id: row.locationId,

    congregationId: row.congregationId,

    locationId: row.locationId,

    name: row.name,

    slug: row.slug,

    description:
      nullableText(row.description),

    logoUrl:
      safeWebsite(row.logoUrl),

    campusName:
      nullableText(row.campusName, 250),

    isPrimary: row.isPrimary,

    address: row.address,

    city: row.city,

    state: row.state,

    postalCode:
      nullableText(row.postalCode, 20),

    countryCode: "US",

    latitude: row.latitude,

    longitude: row.longitude,

    distanceMiles: row.distanceMiles,

    website:
      safeWebsite(row.website),

    googlePlaceId:
      nullableText(row.googlePlaceId, 500),

    mapsUrl:
      safeWebsite(row.mapsUrl),

    photoName: null,

    congregationType:
      row.congregationType,

    religion:
      row.religion,

    denomination:
      row.denomination,

    denominationFamily:
      row.denominationFamily,

    affirmation:
      row.affirmation as
        PhysicalDirectoryAffirmationStatus,

    verificationStatus: "verified",

    activityStatus: "active",

    lastReviewedAt:
      row.lastReviewedAt,

    interests:
      row.interests,

    matchingPrograms:
      row.matchingPrograms,

    source: "ideabulb_directory",

    isPublished: true,

    externalDiscoveryUsed: false,
  };
}

// =====================================================
// VALIDATE SEARCH PAGINATION
// =====================================================

function validateDirectoryPagination(
  value: unknown,
  preferences: PhysicalDirectorySearchPreferences,
  resultCount: number
): PhysicalDirectoryPagination | null {
  const pagination = asRecord(value);

  if (!pagination) {
    return null;
  }

  const {
    totalLocations,
    totalCongregations,
    returnedResults,
    hasMore,
    nextOffset,
  } = pagination;

  if (
    !validCount(totalLocations) ||
    !validCount(totalCongregations) ||
    !validCount(returnedResults) ||
    typeof hasMore !== "boolean" ||
    returnedResults !== resultCount ||
    returnedResults > preferences.limit ||
    totalCongregations > totalLocations ||
    returnedResults > totalLocations
  ) {
    return null;
  }

  const expectedReturnedResults =
    Math.min(
      preferences.limit,
      Math.max(
        0,
        totalLocations - preferences.offset
      )
    );

  if (
    returnedResults !== expectedReturnedResults
  ) {
    return null;
  }

  const expectedHasMore =
    preferences.offset + returnedResults <
      totalLocations;

  if (hasMore !== expectedHasMore) {
    return null;
  }

  if (hasMore) {
    if (
      !validCount(nextOffset) ||
      nextOffset !==
        preferences.offset + returnedResults
    ) {
      return null;
    }
  } else if (nextOffset !== null) {
    return null;
  }

  return {
    totalLocations,
    totalCongregations,
    returnedResults,
    hasMore,
    nextOffset:
      hasMore
        ? nextOffset as number
        : null,
  };
}

// =====================================================
// SEARCH VERIFIED PHYSICAL DIRECTORY
//
// Calls the existing P5.7 Supabase search RPC.
//
// Database remains responsible for:
// - publication eligibility
// - verified religious affiliations
// - current affirmation evidence
// - verified spiritual interest classifications
// - campus eligibility
// =====================================================

export async function searchVerifiedPhysicalDirectory(
  input: PhysicalDirectorySearchInput
): Promise<
  PhysicalStorageResult<
    PhysicalDirectorySearchResult
  >
> {
  const validated =
    validatePhysicalDirectorySearch(input);

  if (!validated.success) {
    return validated;
  }

  const preferences = validated.data;

  try {
    const supabase =
      getPhysicalStorageClient();

    const { data, error } =
      await supabase.rpc(
        "search_physical_congregations",
        {
          p_latitude:
            preferences.latitude,

          p_longitude:
            preferences.longitude,

          p_radius_miles:
            preferences.radiusMiles,

          p_tradition:
            preferences.tradition,

          p_interest:
            preferences.interest,

          p_affirmation:
            preferences.affirmation,

          p_limit:
            preferences.limit,

          p_offset:
            preferences.offset,
        }
      );

    if (error) {
      return mapPhysicalStorageError(
        error,
        "searchVerifiedPhysicalDirectory"
      );
    }

    const response = asRecord(data);

    if (
      !response ||
      !Array.isArray(response.results)
    ) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Verified directory returned an invalid search response."
      );
    }

    if (
      response.results.length >
      preferences.limit
    ) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Verified directory exceeded the permitted result limit."
      );
    }

    const results:
      PhysicalDirectoryResult[] = [];

    const seenLocations =
      new Set<string>();

    for (const item of response.results) {
      const result =
        validateDirectoryResult(
          item,
          preferences
        );

      // Fail closed rather than silently accepting
      // an invalid or improperly classified result.

      if (!result) {
        return physicalStorageFailure(
          "DATABASE_ERROR",
          "A directory result did not satisfy verified search requirements."
        );
      }

      const locationKey =
        result.locationId.toLowerCase();

      if (seenLocations.has(locationKey)) {
        return physicalStorageFailure(
          "DATABASE_ERROR",
          "Verified directory returned duplicate campus records."
        );
      }

      seenLocations.add(locationKey);

      results.push(result);
    }

    const pagination =
      validateDirectoryPagination(
        response.pagination,
        preferences,
        results.length
      );

    if (!pagination) {
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "Verified directory returned invalid pagination information."
      );
    }

    return physicalStorageSuccess({
      preferences,

      results,

      pagination,

      source: "ideabulb_directory",

      verifiedDirectoryUsed: true,

      externalDiscoveryUsed: false,

      researchTriggered: false,

      publicationModified: false,

      searchedAt:
        new Date().toISOString(),
    });

  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "searchVerifiedPhysicalDirectory"
    );
  }
}

// =====================================================
// SEARCH VALIDATION SELF-CHECK
//
// Local validation only.
// No database or external provider requests.
// =====================================================

export function checkPhysicalDirectorySearch() {
  const base = {
    latitude: 29.4241,
    longitude: -98.4936,
    radiusMiles: 25,
  };

  const checks = [
    {
      name: "Default search accepted",
      passed:
        validatePhysicalDirectorySearch(
          base
        ).success,
    },
    {
      name: "Affirming Only accepted",
      passed:
        validatePhysicalDirectorySearch({
          ...base,
          affirmation: "Affirming Only",
        }).success,
    },
    {
      name: "Invalid affirmation rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          affirmation: "Possibly Affirming",
        }).success,
    },
    {
      name: "Baptist tradition accepted",
      passed:
        validatePhysicalDirectorySearch({
          ...base,
          tradition: "Baptist",
        }).success,
    },
    {
      name: "Unknown tradition rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          tradition: "Unsupported Tradition",
        }).success,
    },
    {
      name: "LGBTQ+ spirituality accepted",
      passed:
        validatePhysicalDirectorySearch({
          ...base,
          interest: "LGBTQ+ Spirituality",
        }).success,
    },
    {
      name: "Unknown interest rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          interest: "Unsupported Interest",
        }).success,
    },
    {
      name: "Invalid coordinates rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          latitude: 100,
        }).success,
    },
    {
      name: "Oversized radius rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          radiusMiles: 101,
        }).success,
    },
    {
      name: "Oversized page rejected",
      passed:
        !validatePhysicalDirectorySearch({
          ...base,
          limit: 101,
        }).success,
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

    checkedAt:
      new Date().toISOString(),
  };
}
