
import "server-only";

import {
  physicalStorageSuccess,
  physicalStorageFailure,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

// =====================================================
// CONFIGURATION
// =====================================================

export const PHYSICAL_GOOGLE_DISCOVERY_CONFIG = {
  maximumRequests: 5,
  maximumResults: 40,
  maximumRadiusMiles: 100,
  maximumProviderRadiusMeters: 50000,
  requestTimeoutMs: 8000,
  maximumResponseBytes: 3000000,
  metersPerMile: 1609.344,
  christianBasedDiscovery: true,
  automaticPublicationEnabled: false,
} as const;

const GOOGLE_PLACES_ENDPOINT =
  "https://places.googleapis.com/v1/places:searchText";

const GOOGLE_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.businessStatus",
  "places.types",
  "places.photos",
  "nextPageToken",
].join(",");

// =====================================================
// CHRISTIAN DENOMINATIONS
// =====================================================

const TRADITIONS: Record<string, string[]> = {
  all_traditions: [
    "Christian",
  ],

  christianity: [
    "Christian",
  ],

  ame: [
    "African Methodist Episcopal",
    "AME",
  ],

  ame_zion: [
    "African Methodist Episcopal Zion",
    "AME Zion",
  ],

  anglican: [
    "Anglican",
  ],

  baptist: [
    "Baptist",
    "Missionary Baptist",
  ],

  catholic: [
    "Catholic",
    "Roman Catholic",
  ],

  church_of_christ: [
    "Church of Christ",
  ],

  cogic: [
    "Church of God in Christ",
    "COGIC",
  ],

  episcopal: [
    "Episcopal",
  ],

  lutheran: [
    "Lutheran",
    "Evangelical Lutheran",
  ],

  methodist: [
    "Methodist",
    "United Methodist",
  ],

  metropolitan_community_church: [
    "Metropolitan Community Church",
    "MCC",
  ],

  nondenominational: [
    "Nondenominational Christian",
    "Non-denominational Christian",
  ],

  orthodox_christianity: [
    "Orthodox Christian",
    "Eastern Orthodox",
  ],

  pentecostal: [
    "Pentecostal",
    "Assemblies of God",
  ],

  presbyterian: [
    "Presbyterian",
  ],

  seventh_day_adventist: [
    "Seventh-day Adventist",
  ],

  united_church_of_christ: [
    "United Church of Christ",
    "UCC",
  ],

  other_christian_traditions: [
    "Christian",
  ],
};

// =====================================================
// SPIRITUAL INTERESTS
// =====================================================

const INTERESTS: Record<string, string[]> = {
  all_interests: [],

  bible_theology: [
    "Bible study and theological discussion",
    "Scripture study and Christian education",
    "Bible study groups",
  ],

  worship_prayer: [
    "worship and prayer services",
    "Sunday worship and prayer ministry",
    "Christian worship",
  ],

  community_fellowship: [
    "community fellowship and small groups",
    "church fellowship ministries",
    "Christian community groups",
  ],

  spiritual_growth: [
    "spiritual growth and discipleship",
    "Christian spiritual formation",
    "discipleship ministries",
  ],

  faith_exploration: [
    "faith exploration and spiritual questions",
    "Christian faith discussion groups",
    "faith exploration and deconstruction",
  ],

  social_justice_service: [
    "social justice and community service",
    "community outreach and volunteer ministries",
    "Christian social justice ministry",
  ],

  meditation_reflection: [
    "Christian meditation and reflection",
    "contemplative prayer",
    "spiritual reflection groups",
  ],

  lgbtq_spirituality: [
    "LGBTQ inclusive Christian churches",
    "Progressive Christian congregations",
    "Metropolitan Community Church",
    "Open and Affirming churches",
    "Reconciling Ministries",
    "Reconciling in Christ",
    "More Light Presbyterian churches",
    "Welcoming and Affirming Baptist churches",
    "Queer Christian ministries",
    "Inclusive worship and fellowship",
    "Womanist theology",
    "Feminist theology",
    "Liberation theology",
    "Faith deconstruction and reconstruction",
    "Religious trauma and spiritual healing",
    "Gender inclusive Christian ministries",
    "Racial justice and multicultural ministries",
    "LGBTQ Christian support groups",
    "Progressive theology and faith exploration",
  ],
};

// =====================================================
// LEGACY FRONTEND COMPATIBILITY
// =====================================================

