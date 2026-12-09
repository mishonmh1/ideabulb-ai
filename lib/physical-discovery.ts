
/* =====================================================
   IDEABULB.AI
   PHYSICAL CONNECTION DISCOVERY INTELLIGENCE

   Purpose:
   - Normalize search preferences
   - Enforce strict geographic requirements
   - Evaluate congregation classifications
   - Require supporting evidence
   - Prevent unrelated fallback results
   - Rank qualified congregations

   This module does not call external APIs.
   ===================================================== */

/* =====================================================
   01 — SUPPORTED CLASSIFICATIONS
   ===================================================== */

export const PHYSICAL_TRADITIONS = [
  "All Traditions",
  "Baptist",
  "Methodist",
  "Catholic",
  "Presbyterian",
  "Episcopal",
  "Lutheran",
  "Pentecostal",
  "Nondenominational",
  "United Church of Christ",
  "Other",
] as const;

export const PHYSICAL_INTERESTS = [
  "All Interests",
  "Bible Study & Theological Discussion",
  "Worship & Prayer",
  "Social Justice & Community Service",
  "Spiritual Exploration",
  "Community & Fellowship",
  "Meditation & Reflection",
] as const;

export const PHYSICAL_AFFIRMATION_FILTERS = [
  "All Communities",
  "Affirming Only",
  "Not Verified",
] as const;

export const PHYSICAL_SEARCH_RADII = [
  10,
  25,
  50,
  100,
] as const;

/* =====================================================
   02 — TYPE DEFINITIONS
   ===================================================== */

export type PhysicalTradition =
  (typeof PHYSICAL_TRADITIONS)[number];

export type PhysicalInterest =
  (typeof PHYSICAL_INTERESTS)[number];

export type PhysicalAffirmationFilter =
  (typeof PHYSICAL_AFFIRMATION_FILTERS)[number];

export type PhysicalAffirmationStatus =
  | "affirming"
  | "non_affirming"
  | "mixed"
  | "unverified";

export type PhysicalEvidenceStatus =
  | "supported"
  | "partially_supported"
  | "conflicting"
  | "unverified";

export type PhysicalEvidenceField =
  | "organization_identity"
  | "denomination"
  | "affirmation"
  | "spiritual_interest"
  | "activity";

export type PhysicalEvidenceSourceType =
  | "official_website"
  | "denominational_directory"
  | "external_reference";

export type PhysicalSearchPreferences = {
  state: string;
  city: string;
  radius: number;
  tradition: PhysicalTradition;
  interest: PhysicalInterest;
  affirming: PhysicalAffirmationFilter;
};

export type PhysicalEvidence = {
  id: string;
  url: string;
  title: string;
  quote: string;
  field: PhysicalEvidenceField;
  value: string;
  status: PhysicalEvidenceStatus;
  sourceType: PhysicalEvidenceSourceType;
  retrievedAt: string;
  identityConfirmed: boolean;
};

export type PhysicalCandidate = {
  id: string;
  name: string;
  address: string;
  website: string | null;
  mapsUrl: string;
  photoName: string | null;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  denomination: string;
  affirmation: string;
  interests: string[];
  interestStatus: string;
};

export type PhysicalAssessment = {
  candidateId: string;

  denomination: string;

  denominationStatus:
    PhysicalEvidenceStatus;

  affirmationStatus:
    PhysicalAffirmationStatus;

  interests: PhysicalInterest[];

  activityStatus:
    | "active"
    | "inactive"
    | "unknown";

  evidence: PhysicalEvidence[];

  explanation: string;
};

export type PhysicalMatch = PhysicalCandidate & {
  affirmationStatus:
    PhysicalAffirmationStatus;

  verificationStatus:
    | "evidence_supported"
    | "unverified";

  relevanceScore: number;

  matchType: "direct";

  matchReason: string;

  evidenceUrl: string | null;

  evidence: PhysicalEvidence[];

  matchedRequirements: string[];
};

export type PhysicalRejectedCandidate = {
  id: string;
  name: string;
  reasons: string[];
};

