
import "server-only";

import {
  ORGANIZATION_TRADITIONS,
  ORGANIZATION_INTERESTS,
  ORGANIZATION_EXPERIENCES,
  type OrganizationDetailData,
  type AdminOrganizationFinding,
} from "./admin-organizations";

/* =====================================================
   IDEABULB.AI
   ADMINISTRATIVE APPROVED FINDINGS PREVIEW

   Read-only preview of proposed organization changes.

   This module does not:
   - Update database records
   - Publish organizations
   - Modify verification findings
   - Modify digital programs
   - Bypass administrative authorization
   ===================================================== */

/* =====================================================
   01 — TYPES
   ===================================================== */

export type PreviewField =
  | "name"
  | "website"
  | "denomination"
  | "ministry_interests"
  | "online_experiences"
  | "affirmation_status"
  | "activity_status"
  | "verification_status"
  | "is_published";

export type PreviewValue =
  | string
  | string[]
  | boolean;

export type PreviewChangeStatus =
  | "changed"
  | "unchanged"
  | "confirmed"
  | "preserved"
  | "blocked";

export type PreviewRow = {
  field: PreviewField;
  label: string;
  currentValue: PreviewValue;
  proposedValue: PreviewValue;
  status: PreviewChangeStatus;
  findingIds: string[];
  explanation: string;
};

export type DeferredFinding = {
  id: string;
  field: string;
  label: string;
  approvedValue: string;
  explanation: string;
};

export type ApplyFindingsPreview = {
  organizationId: string;
  organizationName: string;
  verificationRunId: string | null;
  expectedUpdatedAt: string;

  eligible: boolean;

  blockers: string[];
  warnings: string[];

  rows: PreviewRow[];

  applicableFindingIds: string[];
  applicableFindingCount: number;

  deferredFindings: DeferredFinding[];

  changedFieldCount: number;
  confirmedFieldCount: number;
  preservedFieldCount: number;

  alreadyApplied: boolean;

  currentVerificationStatus: string;
  proposedVerificationStatus: string;

  currentPublicationStatus: boolean;
  proposedPublicationStatus: boolean;

  requiresSeparatePublicationApproval: true;
  canAutoPublish: false;
  previewOnly: true;
};

export type ApplyFindingsPreviewOptions = {
  canApply: boolean;
  alreadyApplied: boolean;
};

/* =====================================================
   02 — FIELD CONFIGURATION
   ===================================================== */

const APPLICABLE_FIELDS = [
  "organization_identity",
  "official_website",
  "denomination",
  "ministry_interests",
  "online_experiences",
  "affirmation_status",
  "activity_status",
] as const;

const DEFERRED_FIELDS = [
  "participation_url",
  "platform_affiliation",
  "schedule",
] as const;

const FIELD_LABELS: Record<string, string> = {
  organization_identity: "Organization Identity",
  official_website: "Official Website",
  denomination: "Denomination / Tradition",
  ministry_interests: "Ministry Interests",
  online_experiences: "Online Experiences",
  affirmation_status: "Affirmation Status",
  activity_status: "Activity Status",
  participation_url: "Participation URL",
  platform_affiliation: "Platform Affiliation",
  schedule: "Program Schedule",
  verification_status: "Verification Status",
  is_published: "Publication Status",
};

const AFFIRMATION_VALUES = [
  "affirming",
  "non_affirming",
  "mixed",
] as const;

/* =====================================================
   03 — BASIC HELPERS
   ===================================================== */

function normalizeText(
  value: string
): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function normalizeWebsite(
  value: string
): string {
  return value
    .trim()
    .replace(/\/+$/, "");
}

function uniqueStrings(
  values: readonly string[]
): string[] {
  return [...new Set(values)];
}

function isApplicableField(
  field: string
): boolean {
  return APPLICABLE_FIELDS.some(
    (value) => value === field
  );
}

function isDeferredField(
  field: string
): boolean {
  return DEFERRED_FIELDS.some(
    (value) => value === field
  );
}

function getFieldLabel(
  field: string
): string {
  return (
    FIELD_LABELS[field] ??
    field.replace(/_/g, " ")
  );
}

function getApprovedValue(
  finding: AdminOrganizationFinding
): string {
  return typeof finding.approved_value === "string"
    ? finding.approved_value.trim()
    : "";
}

