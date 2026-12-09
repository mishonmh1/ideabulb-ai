
import { createClient } from "@/lib/supabase/server";

import {
  isExactOrganizationMatch,
  isIrrelevantDiscoveryContent,
} from "@/lib/discovery-intelligence";

/* =========================================================
   IDEABULB INTELLIGENT DIGITAL DIRECTORY

   Organization matching
   Contextual search
   Program-level relevance
   Denomination recognition
   Reviewed directory records
   ========================================================= */

export type DirectoryPreferences = {
  keyword: string;
  tradition: string;
  interest: string;
  experience: string;
  affirming: boolean;
};

type DirectoryProgram = {
  id: string;
  name: string;
  description: string | null;
  program_type: string;
  ministry_interests: string[];
  participation_url: string | null;
  platform: string | null;
  schedule: string | null;
  timezone: string | null;
  activity_status: string;
  verification_status: string;
  is_published: boolean;
};

type DirectoryOrganization = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string;
  domain: string | null;
  logo_url: string | null;
  denomination: string | null;
  ministry_interests: string[];
  online_experiences: string[];
  keywords: string[];
  affirmation_status: string;
  affirmation_details: string | null;
  organization_type: string;
  activity_status: string;
  verification_status: string;
  last_reviewed_at: string | null;
  digital_programs: DirectoryProgram[];
};

export type DirectoryResult = {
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
  source: "ideabulb_directory";
};

/* =========================================================
   CONFIGURATION
   ========================================================= */

const MAX_DIRECTORY_RESULTS = 10;
const DIRECTORY_PAGE_SIZE = 200;
const MAX_DIRECTORY_PAGES = 5;

const REVIEWED_STATUSES = [
  "researched",
  "verified",
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "for",
  "with",
  "from",
  "that",
  "this",
  "about",
  "find",
  "show",
  "want",
  "need",
  "looking",
  "help",
  "more",
  "some",
  "any",
  "can",
  "could",
  "would",
  "should",
  "where",
  "what",
  "how",
  "who",
  "are",
  "have",
  "has",
  "does",
  "get",
  "into",
  "christian",
  "online",
  "virtual",
  "digital",
  "community",
  "communities",
  "organization",
  "organizations",
  "resource",
  "resources",
  "ministry",
  "ministries",
  "church",
  "churches",
]);

/* =========================================================
   MINISTRY INTEREST INTELLIGENCE
   ========================================================= */

const INTEREST_TERMS: Record<string, string[]> = {
  "Bible & Theology": [
    "bible study",
    "scripture study",
    "biblical studies",
    "theology",
    "theological discussion",
    "biblical interpretation",
    "hermeneutics",
    "exegesis",
    "biblical education",
    "scripture",
    "theological education",
    "biblical literacy",
    "seminary",
  ],

  "Worship & Prayer": [
    "worship",
    "prayer",
    "prayer gathering",
    "prayer meeting",
    "online worship",
    "livestream worship",
    "church service",
    "intercessory prayer",
    "prayer circle",
    "worship service",
    "prayer community",
    "morning prayer",
    "evening prayer",
  ],

  "Community & Fellowship": [
    "fellowship",
    "small group",
    "connection group",
    "faith community",
    "spiritual community",
    "virtual gathering",
    "community gathering",
    "support group",
    "faith based community",
    "peer support",
    "community connection",
    "spiritual friendship",
  ],

  "Spiritual Growth": [
    "discipleship",
    "spiritual formation",
    "mentorship",
    "spiritual growth",
    "spiritual direction",
    "christian formation",
    "faith development",
    "spiritual maturity",
    "spiritual development",
    "discipleship training",
    "spiritual mentoring",
  ],

  "Faith Exploration": [
    "deconstruction",
    "reconstruction",
    "faith exploration",
    "questioning faith",
    "questioning my faith",
    "spiritual exploration",
    "religious doubt",
    "faith questions",
    "exploring christianity",
    "religious questioning",
    "rethinking faith",
    "spiritual curiosity",
    "faith transition",
  ],

  "Social Justice & Service": [
    "social justice",
    "racial justice",
    "economic justice",
    "environmental justice",
    "advocacy",
    "community service",
    "outreach",
    "human rights",
    "civil rights",
    "anti racism",
    "social action",
    "faith based activism",
    "volunteer opportunities",
    "liberation theology",
    "community organizing",
  ],

  "Meditation & Reflection": [
    "meditation",
    "contemplation",
    "reflection",
    "contemplative prayer",
    "spiritual practices",
    "centering prayer",
    "mindfulness",
    "lectio divina",
    "silent prayer",
    "contemplative spirituality",
    "spiritual retreat",
    "reflective practice",
  ],

  "LGBTQ+ Spirituality": [
    "lgbtq",
    "lgbtqia",
    "queer theology",
    "queer spirituality",
    "queer christian",
    "gay christian",
    "lesbian christian",
    "transgender christian",
    "sexuality and faith",
    "gender identity",
    "faith and sexuality",
    "lgbtq christian",
    "lgbtq spirituality",
    "queer faith",
  ],
};

