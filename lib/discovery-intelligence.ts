
/* =========================================================
   IDEABULB DISCOVERY INTELLIGENCE ENGINE

   Responsibilities:
   - Search intent recognition
   - Organization identity resolution
   - Irrelevant content filtering
   - Intelligent deduplication
   - Affiliated platform consolidation
   - Evidence-based relevance ranking
   ========================================================= */

export type DiscoveryIntent =
  | "organization"
  | "topic"
  | "exploration";

export type DiscoveryPreferences = {
  keyword: string;
  tradition: string;
  interest: string;
  experience: string;
  affirming: boolean;
};

export type OnlinePlatform = {
  name: string;
  url: string;
  type:
    | "website"
    | "social"
    | "video"
    | "podcast"
    | "membership"
    | "events"
    | "learning"
    | "other";
  verificationStatus:
    | "confirmed"
    | "unverified";
  evidenceUrl?: string;
};

export type DiscoveryResult = {
  id: string;
  name: string;
  description: string;
  website: string;
  onlineUrl: string;
  image: string | null;
  denomination: string;
  affirmation: string;
  focus: string;
  programType: string;
  platform: string;
  schedule: string;
  pageDate: string | null;
  freshnessLabel: string;
  resourceType: string;
  activityStatus: string;
  relevanceScore: number;
  matchType: "direct" | "related";
  matchReason: string;
  verificationStatus: string;
  evidenceUrl: string;

  source?:
    | "ideabulb_directory"
    | "web_discovery";

  onlinePlatforms?: OnlinePlatform[];
};

export type AffiliationEvidence = {
  organizationWebsite: string;
  platformUrl: string;
  evidenceUrl: string;
  evidenceType:
    | "official_website_link"
    | "reviewed_directory_source";
};

export type DiscoveryOptions = {
  affiliations?: AffiliationEvidence[];
  intent?: DiscoveryIntent;
  maxResults?: number;
};

/* =========================================================
   BLOCKED CONTENT
   ========================================================= */

const BLOCKED_DOMAINS = [
  "imdb.com",
  "rottentomatoes.com",
  "letterboxd.com",
  "themoviedb.org",
  "fandango.com",
  "metacritic.com",
  "netflix.com",
  "hulu.com",

  "zoominfo.com",
  "rocketreach.co",
  "crunchbase.com",
  "signalhire.com",
  "apollo.io",
  "lead411.com",
  "lusha.com",
  "dnb.com",
  "glassdoor.com",
  "indeed.com",
  "linkedin.com",

  "wikipedia.org",
  "wikimedia.org",
  "britannica.com",
  "reddit.com",
  "quora.com",
  "pinterest.com",

  "prnewswire.com",
  "standardnewswire.com",
  "businesswire.com",
  "newswire.com",

  "amazon.com",
  "ebay.com",
  "walmart.com",
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "at",
  "by",
  "from",
  "i",
  "am",
  "me",
  "my",
  "we",
  "our",
  "is",
  "are",
  "be",
  "can",
  "could",
  "would",
  "should",
  "want",
  "need",
  "find",
  "show",
  "help",
  "looking",
  "about",
  "more",
  "some",
  "any",
]);

const GENERIC_ORGANIZATION_WORDS = new Set([
  "faith",
  "christian",
  "church",
  "churches",
  "community",
  "communities",
  "ministry",
  "ministries",
  "online",
  "virtual",
  "digital",
  "fellowship",
  "spiritual",
  "religious",
  "group",
  "groups",
  "organization",
  "organizations",
  "center",
  "centre",
  "network",
  "project",
]);

const PLATFORM_DEFINITIONS: {
  domains: string[];
  name: string;
  type: OnlinePlatform["type"];
}[] = [
  {
    domains: ["youtube.com", "youtu.be"],
    name: "YouTube",
    type: "video",
  },
  {
    domains: ["facebook.com", "fb.com"],
    name: "Facebook",
    type: "social",
  },
  {
    domains: ["instagram.com"],
    name: "Instagram",
    type: "social",
  },
  {
    domains: ["tiktok.com"],
    name: "TikTok",
    type: "video",
  },
  {
    domains: ["patreon.com"],
    name: "Patreon",
    type: "membership",
  },
  {
    domains: ["eventbrite.com"],
    name: "Eventbrite",
    type: "events",
  },
  {
    domains: ["meetup.com"],
    name: "Meetup",
    type: "events",
  },
  {
    domains: ["spotify.com"],
    name: "Spotify",
    type: "podcast",
  },
  {
    domains: ["podcasts.apple.com"],
    name: "Apple Podcasts",
    type: "podcast",
  },
  {
    domains: ["discord.com", "discord.gg"],
    name: "Discord",
    type: "social",
  },
  {
    domains: ["substack.com"],
    name: "Substack",
    type: "membership",
  },
  {
    domains: ["zoom.us"],
    name: "Zoom",
    type: "other",
  },
  {
    domains: ["vimeo.com"],
    name: "Vimeo",
    type: "video",
  },
  {
    domains: ["x.com", "twitter.com"],
    name: "X",
    type: "social",
  },
];