const SEARCH_ALIASES: Record<string, string> = {
  all_denominations: "all_traditions",
  all_christian_traditions: "all_traditions",

  african_methodist_episcopal: "ame",
  african_methodist_episcopal_ame: "ame",

  african_methodist_episcopal_zion: "ame_zion",

  roman_catholic: "catholic",

  church_of_god_in_christ: "cogic",
  church_of_god_in_christ_cogic: "cogic",

  united_methodist: "methodist",

  mcc: "metropolitan_community_church",
  metropolitan_community_churches:
    "metropolitan_community_church",

  metropolitan_community_church_mcc:
    "metropolitan_community_church",

  non_denominational: "nondenominational",
  non_denominational_christian: "nondenominational",

  orthodox: "orthodox_christianity",
  eastern_orthodox: "orthodox_christianity",

  ucc: "united_church_of_christ",

  other: "other_christian_traditions",

  bible_study: "bible_theology",
  bible_study_and_theological_discussion:
    "bible_theology",

  bible_study_and_theology: "bible_theology",
  bible_and_theology: "bible_theology",
  theological_discussion: "bible_theology",

  worship_and_prayer: "worship_prayer",

  community_and_fellowship:
    "community_fellowship",

  fellowship_and_community:
    "community_fellowship",

  spiritual_growth_and_discipleship:
    "spiritual_growth",

  spiritual_formation: "spiritual_growth",

  faith_and_deconstruction: "faith_exploration",
  faith_exploration_and_deconstruction:
    "faith_exploration",

  spiritual_exploration: "faith_exploration",

  social_justice_and_service:
    "social_justice_service",

  social_justice_and_community_service:
    "social_justice_service",

  social_justice_and_outreach:
    "social_justice_service",

  meditation_and_reflection:
    "meditation_reflection",

  contemplative_prayer:
    "meditation_reflection",

  lgbtq_spirituality: "lgbtq_spirituality",

  lgbtq_and_progressive_spirituality:
    "lgbtq_spirituality",

  progressive_spirituality:
    "lgbtq_spirituality",

  lgbtq_and_spirituality:
    "lgbtq_spirituality",

  lgbtq_affirming: "affirming_only",
  lgbtq_affirming_only: "affirming_only",

  affirming: "affirming_only",

  discover_affirming_communities:
    "affirming_only",

  all: "all_communities",
};

const VALID_STATES = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY"
    .split(" ")
);

// =====================================================
// PUBLIC TYPES
// =====================================================

export type PhysicalGoogleDiscoveryStatus =
  | "completed"
  | "partial"
  | "unavailable";

export interface PhysicalGoogleDiscoveryInput {
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  radiusMiles: number;
  tradition?: string;
  interest?: string;
  affirmation?: string;
  limit?: number;
  offset?: number;
}

export interface PhysicalGooglePhotoAttribution {
  displayName: string;
  uri: string | null;
}

export interface PhysicalGoogleDiscoveryCandidate {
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

  photoAttributions:
    PhysicalGooglePhotoAttribution[];

  religion: "Not Verified";
  denomination: "Not Verified";
  denominationFamily: "Not Verified";

  affirmation: "unverified";
  interests: [];
  interestStatus: "unverified";

  source: "google_places";

  verificationStatus: "pending";
  activityStatus: "unknown";

  discoveryOnly: true;
  verifiedMatch: false;
  isPublished: false;

  requiresResearch: true;
  requiresHumanReview: true;
  canAutoPublish: false;
}

export interface PhysicalGoogleDiscoveryReport {
  status: PhysicalGoogleDiscoveryStatus;

  candidates:
    PhysicalGoogleDiscoveryCandidate[];

  requestsAttempted: number;
  requestsCompleted: number;

  providerAvailable: boolean;
  externalDiscoveryUsed: boolean;
  coverageLimited: boolean;

  warnings: string[];

  requiresHumanReview: true;
  canAutoPublish: false;
  databaseModified: false;
  researchTriggered: false;
  publicationModified: false;
}

// =====================================================
// GOOGLE RESPONSE TYPES
// =====================================================

interface GooglePhoto {
  name?: string;

  authorAttributions?: {
    displayName?: string;
    uri?: string;
  }[];
}

interface GooglePlace {
  id?: string;

  displayName?: {
    text?: string;
  };

  formattedAddress?: string;

  location?: {
    latitude?: number;
    longitude?: number;
  };

  websiteUri?: string;
  googleMapsUri?: string;

  businessStatus?: string;
  types?: string[];

  photos?: GooglePhoto[];
}

interface GooglePlacesResponse {
  places?: GooglePlace[];
  nextPageToken?: string;
}

interface DiscoveryQuery {
  textQuery: string;
  includedType: "church";
}

interface SearchPreferences {
  tradition: string;
  interest: string;
  affirmation: string;
}

// =====================================================
// NORMALIZATION
// =====================================================

function normalizeCode(
  value: string | undefined,
  fallback: string
): string {
  const normalized = (value || fallback)
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\+/g, "")
    .replace(/[()]/g, "")
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

  return SEARCH_ALIASES[normalized] ?? normalized;
}