/* =========================================================
   ONLINE EXPERIENCE INTELLIGENCE
   ========================================================= */

const EXPERIENCE_TERMS: Record<string, string[]> = {
  "Online Communities & Groups": [
    "online community",
    "virtual group",
    "small group",
    "online faith community",
    "virtual small group",
    "connection group",
    "discussion group",
    "online fellowship",
    "virtual gathering",
    "online support group",
    "digital community",
  ],

  "Worship & Livestreams": [
    "worship",
    "livestream",
    "live stream",
    "online worship",
    "virtual worship",
    "online service",
    "worship service",
    "online prayer gathering",
    "streaming service",
  ],

  "Classes & Workshops": [
    "class",
    "workshop",
    "course",
    "bible study",
    "seminar",
    "webinar",
    "classroom",
    "training",
    "online learning",
    "educational program",
    "study group",
  ],

  "Podcasts & Media": [
    "podcast",
    "media",
    "video",
    "audio",
    "youtube",
    "interview",
    "recorded discussion",
    "educational video",
    "video series",
  ],

  "Spiritual Resources": [
    "resource",
    "reflection",
    "devotional",
    "spiritual practice",
    "study guide",
    "reading material",
    "meditation guide",
    "prayer guide",
    "article",
    "curriculum",
    "digital library",
  ],
};

/* =========================================================
   DENOMINATION ALIASES

   Recognizes alternative names without assuming
   denominational affiliation from generic words.
   ========================================================= */

const TRADITION_ALIASES: Record<string, string[]> = {
  "African Methodist Episcopal (AME)": [
    "african methodist episcopal",
    "african methodist episcopal church",
    "african methodist episcopal ame",
    "ame",
    "ame church",
  ],

  "African Methodist Episcopal Zion (AME Zion)": [
    "african methodist episcopal zion",
    "african methodist episcopal zion church",
    "african methodist episcopal zion ame zion",
    "ame zion",
    "amez",
    "ame zion church",
  ],

  Anglican: [
    "anglican",
    "anglican communion",
    "anglican church",
  ],

  Baptist: [
    "baptist",
    "baptist church",
    "american baptist",
    "american baptist churches usa",
    "southern baptist",
    "southern baptist convention",
    "national baptist",
    "national baptist convention",
    "progressive national baptist convention",
    "alliance of baptists",
    "cooperative baptist fellowship",
  ],

  Catholic: [
    "catholic",
    "roman catholic",
    "roman catholic church",
    "catholic church",
  ],

  "Church of God in Christ (COGIC)": [
    "church of god in christ",
    "church of god in christ cogic",
    "cogic",
  ],

  "Church of Christ": [
    "church of christ",
    "churches of christ",
  ],

  Episcopal: [
    "episcopal",
    "episcopalian",
    "episcopal church",
    "the episcopal church",
  ],

  Lutheran: [
    "lutheran",
    "evangelical lutheran church in america",
    "elca",
    "lutheran church missouri synod",
    "lcms",
    "wisconsin evangelical lutheran synod",
    "wels",
  ],

  Methodist: [
    "methodist",
    "methodist church",
    "united methodist",
    "united methodist church",
    "umc",
    "global methodist church",
    "gmc",
    "free methodist",
    "wesleyan church",
  ],

  "Metropolitan Community Church": [
    "metropolitan community church",
    "metropolitan community churches",
    "mcc",
    "universal fellowship of metropolitan community churches",
    "ufmcc",
  ],

  Nondenominational: [
    "nondenominational",
    "non denominational",
    "independent christian church",
    "independent church",
  ],

  "Orthodox Christianity": [
    "orthodox christianity",
    "orthodox christian",
    "eastern orthodox",
    "greek orthodox",
    "russian orthodox",
    "antiochian orthodox",
    "oriental orthodox",
    "coptic orthodox",
    "ethiopian orthodox",
  ],

  Pentecostal: [
    "pentecostal",
    "pentecostal church",
    "assemblies of god",
    "united pentecostal church international",
    "upci",
    "church of god cleveland tennessee",
    "foursquare church",
    "international church of the foursquare gospel",
  ],

  Presbyterian: [
    "presbyterian",
    "presbyterian church",
    "presbyterian church usa",
    "pcusa",
    "pc usa",
    "presbyterian church in america",
    "pca",
  ],

  "Seventh-day Adventist": [
    "seventh day adventist",
    "seventh day adventist church",
    "sda",
    "adventist",
  ],

  "United Church of Christ": [
    "united church of christ",
    "ucc",
  ],

  "Other Christian Traditions": [
    "other christian traditions",
    "quaker",
    "religious society of friends",
    "mennonite",
    "anabaptist",
    "disciples of christ",
    "christian church disciples of christ",
    "moravian",
    "salvation army",
  ],
};