/* =========================================================
   TEXT NORMALIZATION
   ========================================================= */

export function normalizeDiscoveryText(
  value?: string | null
): string {
  if (!value) return "";

  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, " and ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&/g, " and ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return Array.from(
    new Set(
      normalizeDiscoveryText(value)
        .split(" ")
        .filter(
          (word) =>
            word.length > 1 &&
            !STOP_WORDS.has(word)
        )
    )
  );
}

function distinctiveWords(
  value: string
): string[] {
  return tokenize(value).filter(
    (word) =>
      !GENERIC_ORGANIZATION_WORDS.has(word)
  );
}

function containsPhrase(
  text: string,
  phrase: string
): boolean {
  const normalizedPhrase =
    normalizeDiscoveryText(phrase);

  if (!normalizedPhrase) {
    return false;
  }

  return ` ${normalizeDiscoveryText(text)} `
    .includes(` ${normalizedPhrase} `);
}

/* =========================================================
   URL UTILITIES
   ========================================================= */

export function safeDiscoveryUrl(
  value?: string | null
): string {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (
      !["http:", "https:"].includes(
        url.protocol
      )
    ) {
      return "";
    }

    if (url.username || url.password) {
      return "";
    }

    url.hash = "";

    return url.toString();

  } catch {
    return "";
  }
}

export function discoveryDomain(
  value?: string | null
): string {
  const safe = safeDiscoveryUrl(value);

  if (!safe) return "";

  return new URL(safe)
    .hostname
    .replace(/^www\./, "")
    .toLowerCase();
}

export function canonicalDiscoveryUrl(
  value?: string | null
): string {
  const safe = safeDiscoveryUrl(value);

  if (!safe) return "";

  const url = new URL(safe);

  url.hostname = url.hostname
    .replace(/^www\./, "")
    .toLowerCase();

  for (const key of Array.from(
    url.searchParams.keys()
  )) {
    if (
      key.startsWith("utm_") ||
      [
        "fbclid",
        "gclid",
        "ref",
        "mc_cid",
        "mc_eid",
      ].includes(key)
    ) {
      url.searchParams.delete(key);
    }
  }

  url.searchParams.sort();

  return url.toString().replace(/\/$/, "");
}

function domainMatches(
  domain: string,
  target: string
): boolean {
  return (
    domain === target ||
    domain.endsWith(`.${target}`)
  );
}

/* =========================================================
   PLATFORM RECOGNITION
   ========================================================= */

export function identifyPlatform(
  url: string
): {
  name: string;
  type: OnlinePlatform["type"];
} {
  const domain = discoveryDomain(url);

  for (const platform of PLATFORM_DEFINITIONS) {
    if (
      platform.domains.some(
        (target) =>
          domainMatches(domain, target)
      )
    ) {
      return {
        name: platform.name,
        type: platform.type,
      };
    }
  }

  return {
    name: "Website",
    type: "website",
  };
}

export function isSharedPlatform(
  url: string
): boolean {
  const domain = discoveryDomain(url);

  return (
    identifyPlatform(url).type !== "website" ||
    [
      "wordpress.com",
      "wixsite.com",
      "sites.google.com",
      "blogspot.com",
      "medium.com",
      "linktr.ee",
      "beacons.ai",
      "github.io",
    ].some(
      (target) =>
        domainMatches(domain, target)
    )
  );
}

/* =========================================================
   IRRELEVANT CONTENT FILTER
   ========================================================= */

export function isBlockedDiscoveryUrl(
  url: string
): boolean {
  const domain = discoveryDomain(url);

  if (!domain) return true;

  return BLOCKED_DOMAINS.some(
    (blocked) =>
      domainMatches(domain, blocked)
  );
}

