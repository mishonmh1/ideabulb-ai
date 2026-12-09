
import {
  type DiscoveryResult,
  safeDiscoveryUrl,
  discoveryDomain,
  canonicalDiscoveryUrl,
  normalizeDiscoveryText,
  isIrrelevantDiscoveryContent,
  isBlockedDiscoveryUrl,
  isSharedPlatform,
} from "@/lib/discovery-intelligence";

/* =========================================================
   IDEABULB DIGITAL RESEARCH ENGINE

   Research candidate preparation
   Organization identity screening
   Duplicate prevention
   Pending directory records

   No automatic publication.
   No automatic verification.
   ========================================================= */

type OrganizationType =
  | "church"
  | "ministry"
  | "faith_community"
  | "educational_organization"
  | "nonprofit"
  | "podcast"
  | "digital_resource"
  | "other";

export type ResearchOrganization = {
  name: string;
  slug: string;
  description: string;
  website: string;
  domain: string;
  logo_url: string | null;
  denomination: string;
  ministry_interests: string[];
  online_experiences: string[];
  keywords: string[];
  affirmation_status: "unverified";
  affirmation_details: null;
  organization_type: OrganizationType;
  activity_status: "unknown";
  verification_status: "pending";
  is_published: false;
  last_reviewed_at: null;
};

export type ResearchSource = {
  source_url: string;
  source_title: string;
  source_type: "other";
  evidence_summary: string;
  supported_fields: string[];
  is_official_source: false;
  reviewed_at: null;
};

export type ResearchCandidate = {
  identityKey: string;
  organization: ResearchOrganization;
  sources: ResearchSource[];
  discoveryScore: number;
  reviewReasons: string[];
};

export type ResearchBatch = {
  candidates: ResearchCandidate[];
  skipped: {
    name: string;
    reason: string;
  }[];
};

/* =========================================================
   RESEARCH CONFIGURATION
   ========================================================= */

const MIN_RESEARCH_SCORE = 75;
const MAX_RESEARCH_CANDIDATES = 5;

const VALID_INTERESTS = [
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
];

const VALID_EXPERIENCES = [
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
];

/* =========================================================
   TEXT UTILITIES
   ========================================================= */

function cleanText(
  value?: string | null,
  maxLength = 500
): string {
  return (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function uniqueStrings(
  values: string[]
): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => value.trim())
        .filter(Boolean)
    )
  );
}

function createSlug(
  name: string,
  domain: string
): string {
  return normalizeDiscoveryText(
    `${name} ${domain}`
  )
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 160)
    .replace(/-$/g, "");
}

/* =========================================================
   ORGANIZATION CLASSIFICATION

   These classifications are preliminary.
   They require review before publication.
   ========================================================= */

function classifyOrganization(
  resourceType: string
): OrganizationType {
  const type =
    normalizeDiscoveryText(resourceType);

  switch (type) {
    case "church":
      return "church";

    case "community":
    case "faith community":
    case "digital faith community":
      return "faith_community";

    case "ministry":
      return "ministry";

    case "educational organization":
      return "educational_organization";

    case "nonprofit":
    case "nonprofit organization":
      return "nonprofit";

    case "podcast":
      return "podcast";

    case "digital resource":
      return "digital_resource";

    default:
      return "other";
  }
}

/* =========================================================
   PRELIMINARY CATEGORY MATCHING
   ========================================================= */

function matchCategories(
  value: string,
  categories: string[]
): string[] {
  const normalizedValues = value
    .split(/[,;|]/)
    .map((item) =>
      normalizeDiscoveryText(item)
    );

  return categories.filter(
    (category) =>
      normalizedValues.includes(
        normalizeDiscoveryText(category)
      )
  );
}

/* =========================================================
   ORGANIZATION WEBSITE IDENTITY

   The domain is used as a preliminary identity key.

   Shared platforms are not treated as independent
   organization websites.
   ========================================================= */

function getOrganizationIdentity(
  website: string
): string {
  const url =
    safeDiscoveryUrl(website);

  if (!url) {
    return "";
  }

  const domain =
    discoveryDomain(url);

  if (!domain) {
    return "";
  }

  if (isSharedPlatform(url)) {
    return "";
  }

  return domain;
}

/* =========================================================
   RESEARCH ELIGIBILITY
   ========================================================= */

function getRejectionReason(
  result: DiscoveryResult
): string | null {
  if (
    result.source !== "web_discovery"
  ) {
    return "Not a new web discovery.";
  }

  if (
    result.matchType !== "direct"
  ) {
    return "Not classified as a direct match.";
  }

  if (
    !Number.isFinite(
      result.relevanceScore
    ) ||
    result.relevanceScore <
      MIN_RESEARCH_SCORE
  ) {
    return "Insufficient discovery relevance.";
  }

  if (
    !cleanText(result.name, 150)
  ) {
    return "Missing organization name.";
  }

  if (
    !safeDiscoveryUrl(result.website)
  ) {
    return "Invalid website URL.";
  }

  if (
    isBlockedDiscoveryUrl(
      result.website
    )
  ) {
    return "Excluded website domain.";
  }

  if (
    isIrrelevantDiscoveryContent(result)
  ) {
    return "Irrelevant discovery content.";
  }

  if (
    isSharedPlatform(result.website)
  ) {
    return "Shared platform requires affiliation research.";
  }

  const type =
    normalizeDiscoveryText(
      result.resourceType
    );

  if (
    [
      "article",
      "blog post",
      "news article",
      "individual video",
      "individual event",
      "educational resource",
      "digital resource",
    ].includes(type)
  ) {
    return "Resource is not established as an organization.";
  }

  if (
    classifyOrganization(
      result.resourceType
    ) === "other"
  ) {
    return "Organization type requires further identification.";
  }

  if (
    !getOrganizationIdentity(
      result.website
    )
  ) {
    return "Unable to establish preliminary website identity.";
  }

  return null;
}