export type PhysicalDiscoveryReport = {
  results: PhysicalMatch[];

  rejected:
    PhysicalRejectedCandidate[];

  statistics: {
    candidatesReceived: number;
    candidatesEvaluated: number;
    qualifiedCandidates: number;
    rejectedCandidates: number;
    duplicateCandidates: number;
    candidatesWithoutAssessment: number;
  };

  strictFiltering: true;

  fallbackUsed: false;

  notice: string;
};

export type PhysicalPreferenceResult =
  | {
      success: true;
      preferences:
        PhysicalSearchPreferences;
    }
  | {
      success: false;
      errors: string[];
    };

/* =====================================================
   03 — STATE VALIDATION
   ===================================================== */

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

/* =====================================================
   04 — TEXT NORMALIZATION
   ===================================================== */

export function normalizePhysicalText(
  value: unknown
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, " and ")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanText(
  value: unknown,
  maximum = 1000
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximum);
}

/* =====================================================
   05 — URL VALIDATION

   Validates URL structure only.
   Network safety and source ownership must be
   established by the evidence collection layer.
   ===================================================== */

export function safePhysicalUrl(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    value.length > 2048
  ) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    if (
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    const hostname =
      url.hostname.toLowerCase();

    if (
      !hostname.includes(".") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".internal") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(
        hostname
      ) ||
      hostname.includes(":")
    ) {
      return null;
    }

    url.hash = "";

    return url.href;

  } catch {
    return null;
  }
}

/* =====================================================
   06 — SEARCH PREFERENCE VALIDATION
   ===================================================== */

export function validatePhysicalPreferences(
  input: {
    state?: unknown;
    city?: unknown;
    radius?: unknown;
    tradition?: unknown;
    interest?: unknown;
    affirming?: unknown;
  }
): PhysicalPreferenceResult {
  const errors: string[] = [];

  const state =
    cleanText(input.state, 10)
      .toUpperCase();

  const city =
    cleanText(input.city, 101);

  const radius =
    typeof input.radius === "string" ||
    typeof input.radius === "number"
      ? Number(input.radius)
      : NaN;

  const tradition =
    input.tradition ??
    "All Traditions";

  const interest =
    input.interest ??
    "All Interests";

  const affirming =
    input.affirming ??
    "All Communities";

  if (!VALID_STATES.has(state)) {
    errors.push(
      "Select a valid United States state."
    );
  }

  if (
    city.length < 2 ||
    city.length > 100 ||
    !/[a-zA-Z]/.test(city)
  ) {
    errors.push(
      "Enter a valid city."
    );
  }

  if (
    !PHYSICAL_SEARCH_RADII.some(
      (allowed) => allowed === radius
    )
  ) {
    errors.push(
      "Select a valid search radius."
    );
  }

  if (
    !PHYSICAL_TRADITIONS.some(
      (allowed) => allowed === tradition
    )
  ) {
    errors.push(
      "Select a supported tradition."
    );
  }

  if (
    !PHYSICAL_INTERESTS.some(
      (allowed) => allowed === interest
    )
  ) {
    errors.push(
      "Select a supported spiritual interest."
    );
  }

  if (
    !PHYSICAL_AFFIRMATION_FILTERS.some(
      (allowed) => allowed === affirming
    )
  ) {
    errors.push(
      "Select a valid affirmation preference."
    );
  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
    };
  }

  return {
    success: true,
    preferences: {
      state,
      city,
      radius,

      tradition:
        tradition as PhysicalTradition,

      interest:
        interest as PhysicalInterest,

      affirming:
        affirming as PhysicalAffirmationFilter,
    },
  };
}

/* =====================================================
   07 — STRICT FILTER DETECTION
   ===================================================== */

export function requiresPhysicalEvidence(
  preferences:
    PhysicalSearchPreferences
): boolean {
  return (
    preferences.tradition !==
      "All Traditions" ||

    preferences.interest !==
      "All Interests" ||

    preferences.affirming !==
      "All Communities"
  );
}

/* =====================================================
   08 — GEOGRAPHIC VALIDATION
   ===================================================== */