export function isIrrelevantDiscoveryContent(
  result: Pick<
    DiscoveryResult,
    "name" | "description" | "website"
  >
): boolean {
  if (
    isBlockedDiscoveryUrl(result.website)
  ) {
    return true;
  }

  const title =
    normalizeDiscoveryText(result.name);

  const description =
    normalizeDiscoveryText(
      result.description
    );

  const commercialListing =
    /\b(company profile|employee directory|company revenue|similar companies|sales leads|business intelligence|contact database|job vacancy|job listing|job opening)\b/
      .test(title);

  if (commercialListing) {
    return true;
  }

  const entertainmentTitle =
    /\b(movie review|film review|box office|movie trailer|horror movie|horror film|cast and crew)\b/
      .test(title);

  if (entertainmentTitle) {
    return true;
  }

  const entertainmentDescription =
    /\b(directed by|starring|runtime|box office|film festival|motion picture)\b/
      .test(description);

  const entertainmentGenre =
    /\b(horror|thriller|feature film|movie|cinema|film review)\b/
      .test(`${title} ${description}`);

  if (
    entertainmentDescription &&
    entertainmentGenre
  ) {
    return true;
  }

  return false;
}

/* =========================================================
   SEARCH INTENT RECOGNITION
   ========================================================= */

export function detectDiscoveryIntent(
  preferences: DiscoveryPreferences,
  knownOrganizationNames: string[] = []
): DiscoveryIntent {
  const raw =
    preferences.keyword.trim();

  const keyword =
    normalizeDiscoveryText(raw);

  if (!keyword) {
    return "exploration";
  }

  const explicitOrganization =
    /^(find|show me|tell me about|look up|search for|website for|information about)\s+(.+)$/i
      .exec(raw);

  const possibleName =
    explicitOrganization
      ? explicitOrganization[2]
      : raw;

  const normalizedName =
    normalizeDiscoveryText(possibleName);

  const knownExactMatch =
    knownOrganizationNames.some(
      (name) =>
        normalizeDiscoveryText(name) ===
        normalizedName
    );

  if (knownExactMatch) {
    return "organization";
  }

  const discoveryLanguage =
    /\b(churches|ministries|communities|groups|resources|podcasts|classes|workshops|recommendations|options|near me|where can|how can|looking for|any churches|any groups)\b/
      .test(keyword);

  if (discoveryLanguage) {
    return "topic";
  }

  const topicLanguage =
    /\b(bible study|prayer groups|spiritual growth|faith exploration|social justice|meditation|deconstruction|online worship|christian meditation|theological discussion|affirming church|inclusive church)\b/
      .test(keyword);

  if (topicLanguage) {
    return "topic";
  }

  const words =
    normalizedName.split(" ");

  if (words.length > 8) {
    return "topic";
  }

  const organizationLanguage =
    /\b(church|community|ministry|fellowship|institute|center|centre|foundation|network|project|collective|association)\b/
      .test(normalizedName);

  const distinctive =
    distinctiveWords(possibleName);

  if (
    organizationLanguage &&
    distinctive.length > 0
  ) {
    return "organization";
  }

  const titleCase =
    /^[A-Z][A-Za-z0-9&.'’-]*(?:\s+[A-Z][A-Za-z0-9&.'’-]*)*$/
      .test(possibleName);

  if (
    titleCase &&
    distinctive.length > 0 &&
    words.length <= 6
  ) {
    return "organization";
  }

  return "topic";
}

/* =========================================================
   ORGANIZATION NAME NORMALIZATION
   ========================================================= */

export function normalizeOrganizationName(
  value: string
): string {
  return normalizeDiscoveryText(
    value
      .replace(
        /\s*[|–—]\s*(official website|website|youtube|facebook|instagram|patreon|eventbrite|spotify|apple podcasts|home).*$/i,
        ""
      )
      .replace(
        /\s*-\s*(official website|website|youtube|facebook|instagram|patreon|eventbrite|spotify|home)$/i,
        ""
      )
      .replace(
        /\b(official website|official page)\b/gi,
        ""
      )
  );
}

function requestedOrganizationName(
  keyword: string
): string {
  return normalizeOrganizationName(
    keyword.replace(
      /^(find|show me|tell me about|look up|search for|website for|information about)\s+/i,
      ""
    )
  );
}