function isApprovedFinding(
  finding: AdminOrganizationFinding
): boolean {
  return finding.review_status === "approved";
}

function hasSupportedEvidence(
  finding: AdminOrganizationFinding
): boolean {
  return (
    (
      finding.evidence_status === "supported" ||
      finding.evidence_status === "partially_supported"
    ) &&
    Array.isArray(finding.evidence_keys) &&
    finding.evidence_keys.length > 0 &&
    finding.evidence_keys.every(
      (key: string) =>
        typeof key === "string" &&
        key.trim().length > 0
    ) &&
    typeof finding.evidence_quote === "string" &&
    finding.evidence_quote.trim().length >= 20 &&
    getApprovedValue(finding).length > 0 &&
    Boolean(finding.reviewed_at)
  );
}

/* =====================================================
   04 — PREVIEW VALUE COMPARISON
   ===================================================== */

function valuesEqual(
  currentValue: PreviewValue,
  proposedValue: PreviewValue
): boolean {
  if (
    Array.isArray(currentValue) &&
    Array.isArray(proposedValue)
  ) {
    const current = uniqueStrings(
      currentValue
    ).sort();

    const proposed = uniqueStrings(
      proposedValue
    ).sort();

    return (
      current.length === proposed.length &&
      current.every(
        (value: string, index: number) =>
          value === proposed[index]
      )
    );
  }

  if (
    Array.isArray(currentValue) ||
    Array.isArray(proposedValue)
  ) {
    return false;
  }

  return currentValue === proposedValue;
}

export function formatPreviewValue(
  value: PreviewValue
): string {
  if (Array.isArray(value)) {
    return value.length > 0
      ? value.join(", ")
      : "None recorded";
  }

  if (typeof value === "boolean") {
    return value
      ? "Published"
      : "Unpublished";
  }

  const labels: Record<string, string> = {
    pending: "Pending Research",
    researched: "Researched",
    verified: "Verified",
    needs_review: "Needs Review",
    affirming: "Affirming",
    non_affirming: "Non-Affirming",
    mixed: "Mixed",
    unverified: "Not Verified",
    active: "Active",
    inactive: "Inactive",
    unknown: "Not Verified",
  };

  return (
    labels[value] ??
    (value.trim() || "Not Recorded")
  );
}

/* =====================================================
   05 — PREVIEW ROW BUILDER
   ===================================================== */

function createPreviewRow(
  field: PreviewField,
  label: string,
  currentValue: PreviewValue,
  proposedValue: PreviewValue,
  findings: AdminOrganizationFinding[],
  explanation: string,
  forcedStatus?: PreviewChangeStatus
): PreviewRow {
  let status: PreviewChangeStatus;

  if (forcedStatus) {
    status = forcedStatus;
  } else {
    status = valuesEqual(
      currentValue,
      proposedValue
    )
      ? "unchanged"
      : "changed";
  }

  return {
    field,
    label,
    currentValue,
    proposedValue,
    status,

    findingIds: uniqueStrings(
      findings.map(
        (finding: AdminOrganizationFinding) =>
          finding.id
      )
    ),

    explanation,
  };
}

/* =====================================================
   06 — FINDING GROUPS
   ===================================================== */

function getFieldFindings(
  findings: AdminOrganizationFinding[],
  field: string
): AdminOrganizationFinding[] {
  return findings.filter(
    (finding: AdminOrganizationFinding) =>
      finding.field_name === field
  );
}

function getUniqueApprovedValues(
  findings: AdminOrganizationFinding[]
): string[] {
  return uniqueStrings(
    findings
      .map(
        (finding: AdminOrganizationFinding) =>
          getApprovedValue(finding)
      )
      .filter(
        (value: string) =>
          value.length > 0
      )
  );
}

/* =====================================================
   07 — IDENTITY CONFIRMATION
   ===================================================== */