export function isValidPhysicalCoordinate(
  latitude: number,
  longitude: number
): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function calculatePhysicalDistance(
  firstLatitude: number,
  firstLongitude: number,
  secondLatitude: number,
  secondLongitude: number
): number {
  if (
    !isValidPhysicalCoordinate(
      firstLatitude,
      firstLongitude
    ) ||
    !isValidPhysicalCoordinate(
      secondLatitude,
      secondLongitude
    )
  ) {
    return Infinity;
  }

  const earthRadiusMiles = 3958.7613;

  const radians = (value: number) =>
    value * Math.PI / 180;

  const latitudeDifference =
    radians(
      secondLatitude -
      firstLatitude
    );

  const longitudeDifference =
    radians(
      secondLongitude -
      firstLongitude
    );

  const a =
    Math.sin(
      latitudeDifference / 2
    ) ** 2 +

    Math.cos(
      radians(firstLatitude)
    ) *

    Math.cos(
      radians(secondLatitude)
    ) *

    Math.sin(
      longitudeDifference / 2
    ) ** 2;

  const bounded =
    Math.min(1, Math.max(0, a));

  return (
    earthRadiusMiles *
    2 *
    Math.atan2(
      Math.sqrt(bounded),
      Math.sqrt(1 - bounded)
    )
  );
}

/* =====================================================
   09 — DENOMINATION CLASSIFICATION

   Only normalizes an established classification.
   Does not establish affiliation from a name alone.
   ===================================================== */

export function normalizePhysicalTradition(
  value: unknown
): PhysicalTradition | null {
  const text =
    normalizePhysicalText(value);

  if (!text) {
    return null;
  }

  if (
    /^(united church of christ|ucc)$/
      .test(text)
  ) {
    return "United Church of Christ";
  }

  if (
    /^(baptist|southern baptist|american baptist|national baptist|progressive national baptist|cooperative baptist fellowship|alliance of baptists|independent baptist)$/
      .test(text)
  ) {
    return "Baptist";
  }

  if (
    /^(methodist|united methodist|global methodist|african methodist episcopal|african methodist episcopal zion|ame|ame zion|free methodist)$/
      .test(text)
  ) {
    return "Methodist";
  }

  if (
    /^(catholic|roman catholic|roman catholic church)$/
      .test(text)
  ) {
    return "Catholic";
  }

  if (
    /^(presbyterian|presbyterian church usa|pcusa|presbyterian church in america|pca|cumberland presbyterian)$/
      .test(text)
  ) {
    return "Presbyterian";
  }

  if (
    /^(episcopal|episcopal church|the episcopal church)$/
      .test(text)
  ) {
    return "Episcopal";
  }

  if (
    /^(lutheran|evangelical lutheran church in america|elca|lutheran church missouri synod|lcms|wisconsin evangelical lutheran synod|wels)$/
      .test(text)
  ) {
    return "Lutheran";
  }

  if (
    /^(pentecostal|assemblies of god|church of god in christ|cogic|united pentecostal church international|upci|foursquare)$/
      .test(text)
  ) {
    return "Pentecostal";
  }

  if (
    /^(nondenominational|non denominational|independent non denominational|independent nondenominational)$/
      .test(text)
  ) {
    return "Nondenominational";
  }

  if (
    /^(other|metropolitan community church|mcc|quaker|religious society of friends|orthodox christianity|seventh day adventist|church of christ|disciples of christ|christian church disciples of christ|anglican|mennonite|unitarian universalist)$/
      .test(text)
  ) {
    return "Other";
  }

  return null;
}

/* =====================================================
   10 — EVIDENCE VALIDATION

   Evidence must be supplied by the upcoming
   research and verification modules.

   Structural checks alone do not establish
   whether a source's claims are accurate.
   ===================================================== */

export function isUsablePhysicalEvidence(
  evidence: PhysicalEvidence
): boolean {
  if (
    !evidence ||
    typeof evidence.id !== "string" ||
    !evidence.id.trim() ||
    !safePhysicalUrl(evidence.url) ||
    evidence.identityConfirmed !== true ||
    evidence.status !== "supported"
  ) {
    return false;
  }

  if (
    evidence.sourceType !==
      "official_website" &&

    evidence.sourceType !==
      "denominational_directory"
  ) {
    return false;
  }

  const quote =
    cleanText(evidence.quote, 1500);

  if (quote.length < 20) {
    return false;
  }

  const retrievedAt =
    Date.parse(evidence.retrievedAt);

  if (
    !Number.isFinite(retrievedAt) ||
    retrievedAt > Date.now()
  ) {
    return false;
  }

  return true;
}

