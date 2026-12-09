
import "server-only";

import {
  safeDiscoveryUrl,
  discoveryDomain,
  canonicalDiscoveryUrl,
  normalizeDiscoveryText,
  isBlockedDiscoveryUrl,
  isSharedPlatform,
} from "@/lib/discovery-intelligence";

/* =========================================================
   IDEABULB VERIFICATION ENGINE

   Evidence before classification.
   Verification before publication.
   ========================================================= */

export type VerificationField =
  | "organization_identity"
  | "official_website"
  | "denomination"
  | "ministry_interests"
  | "online_experiences"
  | "affirmation_status"
  | "activity_status"
  | "participation_url"
  | "platform_affiliation"
  | "schedule";

export type VerificationStatus =
  | "supported"
  | "partially_supported"
  | "conflicting"
  | "unverified";

export type AffirmationStatus =
  | "affirming"
  | "non_affirming"
  | "mixed"
  | "unverified";

export type VerificationOrganization = {
  id: string;
  name: string;
  website: string;
  domain: string | null;
  description: string | null;
  denomination: string;
  ministry_interests: string[];
  online_experiences: string[];
};

export type VerificationEvidence = {
  id: string;
  url: string;
  title: string;
  content: string;
  retrievedAt: string;
};

export type VerificationFinding = {
  field: VerificationField;
  value: string;
  status: VerificationStatus;
  evidenceIds: string[];
  evidenceQuote: string;
  explanation: string;
};

export type VerificationReport = {
  organizationId: string;
  organizationName: string;
  website: string;
  checkedAt: string;
  evidence: VerificationEvidence[];
  findings: VerificationFinding[];
  supportedFields: VerificationField[];
  unresolvedFields: VerificationField[];
  conflictingFields: VerificationField[];
  affirmationStatus: AffirmationStatus;
  recommendation:
    | "ready_for_review"
    | "needs_more_evidence"
    | "needs_manual_review";
  requiresHumanReview: true;
  canAutoPublish: false;
};

/* =========================================================
   VERIFICATION CONFIGURATION
   ========================================================= */

const MAX_EVIDENCE_PAGES = 12;

const MAX_CONTENT_LENGTH = 15000;

const MIN_QUOTE_LENGTH = 20;

export const VERIFICATION_FIELDS: VerificationField[] = [
  "organization_identity",
  "official_website",
  "denomination",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "activity_status",
  "participation_url",
  "platform_affiliation",
  "schedule",
];

export const MINISTRY_INTERESTS = [
  "Bible & Theology",
  "Worship & Prayer",
  "Community & Fellowship",
  "Spiritual Growth",
  "Faith Exploration",
  "Social Justice & Service",
  "Meditation & Reflection",
  "LGBTQ+ Spirituality",
] as const;

export const ONLINE_EXPERIENCES = [
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
] as const;

/* =========================================================
   TEXT UTILITIES
   ========================================================= */