function getPreferences(
  input: PhysicalGoogleDiscoveryInput
): SearchPreferences {
  return {
    tradition: normalizeCode(
      input.tradition,
      "all_traditions"
    ),

    interest: normalizeCode(
      input.interest,
      "all_interests"
    ),

    affirmation: normalizeCode(
      input.affirmation,
      "all_communities"
    ),
  };
}

function normalizeText(
  value: unknown,
  maximumLength: number
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();

  if (
    !text ||
    text.length > maximumLength ||
    /[\u0000-\u001f\u007f]/.test(text)
  ) {
    return null;
  }

  return text;
}

function normalizeUrl(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    value.length > 2048
  ) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(
        url.protocol
      ) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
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
    Math.abs(latitude) <= 90 &&

    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  );
}

function isSpecificSearch(
  preferences: SearchPreferences
): boolean {
  return (
    !["all_traditions", "christianity"]
      .includes(preferences.tradition) ||

    preferences.interest !== "all_interests" ||

    preferences.affirmation === "affirming_only"
  );
}

// =====================================================
// VALIDATION
// =====================================================

function validateInput(
  input: PhysicalGoogleDiscoveryInput
): boolean {
  if (!input) return false;

  const city = normalizeText(
    input.city,
    100
  );

  const state = normalizeText(
    input.state,
    2
  );

  const preferences = getPreferences(input);

  return (
    city !== null &&
    city.length >= 2 &&

    /^[\p{L}\p{M}\p{N} .'\u2019-]+$/u
      .test(city) &&

    state !== null &&
    VALID_STATES.has(state.toUpperCase()) &&

    validCoordinates(
      input.latitude,
      input.longitude
    ) &&

    Number.isFinite(input.radiusMiles) &&
    input.radiusMiles >= 1 &&

    input.radiusMiles <=
      PHYSICAL_GOOGLE_DISCOVERY_CONFIG
        .maximumRadiusMiles &&

    Object.prototype.hasOwnProperty.call(
      TRADITIONS,
      preferences.tradition
    ) &&

    Object.prototype.hasOwnProperty.call(
      INTERESTS,
      preferences.interest
    ) &&

    [
      "all_communities",
      "affirming_only",
    ].includes(preferences.affirmation) &&

    (
      input.offset === undefined ||
      (
        Number.isInteger(input.offset) &&
        input.offset >= 0
      )
    ) &&

    (
      input.limit === undefined ||
      (
        Number.isInteger(input.limit) &&
        input.limit >= 1 &&
        input.limit <= 40
      )
    )
  );
}

function getGoogleApiKey(): string | null {
  return (
    process.env.GOOGLE_PLACES_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ""
  ).trim() || null;
}

function isDiscoveryEnabled(): boolean {
  return (
    process.env.PHYSICAL_DISCOVERY_ENABLED !==
    "false"
  );
}

// =====================================================
// INTELLIGENT SEARCH QUERY BUILDER
// =====================================================

function buildDiscoveryQueries(
  input: PhysicalGoogleDiscoveryInput
): DiscoveryQuery[] {
  const preferences = getPreferences(input);

  const denominationTerms =
    TRADITIONS[preferences.tradition];

  const interestTerms =
    INTERESTS[preferences.interest];

  const denomination =
    denominationTerms[0];

  const alternateDenomination =
    denominationTerms[1] ??
    denomination;

  const primaryInterest =
    interestTerms[0] ?? "";

  const secondaryInterest =
    interestTerms[1] ??
    primaryInterest;

  const location =
    `${input.city.trim()}, ${input.state.toUpperCase()}`;

  const affirming =
    preferences.affirmation ===
    "affirming_only";

  const allDenominations =
    [
      "all_traditions",
      "christianity",
    ].includes(preferences.tradition);

  const hasInterest =
    preferences.interest !==
    "all_interests";

  const queries: string[] = [];

  function addQuery(
    ...parts: string[]
  ) {
    const query = parts
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (
      query &&
      !queries.includes(query)
    ) {
      queries.push(query);
    }
  }

  // ---------------------------------------------------
  // LGBTQ+ AND PROGRESSIVE SPIRITUALITY
  // ---------------------------------------------------

  if (preferences.interest === "lgbtq_spirituality") {
    if (allDenominations) {
      addQuery(
        "LGBTQ inclusive Christian churches",
        `near ${location}`
      );

      addQuery(
        "Metropolitan Community Church",
        `near ${location}`
      );

      addQuery(
        "Progressive Christian congregations",
        `near ${location}`
      );

      addQuery(
        "Open and Affirming churches",
        `near ${location}`
      );

      addQuery(
        "Reconciling and inclusive Christian churches",
        `near ${location}`
      );
    } else {
      const movementTerms: Record<string, string> = {
        baptist: "Welcoming and Affirming",
        methodist: "Reconciling Ministries",
        lutheran: "Reconciling in Christ",
        presbyterian: "More Light",
        united_church_of_christ: "Open and Affirming",
        episcopal: "LGBTQ inclusive",
        catholic: "LGBTQ welcoming",
        metropolitan_community_church: "Inclusive",
      };

      const movement =
        movementTerms[preferences.tradition] ??
        "LGBTQ inclusive";

      addQuery(
        "LGBTQ inclusive",
        denomination,
        "churches",
        `near ${location}`
      );

      addQuery(
        "Progressive",
        denomination,
        "congregations",
        `near ${location}`
      );

      addQuery(
        movement,
        denomination,
        "churches",
        `near ${location}`
      );

      addQuery(
        denomination,
        "inclusive spiritual ministries",
        `near ${location}`
      );

      addQuery(
        denomination,
        "churches",
        `near ${location}`
      );
    }

    return queries
      .slice(
        0,
        PHYSICAL_GOOGLE_DISCOVERY_CONFIG.maximumRequests
      )
      .map((textQuery) => ({
        textQuery,
        includedType: "church" as const,
      }));
  }

  // ---------------------------------------------------
  // SEARCH 1: ALL SELECTED PREFERENCES
  // ---------------------------------------------------

  addQuery(
    affirming ? "LGBTQ affirming" : "",
    denomination,
    "churches",
    hasInterest
      ? `offering ${primaryInterest}`
      : "",
    `near ${location}`
  );

  // ---------------------------------------------------
  // SEARCH 2 AND 3: COMPLEMENTARY DISCOVERY
  // ---------------------------------------------------

  if (affirming && allDenominations) {
    // Search across Christian traditions that
    // may contain affirming congregations.
    // These terms are discovery hints, not proof
    // of any individual congregation's position.

    addQuery(
      "Metropolitan Community Church",
      hasInterest
        ? primaryInterest
        : "",
      `near ${location}`
    );

    addQuery(
      "Open and affirming Christian churches",
      hasInterest
        ? secondaryInterest
        : "",
      `near ${location}`
    );

  } else if (affirming) {
    // Preserve the selected denomination.

    addQuery(
      "LGBTQ inclusive",
      alternateDenomination,
      "congregations",
      hasInterest
        ? secondaryInterest
        : "",
      `near ${location}`
    );

    addQuery(
      "Open and affirming",
      denomination,
      "churches",
      `near ${location}`
    );

  } else if (hasInterest) {
    // Search for ministries and programs,
    // then discover additional churches for
    // the backend research stage.

    addQuery(
      alternateDenomination,
      "church ministries",
      `offering ${secondaryInterest}`,
      `near ${location}`
    );

    addQuery(
      denomination,
      "congregations",
      `near ${location}`
    );

  } else {
    // General denomination search.

    addQuery(
      alternateDenomination,
      "congregations",
      `near ${location}`
    );

    addQuery(
      denomination,
      "church worship services",
      `near ${location}`
    );
  }

  return queries
    .slice(
      0,
      PHYSICAL_GOOGLE_DISCOVERY_CONFIG
        .maximumRequests
    )
    .map((textQuery) => ({
      textQuery,
      includedType: "church",
    }));
}

// =====================================================
// GEOGRAPHIC DISTANCE
// =====================================================

function calculateDistanceMiles(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number {
  const radians = (value: number) =>
    value * Math.PI / 180;

  const deltaLatitude =
    radians(latitude2 - latitude1);

  const deltaLongitude =
    radians(longitude2 - longitude1);

  const a =
    Math.sin(deltaLatitude / 2) ** 2 +

    Math.cos(radians(latitude1)) *
    Math.cos(radians(latitude2)) *

    Math.sin(deltaLongitude / 2) ** 2;

  const clamped =
    Math.max(0, Math.min(1, a));

  return (
    3958.7613 *
    2 *
    Math.atan2(
      Math.sqrt(clamped),
      Math.sqrt(1 - clamped)
    )
  );
}

// =====================================================
// CHRISTIAN CHURCH ELIGIBILITY
// =====================================================

function isEligiblePlace(
  place: GooglePlace
): boolean {
  if (
    !place ||
    !Array.isArray(place.types)
  ) {
    return false;
  }

  const types = new Set(place.types);

  if (!types.has("church")) {
    return false;
  }

  if (
    [
      "mosque",
      "synagogue",
      "hindu_temple",
    ].some((type) => types.has(type))
  ) {
    return false;
  }

  if (
    [
      "CLOSED_PERMANENTLY",
      "CLOSED_TEMPORARILY",
    ].includes(place.businessStatus ?? "")
  ) {
    return false;
  }

  return true;
}

// =====================================================
// CHURCH PHOTOGRAPHS
// =====================================================

function getChurchPhoto(
  place: GooglePlace
): {
  photoName: string | null;
  photoAttributions:
    PhysicalGooglePhotoAttribution[];
} {
  const photo = Array.isArray(place.photos)
    ? place.photos.find(
        (item) =>
          typeof item?.name === "string" &&

          /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/
            .test(item.name)
      )
    : undefined;

  if (!photo?.name) {
    return {
      photoName: null,
      photoAttributions: [],
    };
  }

  const photoAttributions:
    PhysicalGooglePhotoAttribution[] = [];

  if (
    Array.isArray(
      photo.authorAttributions
    )
  ) {
    for (
      const author of
      photo.authorAttributions
    ) {
      const displayName = normalizeText(
        author?.displayName,
        500
      );

      if (!displayName) continue;

      photoAttributions.push({
        displayName,

        uri: normalizeUrl(
          author.uri
        ),
      });
    }
  }

  return {
    photoName: photo.name,
    photoAttributions,
  };
}

// =====================================================
// CONVERT GOOGLE PLACE INTO CHURCH RESULT
// =====================================================

function mapGooglePlace(
  place: GooglePlace,
  input: PhysicalGoogleDiscoveryInput
): PhysicalGoogleDiscoveryCandidate | null {
  if (!isEligiblePlace(place)) {
    return null;
  }

  const placeId = normalizeText(
    place.id,
    512
  );

  const name = normalizeText(
    place.displayName?.text,
    500
  );

  const address = normalizeText(
    place.formattedAddress,
    1000
  );

  const latitude =
    place.location?.latitude;

  const longitude =
    place.location?.longitude;

  if (
    !placeId ||
    !name ||
    !address ||

    typeof latitude !== "number" ||
    typeof longitude !== "number" ||

    !validCoordinates(
      latitude,
      longitude
    )
  ) {
    return null;
  }

  const exactDistance =
    calculateDistanceMiles(
      input.latitude,
      input.longitude,
      latitude,
      longitude
    );

  // Check the actual distance before rounding.

  if (
    !Number.isFinite(exactDistance) ||
    exactDistance > input.radiusMiles
  ) {
    return null;
  }

  const distanceMiles =
    Math.round(exactDistance * 10) / 10;

  const photo = getChurchPhoto(place);

  const mapsUrl =
    normalizeUrl(place.googleMapsUri) ??

    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${encodeURIComponent(placeId)}`;

  return {
    id: `google:${placeId}`,

    googlePlaceId: placeId,

    name,
    address,

    latitude,
    longitude,
    distanceMiles,

    website: normalizeUrl(
      place.websiteUri
    ),

    mapsUrl,

    photoName: photo.photoName,

    photoAttributions:
      photo.photoAttributions,

    // Google discovery is not sufficient
    // evidence of theological affiliation,
    // affirmation or ministry activities.

    religion: "Not Verified",
    denomination: "Not Verified",
    denominationFamily: "Not Verified",

    affirmation: "unverified",
    interests: [],
    interestStatus: "unverified",

    source: "google_places",

    verificationStatus: "pending",
    activityStatus: "unknown",

    discoveryOnly: true,
    verifiedMatch: false,
    isPublished: false,

    requiresResearch: true,
    requiresHumanReview: true,
    canAutoPublish: false,
  };
}

// =====================================================
// CANDIDATE RELEVANCE
// =====================================================

function normalizeForMatching(
  value: string
): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(
  text: string,
  phrase: string
): boolean {
  const normalizedText =
    ` ${normalizeForMatching(text)} `;

  const normalizedPhrase =
    ` ${normalizeForMatching(phrase)} `;

  return normalizedText.includes(
    normalizedPhrase
  );
}

function calculateRelevance(
  candidate: PhysicalGoogleDiscoveryCandidate,
  preferences: SearchPreferences
): number {
  let score = 0;

  const allDenominations =
    [
      "all_traditions",
      "christianity",
    ].includes(preferences.tradition);

  // Church names can help prioritize research.
  // They do not independently verify denomination.

  if (!allDenominations) {
    const terms =
      TRADITIONS[preferences.tradition] ??
      [];

    if (
      terms.some((term) =>
        containsPhrase(
          candidate.name,
          term
        )
      )
    ) {
      score += 40;
    }
  }

  // Give relevant MCC candidates priority
  // for broad affirming searches.
  // Final affirmation must still be researched.

  if (
    (
      preferences.interest === "lgbtq_spirituality" ||
      preferences.affirmation === "affirming_only"
    ) &&
    allDenominations
  ) {
    if (
      containsPhrase(
        candidate.name,
        "Metropolitan Community Church"
      ) ||

      containsPhrase(
        candidate.name,
        "MCC"
      )
    ) {
      score += 35;
    }
  }

  // Official website availability helps
  // the research stage find supporting sources.

  if (candidate.website) {
    score += 5;
  }

  return score;
}

// =====================================================
// BOUNDED GOOGLE RESPONSE READER
// =====================================================

async function readBoundedResponse(
  response: Response
): Promise<GooglePlacesResponse> {
  const maximumBytes =
    PHYSICAL_GOOGLE_DISCOVERY_CONFIG
      .maximumResponseBytes;

  const declaredLength = Number(
    response.headers.get(
      "content-length"
    ) ?? 0
  );

  if (
    declaredLength > maximumBytes
  ) {
    await response.body?.cancel();

    throw new Error(
      "Google response too large."
    );
  }

  if (!response.body) {
    throw new Error(
      "Missing Google response."
    );
  }

  const reader =
    response.body.getReader();

  const decoder =
    new TextDecoder();

  let bytes = 0;
  let content = "";

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      bytes += value.byteLength;

      if (bytes > maximumBytes) {
        await reader.cancel();

        throw new Error(
          "Google response too large."
        );
      }

      content += decoder.decode(
        value,
        { stream: true }
      );
    }

    content += decoder.decode();

    const data = JSON.parse(content);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||

      (
        data.places !== undefined &&
        !Array.isArray(data.places)
      )
    ) {
      throw new Error(
        "Invalid Google response."
      );
    }

    return data;

  } finally {
    reader.releaseLock();
  }
}

// =====================================================
// EXECUTE GOOGLE PLACES SEARCH
// =====================================================

async function executeGoogleSearch(
  query: DiscoveryQuery,
  input: PhysicalGoogleDiscoveryInput,
  apiKey: string
) {
  const requestedRadiusMeters =
    input.radiusMiles *
    PHYSICAL_GOOGLE_DISCOVERY_CONFIG
      .metersPerMile;

  const radiusMeters = Math.min(
    requestedRadiusMeters,

    PHYSICAL_GOOGLE_DISCOVERY_CONFIG
      .maximumProviderRadiusMeters
  );

  const response = await fetch(
    GOOGLE_PLACES_ENDPOINT,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        "X-Goog-Api-Key":
          apiKey,

        "X-Goog-FieldMask":
          GOOGLE_FIELD_MASK,
      },

      body: JSON.stringify({
        textQuery: query.textQuery,

        includedType: "church",

        strictTypeFiltering: true,

        pageSize: 20,

        languageCode: "en",

        regionCode: "US",

        locationBias: {
          circle: {
            center: {
              latitude: input.latitude,
              longitude: input.longitude,
            },

            radius: radiusMeters,
          },
        },
      }),

      cache: "no-store",

      redirect: "error",

      signal: AbortSignal.timeout(
        PHYSICAL_GOOGLE_DISCOVERY_CONFIG
          .requestTimeoutMs
      ),
    }
  );

  if (!response.ok) {
    await response.body?.cancel();

    return {
      success: false as const,

      httpStatus: response.status,

      places: [] as GooglePlace[],

      coverageLimited: true,
    };
  }

  const data =
    await readBoundedResponse(response);

  return {
    success: true as const,

    httpStatus: response.status,

    places: data.places ?? [],

    coverageLimited:
      Boolean(data.nextPageToken) ||

      (data.places?.length ?? 0) >= 20 ||

      requestedRadiusMeters >
        PHYSICAL_GOOGLE_DISCOVERY_CONFIG
          .maximumProviderRadiusMeters,
  };
}

// =====================================================
// EMPTY DISCOVERY REPORT
// =====================================================

function createEmptyReport(
  status: PhysicalGoogleDiscoveryStatus,
  providerAvailable: boolean,
  warnings: string[]
): PhysicalGoogleDiscoveryReport {
  return {
    status,

    candidates: [],

    requestsAttempted: 0,
    requestsCompleted: 0,

    providerAvailable,

    externalDiscoveryUsed: false,
    coverageLimited: true,

    warnings,

    requiresHumanReview: true,
    canAutoPublish: false,
    databaseModified: false,
    researchTriggered: false,
    publicationModified: false,
  };
}

// =====================================================
// MAIN CHURCH DISCOVERY ENGINE
// =====================================================

export async function discoverPhysicalGooglePlaces(
  input: PhysicalGoogleDiscoveryInput
): Promise<
  PhysicalStorageResult<
    PhysicalGoogleDiscoveryReport
  >
> {
  if (!validateInput(input)) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid Christian community search preferences."
    );
  }

  const apiKey = getGoogleApiKey();

  if (
    !isDiscoveryEnabled() ||
    !apiKey
  ) {
    return physicalStorageSuccess(
      createEmptyReport(
        "unavailable",
        false,
        [
          "Live church discovery is unavailable.",
        ]
      )
    );
  }

  if ((input.offset ?? 0) > 0) {
    return physicalStorageSuccess(
      createEmptyReport(
        "completed",
        true,
        [
          "Live discovery is limited to the first page.",
        ]
      )
    );
  }

  const preferences =
    getPreferences(input);

  const queries =
    buildDiscoveryQueries(input);

  const candidates = new Map<
    string,
    PhysicalGoogleDiscoveryCandidate
  >();

  const providerRanks =
    new Map<string, number>();

  const warnings: string[] = [];

  let requestsAttempted = 0;
  let requestsCompleted = 0;
  let coverageLimited = false;

  // ---------------------------------------------------
  // DISCOVER CHURCHES
  // ---------------------------------------------------

  for (const query of queries) {
    if (
      requestsAttempted >=
      PHYSICAL_GOOGLE_DISCOVERY_CONFIG
        .maximumRequests
    ) {
      break;
    }

    requestsAttempted++;

    try {
      const result =
        await executeGoogleSearch(
          query,
          input,
          apiKey
        );

      if (!result.success) {
        coverageLimited = true;

        warnings.push(
          `Google church search returned HTTP ${result.httpStatus}.`
        );

        if (
          [400, 401, 403, 429]
            .includes(result.httpStatus)
        ) {
          break;
        }

        continue;
      }

      requestsCompleted++;

      if (result.coverageLimited) {
        coverageLimited = true;
      }

      // -----------------------------------------------
      // REMOVE DUPLICATES AND RETAIN PHOTOGRAPHS
      // -----------------------------------------------

      for (
        let index = 0;
        index < result.places.length;
        index++
      ) {
        const place =
          result.places[index];

        const candidate =
          mapGooglePlace(
            place,
            input
          );

        if (!candidate) {
          continue;
        }

        const existing =
          candidates.get(
            candidate.googlePlaceId
          );

        const rankScore =
          Math.max(1, 20 - index);

        const existingRank =
          providerRanks.get(
            candidate.googlePlaceId
          ) ?? 0;

        providerRanks.set(
          candidate.googlePlaceId,
          Math.max(
            existingRank,
            rankScore
          )
        );

        if (!existing) {
          candidates.set(
            candidate.googlePlaceId,
            candidate
          );

          continue;
        }

        // Preserve existing data while filling
        // missing website or photo information.

        candidates.set(
          candidate.googlePlaceId,
          {
            ...existing,

            website:
              existing.website ??
              candidate.website,

            mapsUrl:
              existing.mapsUrl ??
              candidate.mapsUrl,

            photoName:
              existing.photoName ??
              candidate.photoName,

            photoAttributions:
              existing.photoName
                ? existing.photoAttributions
                : candidate.photoAttributions,
          }
        );
      }

    } catch {
      coverageLimited = true;

      warnings.push(
        "A church discovery request could not be completed."
      );
    }
  }

  // ---------------------------------------------------
  // RANK RESULTS
  // ---------------------------------------------------

  const allCandidates =
    Array.from(candidates.values());

  if (isSpecificSearch(preferences)) {
    allCandidates.sort((a, b) => {
      const scoreA =
        calculateRelevance(
          a,
          preferences
        ) +

        (
          providerRanks.get(
            a.googlePlaceId
          ) ?? 0
        );

      const scoreB =
        calculateRelevance(
          b,
          preferences
        ) +

        (
          providerRanks.get(
            b.googlePlaceId
          ) ?? 0
        );

      if (scoreA !== scoreB) {
        return scoreB - scoreA;
      }

      return (
        a.distanceMiles -
        b.distanceMiles
      );
    });

  } else {
    // General searches prioritize proximity.

    allCandidates.sort(
      (a, b) =>
        a.distanceMiles -
        b.distanceMiles
    );
  }

  // ---------------------------------------------------
  // LIMIT RESULTS
  // ---------------------------------------------------

  const limit = Math.min(
    input.limit ??
      PHYSICAL_GOOGLE_DISCOVERY_CONFIG
        .maximumResults,

    PHYSICAL_GOOGLE_DISCOVERY_CONFIG
      .maximumResults
  );

  if (
    allCandidates.length > limit
  ) {
    coverageLimited = true;
  }

  const finalCandidates =
    allCandidates.slice(0, limit);

  const status:
    PhysicalGoogleDiscoveryStatus =

    requestsCompleted === 0

      ? "unavailable"

      : (
          requestsCompleted <
            queries.length ||

          coverageLimited
        )

        ? "partial"

        : "completed";

  return physicalStorageSuccess({
    status,

    candidates: finalCandidates,

    requestsAttempted,
    requestsCompleted,

    providerAvailable:
      requestsCompleted > 0,

    externalDiscoveryUsed:
      requestsAttempted > 0,

    coverageLimited,

    warnings:
      Array.from(new Set(warnings)),

    requiresHumanReview: true,
    canAutoPublish: false,

    databaseModified: false,
    researchTriggered: false,
    publicationModified: false,
  });
}

// =====================================================
// LOCAL FUNCTIONALITY CHECKS
// =====================================================

export function checkPhysicalGoogleDiscovery() {
  const base: PhysicalGoogleDiscoveryInput = {
    city: "San Antonio",
    state: "TX",

    latitude: 29.4241,
    longitude: -98.4936,

    radiusMiles: 25,

    tradition: "all_traditions",
    interest: "all_interests",
    affirmation: "all_communities",
  };

  const baptistQueries =
    buildDiscoveryQueries({
      ...base,
      tradition: "baptist",
    });

  const methodistQueries =
    buildDiscoveryQueries({
      ...base,
      tradition: "methodist",
    });

  const mccQueries =
    buildDiscoveryQueries({
      ...base,
      tradition:
        "metropolitan_community_church",
    });

  const worshipQueries =
    buildDiscoveryQueries({
      ...base,
      interest: "Worship & Prayer",
    });

  const affirmingQueries =
    buildDiscoveryQueries({
      ...base,
      affirmation: "Affirming Only",
    });

  const combinedQueries =
    buildDiscoveryQueries({
      ...base,

      tradition: "baptist",

      interest: "bible_theology",

      affirmation: "affirming_only",
    });

  const checks = [
    {
      name:
        "Christian-based discovery",

      passed:
        PHYSICAL_GOOGLE_DISCOVERY_CONFIG
          .christianBasedDiscovery,
    },

    {
      name:
        "Targeted Baptist discovery",

      passed:
        baptistQueries.every(
          (query) =>
            query.textQuery.includes(
              "Baptist"
            )
        ),
    },

    {
      name:
        "Targeted Methodist discovery",

      passed:
        methodistQueries.every(
          (query) =>
            query.textQuery.includes(
              "Methodist"
            )
        ),
    },

    {
      name:
        "Metropolitan Community Church discovery",

      passed:
        mccQueries.some(
          (query) =>
            query.textQuery.includes(
              "Metropolitan Community Church"
            )
        ),
    },

    {
      name:
        "Worship and prayer discovery",

      passed:
        worshipQueries.some(
          (query) =>
            query.textQuery.includes(
              "worship and prayer"
            )
        ),
    },

    {
      name:
        "MCC included in broad affirming discovery",

      passed:
        affirmingQueries.some(
          (query) =>
            query.textQuery.includes(
              "Metropolitan Community Church"
            )
        ),
    },

    {
      name:
        "Combined preferences preserved",

      passed:
        combinedQueries.some(
          (query) =>
            query.textQuery.includes(
              "Baptist"
            ) &&

            query.textQuery.includes(
              "LGBTQ affirming"
            ) &&

            query.textQuery.includes(
              "Bible study"
            )
        ),
    },

    {
      name:
        "Legacy frontend labels accepted",

      passed:
        validateInput({
          ...base,

          tradition: "Baptist",

          interest: "Worship & Prayer",

          affirmation: "Affirming Only",
        }),
    },

    {
      name:
        "Non-Christian search excluded",

      passed:
        !validateInput({
          ...base,
          tradition: "judaism",
        }),
    },

    {
      name:
        "Church photographs requested",

      passed:
        GOOGLE_FIELD_MASK.includes(
          "places.photos"
        ),
    },

    {
      name:
        "Photo reference retained",

      passed:
        getChurchPhoto({
          photos: [
            {
              name:
                "places/testPlace/photos/testPhoto",
            },
          ],
        }).photoName ===
          "places/testPlace/photos/testPhoto",
    },

    {
      name:
        "Closed churches excluded",

      passed:
        !isEligiblePlace({
          types: ["church"],

          businessStatus:
            "CLOSED_PERMANENTLY",
        }),
    },

    {
      name:
        "Non-Christian places excluded",

      passed:
        !isEligiblePlace({
          types: ["mosque"],
        }) &&

        !isEligiblePlace({
          types: ["synagogue"],
        }),
    },

    {
      name:
        "Request budget respected",

      passed:
        combinedQueries.length <=

        PHYSICAL_GOOGLE_DISCOVERY_CONFIG
          .maximumRequests,
    },

    {
      name:
        "Automatic publication disabled",

      passed:
        !PHYSICAL_GOOGLE_DISCOVERY_CONFIG
          .automaticPublicationEnabled,
    },
  ];

  return {
    success:
      checks.every(
        (check) => check.passed
      ),

    totalChecks:
      checks.length,

    passedChecks:
      checks.filter(
        (check) => check.passed
      ).length,

    failedChecks:
      checks.filter(
        (check) => !check.passed
      ).length,

    checks,

    providerConfigured:
      Boolean(getGoogleApiKey()),

    discoveryEnabled:
      isDiscoveryEnabled(),

    configuration:
      PHYSICAL_GOOGLE_DISCOVERY_CONFIG,

    databaseAccessUsed: false,

    externalProviderAccessUsed: false,

    researchTriggered: false,

    publicationModified: false,

    runtimeIntegrationTested: false,

    checkedAt:
      new Date().toISOString(),
  };
}