/* =========================================================
   TEXT UTILITIES
   ========================================================= */

function normalize(
  value?: string | null
): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

function singularize(word: string): string {
  if (
    word.length > 4 &&
    word.endsWith("ies")
  ) {
    return `${word.slice(0, -3)}y`;
  }

  if (
    word.length > 4 &&
    word.endsWith("sses")
  ) {
    return word.slice(0, -2);
  }

  if (
    word.length > 3 &&
    word.endsWith("s") &&
    !word.endsWith("ss") &&
    !word.endsWith("us") &&
    !word.endsWith("is")
  ) {
    return word.slice(0, -1);
  }

  return word;
}

function normalizedSearchText(
  value?: string | null
): string {
  return normalize(value)
    .split(" ")
    .map(singularize)
    .join(" ");
}

function importantWords(
  value: string
): string[] {
  return uniqueStrings(
    normalize(value)
      .split(" ")
      .filter(
        (word) =>
          word.length > 2 &&
          !STOP_WORDS.has(word)
      )
      .map(singularize)
  );
}

function containsPhrase(
  text: string,
  phrase: string
): boolean {
  const normalizedPhrase =
    normalizedSearchText(phrase);

  if (!normalizedPhrase) {
    return false;
  }

  return ` ${normalizedSearchText(text)} `.includes(
    ` ${normalizedPhrase} `
  );
}

function matchesAnyTerm(
  text: string,
  terms: string[]
): boolean {
  return terms.some(
    (term) =>
      containsPhrase(text, term)
  );
}

function safeUrl(
  value?: string | null
): string {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (
      !["https:", "http:"].includes(
        url.protocol
      ) ||
      url.username ||
      url.password
    ) {
      return "";
    }

    return url.toString();

  } catch {
    return "";
  }
}

/* =========================================================
   REVIEWED PROGRAMS ONLY
   ========================================================= */

function eligiblePrograms(
  organization: DirectoryOrganization
): DirectoryProgram[] {
  return (
    organization.digital_programs || []
  ).filter(
    (program) =>
      program.is_published === true &&
      REVIEWED_STATUSES.includes(
        program.verification_status
      ) &&
      program.activity_status !== "inactive"
  );
}

function programText(
  program: DirectoryProgram
): string {
  return [
    program.name,
    program.description,
    program.program_type,
    ...(program.ministry_interests || []),
  ]
    .filter(Boolean)
    .join(" ");
}

function organizationText(
  organization: DirectoryOrganization
): string {
  return [
    organization.name,
    organization.description,
    organization.denomination,
    organization.organization_type,
    ...(organization.ministry_interests || []),
    ...(organization.online_experiences || []),
    ...(organization.keywords || []),

    ...eligiblePrograms(
      organization
    ).map(programText),
  ]
    .filter(Boolean)
    .join(" ");
}

/* =========================================================
   ORGANIZATION IDENTITY
   ========================================================= */

