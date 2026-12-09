
import "server-only";

import {
  normalizePhysicalText,
  safePhysicalUrl,
  requiresPhysicalEvidence,
  type PhysicalCandidate,
  type PhysicalSearchPreferences,
} from "@/lib/physical-discovery";

/* =====================================================
   IDEABULB.AI
   PHYSICAL CONNECTION EVIDENCE DISCOVERY

   Search results are research leads, not verified facts.
   This module does not assign affirmation status,
   establish denomination, or approve congregations.
   ===================================================== */

/* =====================================================
   01 — CONFIGURATION
   ===================================================== */

const BRAVE_SEARCH_URL =
  "https://api.search.brave.com/res/v1/web/search";

export const PHYSICAL_EVIDENCE_LIMITS = {
  maximumCandidates: 12,
  maximumQueriesPerCandidate: 3,
  maximumTotalQueries: 12,
  maximumResultsPerQuery: 8,
  maximumEvidencePerCandidate: 12,
  maximumDescriptionLength: 2500,
  maximumQueryLength: 400,
  requestTimeoutMs: 7000,
  collectionTimeoutMs: 25000,
  minimumRequestIntervalMs: 1100,
} as const;

/* =====================================================
   02 — TYPES
   ===================================================== */

export type PhysicalResearchPurpose =
  | "organization_identity"
  | "denomination"
  | "affirmation"
  | "spiritual_interest"
  | "activity";

export type PhysicalResearchSourceType =
  | "candidate_website"
  | "possible_denominational_directory"
  | "external_reference";

export type PhysicalResearchLead = {
  id: string;
  candidateId: string;
  url: string;
  title: string;
  content: string;
  domain: string;
  sourceType: PhysicalResearchSourceType;
  purposes: PhysicalResearchPurpose[];
  query: string;
  retrievedAt: string;

  // Search snippets are not full website evidence.
  contentType: "search_snippet";
  identityConfirmed: false;
  requiresVerification: true;
};

export type PhysicalResearchQuery = {
  candidateId: string;
  query: string;
  purposes: PhysicalResearchPurpose[];
  priority: number;
};

export type PhysicalResearchFailure = {
  candidateId: string;
  query: string;
  reason: string;
};

export type PhysicalCandidateResearch = {
  candidateId: string;
  candidateName: string;
  website: string | null;
  leads: PhysicalResearchLead[];
  queriesAttempted: number;
  queriesCompleted: number;
  status:
    | "completed"
    | "partial"
    | "unavailable"
    | "skipped";
};

export type PhysicalEvidenceReport = {
  status:
    | "completed"
    | "partial"
    | "unavailable"
    | "not_required";

  research: PhysicalCandidateResearch[];

  failures: PhysicalResearchFailure[];

  statistics: {
    candidatesReceived: number;
    candidatesSelected: number;
    candidatesResearched: number;
    candidatesWithEvidence: number;
    candidatesSkipped: number;
    queriesAttempted: number;
    queriesCompleted: number;
    evidenceCollected: number;
  };

  provider: "brave";
  providerAvailable: boolean;
  durationMs: number;
  requiresVerification: true;
  canAutomaticallyVerify: false;
  warnings: string[];
};

type BraveWebResult = {
  title?: unknown;
  url?: unknown;
  description?: unknown;
  extra_snippets?: unknown;
};

type BraveSearchResponse = {
  web?: {
    results?: BraveWebResult[];
  };
};

type BraveSearchOutcome =
  | {
      success: true;
      results: BraveWebResult[];
    }
  | {
      success: false;
      reason: string;
      stopCollection: boolean;
    };

/* =====================================================
   03 — TEXT AND URL HELPERS
   ===================================================== */

function cleanResearchText(
  value: unknown,
  maximum = 2500
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximum);
}

export function getPhysicalResearchDomain(
  value: unknown
): string | null {
  const safeUrl = safePhysicalUrl(value);

  if (!safeUrl) {
    return null;
  }

  try {
    return new URL(safeUrl)
      .hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
  } catch {
    return null;
  }
}