function buildIdentityRow(
  organizationName: string,
  findings: AdminOrganizationFinding[],
  blockers: string[]
): PreviewRow {
  const identityFindings = getFieldFindings(
    findings,
    "organization_identity"
  );

  const values = getUniqueApprovedValues(
    identityFindings
  );

  const identityConfirmed =
    values.length > 0 &&
    values.every(
      (value: string) =>
        normalizeText(value) ===
        normalizeText(organizationName)
    );

  if (!identityConfirmed) {
    blockers.push(
      "Approved organization identity does not confirm the current organization name."
    );
  }

  return createPreviewRow(
    "name",
    "Organization Identity",
    organizationName,
    organizationName,
    identityFindings,
    identityConfirmed
      ? "Approved findings confirm the existing organization identity. The name will not be changed."
      : "Organization identity must be confirmed before approved findings can be applied.",
    identityConfirmed
      ? "confirmed"
      : "blocked"
  );
}

/* =====================================================
   08 — WEBSITE CONFIRMATION
   ===================================================== */

function buildWebsiteRow(
  website: string,
  findings: AdminOrganizationFinding[],
  blockers: string[]
): PreviewRow {
  const websiteFindings = getFieldFindings(
    findings,
    "official_website"
  );

  const values = getUniqueApprovedValues(
    websiteFindings
  );

  const websiteConfirmed =
    values.length > 0 &&
    values.every(
      (value: string) =>
        normalizeWebsite(value) ===
        normalizeWebsite(website)
    );

  if (!websiteConfirmed) {
    blockers.push(
      "Approved website findings do not confirm the current official website."
    );
  }

  return createPreviewRow(
    "website",
    "Official Website",
    website,
    website,
    websiteFindings,
    websiteConfirmed
      ? "Approved findings confirm the existing official website."
      : "The official website must be confirmed before applying findings.",
    websiteConfirmed
      ? "confirmed"
      : "blocked"
  );
}

/* =====================================================
   09 — SINGLE VALUE CLASSIFICATIONS
   ===================================================== */

function buildSingleValueRow(
  field:
    | "denomination"
    | "affirmation_status"
    | "activity_status",

  label: string,

  currentValue: string,

  findings: AdminOrganizationFinding[],

  allowedValues: readonly string[],

  blockers: string[]
): PreviewRow {
  const fieldFindings = getFieldFindings(
    findings,
    field
  );

  if (fieldFindings.length === 0) {
    return createPreviewRow(
      field,
      label,
      currentValue,
      currentValue,
      [],
      "No approved finding was available. The existing value will be preserved.",
      "preserved"
    );
  }

  const values = getUniqueApprovedValues(
    fieldFindings
  );

  if (values.length !== 1) {
    blockers.push(
      `${label} contains conflicting approved values.`
    );

    return createPreviewRow(
      field,
      label,
      currentValue,
      currentValue,
      fieldFindings,
      "Conflicting approved values require additional administrative review.",
      "blocked"
    );
  }

  const proposedValue = values[0];

  if (!allowedValues.includes(proposedValue)) {
    blockers.push(
      `${label} contains an unsupported approved value.`
    );

    return createPreviewRow(
      field,
      label,
      currentValue,
      currentValue,
      fieldFindings,
      "The approved value is not permitted for this classification.",
      "blocked"
    );
  }

  return createPreviewRow(
    field,
    label,
    currentValue,
    proposedValue,
    fieldFindings,
    valuesEqual(currentValue, proposedValue)
      ? "Approved findings confirm the existing classification."
      : "The proposed classification is based on approved verification findings."
  );
}

/* =====================================================
   10 — MULTIPLE VALUE CLASSIFICATIONS
   ===================================================== */

function buildArrayValueRow(
  field:
    | "ministry_interests"
    | "online_experiences",

  label: string,

  currentValue: string[],

  findings: AdminOrganizationFinding[],

  allowedValues: readonly string[],

  blockers: string[]
): PreviewRow {
  const fieldFindings = getFieldFindings(
    findings,
    field
  );

  if (fieldFindings.length === 0) {
    return createPreviewRow(
      field,
      label,
      [...currentValue],
      [...currentValue],
      [],
      "No approved findings were available. Existing classifications will be preserved.",
      "preserved"
    );
  }

  const values = getUniqueApprovedValues(
    fieldFindings
  );

  const invalidValues = values.filter(
    (value: string) =>
      !allowedValues.includes(value)
  );

  if (
    values.length === 0 ||
    invalidValues.length > 0
  ) {
    blockers.push(
      `${label} contains unsupported approved classifications.`
    );

    return createPreviewRow(
      field,
      label,
      [...currentValue],
      [...currentValue],
      fieldFindings,
      "Approved classifications must use the supported IdeaBulb category values.",
      "blocked"
    );
  }

  /*
    Preserve the configured category order.

    Approved findings replace the existing
    classification set rather than automatically
    merging unverified legacy classifications.
  */

  const proposedValue = allowedValues.filter(
    (value: string) =>
      values.includes(value)
  );

  return createPreviewRow(
    field,
    label,
    [...currentValue],
    proposedValue,
    fieldFindings,
    valuesEqual(currentValue, proposedValue)
      ? "Approved findings confirm the existing classifications."
      : "The existing classifications will be replaced with the approved classifications."
  );
}