function isExactNameMatch(
  organization: DirectoryOrganization,
  keyword: string
): boolean {
  if (!keyword.trim()) {
    return false;
  }

  return (
    isExactOrganizationMatch(
      organization.name,
      keyword
    ) ||

    isExactOrganizationMatch(
      organization.slug.replace(/-/g, " "),
      keyword
    )
  );
}

/* =========================================================
   DENOMINATION MATCHING
   ========================================================= */

function matchesTradition(
  organization: DirectoryOrganization,
  tradition: string
): boolean {
  if (
    tradition === "All Christian Traditions"
  ) {
    return true;
  }

  const denomination =
    normalize(organization.denomination);

  if (
    !denomination ||
    [
      "unknown",
      "not verified",
      "unverified",
      "not specified",
    ].includes(denomination)
  ) {
    return false;
  }

  const acceptedNames = [
    tradition,
    ...(TRADITION_ALIASES[tradition] || []),
  ].map(normalize);

  return acceptedNames.includes(
    denomination
  );
}

/* =========================================================
   CONTEXTUAL QUERY MATCHING
   ========================================================= */

function inferQueryInterests(
  keyword: string
): string[] {
  if (!keyword.trim()) {
    return [];
  }

  return Object.entries(INTEREST_TERMS)
    .filter(([, terms]) =>
      matchesAnyTerm(keyword, terms)
    )
    .map(([interest]) => interest);
}

function inferQueryExperiences(
  keyword: string
): string[] {
  if (!keyword.trim()) {
    return [];
  }

  return Object.entries(EXPERIENCE_TERMS)
    .filter(([, terms]) =>
      matchesAnyTerm(keyword, terms)
    )
    .map(([experience]) => experience);
}

function keywordCoverage(
  text: string,
  keyword: string
): number {
  const words =
    importantWords(keyword);

  if (words.length === 0) {
    return 0;
  }

  const matchedWords = words.filter(
    (word) =>
      containsPhrase(text, word)
  );

  return matchedWords.length /
    words.length;
}

/* =========================================================
   INTEREST MATCHING

   2 = explicit reviewed directory classification
   1 = contextual supporting language
   0 = no meaningful match
   ========================================================= */

function interestStrength(
  tags: string[],
  text: string,
  interest: string
): number {
  if (interest === "All Interests") {
    return 2;
  }

  if (
    tags.some(
      (tag) =>
        normalize(tag) ===
        normalize(interest)
    )
  ) {
    return 2;
  }

  const terms =
    INTEREST_TERMS[interest] || [];

  if (matchesAnyTerm(text, terms)) {
    return 1;
  }

  return 0;
}

/* =========================================================
   EXPERIENCE MATCHING

   Matches classified program types rather than
   assuming that any website offers online programs.
   ========================================================= */

function experienceStrength(
  types: string[],
  experience: string
): number {
  if (
    experience === "All Experiences"
  ) {
    return 2;
  }

  if (
    types.some(
      (type) =>
        normalize(type) ===
        normalize(experience)
    )
  ) {
    return 2;
  }

  const terms =
    EXPERIENCE_TERMS[experience] || [];

  if (
    types.some(
      (type) =>
        matchesAnyTerm(type, terms)
    )
  ) {
    return 1;
  }

  return 0;
}

/* =========================================================
   PROGRAM-LEVEL RELEVANCE
   ========================================================= */