export function canonicalPhysicalEvidenceUrl(
  value: unknown
): string | null {
  const safeUrl = safePhysicalUrl(value);

  if (!safeUrl) {
    return null;
  }

  try {
    const url = new URL(safeUrl);

    url.hash = "";

    const trackingParameters = [
      "fbclid",
      "gclid",
      "msclkid",
      "mc_cid",
      "mc_eid",
      "ref",
      "source",
    ];

    for (
      const key of Array.from(
        url.searchParams.keys()
      )
    ) {
      if (
        key.toLowerCase().startsWith("utm_") ||
        trackingParameters.includes(
          key.toLowerCase()
        )
      ) {
        url.searchParams.delete(key);
      }
    }

    url.searchParams.sort();

    if (url.pathname !== "/") {
      url.pathname =
        url.pathname.replace(/\/+$/, "");
    }

    return url.href;
  } catch {
    return null;
  }
}

/* =====================================================
   04 — SHARED PLATFORM DETECTION

   Shared platforms must not be treated as a
   congregation's independently owned domain.
   ===================================================== */

const SHARED_PLATFORM_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "youtube.com",
  "youtu.be",
  "tiktok.com",
  "linkedin.com",
  "x.com",
  "twitter.com",
  "google.com",
  "maps.google.com",
  "yelp.com",
  "tripadvisor.com",
  "reddit.com",
  "eventbrite.com",
  "meetup.com",
  "linktr.ee",
  "wordpress.com",
  "blogspot.com",
  "wixsite.com",
  "weebly.com",
  "sites.google.com",
  "churchcenter.com",
  "subsplash.com",
  "square.site",
  "notion.site",
  "carrd.co",
  "github.io",
];

function domainMatches(
  domain: string,
  expected: string
): boolean {
  return (
    domain === expected ||
    domain.endsWith(`.${expected}`)
  );
}

export function isSharedPhysicalPlatform(
  value: unknown
): boolean {
  const domain =
    getPhysicalResearchDomain(value);

  if (!domain) {
    return false;
  }

  return SHARED_PLATFORM_DOMAINS.some(
    (platform) =>
      domainMatches(domain, platform)
  );
}

/* =====================================================
   05 — SOURCE CLASSIFICATION

   A matching domain is only a preliminary indication
   of ownership. It is not identity verification.
   ===================================================== */

const DIRECTORY_DOMAINS = [
  "umc.org",
  "episcopalchurch.org",
  "elca.org",
  "pcusa.org",
  "ucc.org",
  "usccb.org",
  "abc-usa.org",
  "sbc.net",
  "ag.org",
  "cogic.org",
  "mccchurch.org",
  "allianceofbaptists.org",
  "cbf.net",
  "disciples.org",
  "reconcilingworks.org",
  "rmnetwork.org",
  "gaychurch.org",
  "churchclarity.org",
];

export function classifyPhysicalResearchSource(
  sourceUrl: string,
  candidateWebsite: string | null
): PhysicalResearchSourceType {
  const sourceDomain =
    getPhysicalResearchDomain(sourceUrl);

  const candidateDomain =
    getPhysicalResearchDomain(
      candidateWebsite
    );

  if (
    sourceDomain &&
    candidateDomain &&
    sourceDomain === candidateDomain &&
    !isSharedPhysicalPlatform(sourceUrl)
  ) {
    return "candidate_website";
  }

  if (
    sourceDomain &&
    DIRECTORY_DOMAINS.some(
      (domain) =>
        domainMatches(sourceDomain, domain)
    )
  ) {
    return "possible_denominational_directory";
  }

  return "external_reference";
}

/* =====================================================
   06 — SEARCH QUERY HELPERS
   ===================================================== */