export function isExactOrganizationMatch(
  resultName: string,
  keyword: string
): boolean {
  const requested =
    requestedOrganizationName(keyword);

  const actual =
    normalizeOrganizationName(resultName);

  return (
    requested.length > 0 &&
    requested === actual
  );
}

/* =========================================================
   TOPIC RELEVANCE
   ========================================================= */

function resultEvidenceText(
  result: DiscoveryResult
): string {
  return [
    result.name,
    result.description,
    result.focus,
    result.programType,
    result.denomination,
    result.resourceType,
  ]
    .filter(Boolean)
    .join(" ");
}

export function calculateTopicCoverage(
  result: DiscoveryResult,
  keyword: string
): number {
  const terms =
    distinctiveWords(keyword);

  if (terms.length === 0) {
    return 0;
  }

  const evidence =
    resultEvidenceText(result);

  const matched = terms.filter(
    (term) =>
      containsPhrase(evidence, term)
  );

  return matched.length / terms.length;
}

function matchesSelectedInterest(
  result: DiscoveryResult,
  preferences: DiscoveryPreferences
): boolean {
  if (
    preferences.interest ===
    "All Interests"
  ) {
    return true;
  }

  return containsPhrase(
    result.focus,
    preferences.interest
  );
}

function matchesSelectedExperience(
  result: DiscoveryResult,
  preferences: DiscoveryPreferences
): boolean {
  if (
    preferences.experience ===
    "All Experiences"
  ) {
    return true;
  }

  return containsPhrase(
    result.programType,
    preferences.experience
  );
}

/* =========================================================
   ORGANIZATION IDENTITY

   A similar name is not sufficient evidence that
   two websites belong to the same organization.
   ========================================================= */

function organizationIdentityKey(
  result: DiscoveryResult
): string {
  const website =
    canonicalDiscoveryUrl(
      result.website
    );

  const domain =
    discoveryDomain(website);

  if (!domain) {
    return `id:${result.id}`;
  }

  if (isSharedPlatform(website)) {
    return `platform:${website}`;
  }

  return `domain:${domain}`;
}

function sameOrganization(
  first: DiscoveryResult,
  second: DiscoveryResult
): boolean {
  return (
    organizationIdentityKey(first) ===
    organizationIdentityKey(second)
  );
}

function isDirectoryResult(
  result: DiscoveryResult
): boolean {
  return (
    result.source ===
    "ideabulb_directory"
  );
}

/* =========================================================
   AFFILIATION EVIDENCE

   Only independently reviewed affiliation records
   should be passed into this engine.

   AI-generated names and search snippets alone
   do not establish official ownership.
   ========================================================= */

function findAffiliationEvidence(
  organization: DiscoveryResult,
  platformUrl: string,
  affiliations: AffiliationEvidence[]
): AffiliationEvidence | undefined {
  const organizationDomain =
    discoveryDomain(
      organization.website
    );

  const target =
    canonicalDiscoveryUrl(
      platformUrl
    );

  return affiliations.find(
    (record) => {
      const recordedDomain =
        discoveryDomain(
          record.organizationWebsite
        );

      const recordedPlatform =
        canonicalDiscoveryUrl(
          record.platformUrl
        );

      const evidenceUrl =
        safeDiscoveryUrl(
          record.evidenceUrl
        );

      if (
        !organizationDomain ||
        !target ||
        !evidenceUrl
      ) {
        return false;
      }

      if (
        recordedDomain !==
        organizationDomain
      ) {
        return false;
      }

      if (
        recordedPlatform !== target
      ) {
        return false;
      }

      if (
        isSharedPlatform(
          organization.website
        ) &&
        canonicalDiscoveryUrl(
          record.organizationWebsite
        ) !==
        canonicalDiscoveryUrl(
          organization.website
        )
      ) {
        return false;
      }

      if (
        record.evidenceType ===
        "official_website_link"
      ) {
        return (
          discoveryDomain(evidenceUrl) ===
          organizationDomain
        );
      }

      return (
        record.evidenceType ===
        "reviewed_directory_source"
      );
    }
  );
}

/* =========================================================
   CREATE ONLINE PLATFORM RECORDS
   ========================================================= */