function selectProgram(
  organization: DirectoryOrganization,
  preferences: DirectoryPreferences
): DirectoryProgram | undefined {
  const programs =
    eligiblePrograms(organization);

  const exactName =
    isExactNameMatch(
      organization,
      preferences.keyword
    );

  const inferredInterests =
    exactName
      ? []
      : inferQueryInterests(
          preferences.keyword
        );

  const inferredExperiences =
    exactName
      ? []
      : inferQueryExperiences(
          preferences.keyword
        );

  const requestedInterests =
    preferences.interest !== "All Interests"
      ? [preferences.interest]
      : inferredInterests;

  const requestedExperiences =
    preferences.experience !== "All Experiences"
      ? [preferences.experience]
      : inferredExperiences;

  const ranked = programs
    .map((program) => {
      const text =
        programText(program);

      const interestMatch =
        requestedInterests.length > 0
          ? Math.max(
              ...requestedInterests.map(
                (interest) =>
                  interestStrength(
                    program.ministry_interests || [],
                    text,
                    interest
                  )
              )
            )
          : 2;

      const experienceMatch =
        requestedExperiences.length > 0
          ? Math.max(
              ...requestedExperiences.map(
                (experience) =>
                  experienceStrength(
                    [program.program_type],
                    experience
                  )
              )
            )
          : 2;

      const coverage =
        keywordCoverage(
          text,
          preferences.keyword
        );

      const hasKeyword =
        preferences.keyword.trim().length > 0;

      const hasSpecificRequest =
        requestedInterests.length > 0 ||
        requestedExperiences.length > 0;

      const keywordMatch =
        !hasKeyword ||
        exactName ||
        coverage >= 0.5 ||
        (
          hasSpecificRequest &&
          interestMatch > 0 &&
          experienceMatch > 0 &&
          (
            requestedInterests.length > 0 ||
            requestedExperiences.length > 0
          )
        );

      const relevant =
        interestMatch > 0 &&
        experienceMatch > 0 &&
        keywordMatch;

      let score =
        interestMatch * 20 +
        experienceMatch * 20 +
        Math.round(coverage * 25);

      if (
        program.activity_status === "active"
      ) {
        score += 10;
      }

      if (
        program.verification_status === "verified"
      ) {
        score += 5;
      }

      if (
        safeUrl(program.participation_url)
      ) {
        score += 5;
      }

      return {
        program,
        relevant,
        score,
      };
    })
    .filter((item) => item.relevant)
    .sort((a, b) => b.score - a.score);

  return ranked[0]?.program;
}

/* =========================================================
   ORGANIZATION RELEVANCE SCORING
   ========================================================= */