/* =====================================================
   11 — DEFERRED PROGRAM FINDINGS
   ===================================================== */

function buildDeferredFindings(
  findings: AdminOrganizationFinding[]
): DeferredFinding[] {
  return findings
    .filter(
      (finding: AdminOrganizationFinding) =>
        isDeferredField(finding.field_name)
    )
    .map(
      (finding: AdminOrganizationFinding) => ({
        id: finding.id,

        field: finding.field_name,

        label: getFieldLabel(
          finding.field_name
        ),

        approvedValue: getApprovedValue(
          finding
        ),

        explanation:
          "This finding belongs to individual digital program management and will not modify the organization profile.",
      })
    );
}

/* =====================================================
   12 — BUILD COMPLETE PREVIEW
   ===================================================== */

export function buildApplyFindingsPreview(
  data: OrganizationDetailData,

  options: ApplyFindingsPreviewOptions
): ApplyFindingsPreview {
  const organization = data.organization;

  const latestVerification =
    data.latestVerification;

  const readiness =
    data.publicationReadiness;

  const blockers: string[] = [];

  const warnings: string[] = [];

  const rows: PreviewRow[] = [];

  /* ===================================================
     ADMINISTRATIVE PERMISSIONS
     =================================================== */

  if (!options.canApply) {
    blockers.push(
      "You do not have permission to apply approved findings."
    );
  }

  if (options.alreadyApplied) {
    blockers.push(
      "Approved findings from this verification run have already been applied."
    );
  }

  /* ===================================================
     ORGANIZATION SAFEGUARDS
     =================================================== */

  if (organization.is_published) {
    blockers.push(
      "The organization must be unpublished before approved findings can be applied."
    );
  }

  if (
    organization.activity_status === "inactive"
  ) {
    blockers.push(
      "Inactive organizations are not eligible for this operation."
    );
  }

  if (
    readiness.activeResearchInProgress
  ) {
    blockers.push(
      "An active research operation is currently in progress."
    );
  }

  /* ===================================================
     VERIFICATION RUN REQUIREMENTS
     =================================================== */

  if (!latestVerification) {
    blockers.push(
      "No verification run is available."
    );
  } else {
    if (
      latestVerification.organization_id !==
      organization.id
    ) {
      blockers.push(
        "The verification run does not belong to this organization."
      );
    }

    if (
      latestVerification.review_status !==
      "approved"
    ) {
      blockers.push(
        "The latest verification run has not received final administrative approval."
      );
    }

    if (
      latestVerification.processing_status !==
        "completed" &&
      latestVerification.processing_status !==
        "partial"
    ) {
      blockers.push(
        "The latest verification run does not have an eligible processing status."
      );
    }

    if (!latestVerification.analysis_available) {
      blockers.push(
        "AI evidence analysis was unavailable for the latest verification run."
      );
    }

    if (
      normalizeWebsite(
        latestVerification.website
      ) !==
      normalizeWebsite(
        organization.website
      )
    ) {
      blockers.push(
        "The researched website does not match the current organization website."
      );
    }

    if (
      latestVerification.requires_human_review !==
        true ||
      latestVerification.can_auto_publish !==
        false
    ) {
      blockers.push(
        "Required human-review safeguards are not intact."
      );
    }
  }

  /* ===================================================
     REVIEW COMPLETENESS
     =================================================== */

  const latestFindings: AdminOrganizationFinding[] =
    data.latestFindings;

  if (latestFindings.length === 0) {
    blockers.push(
      "No verification findings are available."
    );
  }

  if (
    latestFindings.some(
      (finding: AdminOrganizationFinding) =>
        finding.review_status === "pending"
    )
  ) {
    blockers.push(
      "Some verification findings have not been reviewed."
    );
  }

  if (
    latestFindings.some(
      (finding: AdminOrganizationFinding) =>
        finding.review_status ===
        "needs_more_evidence"
    )
  ) {
    blockers.push(
      "Some verification findings require additional evidence."
    );
  }

  if (
    latestFindings.some(
      (finding: AdminOrganizationFinding) =>
        finding.review_status !== "approved" &&
        finding.review_status !== "rejected"
    )
  ) {
    blockers.push(
      "Every verification finding must have a completed review decision."
    );
  }

  /* ===================================================
     APPROVED FINDING VALIDATION
     =================================================== */

  const approvedFindings =
    latestFindings.filter(
      isApprovedFinding
    );

  if (approvedFindings.length === 0) {
    blockers.push(
      "No approved verification findings are available."
    );
  }

  if (latestFindings.length > 50) {
    blockers.push(
      "The verification run exceeds the supported findings limit."
    );
  }

  const validApprovedFindings:
    AdminOrganizationFinding[] = [];

  for (const finding of approvedFindings) {
    if (
      !latestVerification ||
      finding.verification_run_id !==
        latestVerification.id
    ) {
      blockers.push(
        "An approved finding belongs to a different verification run."
      );

      continue;
    }

    if (!hasSupportedEvidence(finding)) {
      blockers.push(
        `Approved finding for ${getFieldLabel(
          finding.field_name
        )} is missing required evidence or review information.`
      );

      continue;
    }

    if (
      !isApplicableField(finding.field_name) &&
      !isDeferredField(finding.field_name)
    ) {
      blockers.push(
        "An approved finding contains an unsupported field."
      );

      continue;
    }

    validApprovedFindings.push(finding);
  }

  const applicableFindings =
    validApprovedFindings.filter(
      (finding: AdminOrganizationFinding) =>
        isApplicableField(
          finding.field_name
        )
    );

  const applicableFindingIds =
    uniqueStrings(
      applicableFindings.map(
        (finding: AdminOrganizationFinding) =>
          finding.id
      )
    );

  if (applicableFindingIds.length === 0) {
    blockers.push(
      "No eligible organization-level findings are available to apply."
    );
  }

  /* ===================================================
     PUBLICATION READINESS CROSS-CHECKS
     =================================================== */

  if (!readiness.latestVerificationApproved) {
    blockers.push(
      "The latest verification approval requirement has not been satisfied."
    );
  }

  if (!readiness.identityApproved) {
    blockers.push(
      "Organization identity has not received approval."
    );
  }

  if (!readiness.websiteApproved) {
    blockers.push(
      "The official website has not received approval."
    );
  }

  if (!readiness.allFindingsReviewed) {
    blockers.push(
      "The verification review is incomplete."
    );
  }

  if (
    !readiness.noOutstandingEvidenceRequests
  ) {
    blockers.push(
      "Outstanding evidence requests must be resolved."
    );
  }

  if (
    !readiness.noConflictingApprovedValues
  ) {
    blockers.push(
      "Conflicting approved findings must be resolved."
    );
  }

  if (
    !readiness.noApprovedInactiveFinding
  ) {
    blockers.push(
      "An approved finding indicates that the organization is inactive."
    );
  }

  if (
    !readiness.humanReviewSafeguardsIntact
  ) {
    blockers.push(
      "Human-review safeguards are not satisfied."
    );
  }

  /* ===================================================
     ORGANIZATION IDENTITY PREVIEW
     =================================================== */

  rows.push(
    buildIdentityRow(
      organization.name,
      applicableFindings,
      blockers
    )
  );

  rows.push(
    buildWebsiteRow(
      organization.website,
      applicableFindings,
      blockers
    )
  );

  /* ===================================================
     DENOMINATION PREVIEW
     =================================================== */

  const allowedTraditions =
    ORGANIZATION_TRADITIONS.filter(
      (value: string) =>
        value !== "Not Verified" &&
        value !== "All Traditions"
    );

  rows.push(
    buildSingleValueRow(
      "denomination",
      "Denomination / Tradition",
      organization.denomination,
      applicableFindings,
      allowedTraditions,
      blockers
    )
  );

  /* ===================================================
     MINISTRY INTERESTS PREVIEW
     =================================================== */

  rows.push(
    buildArrayValueRow(
      "ministry_interests",
      "Ministry Interests",
      organization.ministry_interests,
      applicableFindings,
      ORGANIZATION_INTERESTS,
      blockers
    )
  );

  /* ===================================================
     ONLINE EXPERIENCES PREVIEW
     =================================================== */

  rows.push(
    buildArrayValueRow(
      "online_experiences",
      "Online Experiences",
      organization.online_experiences,
      applicableFindings,
      ORGANIZATION_EXPERIENCES,
      blockers
    )
  );

  /* ===================================================
     AFFIRMATION PREVIEW
     =================================================== */

  const affirmationRow =
    buildSingleValueRow(
      "affirmation_status",
      "Affirmation Status",
      organization.affirmation_status,
      applicableFindings,
      AFFIRMATION_VALUES,
      blockers
    );

  rows.push(affirmationRow);

  if (
    affirmationRow.status === "changed"
  ) {
    warnings.push(
      "Affirmation details are not automatically rewritten. Existing descriptive information may require separate administrative review."
    );
  }

  /* ===================================================
     ACTIVITY PREVIEW
     =================================================== */

  rows.push(
    buildSingleValueRow(
      "activity_status",
      "Activity Status",
      organization.activity_status,
      applicableFindings,
      ["active"],
      blockers
    )
  );

  /* ===================================================
     DEFERRED PROGRAM FINDINGS
     =================================================== */

  const deferredFindings =
    buildDeferredFindings(
      validApprovedFindings
    );

  if (deferredFindings.length > 0) {
    warnings.push(
      `${deferredFindings.length} approved program-level finding(s) will be deferred to individual program management.`
    );
  }

  /* ===================================================
     VERIFICATION STATUS PREVIEW
     =================================================== */

  const eligible =
    blockers.length === 0;

  const proposedVerificationStatus =
    eligible
      ? "verified"
      : organization.verification_status;

  rows.push(
    createPreviewRow(
      "verification_status",
      "Verification Status",
      organization.verification_status,
      proposedVerificationStatus,
      [],
      eligible
        ? "Successful application will mark the organization profile as verified."
        : "Verification status cannot change until all application requirements are satisfied.",
      eligible
        ? undefined
        : "blocked"
    )
  );

  /* ===================================================
     PUBLICATION PROTECTION
     =================================================== */

  rows.push(
    createPreviewRow(
      "is_published",
      "Publication Status",
      organization.is_published,
      organization.is_published,
      [],
      "Applying approved findings does not publish or unpublish the organization. Publication requires a separate administrative decision.",
      "preserved"
    )
  );

  warnings.push(
    "This preview does not modify any database records."
  );

  warnings.push(
    "Individual digital programs will not be modified."
  );

  warnings.push(
    "Publication requires separate administrative approval."
  );

  warnings.push(
    "All eligibility requirements must be checked again by the protected server-side operation."
  );

  /* ===================================================
     FINAL PREVIEW
     =================================================== */

  return {
    organizationId: organization.id,

    organizationName: organization.name,

    verificationRunId:
      latestVerification?.id ?? null,

    expectedUpdatedAt:
      organization.updated_at,

    eligible,

    blockers: uniqueStrings(blockers),

    warnings: uniqueStrings(warnings),

    rows,

    applicableFindingIds,

    applicableFindingCount:
      applicableFindingIds.length,

    deferredFindings,

    changedFieldCount:
      rows.filter(
        (row: PreviewRow) =>
          row.status === "changed"
      ).length,

    confirmedFieldCount:
      rows.filter(
        (row: PreviewRow) =>
          row.status === "confirmed"
      ).length,

    preservedFieldCount:
      rows.filter(
        (row: PreviewRow) =>
          row.status === "preserved"
      ).length,

    alreadyApplied:
      options.alreadyApplied,

    currentVerificationStatus:
      organization.verification_status,

    proposedVerificationStatus,

    currentPublicationStatus:
      organization.is_published,

    proposedPublicationStatus:
      organization.is_published,

    requiresSeparatePublicationApproval:
      true,

    canAutoPublish:
      false,

    previewOnly:
      true,
  };
}