function createPlatform(
  url: string,
  status:
    | "confirmed"
    | "unverified",
  evidenceUrl?: string
): OnlinePlatform | null {
  const safe =
    safeDiscoveryUrl(url);

  if (!safe) {
    return null;
  }

  const platform =
    identifyPlatform(safe);

  return {
    name: platform.name,
    url: safe,
    type: platform.type,
    verificationStatus: status,
    evidenceUrl,
  };
}

function uniquePlatforms(
  platforms: OnlinePlatform[]
): OnlinePlatform[] {
  const unique =
    new Map<string, OnlinePlatform>();

  for (const platform of platforms) {
    const key =
      canonicalDiscoveryUrl(
        platform.url
      );

    if (!key) {
      continue;
    }

    const existing =
      unique.get(key);

    if (
      !existing ||
      (
        existing.verificationStatus ===
          "unverified" &&
        platform.verificationStatus ===
          "confirmed"
      )
    ) {
      unique.set(key, platform);
    }
  }

  return Array.from(unique.values());
}

/* =========================================================
   BUILD CONSOLIDATED ORGANIZATION CARD
   ========================================================= */

function consolidateOrganization(
  primary: DiscoveryResult,
  candidates: DiscoveryResult[],
  affiliations: AffiliationEvidence[]
): DiscoveryResult {
  const platforms: OnlinePlatform[] = [];

  const primaryPlatform =
    createPlatform(
      primary.website,
      "unverified"
    );

  if (primaryPlatform) {
    platforms.push(primaryPlatform);
  }

  const participationUrl =
    safeDiscoveryUrl(
      primary.onlineUrl
    );

  if (
    participationUrl &&
    canonicalDiscoveryUrl(
      participationUrl
    ) !==
    canonicalDiscoveryUrl(
      primary.website
    )
  ) {
    const evidence =
      findAffiliationEvidence(
        primary,
        participationUrl,
        affiliations
      );

    if (evidence) {
      const platform =
        createPlatform(
          participationUrl,
          "confirmed",
          evidence.evidenceUrl
        );

      if (platform) {
        platforms.push(platform);
      }
    }
  }

  for (const candidate of candidates) {
    if (
      candidate.id === primary.id
    ) {
      continue;
    }

    if (
      !isSharedPlatform(
        candidate.website
      )
    ) {
      continue;
    }

    const evidence =
      findAffiliationEvidence(
        primary,
        candidate.website,
        affiliations
      );

    if (!evidence) {
      continue;
    }

    const platform =
      createPlatform(
        candidate.website,
        "confirmed",
        evidence.evidenceUrl
      );

    if (platform) {
      platforms.push(platform);
    }
  }

  // Include reviewed platforms even when Brave
  // did not return them in the current search.

  for (const affiliation of affiliations) {
    const evidence =
      findAffiliationEvidence(
        primary,
        affiliation.platformUrl,
        affiliations
      );

    if (!evidence) {
      continue;
    }

    const platform =
      createPlatform(
        affiliation.platformUrl,
        "confirmed",
        affiliation.evidenceUrl
      );

    if (platform) {
      platforms.push(platform);
    }
  }

  return {
    ...primary,

    onlinePlatforms:
      uniquePlatforms(platforms),
  };
}

/* =========================================================
   RELEVANCE RANKING
   ========================================================= */

function rankResult(
  result: DiscoveryResult,
  preferences: DiscoveryPreferences,
  intent: DiscoveryIntent
): number {
  let score =
    Number.isFinite(
      result.relevanceScore
    )
      ? Math.max(
          0,
          Math.min(
            100,
            result.relevanceScore
          )
        )
      : 0;

  if (
    intent === "organization" &&
    isExactOrganizationMatch(
      result.name,
      preferences.keyword
    )
  ) {
    score += 50;
  }

  if (
    result.matchType === "direct"
  ) {
    score += 15;
  }

  if (isDirectoryResult(result)) {
    score += 10;
  }

  if (
    matchesSelectedInterest(
      result,
      preferences
    ) &&
    preferences.interest !==
      "All Interests"
  ) {
    score += 10;
  }

  if (
    matchesSelectedExperience(
      result,
      preferences
    ) &&
    preferences.experience !==
      "All Experiences"
  ) {
    score += 10;
  }

  if (
    preferences.tradition !==
      "All Christian Traditions" &&
    normalizeDiscoveryText(
      result.denomination
    ) ===
    normalizeDiscoveryText(
      preferences.tradition
    )
  ) {
    score += 10;
  }

  if (
    preferences.affirming &&
    isDirectoryResult(result)
  ) {
    const affirmation =
      normalizeDiscoveryText(
        result.affirmation
      );

    const negative =
      /\b(non affirming|not affirming|unverified|not verified|mixed|unknown)\b/
        .test(affirmation);

    if (
      !negative &&
      [
        "affirming",
        "lgbtq affirming",
        "fully affirming",
      ].includes(affirmation)
    ) {
      score += 15;
    }
  }

  return score;
}