function scoreOrganization(
  organization: DirectoryOrganization,
  preferences: DirectoryPreferences
) {
  const text =
    organizationText(organization);

  const programs =
    eligiblePrograms(organization);

  const selectedProgram =
    selectProgram(
      organization,
      preferences
    );

  const exactName =
    isExactNameMatch(
      organization,
      preferences.keyword
    );

  const hasKeyword =
    preferences.keyword.trim().length > 0;

  const hasInterest =
    preferences.interest !== "All Interests";

  const hasExperience =
    preferences.experience !== "All Experiences";

  const hasTradition =
    preferences.tradition !==
    "All Christian Traditions";

  const tags = uniqueStrings([
    ...(organization.ministry_interests || []),

    ...programs.flatMap(
      (program) =>
        program.ministry_interests || []
    ),
  ]);

  const experienceTypes = uniqueStrings([
    ...(organization.online_experiences || []),

    ...programs.map(
      (program) =>
        program.program_type
    ),
  ]);

  const interestMatch =
    interestStrength(
      tags,
      text,
      preferences.interest
    );

  const experienceMatch =
    experienceStrength(
      experienceTypes,
      preferences.experience
    );

  const traditionMatch =
    matchesTradition(
      organization,
      preferences.tradition
    );

  const affirmationMatch =
    organization.affirmation_status ===
    "affirming";

  const coverage =
    keywordCoverage(
      text,
      preferences.keyword
    );

  const inferredInterests =
    exactName
      ? []
      : inferQueryInterests(
          preferences.keyword
        );

  const inferredExperiences =
    exactName
      ? []
      : inferQueryExperiences(
          preferences.keyword
        );

  const inferredInterestMatch =
    inferredInterests.length > 0 &&
    inferredInterests.some(
      (interest) =>
        interestStrength(
          tags,
          text,
          interest
        ) > 0
    );

  const inferredExperienceMatch =
    inferredExperiences.length > 0 &&
    inferredExperiences.some(
      (experience) =>
        experienceStrength(
          experienceTypes,
          experience
        ) > 0
    );

  const contextualMatch =
    (
      inferredInterests.length > 0 ||
      inferredExperiences.length > 0
    ) &&
    (
      inferredInterests.length === 0 ||
      inferredInterestMatch
    ) &&
    (
      inferredExperiences.length === 0 ||
      inferredExperienceMatch
    );

  const keywordRelevant =
    !hasKeyword ||
    exactName ||
    coverage >= 0.5 ||
    contextualMatch;

  const generalDiscovery =
    !hasKeyword &&
    !hasInterest &&
    !hasExperience &&
    !hasTradition &&
    !preferences.affirming;

  const reasons: string[] = [];

  let score = 0;

  /* Organization identity */

  if (exactName) {
    score = 100;

    reasons.push(
      "Matches the organization name you searched for."
    );

  } else if (hasKeyword) {
    if (coverage >= 0.5) {
      score +=
        55 +
        Math.round(coverage * 15);

      reasons.push(
        "Reviewed directory information matches your search terms."
      );

    } else if (contextualMatch) {
      score += 55;

      reasons.push(
        "Directory classifications relate to the topic or experience in your search."
      );
    }
  }

  /* General discovery */

  if (generalDiscovery) {
    score += 60;

    reasons.push(
      "Available for general exploration in the reviewed IdeaBulb directory."
    );
  }

  /* Ministry interests */

  if (hasInterest) {
    if (interestMatch === 2) {
      score += 25;

      reasons.push(
        `Listed under ${preferences.interest} in the reviewed directory.`
      );

    } else if (interestMatch === 1) {
      score += 12;

      reasons.push(
        `Directory information relates to ${preferences.interest}, but the classification is not explicitly confirmed.`
      );

    } else {
      reasons.push(
        "The selected ministry interest is not confirmed."
      );
    }
  }

  /* Online experiences */

  if (hasExperience) {
    if (experienceMatch > 0) {
      score += 25;

      reasons.push(
        `Directory information supports your preferred experience: ${preferences.experience}.`
      );

    } else {
      reasons.push(
        "The selected online experience is not confirmed."
      );
    }
  }

  /* Christian tradition */

  if (hasTradition) {
    if (traditionMatch) {
      score += 20;

      reasons.push(
        `Matches your preferred Christian tradition: ${preferences.tradition}.`
      );

    } else {
      reasons.push(
        "The requested Christian tradition is not confirmed as a match."
      );
    }
  }

  /* Affirmation preference */

  if (preferences.affirming) {
    if (affirmationMatch) {
      score += 25;

      reasons.push(
        "Listed as LGBTQ+ affirming in the reviewed directory."
      );

    } else if (
      organization.affirmation_status ===
      "non_affirming"
    ) {
      score -= 40;

      reasons.push(
        "The directory identifies this organization as non-affirming."
      );

    } else if (
      organization.affirmation_status === "mixed"
    ) {
      score -= 20;

      reasons.push(
        "The directory identifies mixed or conditional affirmation policies."
      );

    } else {
      score -= 10;

      reasons.push(
        "LGBTQ+ affirmation has not been confirmed."
      );
    }
  }

  const hasPreferenceMatch =
    (
      hasInterest &&
      interestMatch > 0
    ) ||
    (
      hasExperience &&
      experienceMatch > 0
    ) ||
    (
      hasTradition &&
      traditionMatch
    ) ||
    (
      preferences.affirming &&
      affirmationMatch
    );

  const allPreferencesMatched =
    interestMatch > 0 &&
    experienceMatch > 0 &&
    traditionMatch &&
    (
      !preferences.affirming ||
      affirmationMatch
    );

  /* Category-only discovery */

  if (
    !hasKeyword &&
    !generalDiscovery &&
    hasPreferenceMatch
  ) {
    score += 40;
  }

  /* Program-level support */

  if (selectedProgram) {
    score += 5;
  }

  if (
    organization.verification_status ===
    "verified"
  ) {
    score += 5;
  }

  if (
    organization.activity_status ===
    "active"
  ) {
    score += 5;
  }

  /* Avoid recommending known non-affirming
     organizations when affirmation is requested.

     Exact-name searches remain accessible,
     with their actual policy clearly identified.
  */

  const excludedByAffirmation =
    preferences.affirming &&
    organization.affirmation_status ===
      "non_affirming" &&
    !exactName;

  /* Explicit interest and experience filters
     must have meaningful supporting evidence.
  */

  const selectedCategoriesMatched =
    (!hasInterest || interestMatch > 0) &&
    (!hasExperience || experienceMatch > 0);

  const relevant =
    !excludedByAffirmation &&
    (
      exactName ||
      (
        keywordRelevant &&
        selectedCategoriesMatched &&
        (
          generalDiscovery ||
          hasKeyword ||
          hasPreferenceMatch
        )
      )
    );

  const combinedProgramConfirmed =
    !(
      hasInterest &&
      hasExperience
    ) ||
    Boolean(selectedProgram);

  if (
    hasInterest &&
    hasExperience &&
    !combinedProgramConfirmed
  ) {
    reasons.push(
      "The interest and experience may be offered separately; a single matching program has not been confirmed."
    );
  }

  const direct =
    exactName ||
    (
      !generalDiscovery &&
      keywordRelevant &&
      allPreferencesMatched &&
      combinedProgramConfirmed &&
      (
        !hasKeyword ||
        coverage >= 0.75
      ) &&
      (
        !hasInterest ||
        interestMatch === 2
      )
    );

  if (
    relevant &&
    !direct &&
    !exactName
  ) {
    score = Math.min(score, 79);
  }

  return {
    score: Math.max(
      0,
      Math.min(100, score)
    ),

    relevant,

    direct,

    reasons,

    selectedProgram,
  };
}