function getSupportedEvidence(
  assessment:
    PhysicalAssessment | undefined,

  field: PhysicalEvidenceField
): PhysicalEvidence[] {
  if (!assessment) {
    return [];
  }

  return assessment.evidence.filter(
    (evidence) =>
      evidence.field === field &&
      isUsablePhysicalEvidence(
        evidence
      )
  );
}

function hasConflictingEvidence(
  assessment:
    PhysicalAssessment | undefined,

  field: PhysicalEvidenceField
): boolean {
  return Boolean(
    assessment?.evidence.some(
      (evidence) =>
        evidence.field === field &&
        evidence.status ===
          "conflicting"
    )
  );
}

/* =====================================================
   11 — AFFIRMATION EVIDENCE

   Generic statements such as "everyone is
   welcome" are not sufficient.
   ===================================================== */

function hasExplicitAffirmation(
  evidence: PhysicalEvidence
): boolean {
  if (
    !isUsablePhysicalEvidence(
      evidence
    ) ||

    evidence.field !==
      "affirmation" ||

    evidence.value !==
      "affirming"
  ) {
    return false;
  }

  const quote =
    normalizePhysicalText(
      evidence.quote
    );

  const explicitIdentity =
    /\b(lgbtq[a-z0-9]*|lgbt[a-z0-9]*|gay|lesbian|bisexual|transgender|queer|sexual orientation|gender identity|same sex)\b/
      .test(quote);

  const explicitInclusion =
    /\b(affirm|affirms|affirming|affirmation|full inclusion|fully inclusive|full participation|full membership|equal membership|equal participation|celebrate|celebrates|open and affirming|reconciling|same sex marriage|same sex weddings)\b/
      .test(quote);

  const possibleRestriction =
    /\b(not affirming|non affirming|do not affirm|does not affirm|cannot affirm|not permitted|not eligible|not allowed|sinful|only between a man and a woman|marriage between one man and one woman)\b/
      .test(quote);

  return (
    explicitIdentity &&
    explicitInclusion &&
    !possibleRestriction
  );
}

/* =====================================================
   12 — SUPPORTED DENOMINATION
   ===================================================== */

function getEstablishedTradition(
  assessment:
    PhysicalAssessment | undefined
): PhysicalTradition | null {
  if (
    !assessment ||
    assessment.denominationStatus !==
      "supported" ||

    hasConflictingEvidence(
      assessment,
      "denomination"
    )
  ) {
    return null;
  }

  const tradition =
    normalizePhysicalTradition(
      assessment.denomination
    );

  if (
    !tradition ||
    tradition === "All Traditions"
  ) {
    return null;
  }

  const evidence =
    getSupportedEvidence(
      assessment,
      "denomination"
    );

  const establishedValues =
    new Set(
      evidence
        .map((item) =>
          normalizePhysicalTradition(
            item.value
          )
        )
        .filter(
          (value) => value !== null
        )
    );

  if (
    establishedValues.size !== 1 ||
    !establishedValues.has(tradition)
  ) {
    return null;
  }

  return tradition;
}

/* =====================================================
   13 — SUPPORTED SPIRITUAL INTERESTS
   ===================================================== */

function getEstablishedInterests(
  assessment:
    PhysicalAssessment | undefined
): PhysicalInterest[] {
  if (!assessment) {
    return [];
  }

  const evidence =
    getSupportedEvidence(
      assessment,
      "spiritual_interest"
    );

  return PHYSICAL_INTERESTS.filter(
    (interest) => {
      if (
        interest === "All Interests"
      ) {
        return false;
      }

      const conflicting =
        assessment.evidence.some(
          (item) =>
            item.field ===
              "spiritual_interest" &&

            item.status ===
              "conflicting" &&

            normalizePhysicalText(
              item.value
            ) ===
            normalizePhysicalText(
              interest
            )
        );

      return (
        !conflicting &&

        assessment.interests.includes(
          interest
        ) &&

        evidence.some(
          (item) =>
            normalizePhysicalText(
              item.value
            ) ===
            normalizePhysicalText(
              interest
            )
        )
      );
    }
  );
}