/* =========================================================
   DEDUPLICATE ORGANIZATIONS
   ========================================================= */

function deduplicateOrganizations(
  results: DiscoveryResult[],
  preferences: DiscoveryPreferences,
  intent: DiscoveryIntent
): DiscoveryResult[] {
  const sorted =
    [...results].sort(
      (a, b) =>
        rankResult(
          b,
          preferences,
          intent
        ) -
        rankResult(
          a,
          preferences,
          intent
        )
    );

  const organizations:
    DiscoveryResult[] = [];

  for (const result of sorted) {
    const duplicateIndex =
      organizations.findIndex(
        (existing) =>
          sameOrganization(
            existing,
            result
          )
      );

    if (duplicateIndex === -1) {
      organizations.push(result);
      continue;
    }

    const existing =
      organizations[duplicateIndex];

    // Prefer reviewed directory information
    // when both records describe the same site.

    if (
      isDirectoryResult(result) &&
      !isDirectoryResult(existing)
    ) {
      organizations[duplicateIndex] =
        result;
    }
  }

  return organizations.sort(
    (a, b) =>
      rankResult(
        b,
        preferences,
        intent
      ) -
      rankResult(
        a,
        preferences,
        intent
      )
  );
}

/* =========================================================
   HANDLE NAMED ORGANIZATION SEARCHES
   ========================================================= */

function handleOrganizationSearch(
  results: DiscoveryResult[],
  preferences: DiscoveryPreferences,
  affiliations: AffiliationEvidence[],
  maxResults: number
): DiscoveryResult[] {
  const exactMatches =
    results.filter(
      (result) =>
        isExactOrganizationMatch(
          result.name,
          preferences.keyword
        )
    );

  const reviewedMatches =
    exactMatches.filter(
      (result) =>
        isDirectoryResult(result)
    );

  if (reviewedMatches.length > 0) {
    const organizations =
      deduplicateOrganizations(
        reviewedMatches,
        preferences,
        "organization"
      );

    return organizations
      .slice(0, maxResults)
      .map((organization) =>
        consolidateOrganization(
          {
            ...organization,

            matchType: "direct",

            relevanceScore: 100,
          },
          results,
          affiliations
        )
      );
  }

  // If the directory does not contain the requested
  // organization, retain credible exact-name matches
  // from web discovery without assuming ownership.

  const websiteMatches =
    exactMatches.filter(
      (result) =>
        !isSharedPlatform(
          result.website
        ) &&
        result.relevanceScore >= 55
    );

  if (websiteMatches.length > 0) {
    const organizations =
      deduplicateOrganizations(
        websiteMatches,
        preferences,
        "organization"
      );

    return organizations
      .slice(0, maxResults)
      .map((organization) =>
        consolidateOrganization(
          organization,
          results,
          affiliations
        )
      );
  }

  // Without a credible website, show only strong
  // exact-name platform matches as unverified.

  const platformMatches =
    exactMatches.filter(
      (result) =>
        isSharedPlatform(
          result.website
        ) &&
        result.relevanceScore >= 65
    );

  return deduplicateOrganizations(
    platformMatches,
    preferences,
    "organization"
  )
    .slice(
      0,
      Math.min(maxResults, 3)
    )
    .map((result) => ({
      ...result,

      matchType: "related",

      matchReason:
        "Possible organization match. Official affiliation has not been confirmed.",

      onlinePlatforms: [],
    }));
}

/* =========================================================
   HANDLE TOPIC AND EXPLORATION SEARCHES
   ========================================================= */