/* =========================================================
   DISPLAY LABELS
   ========================================================= */

function affirmationLabel(
  status: string
): string {
  switch (status) {
    case "affirming":
      return "LGBTQ+ Affirming";

    case "non_affirming":
      return "Non-Affirming";

    case "mixed":
      return "Mixed or Conditional Policies";

    default:
      return "Not Verified";
  }
}

function organizationTypeLabel(
  type: string
): string {
  const labels: Record<string, string> = {
    church: "Church",

    ministry: "Ministry",

    faith_community:
      "Faith Community",

    educational_organization:
      "Educational Organization",

    nonprofit:
      "Nonprofit Organization",

    podcast:
      "Podcast",

    digital_resource:
      "Digital Resource",

    other:
      "Digital Organization",
  };

  return labels[type] ||
    "Digital Organization";
}

function verificationLabel(
  status: string
): string {
  if (status === "verified") {
    return "Verified in the IdeaBulb directory.";
  }

  if (status === "researched") {
    return "Researched in the IdeaBulb directory.";
  }

  return "Directory information requires review.";
}

/* =========================================================
   BUILD DIRECTORY SEARCH RESULT
   ========================================================= */

function buildDirectoryResult(
  organization: DirectoryOrganization,
  preferences: DirectoryPreferences,
  match: ReturnType<typeof scoreOrganization>
): DirectoryResult {
  const program =
    match.selectedProgram;

  const website =
    safeUrl(organization.website);

  const onlineUrl =
    safeUrl(program?.participation_url) ||
    website;

  const schedule = program?.schedule
    ? [
        program.schedule,
        program.timezone,
      ]
        .filter(Boolean)
        .join(" — ")
    : "Not Verified";

  const focus = uniqueStrings([
    ...(organization.ministry_interests || []),
    ...(program?.ministry_interests || []),
  ]);

  const reasons = [...match.reasons];

  if (
    program &&
    safeUrl(program.participation_url)
  ) {
    reasons.push(
      `Includes a listed online opportunity: ${program.name}.`
    );
  }

  if (
    program &&
    program.activity_status !== "active"
  ) {
    reasons.push(
      "Current program availability has not been confirmed."
    );
  }

  if (
    preferences.experience !==
      "All Experiences" &&
    !program
  ) {
    reasons.push(
      "A matching individual program has not been confirmed."
    );
  }

  let programType = "Not Verified";

  if (program?.program_type) {
    programType =
      program.program_type;

  } else if (
    preferences.experience !==
    "All Experiences"
  ) {
    const listedExperiences =
      organization.online_experiences || [];

    if (
      experienceStrength(
        listedExperiences,
        preferences.experience
      ) > 0
    ) {
      programType =
        listedExperiences
          .filter(
            (experience) =>
              experienceStrength(
                [experience],
                preferences.experience
              ) > 0
          )
          .join(", ") ||
        "Not Verified";
    }

  } else {
    programType =
      (
        organization.online_experiences || []
      ).join(", ") ||
      "Not Verified";
  }

  return {
    id: `directory-${organization.id}`,

    name: organization.name,

    description:
      organization.description ||
      "Explore this organization through its listed website.",

    website,

    onlineUrl,

    image:
      safeUrl(organization.logo_url) ||
      null,

    denomination:
      organization.denomination ||
      "Not Verified",

    affirmation:
      affirmationLabel(
        organization.affirmation_status
      ),

    focus:
      focus.join(", ") ||
      "Not Verified",

    programType,

    platform:
      program?.platform ||
      "Website",

    schedule,

    pageDate: null,

    freshnessLabel:
      "Directory Record",

    resourceType:
      organizationTypeLabel(
        organization.organization_type
      ),

    activityStatus:
      organization.activity_status === "active"
        ? "Listed as Active"
        : "Not Verified",

    relevanceScore:
      match.score,

    matchType:
      match.direct
        ? "direct"
        : "related",

    matchReason:
      reasons.join(" ") ||
      "Related to your discovery request.",

    verificationStatus:
      verificationLabel(
        organization.verification_status
      ),

    // Supporting sources remain server-only.
    // No evidence URLs are invented.

    evidenceUrl: "",

    source: "ideabulb_directory",
  };
}