function safeQueryText(
  value: unknown,
  maximum = 160
): string {
  return cleanResearchText(value, maximum)
    .replace(/[":<>\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function quoteQueryText(
  value: unknown,
  maximum = 160
): string {
  const text =
    safeQueryText(value, maximum);

  return text ? `"${text}"` : "";
}

function getInterestSearchTerms(
  interest: PhysicalSearchPreferences["interest"]
): string {
  switch (interest) {
    case "Bible Study & Theological Discussion":
      return "Bible study scripture theology discussion groups";

    case "Worship & Prayer":
      return "worship services prayer meetings";

    case "Social Justice & Community Service":
      return "social justice outreach community service volunteering";

    case "Spiritual Exploration":
      return "faith questions spiritual exploration discussion classes";

    case "Community & Fellowship":
      return "small groups fellowship community gatherings";

    case "Meditation & Reflection":
      return "meditation contemplative prayer reflection spiritual practices";

    default:
      return "";
  }
}

/* =====================================================
   07 — BUILD CANDIDATE-SPECIFIC QUERIES

   Search both for supporting and potentially
   contradictory information.
   ===================================================== */

export function buildPhysicalResearchQueries(
  candidate: PhysicalCandidate,
  preferences: PhysicalSearchPreferences
): PhysicalResearchQuery[] {
  const name =
    quoteQueryText(candidate.name);

  const address =
    safeQueryText(candidate.address, 160);

  const location =
    `${address} ${safeQueryText(
      preferences.city,
      100
    )} ${preferences.state}`.trim();

  const domain =
    getPhysicalResearchDomain(
      candidate.website
    );

  const siteRestriction =
    domain &&
    !isSharedPhysicalPlatform(
      candidate.website
    )
      ? `site:${domain}`
      : "";

  const queries: PhysicalResearchQuery[] = [];

  function addQuery(
    query: string,
    purposes: PhysicalResearchPurpose[],
    priority: number
  ) {
    const cleaned = query
      .replace(/\s+/g, " ")
      .trim()
      .slice(
        0,
        PHYSICAL_EVIDENCE_LIMITS.maximumQueryLength
      );

    if (!cleaned) {
      return;
    }

    if (
      queries.some(
        (item) => item.query === cleaned
      )
    ) {
      return;
    }

    queries.push({
      candidateId: candidate.id,
      query: cleaned,
      purposes,
      priority,
    });
  }

  if (!name) {
    return [];
  }

  /* Affirmation research */

  if (
    preferences.affirming !==
      "All Communities"
  ) {
    addQuery(
      `${name} ${location} LGBTQ affirming inclusion marriage membership`,
      ["organization_identity", "affirmation"],
      100
    );

    if (siteRestriction) {
      addQuery(
        `${siteRestriction} LGBTQ sexuality gender identity marriage beliefs policy`,
        ["affirmation"],
        95
      );
    }
  }

  /* Denomination research */

  if (
    preferences.tradition !==
      "All Traditions"
  ) {
    addQuery(
      `${siteRestriction || name} ${
        siteRestriction ? "" : location
      } denomination affiliation about beliefs ${
        safeQueryText(preferences.tradition)
      }`,
      ["organization_identity", "denomination"],
      90
    );
  }

  /* Spiritual interest research */

  if (
    preferences.interest !==
      "All Interests"
  ) {
    const interestTerms =
      getInterestSearchTerms(
        preferences.interest
      );

    addQuery(
      `${siteRestriction || name} ${
        siteRestriction ? "" : location
      } ${interestTerms}`,
      ["spiritual_interest", "activity"],
      90
    );
  }

  /* General identity and activity research */

  addQuery(
    `${name} ${location} official church website about ministries worship`,
    [
      "organization_identity",
      "denomination",
      "activity",
    ],
    60
  );

  /*
    Give each selected requirement an opportunity
    before spending an additional query on affirmation.
  */

  const selected: PhysicalResearchQuery[] = [];

  const requiredPurposes: PhysicalResearchPurpose[] = [];

  if (
    preferences.affirming !==
      "All Communities"
  ) {
    requiredPurposes.push("affirmation");
  }

  if (
    preferences.tradition !==
      "All Traditions"
  ) {
    requiredPurposes.push("denomination");
  }

  if (
    preferences.interest !==
      "All Interests"
  ) {
    requiredPurposes.push("spiritual_interest");
  }

  const ranked = [...queries].sort(
    (a, b) => b.priority - a.priority
  );

  for (const purpose of requiredPurposes) {
    const match = ranked.find(
      (query) =>
        query.purposes.includes(purpose)
    );

    if (
      match &&
      !selected.includes(match)
    ) {
      selected.push(match);
    }
  }

  for (const query of ranked) {
    if (!selected.includes(query)) {
      selected.push(query);
    }
  }

  return selected.slice(
    0,
    PHYSICAL_EVIDENCE_LIMITS.maximumQueriesPerCandidate
  );
}

/* =====================================================
   08 — BRAVE SEARCH REQUEST

   Never expose API keys to the frontend.
   ===================================================== */

async function searchBrave(
  query: string,
  apiKey: string,
  deadline: number
): Promise<BraveSearchOutcome> {
  const remaining =
    deadline - Date.now();

  if (remaining <= 0) {
    return {
      success: false,
      reason: "Research time budget reached.",
      stopCollection: true,
    };
  }

  const controller =
    new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    Math.min(
      remaining,
      PHYSICAL_EVIDENCE_LIMITS.requestTimeoutMs
    )
  );

  try {
    const params = new URLSearchParams({
      q: query,
      count: String(
        PHYSICAL_EVIDENCE_LIMITS.maximumResultsPerQuery
      ),
      country: "US",
      search_lang: "en",
      safesearch: "moderate",
      extra_snippets: "true",
      text_decorations: "false",
    });

    const response = await fetch(
      `${BRAVE_SEARCH_URL}?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "X-Subscription-Token": apiKey,
        },
        cache: "no-store",
        signal: controller.signal,
        redirect: "error",
      }
    );

    if (response.status === 429) {
      return {
        success: false,
        reason: "Search provider rate limit reached.",
        stopCollection: true,
      };
    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      return {
        success: false,
        reason: "Search provider authorization failed.",
        stopCollection: true,
      };
    }

    if (!response.ok) {
      return {
        success: false,
        reason:
          `Search provider returned HTTP ${response.status}.`,
        stopCollection: false,
      };
    }

    const data =
      (await response.json()) as BraveSearchResponse;

    return {
      success: true,
      results: Array.isArray(
        data.web?.results
      )
        ? data.web.results.slice(
            0,
            PHYSICAL_EVIDENCE_LIMITS.maximumResultsPerQuery
          )
        : [],
    };
  } catch (error) {
    return {
      success: false,
      reason:
        error instanceof Error &&
        error.name === "AbortError"
          ? "Evidence search timed out."
          : "Unable to reach the evidence search provider.",
      stopCollection:
        Date.now() >= deadline,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/* =====================================================
   09 — RESEARCH LEAD PREPARATION

   Preserve search excerpts without converting them
   into confirmed claims.
   ===================================================== */

function prepareResearchLead(
  result: BraveWebResult,
  candidate: PhysicalCandidate,
  query: PhysicalResearchQuery,
  index: number
): PhysicalResearchLead | null {
  const url =
    canonicalPhysicalEvidenceUrl(
      result.url
    );

  if (!url) {
    return null;
  }

  const domain =
    getPhysicalResearchDomain(url);

  if (!domain) {
    return null;
  }

  const title =
    cleanResearchText(result.title, 300);

  const snippets = [
    cleanResearchText(
      result.description,
      1500
    ),

    ...(
      Array.isArray(result.extra_snippets)
        ? result.extra_snippets
            .slice(0, 4)
            .map((snippet) =>
              cleanResearchText(
                snippet,
                800
              )
            )
        : []
    ),
  ].filter(Boolean);

  const content =
    [...new Set(snippets)]
      .join("\n\n")
      .slice(
        0,
        PHYSICAL_EVIDENCE_LIMITS.maximumDescriptionLength
      );

  if (
    !title ||
    content.length < 20
  ) {
    return null;
  }

  const sourceType =
    classifyPhysicalResearchSource(
      url,
      candidate.website
    );

  /*
    Discard obviously unrelated external results.
    Identity still requires verification later.
  */

  if (
    sourceType === "external_reference"
  ) {
    const nameTokens =
      normalizePhysicalText(candidate.name)
        .split(" ")
        .filter(
          (word) =>
            word.length >= 4 &&
            ![
              "church",
              "christian",
              "community",
              "ministry",
              "ministries",
              "first",
              "united",
              "baptist",
              "methodist",
            ].includes(word)
        );

    const searchable =
      normalizePhysicalText(
        `${title} ${content}`
      );

    if (
      nameTokens.length > 0 &&
      !nameTokens.some(
        (word) =>
          searchable
            .split(" ")
            .includes(word)
      )
    ) {
      return null;
    }
  }

  return {
    id:
      `${candidate.id}-lead-${index}`,

    candidateId: candidate.id,
    url,
    title,
    content,
    domain,
    sourceType,
    purposes: [...query.purposes],
    query: query.query,
    retrievedAt: new Date().toISOString(),

    contentType: "search_snippet",
    identityConfirmed: false,
    requiresVerification: true,
  };
}

/* =====================================================
   10 — EVIDENCE DEDUPLICATION
   ===================================================== */

function mergeResearchLead(
  leads: PhysicalResearchLead[],
  incoming: PhysicalResearchLead
): void {
  const existing = leads.find(
    (lead) => lead.url === incoming.url
  );

  if (existing) {
    existing.purposes = [
      ...new Set([
        ...existing.purposes,
        ...incoming.purposes,
      ]),
    ];

    existing.content = [
      ...new Set([
        existing.content,
        incoming.content,
      ]),
    ]
      .join("\n\n")
      .slice(
        0,
        PHYSICAL_EVIDENCE_LIMITS.maximumDescriptionLength
      );

    return;
  }

  leads.push(incoming);
}

function rankResearchLeads(
  leads: PhysicalResearchLead[]
): PhysicalResearchLead[] {
  const sourceWeights:
    Record<PhysicalResearchSourceType, number> = {
      candidate_website: 30,
      possible_denominational_directory: 20,
      external_reference: 10,
    };

  return [...leads].sort(
    (a, b) =>
      sourceWeights[b.sourceType] -
        sourceWeights[a.sourceType] ||

      b.purposes.length -
        a.purposes.length ||

      b.content.length -
        a.content.length
  );
}

/* =====================================================
   11 — CANDIDATE PRIORITIZATION

   Prioritization controls research order only.
   It must never establish a congregation's beliefs.
   ===================================================== */

function prioritizeCandidates(
  candidates: PhysicalCandidate[],
  preferences: PhysicalSearchPreferences
): PhysicalCandidate[] {
  const unique =
    new Map<string, PhysicalCandidate>();

  for (const candidate of candidates) {
    if (
      !candidate.id ||
      !candidate.name ||
      !candidate.address ||
      !Number.isFinite(
        candidate.distanceMiles
      ) ||
      candidate.distanceMiles < 0 ||
      candidate.distanceMiles >
        preferences.radius
    ) {
      continue;
    }

    if (!unique.has(candidate.id)) {
      unique.set(
        candidate.id,
        candidate
      );
    }
  }

  function priority(
    candidate: PhysicalCandidate
  ): number {
    let score = 0;

    if (
      safePhysicalUrl(
        candidate.website
      ) &&
      !isSharedPhysicalPlatform(
        candidate.website
      )
    ) {
      score += 15;
    }

    if (
      preferences.tradition !==
        "All Traditions" &&

      normalizePhysicalText(
        `${candidate.name} ${candidate.denomination}`
      ).includes(
        normalizePhysicalText(
          preferences.tradition
        )
      )
    ) {
      // Research hint only.
      score += 10;
    }

    score += Math.max(
      0,
      10 * (
        1 -
        candidate.distanceMiles /
          preferences.radius
      )
    );

    return score;
  }

  return [...unique.values()]
    .sort(
      (a, b) =>
        priority(b) - priority(a) ||

        a.distanceMiles -
          b.distanceMiles
    )
    .slice(
      0,
      PHYSICAL_EVIDENCE_LIMITS.maximumCandidates
    );
}

/* =====================================================
   12 — PROVIDER REQUEST SPACING

   Process-local pacing reduces bursts. Production
   still requires a shared rate limiter.
   ===================================================== */

let nextProviderRequestAt = 0;

async function waitForProvider(
  deadline: number
): Promise<boolean> {
  const now = Date.now();

  const requestAt =
    Math.max(
      now,
      nextProviderRequestAt
    );

  if (requestAt >= deadline) {
    return false;
  }

  nextProviderRequestAt =
    requestAt +
    PHYSICAL_EVIDENCE_LIMITS.minimumRequestIntervalMs;

  const waitMs =
    requestAt - now;

  if (waitMs > 0) {
    await new Promise<void>(
      (resolve) =>
        setTimeout(resolve, waitMs)
    );
  }

  return Date.now() < deadline;
}

/* =====================================================
   13 — COMPLETE EVIDENCE COLLECTION
   ===================================================== */

export async function collectPhysicalEvidence(
  candidates: PhysicalCandidate[],
  preferences: PhysicalSearchPreferences
): Promise<PhysicalEvidenceReport> {
  const startedAt = Date.now();

  const deadline =
    startedAt +
    PHYSICAL_EVIDENCE_LIMITS.collectionTimeoutMs;

  const apiKey =
    process.env.BRAVE_SEARCH_API_KEY ||
    process.env.BRAVE_API_KEY ||
    "";

  const warnings: string[] = [];

  const failures:
    PhysicalResearchFailure[] = [];

  const research:
    PhysicalCandidateResearch[] = [];

  let candidatesSelected = 0;
  let queriesAttempted = 0;
  let queriesCompleted = 0;
  let providerAvailable = false;

  function buildReport(
    status: PhysicalEvidenceReport["status"]
  ): PhysicalEvidenceReport {
    const candidatesResearched =
      research.filter(
        (item) =>
          item.queriesAttempted > 0
      ).length;

    const candidatesWithEvidence =
      research.filter(
        (item) =>
          item.leads.length > 0
      ).length;

    return {
      status,
      research,
      failures,

      statistics: {
        candidatesReceived:
          candidates.length,

        candidatesSelected,

        candidatesResearched,

        candidatesWithEvidence,

        candidatesSkipped:
          Math.max(
            0,
            candidates.length -
              candidatesResearched
          ),

        queriesAttempted,
        queriesCompleted,

        evidenceCollected:
          research.reduce(
            (total, item) =>
              total + item.leads.length,
            0
          ),
      },

      provider: "brave",
      providerAvailable,

      durationMs:
        Date.now() - startedAt,

      requiresVerification: true,
      canAutomaticallyVerify: false,

      warnings,
    };
  }

  /* Broad geographic searches need no evidence calls. */

  if (
    !requiresPhysicalEvidence(
      preferences
    )
  ) {
    return buildReport("not_required");
  }

  if (!apiKey.trim()) {
    warnings.push(
      "The Brave Search API key is not configured."
    );

    return buildReport("unavailable");
  }

  const selected =
    prioritizeCandidates(
      candidates,
      preferences
    );

  candidatesSelected =
    selected.length;

  if (selected.length === 0) {
    warnings.push(
      "No geographically eligible candidates were available for research."
    );

    return buildReport("completed");
  }

  if (
    candidates.length >
      selected.length
  ) {
    warnings.push(
      `Evidence research was limited to ${selected.length} prioritized candidates.`
    );
  }

  const plans = selected.map(
    (candidate) => ({
      candidate,

      queries:
        buildPhysicalResearchQueries(
          candidate,
          preferences
        ),

      record: {
        candidateId: candidate.id,
        candidateName: candidate.name,

        website:
          safePhysicalUrl(
            candidate.website
          ),

        leads: [] as PhysicalResearchLead[],

        queriesAttempted: 0,
        queriesCompleted: 0,

        status:
          "skipped" as PhysicalCandidateResearch["status"],
      },
    })
  );

  research.push(
    ...plans.map(
      (plan) => plan.record
    )
  );

  let stopCollection = false;

  /*
    Round-robin research gives multiple congregations
    an opportunity to be evaluated instead of spending
    the entire request budget on the first church.
  */

  for (
    let round = 0;

    round <
      PHYSICAL_EVIDENCE_LIMITS.maximumQueriesPerCandidate;

    round++
  ) {
    for (const plan of plans) {
      if (
        stopCollection ||

        queriesAttempted >=
          PHYSICAL_EVIDENCE_LIMITS.maximumTotalQueries ||

        Date.now() >= deadline
      ) {
        stopCollection = true;
        break;
      }

      const query =
        plan.queries[round];

      if (!query) {
        continue;
      }

      const ready =
        await waitForProvider(
          deadline
        );

      if (!ready) {
        stopCollection = true;
        break;
      }

      queriesAttempted += 1;

      plan.record.queriesAttempted += 1;

      const outcome =
        await searchBrave(
          query.query,
          apiKey,
          deadline
        );

      if (!outcome.success) {
        failures.push({
          candidateId:
            plan.candidate.id,

          query: query.query,

          reason: outcome.reason,
        });

        if (outcome.stopCollection) {
          stopCollection = true;
          break;
        }

        continue;
      }

      providerAvailable = true;

      queriesCompleted += 1;

      plan.record.queriesCompleted += 1;

      for (
        let index = 0;
        index < outcome.results.length;
        index++
      ) {
        const lead =
          prepareResearchLead(
            outcome.results[index],
            plan.candidate,
            query,
            queriesAttempted * 100 + index
          );

        if (lead) {
          mergeResearchLead(
            plan.record.leads,
            lead
          );
        }
      }
    }

    if (stopCollection) {
      break;
    }
  }

  /* Finalize each candidate's research record. */

  for (const plan of plans) {
    plan.record.leads =
      rankResearchLeads(
        plan.record.leads
      ).slice(
        0,
        PHYSICAL_EVIDENCE_LIMITS.maximumEvidencePerCandidate
      );

    if (
      plan.record.queriesAttempted === 0
    ) {
      plan.record.status = "skipped";

    } else if (
      plan.record.queriesCompleted === 0
    ) {
      plan.record.status = "unavailable";

    } else if (
      plan.record.queriesCompleted <
        plan.queries.length
    ) {
      plan.record.status = "partial";

    } else {
      plan.record.status = "completed";
    }
  }

  if (stopCollection) {
    warnings.push(
      "Evidence collection stopped after reaching a request, time, or provider limit."
    );
  }

  if (failures.length > 0) {
    warnings.push(
      `${failures.length} evidence search request(s) could not be completed.`
    );
  }

  warnings.push(
    "Search excerpts are preliminary research leads. They must not be treated as independently verified congregation policies."
  );

  if (
    queriesAttempted > 0 &&
    queriesCompleted === 0
  ) {
    return buildReport("unavailable");
  }

  if (
    failures.length > 0 ||

    candidates.length >
      selected.length ||

    research.some(
      (item) =>
        item.status !== "completed"
    )
  ) {
    return buildReport("partial");
  }

  return buildReport("completed");
}