function handleTopicSearch(
  results: DiscoveryResult[],
  preferences: DiscoveryPreferences,
  intent: DiscoveryIntent,
  affiliations: AffiliationEvidence[],
  maxResults: number
): DiscoveryResult[] {
  const relevant = results.filter(
    (result) => {
      if (
        result.relevanceScore < 55
      ) {
        return false;
      }

      if (
        intent === "exploration"
      ) {
        if (
          preferences.interest !==
            "All Interests" &&
          !matchesSelectedInterest(
            result,
            preferences
          ) &&
          result.matchType !== "direct"
        ) {
          return false;
        }

        if (
          preferences.experience !==
            "All Experiences" &&
          !matchesSelectedExperience(
            result,
            preferences
          ) &&
          result.matchType !== "direct"
        ) {
          return false;
        }

        return true;
      }

      const coverage =
        calculateTopicCoverage(
          result,
          preferences.keyword
        );

      if (
        result.matchType === "direct" &&
        result.relevanceScore >= 70
      ) {
        return true;
      }

      if (coverage >= 0.5) {
        return true;
      }

      return false;
    }
  );

  const organizations =
    deduplicateOrganizations(
      relevant,
      preferences,
      intent
    );

  const consolidated =
    organizations.map(
      (organization) =>
        consolidateOrganization(
          organization,
          relevant,
          affiliations
        )
    );

  const affiliatedUrls =
    new Set<string>();

  for (const organization of consolidated) {
    for (
      const platform of
      organization.onlinePlatforms || []
    ) {
      if (
        platform.verificationStatus ===
          "confirmed" &&
        canonicalDiscoveryUrl(
          platform.url
        ) !==
        canonicalDiscoveryUrl(
          organization.website
        )
      ) {
        affiliatedUrls.add(
          canonicalDiscoveryUrl(
            platform.url
          )
        );
      }
    }
  }

  return consolidated
    .filter(
      (result) =>
        !affiliatedUrls.has(
          canonicalDiscoveryUrl(
            result.website
          )
        )
    )
    .slice(0, maxResults);
}

/* =========================================================
   MAIN DISCOVERY INTELLIGENCE FUNCTION
   ========================================================= */

export function organizeDiscoveryResults(
  results: DiscoveryResult[],
  preferences: DiscoveryPreferences,
  options: DiscoveryOptions = {}
): DiscoveryResult[] {
  const affiliations =
    options.affiliations || [];

  const requestedLimit =
    options.maxResults ?? 8;

  const maxResults =
    Number.isFinite(requestedLimit)
      ? Math.max(
          1,
          Math.min(
            10,
            Math.floor(requestedLimit)
          )
        )
      : 8;

  /* -----------------------------------------------------
     STEP 1: REMOVE IRRELEVANT CONTENT
     ----------------------------------------------------- */

  const filtered =
    results.filter(
      (result) =>
        safeDiscoveryUrl(
          result.website
        ) &&
        !isIrrelevantDiscoveryContent(
          result
        )
    );

  /* -----------------------------------------------------
     STEP 2: IDENTIFY KNOWN ORGANIZATIONS
     ----------------------------------------------------- */

  const knownOrganizationNames =
    filtered
      .filter(isDirectoryResult)
      .map(
        (result) =>
          result.name
      );

  /* -----------------------------------------------------
     STEP 3: UNDERSTAND SEARCH INTENT
     ----------------------------------------------------- */

  const intent =
    options.intent ||
    detectDiscoveryIntent(
      preferences,
      knownOrganizationNames
    );

  /* -----------------------------------------------------
     STEP 4: APPLY INTENT-SPECIFIC ORGANIZATION
     ----------------------------------------------------- */

  const organized =
    intent === "organization"
      ? handleOrganizationSearch(
          filtered,
          preferences,
          affiliations,
          maxResults
        )
      : handleTopicSearch(
          filtered,
          preferences,
          intent,
          affiliations,
          maxResults
        );

  /* -----------------------------------------------------
     STEP 5: LOG DISCOVERY QUALITY
     ----------------------------------------------------- */

  console.log(
    "IdeaBulb Discovery Intelligence",
    {
      intent,

      originalResults:
        results.length,

      filteredResults:
        filtered.length,

      removedIrrelevant:
        results.length -
        filtered.length,

      finalOrganizations:
        organized.length,

      consolidatedPlatforms:
        organized.reduce(
          (total, result) =>
            total +
            (
              result.onlinePlatforms ||
              []
            ).filter(
              (platform) =>
                platform.verificationStatus ===
                "confirmed"
            ).length,
          0
        ),
    }
  );

  return organized;
}