/* =========================================================
   MAIN DIRECTORY SEARCH FUNCTION
   ========================================================= */

export async function searchDigitalDirectory(
  preferences: DirectoryPreferences
): Promise<DirectoryResult[]> {
  const supabase =
    await createClient();

  const organizations:
    DirectoryOrganization[] = [];

  for (
    let page = 0;
    page < MAX_DIRECTORY_PAGES;
    page++
  ) {
    const from =
      page * DIRECTORY_PAGE_SIZE;

    const to =
      from + DIRECTORY_PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("digital_organizations")
      .select(`
        id,
        name,
        slug,
        description,
        website,
        domain,
        logo_url,
        denomination,
        ministry_interests,
        online_experiences,
        keywords,
        affirmation_status,
        affirmation_details,
        organization_type,
        activity_status,
        verification_status,
        last_reviewed_at,
        digital_programs (
          id,
          name,
          description,
          program_type,
          ministry_interests,
          participation_url,
          platform,
          schedule,
          timezone,
          activity_status,
          verification_status,
          is_published
        )
      `)
      .eq("is_published", true)
      .in(
        "verification_status",
        REVIEWED_STATUSES
      )
      .neq("activity_status", "inactive")
      .order("id", {
        ascending: true,
      })
      .range(from, to);

    if (error) {
      throw new Error(
        `Directory search failed: ${error.message}`
      );
    }

    const rows = (
      data || []
    ) as unknown as DirectoryOrganization[];

    organizations.push(...rows);

    if (
      rows.length < DIRECTORY_PAGE_SIZE
    ) {
      break;
    }
  }

  /* Remove invalid and irrelevant records */

  const eligibleOrganizations =
    organizations.filter(
      (organization) =>
        Boolean(
          safeUrl(organization.website)
        ) &&
        !isIrrelevantDiscoveryContent({
          name: organization.name,

          description:
            organization.description || "",

          website:
            organization.website,
        })
    );

  /* Calculate contextual relevance */

  const ranked =
    eligibleOrganizations
      .map((organization) => ({
        organization,

        exactName:
          isExactNameMatch(
            organization,
            preferences.keyword
          ),

        match:
          scoreOrganization(
            organization,
            preferences
          ),
      }))
      .filter(
        (item) =>
          item.match.relevant &&
          (
            item.exactName ||
            item.match.score >= 55
          )
      )
      .sort((a, b) => {
        if (
          a.exactName !== b.exactName
        ) {
          return a.exactName ? -1 : 1;
        }

        if (
          a.match.direct !== b.match.direct
        ) {
          return a.match.direct ? -1 : 1;
        }

        const scoreDifference =
          b.match.score -
          a.match.score;

        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return a.organization.name.localeCompare(
          b.organization.name
        );
      });

  const results =
    ranked
      .slice(0, MAX_DIRECTORY_RESULTS)
      .map((item) =>
        buildDirectoryResult(
          item.organization,
          preferences,
          item.match
        )
      );

  console.log(
    "IdeaBulb Intelligent Directory",
    {
      organizationsReviewed:
        organizations.length,

      eligibleOrganizations:
        eligibleOrganizations.length,

      inferredInterests:
        inferQueryInterests(
          preferences.keyword
        ),

      inferredExperiences:
        inferQueryExperiences(
          preferences.keyword
        ),

      exactMatches:
        ranked.filter(
          (item) => item.exactName
        ).length,

      directMatches:
        results.filter(
          (result) =>
            result.matchType === "direct"
        ).length,

      relatedMatches:
        results.filter(
          (result) =>
            result.matchType === "related"
        ).length,

      matchesFound:
        results.length,
    }
  );

  return results;
}