function cleanText(
  value: unknown,
  maxLength = 1000
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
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

function containsEvidenceQuote(
  content: string,
  quote: string
): boolean {
  const normalizedContent =
    normalizeDiscoveryText(content);

  const normalizedQuote =
    normalizeDiscoveryText(quote);

  if (
    normalizedQuote.length <
    MIN_QUOTE_LENGTH
  ) {
    return false;
  }

  return normalizedContent.includes(
    normalizedQuote
  );
}

/* =========================================================
   ORGANIZATION DOMAIN VALIDATION

   Domain consistency is not proof of ownership.
   ========================================================= */

export function isOrganizationEvidenceUrl(
  organizationWebsite: string,
  evidenceUrl: string
): boolean {
  const website =
    safeDiscoveryUrl(organizationWebsite);

  const source =
    safeDiscoveryUrl(evidenceUrl);

  if (!website || !source) {
    return false;
  }

  if (
    isBlockedDiscoveryUrl(source) ||
    isSharedPlatform(source) ||
    isSharedPlatform(website)
  ) {
    return false;
  }

  const organizationDomain =
    discoveryDomain(website);

  const sourceDomain =
    discoveryDomain(source);

  if (
    !organizationDomain ||
    !sourceDomain
  ) {
    return false;
  }

  return (
    sourceDomain === organizationDomain
  );
}

/* =========================================================
   EVIDENCE PREPARATION

   Accept previously retrieved page content.
   This function does not fetch websites.
   ========================================================= */

export function prepareVerificationEvidence(
  organization: VerificationOrganization,
  evidence: VerificationEvidence[]
): VerificationEvidence[] {
  const prepared: VerificationEvidence[] = [];

  const seenUrls = new Set<string>();

  const seenIds = new Set<string>();

  for (const item of evidence) {
    if (!item) {
      continue;
    }

    const url =
      canonicalDiscoveryUrl(item.url);

    const id =
      cleanText(item.id, 100);

    if (!url || !id) {
      continue;
    }

    if (
      seenUrls.has(url) ||
      seenIds.has(id)
    ) {
      continue;
    }

    if (
      !isOrganizationEvidenceUrl(
        organization.website,
        url
      )
    ) {
      continue;
    }

    const content = cleanText(
      item.content,
      MAX_CONTENT_LENGTH
    );

    if (
      content.length <
      MIN_QUOTE_LENGTH
    ) {
      continue;
    }

    const retrievedDate =
      new Date(item.retrievedAt);

    if (
      Number.isNaN(
        retrievedDate.getTime()
      ) ||
      retrievedDate.getTime() > Date.now()
    ) {
      continue;
    }

    prepared.push({
      id,
      url,
      title: cleanText(item.title, 200),
      content,
      retrievedAt:
        retrievedDate.toISOString(),
    });

    seenUrls.add(url);
    seenIds.add(id);

    if (
      prepared.length >=
      MAX_EVIDENCE_PAGES
    ) {
      break;
    }
  }

  return prepared;
}

/* =========================================================
   CLASSIFICATION VALIDATION
   ========================================================= */

function isValidField(
  field: unknown
): field is VerificationField {
  return (
    typeof field === "string" &&
    VERIFICATION_FIELDS.includes(
      field as VerificationField
    )
  );
}

function isValidStatus(
  status: unknown
): status is VerificationStatus {
  return [
    "supported",
    "partially_supported",
    "conflicting",
    "unverified",
  ].includes(String(status));
}

function validateCategoryValue(
  field: VerificationField,
  value: string
): boolean {
  if (field === "ministry_interests") {
    return MINISTRY_INTERESTS.some(
      (interest) =>
        normalizeDiscoveryText(interest) ===
        normalizeDiscoveryText(value)
    );
  }

  if (field === "online_experiences") {
    return ONLINE_EXPERIENCES.some(
      (experience) =>
        normalizeDiscoveryText(experience) ===
        normalizeDiscoveryText(value)
    );
  }

  if (field === "affirmation_status") {
    return [
      "affirming",
      "non_affirming",
      "mixed",
      "unverified",
    ].includes(value);
  }

  if (field === "activity_status") {
    return [
      "active",
      "inactive",
      "unknown",
    ].includes(value);
  }

  return Boolean(value);
}

/* =========================================================
   AFFIRMATION EVIDENCE SCREENING

   General welcoming language is insufficient.
   Explicit evidence still requires human review.
   ========================================================= */

function hasExplicitAffirmationEvidence(
  quote: string
): boolean {
  const text =
    normalizeDiscoveryText(quote);

  const identityLanguage =
    /\b(lgbtq[a-z]*|queer|same sex|sexual orientation|gender identity|transgender|gay|lesbian)\b/
      .test(text);

  const policyLanguage =
    /\b(affirm[a-z]*|marriage|ordination|membership|leadership|inclusion|inclusive|prohibit[a-z]*|exclude[a-z]*|restrict[a-z]*|sinful)\b/
      .test(text);

  return (
    identityLanguage &&
    policyLanguage
  );
}

/* =========================================================
   UNVERIFIED FINDING
   ========================================================= */

function unverifiedFinding(
  field: VerificationField,
  explanation: string
): VerificationFinding {
  return {
    field,
    value: "Not Verified",
    status: "unverified",
    evidenceIds: [],
    evidenceQuote: "",
    explanation,
  };
}

/* =========================================================
   VALIDATE PROPOSED FINDINGS

   AI findings are proposals, not established facts.
   Every supported proposal must reference real evidence.
   ========================================================= */

export function validateVerificationFindings(
  evidence: VerificationEvidence[],
  proposedFindings: unknown[]
): VerificationFinding[] {
  const evidenceMap = new Map(
    evidence.map((item) => [
      item.id,
      item,
    ])
  );

  const validated: VerificationFinding[] = [];

  const seen = new Set<string>();

  for (const raw of proposedFindings) {
    if (
      !raw ||
      typeof raw !== "object"
    ) {
      continue;
    }

    const item =
      raw as Record<string, unknown>;

    if (!isValidField(item.field)) {
      continue;
    }

    const field = item.field;

    const value = cleanText(
      item.value,
      500
    );

    const explanation = cleanText(
      item.explanation,
      1000
    );

    const quote = cleanText(
      item.evidenceQuote,
      1500
    );

    const evidenceIds = uniqueStrings(
      Array.isArray(item.evidenceIds)
        ? item.evidenceIds.filter(
            (id): id is string =>
              typeof id === "string"
          )
        : []
    ).filter((id) =>
      evidenceMap.has(id)
    );

    const key =
      `${field}:${normalizeDiscoveryText(value)}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    if (
      !isValidStatus(item.status) ||
      item.status === "unverified"
    ) {
      validated.push(
        unverifiedFinding(
          field,
          explanation ||
            "Insufficient supporting evidence."
        )
      );

      continue;
    }

    if (
      !validateCategoryValue(
        field,
        value
      )
    ) {
      validated.push(
        unverifiedFinding(
          field,
          "Invalid classification value."
        )
      );

      continue;
    }

    const matchingEvidenceIds =
      evidenceIds.filter((id) => {
        const source =
          evidenceMap.get(id);

        return Boolean(
          source &&
          containsEvidenceQuote(
            source.content,
            quote
          )
        );
      });

    if (
      matchingEvidenceIds.length === 0
    ) {
      validated.push(
        unverifiedFinding(
          field,
          "The supplied quotation could not be located in the referenced evidence."
        )
      );

      continue;
    }

    if (
      field === "affirmation_status" &&
      !hasExplicitAffirmationEvidence(
        quote
      )
    ) {
      validated.push(
        unverifiedFinding(
          field,
          "Explicit LGBTQ+ policy evidence was not established."
        )
      );

      continue;
    }

    /*
       URL ownership, participation links,
       and schedules require additional
       specialized validation.
    */

    let status = item.status;

    if (
      [
        "official_website",
        "platform_affiliation",
        "participation_url",
        "schedule",
        "activity_status",
        "affirmation_status",
      ].includes(field) &&
      status === "supported"
    ) {
      status = "partially_supported";
    }

    validated.push({
      field,
      value,
      status,
      evidenceIds:
        matchingEvidenceIds,
      evidenceQuote: quote,
      explanation:
        explanation ||
        "Evidence located; interpretation requires review.",
    });
  }

  return validated;
}

/* =========================================================
   BUILD VERIFICATION REPORT
   ========================================================= */

export function buildVerificationReport(
  organization: VerificationOrganization,
  rawEvidence: VerificationEvidence[],
  proposedFindings: unknown[]
): VerificationReport {
  const evidence =
    prepareVerificationEvidence(
      organization,
      rawEvidence
    );

  const findings =
    validateVerificationFindings(
      evidence,
      proposedFindings
    );

  for (const field of VERIFICATION_FIELDS) {
    const exists = findings.some(
      (finding) =>
        finding.field === field
    );

    if (!exists) {
      findings.push(
        unverifiedFinding(
          field,
          "No supporting evidence has been established."
        )
      );
    }
  }

  const conflictingFields =
    VERIFICATION_FIELDS.filter(
      (field) => {
        const fieldFindings =
          findings.filter(
            (finding) =>
              finding.field === field
          );

        if (
          fieldFindings.some(
            (finding) =>
              finding.status === "conflicting"
          )
        ) {
          return true;
        }

        if (
          [
            "affirmation_status",
            "activity_status",
            "denomination",
            "official_website",
          ].includes(field)
        ) {
          const values = uniqueStrings(
            fieldFindings
              .filter(
                (finding) =>
                  finding.status === "supported" ||
                  finding.status === "partially_supported"
              )
              .map(
                (finding) =>
                  normalizeDiscoveryText(
                    finding.value
                  )
              )
          );

          return values.length > 1;
        }

        return false;
      }
    );

  const supportedFields =
    VERIFICATION_FIELDS.filter(
      (field) =>
        !conflictingFields.includes(field) &&
        findings.some(
          (finding) =>
            finding.field === field &&
            finding.status === "supported"
        )
    );

  const unresolvedFields =
    VERIFICATION_FIELDS.filter(
      (field) =>
        !supportedFields.includes(field) &&
        !conflictingFields.includes(field)
    );

  const identitySupported =
    supportedFields.includes(
      "organization_identity"
    );

  let recommendation:
    VerificationReport["recommendation"] =
      "needs_more_evidence";

  if (conflictingFields.length > 0) {
    recommendation =
      "needs_manual_review";
  } else if (
    identitySupported &&
    evidence.length >= 2
  ) {
    recommendation =
      "ready_for_review";
  }

  return {
    organizationId: organization.id,
    organizationName: organization.name,
    website: organization.website,
    checkedAt: new Date().toISOString(),

    evidence,
    findings,

    supportedFields,
    unresolvedFields,
    conflictingFields,

    // Never establish an affirmation policy
    // automatically from keyword screening.
    affirmationStatus: "unverified",

    recommendation,

    requiresHumanReview: true,
    canAutoPublish: false,
  };
}