/* =========================================================
   SOURCE PREPARATION

   Search results are evidence leads.

   They are not automatically classified as
   reviewed or official sources.
   ========================================================= */

function buildResearchSources(
  result: DiscoveryResult
): ResearchSource[] {
  const urls = uniqueStrings([
    canonicalDiscoveryUrl(
      result.website
    ),

    canonicalDiscoveryUrl(
      result.evidenceUrl
    ),
  ]);

  return urls
    .filter(
      (url) =>
        Boolean(safeDiscoveryUrl(url)) &&
        !isBlockedDiscoveryUrl(url)
    )
    .map((url) => ({
      source_url: url,

      source_title:
        cleanText(result.name, 150),

      source_type: "other",

      evidence_summary:
        cleanText(
          result.description,
          500
        ),

      // No fields are independently supported
      // until the source has been reviewed.

      supported_fields: [],

      is_official_source: false,

      reviewed_at: null,
    }));
}

/* =========================================================
   PREPARE A PENDING ORGANIZATION
   ========================================================= */

function buildResearchCandidate(
  result: DiscoveryResult
): ResearchCandidate {
  const website =
    canonicalDiscoveryUrl(
      result.website
    );

  const domain =
    discoveryDomain(website);

  const name =
    cleanText(result.name, 150);

  const ministryInterests =
    matchCategories(
      result.focus,
      VALID_INTERESTS
    );

  const onlineExperiences =
    matchCategories(
      result.programType,
      VALID_EXPERIENCES
    );

  const organization: ResearchOrganization = {
    name,

    slug: createSlug(
      name,
      domain
    ),

    description:
      cleanText(
        result.description,
        500
      ),

    website,

    domain,

    // Search thumbnails are not necessarily
    // official organization logos.

    logo_url: null,

    // Do not automatically establish denomination.

    denomination: "Not Verified",

    ministry_interests:
      ministryInterests,

    online_experiences:
      onlineExperiences,

    keywords: [],

    // Affirmation must be independently reviewed.

    affirmation_status: "unverified",

    affirmation_details: null,

    organization_type:
      classifyOrganization(
        result.resourceType
      ),

    activity_status: "unknown",

    verification_status: "pending",

    is_published: false,

    last_reviewed_at: null,
  };

  return {
    identityKey:
      getOrganizationIdentity(
        website
      ),

    organization,

    sources:
      buildResearchSources(result),

    discoveryScore:
      result.relevanceScore,

    reviewReasons: [
      "Confirm organization identity.",
      "Confirm official website ownership.",
      "Review organization description.",
      "Verify Christian tradition.",
      "Verify ministry interests.",
      "Verify online participation opportunities.",
      "Review LGBTQ+ affirmation policies.",
      "Confirm current organization activity.",
      "Identify official platform affiliations.",
    ],
  };
}

/* =========================================================
   MAIN RESEARCH PREPARATION FUNCTION

   Accepts discovery results and existing directory
   websites.

   Produces unpublished research candidates.

   Does not perform database writes.
   ========================================================= */

export function prepareDigitalResearch(
  results: DiscoveryResult[],
  existingWebsites: string[] = []
): ResearchBatch {
  const candidates:
    ResearchCandidate[] = [];

  const skipped: ResearchBatch["skipped"] = [];

  const knownIdentities = new Set(
    existingWebsites
      .map(getOrganizationIdentity)
      .filter(Boolean)
  );

  const rankedResults = [...results]
    .sort(
      (a, b) =>
        b.relevanceScore -
        a.relevanceScore
    );

  for (const result of rankedResults) {
    const rejection =
      getRejectionReason(result);

    if (rejection) {
      skipped.push({
        name: result.name,
        reason: rejection,
      });

      continue;
    }

    const identity =
      getOrganizationIdentity(
        result.website
      );

    if (
      knownIdentities.has(identity)
    ) {
      skipped.push({
        name: result.name,

        reason:
          "Potential duplicate organization domain.",
      });

      continue;
    }

    if (
      candidates.length >=
      MAX_RESEARCH_CANDIDATES
    ) {
      skipped.push({
        name: result.name,

        reason:
          "Research batch limit reached.",
      });

      continue;
    }

    const candidate =
      buildResearchCandidate(result);

    if (
      !candidate.organization.slug ||
      !candidate.organization.website
    ) {
      skipped.push({
        name: result.name,

        reason:
          "Incomplete organization identity.",
      });

      continue;
    }

    candidates.push(candidate);

    knownIdentities.add(identity);
  }

  return {
    candidates,
    skipped,
  };
}