/* =====================================================
   14 — ESTABLISHED AFFIRMATION STATUS
   ===================================================== */

function getEstablishedAffirmation(
  assessment:
    PhysicalAssessment | undefined
): PhysicalAffirmationStatus {
  if (!assessment) {
    return "unverified";
  }

  const evidence =
    getSupportedEvidence(
      assessment,
      "affirmation"
    );

  const conflicting =
    hasConflictingEvidence(
      assessment,
      "affirmation"
    );

  const affirmative =
    evidence.some(
      hasExplicitAffirmation
    );

  const restrictive =
    evidence.some(
      (item) =>
        item.value ===
          "non_affirming" ||

        item.value ===
          "mixed"
    );

  if (
    conflicting ||
    (affirmative && restrictive)
  ) {
    return "mixed";
  }

  if (
    assessment.affirmationStatus ===
      "affirming" &&
    affirmative &&
    !restrictive
  ) {
    return "affirming";
  }

  if (
    assessment.affirmationStatus ===
      "non_affirming" &&

    evidence.some(
      (item) =>
        item.value ===
          "non_affirming"
    )
  ) {
    return "non_affirming";
  }

  if (
    assessment.affirmationStatus ===
      "mixed" &&
    evidence.length > 0
  ) {
    return "mixed";
  }

  return "unverified";
}

/* =====================================================
   15 — DISPLAY LABELS
   ===================================================== */

function formatAffirmation(
  status: PhysicalAffirmationStatus
): string {
  switch (status) {
    case "affirming":
      return "Affirming — Evidence Supported";

    case "non_affirming":
      return "Non-Affirming — Evidence Supported";

    case "mixed":
      return "Mixed or Conflicting Evidence";

    default:
      return "Not Verified";
  }
}

/* =====================================================
   16 — INDIVIDUAL CANDIDATE EVALUATION
   ===================================================== */

export function evaluatePhysicalCandidate(
  candidate: PhysicalCandidate,

  preferences:
    PhysicalSearchPreferences,

  assessment?:
    PhysicalAssessment
):
  | {
      accepted: true;
      result: PhysicalMatch;
    }
  | {
      accepted: false;
      rejection:
        PhysicalRejectedCandidate;
    } {
  const reasons: string[] = [];

  const matchedRequirements:
    string[] = [];

  const trustedAssessment =
    assessment?.candidateId ===
      candidate.id
      ? assessment
      : undefined;

  if (
    !candidate.id?.trim() ||
    !candidate.name?.trim() ||
    !candidate.address?.trim()
  ) {
    reasons.push(
      "Required congregation identity information is missing."
    );
  }

  if (
    !isValidPhysicalCoordinate(
      candidate.latitude,
      candidate.longitude
    ) ||

    !Number.isFinite(
      candidate.distanceMiles
    ) ||

    candidate.distanceMiles < 0 ||

    candidate.distanceMiles >
      preferences.radius
  ) {
    reasons.push(
      "The congregation is outside the selected geographic radius or has invalid location information."
    );
  } else {
    matchedRequirements.push(
      "Within selected search radius"
    );
  }

  if (
    trustedAssessment?.activityStatus ===
      "inactive"
  ) {
    reasons.push(
      "The congregation is reported inactive."
    );
  }

  const denomination =
    getEstablishedTradition(
      trustedAssessment
    );

  const interests =
    getEstablishedInterests(
      trustedAssessment
    );

  const affirmationStatus =
    getEstablishedAffirmation(
      trustedAssessment
    );

  /* =================================================
     DENOMINATION REQUIREMENT
     ================================================= */

  if (
    preferences.tradition !==
      "All Traditions"
  ) {
    if (
      denomination !==
        preferences.tradition
    ) {
      reasons.push(
        `The selected tradition (${preferences.tradition}) could not be established.`
      );
    } else {
      matchedRequirements.push(
        `Tradition: ${preferences.tradition}`
      );
    }
  }

  /* =================================================
     SPIRITUAL INTEREST REQUIREMENT
     ================================================= */

  if (
    preferences.interest !==
      "All Interests"
  ) {
    if (
      !interests.includes(
        preferences.interest
      )
    ) {
      reasons.push(
        `Supporting evidence for ${preferences.interest} was not established.`
      );
    } else {
      matchedRequirements.push(
        `Interest: ${preferences.interest}`
      );
    }
  }

  /* =================================================
     AFFIRMATION REQUIREMENT
     ================================================= */

  if (
    preferences.affirming ===
      "Affirming Only"
  ) {
    if (
      affirmationStatus !==
        "affirming"
    ) {
      reasons.push(
        "Explicit LGBTQ+ affirmation could not be established."
      );
    } else {
      matchedRequirements.push(
        "Explicit LGBTQ+ affirmation"
      );
    }
  }

  if (
    preferences.affirming ===
      "Not Verified"
  ) {
    if (
      !trustedAssessment ||
      affirmationStatus !==
        "unverified"
    ) {
      reasons.push(
        "The congregation does not have an assessed, unverified affirmation status."
      );
    } else {
      matchedRequirements.push(
        "Affirmation not verified"
      );
    }
  }

  /* =================================================
     REJECT ANY FAILED REQUIREMENT

     No fallback may restore rejected records.
     ================================================= */

  if (reasons.length > 0) {
    return {
      accepted: false,

      rejection: {
        id: candidate.id,
        name: candidate.name,
        reasons,
      },
    };
  }

  /* =================================================
     RELEVANCE SCORING
     ================================================= */

  const distanceScore =
    Math.max(
      0,

      15 *
      (
        1 -
        candidate.distanceMiles /
          preferences.radius
      )
    );

  let relevanceScore = 40;

  if (
    preferences.tradition !==
      "All Traditions"
  ) {
    relevanceScore += 15;
  }

  if (
    preferences.interest !==
      "All Interests"
  ) {
    relevanceScore += 20;
  }

  if (
    preferences.affirming ===
      "Affirming Only"
  ) {
    relevanceScore += 25;
  }

  if (denomination) {
    relevanceScore += 5;
  }

  if (
    trustedAssessment?.activityStatus ===
      "active"
  ) {
    relevanceScore += 5;
  }

  relevanceScore += distanceScore;

  relevanceScore =
    Math.min(
      100,
      Math.round(relevanceScore)
    );

  /* =================================================
     SELECT RELEVANT SUPPORTING EVIDENCE
     ================================================= */

  const evidence =
    trustedAssessment?.evidence.filter(
      isUsablePhysicalEvidence
    ) ?? [];

  const preferredEvidence =
    (
      preferences.affirming ===
        "Affirming Only"
        ? evidence.find(
            hasExplicitAffirmation
          )
        : undefined
    ) ??

    (
      preferences.interest !==
        "All Interests"
        ? evidence.find(
            (item) =>
              item.field ===
                "spiritual_interest" &&

              item.value ===
                preferences.interest
          )
        : undefined
    ) ??

    (
      preferences.tradition !==
        "All Traditions"
        ? evidence.find(
            (item) =>
              item.field ===
                "denomination"
          )
        : undefined
    ) ??

    evidence[0];

  const matchReason =
    matchedRequirements.join("; ") +
    ".";

  return {
    accepted: true,

    result: {
      ...candidate,

      website:
        safePhysicalUrl(
          candidate.website
        ),

      distanceMiles:
        Math.round(
          candidate.distanceMiles * 10
        ) / 10,

      denomination:
        denomination && trustedAssessment
          ? cleanText(
              trustedAssessment.denomination,
              150
            )
          : "Not Verified",

      affirmation:
        formatAffirmation(
          affirmationStatus
        ),

      affirmationStatus,

      interests,

      interestStatus:
        interests.length > 0
          ? interests.join(", ")
          : "Not Verified",

      verificationStatus:
        denomination ||
        interests.length > 0 ||
        affirmationStatus === "affirming" ||
        affirmationStatus === "non_affirming"
          ? "evidence_supported"
          : "unverified",

      relevanceScore,

      matchType: "direct",

      matchReason,

      evidenceUrl:
        preferredEvidence
          ? safePhysicalUrl(
              preferredEvidence.url
            )
          : null,

      evidence,

      matchedRequirements,
    },
  };
}

/* =====================================================
   17 — DUPLICATE CONGREGATION DETECTION

   Preserve separate campuses and congregations
   sharing a website.
   ===================================================== */

function getPhysicalIdentityKey(
  candidate: PhysicalCandidate
): string {
  return [
    normalizePhysicalText(
      candidate.name
    ),

    normalizePhysicalText(
      candidate.address
    ),
  ].join("|");
}

/* =====================================================
   18 — COMPLETE DISCOVERY PIPELINE
   ===================================================== */

export function organizePhysicalResults(
  candidates: PhysicalCandidate[],

  preferences:
    PhysicalSearchPreferences,

  assessments:
    PhysicalAssessment[] = [],

  options: {
    maxResults?: number;
  } = {}
): PhysicalDiscoveryReport {
  const requestedMaximum =
    options.maxResults ?? 50;

  const maximumResults =
    Number.isFinite(
      requestedMaximum
    )
      ? Math.min(
          100,
          Math.max(
            1,
            Math.floor(
              requestedMaximum
            )
          )
        )
      : 50;

  const assessmentMap =
    new Map<
      string,
      PhysicalAssessment
    >();

  for (
    const assessment of assessments
  ) {
    assessmentMap.set(
      assessment.candidateId,
      assessment
    );
  }

  const results: PhysicalMatch[] = [];

  const rejected:
    PhysicalRejectedCandidate[] = [];

  const seenIds =
    new Set<string>();

  const seenIdentities =
    new Set<string>();

  let duplicateCandidates = 0;

  let candidatesEvaluated = 0;

  let candidatesWithoutAssessment = 0;

  for (
    const candidate of candidates
  ) {
    const identity =
      getPhysicalIdentityKey(
        candidate
      );

    if (
      seenIds.has(candidate.id) ||
      seenIdentities.has(identity)
    ) {
      duplicateCandidates += 1;
      continue;
    }

    seenIds.add(candidate.id);

    seenIdentities.add(identity);

    candidatesEvaluated += 1;

    const assessment =
      assessmentMap.get(
        candidate.id
      );

    if (!assessment) {
      candidatesWithoutAssessment += 1;
    }

    const evaluation =
      evaluatePhysicalCandidate(
        candidate,
        preferences,
        assessment
      );

    if (evaluation.accepted) {
      results.push(
        evaluation.result
      );
    } else {
      rejected.push(
        evaluation.rejection
      );
    }
  }

  /* =================================================
     RANK QUALIFIED RESULTS ONLY
     ================================================= */

  results.sort(
    (first, second) =>
      second.relevanceScore -
        first.relevanceScore ||

      first.distanceMiles -
        second.distanceMiles ||

      first.name.localeCompare(
        second.name
      )
  );

  const qualifiedCandidates =
    results.length;

  const finalResults =
    results.slice(
      0,
      maximumResults
    );

  const strictSearch =
    requiresPhysicalEvidence(
      preferences
    );

  /* =================================================
     TRANSPARENT SEARCH NOTICES
     ================================================= */

  let notice: string;

  if (
    strictSearch &&
    finalResults.length === 0
  ) {
    notice =
      "No congregations could be established as matching all selected preferences among the candidates evaluated. This does not mean that matching congregations do not exist. Unrelated or unsupported results have not been substituted.";

  } else if (strictSearch) {
    notice =
      `${qualifiedCandidates} congregation(s) matched the selected requirements among the candidates evaluated. Results are based on available evidence and are not an exhaustive directory. Review official sources before visiting.`;

  } else {
    notice =
      "Congregations are displayed according to the selected geographic area. Denomination, affirmation and spiritual interests are marked Not Verified when supporting evidence is unavailable.";
  }

  if (
    candidatesWithoutAssessment > 0 &&
    strictSearch
  ) {
    notice +=
      ` ${candidatesWithoutAssessment} candidate(s) did not receive an evidence assessment.`;
  }

  if (
    qualifiedCandidates >
      finalResults.length
  ) {
    notice +=
      ` Showing the first ${finalResults.length} qualified results.`;
  }

  return {
    results: finalResults,

    rejected,

    statistics: {
      candidatesReceived:
        candidates.length,

      candidatesEvaluated,

      qualifiedCandidates,

      rejectedCandidates:
        rejected.length,

      duplicateCandidates,

      candidatesWithoutAssessment,
    },

    strictFiltering: true,

    fallbackUsed: false,

    notice,
  };
}
