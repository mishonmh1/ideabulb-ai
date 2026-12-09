
import "server-only";

import {
  createAdminClient,
} from "@/lib/supabase/admin";

import {
  verifyDigitalOrganization,
  type AIVerificationResult,
} from "@/lib/digital-verification-ai";

import {
  prepareVerificationEvidence,
  buildVerificationReport,
  type VerificationOrganization,
} from "@/lib/digital-verification";

/* =========================================================
   IDEABULB VERIFICATION STORAGE ENGINE

   Preserve research.
   Protect organizational information.
   Require human approval.
   ========================================================= */

const MAX_EVIDENCE_PAGES = 12;
const MAX_FINDINGS = 50;

export type VerificationStorageReport = {
  success: boolean;
  organizationId: string;
  organizationName: string;
  verificationRunId: string | null;
  processingStatus: string;
  reviewStatus: "pending" | null;
  evidenceSaved: number;
  findingsSaved: number;
  durationSeconds: number;
  warnings: string[];
  error: string | null;
  requiresHumanReview: true;
  canAutoPublish: false;
};

/* =========================================================
   ORGANIZATION ID VALIDATION
   ========================================================= */

function isValidUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    .test(value);
}

/* =========================================================
   LOAD ORGANIZATION FROM SUPABASE

   Use stored organization information.
   Do not accept arbitrary website URLs.
   ========================================================= */

export async function loadVerificationOrganization(
  organizationId: string
): Promise<VerificationOrganization> {
  if (!isValidUUID(organizationId)) {
    throw new Error(
      "Invalid organization ID."
    );
  }

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("digital_organizations")
    .select(`
      id,
      name,
      website,
      domain,
      description,
      denomination,
      ministry_interests,
      online_experiences
    `)
    .eq("id", organizationId)
    .single();

  if (error || !data) {
    throw new Error(
      "Organization could not be loaded."
    );
  }

  return {
    id: data.id,

    name: data.name,

    website: data.website,

    domain: data.domain || null,

    description:
      data.description || null,

    denomination:
      data.denomination || "Not Verified",

    ministry_interests:
      Array.isArray(data.ministry_interests)
        ? data.ministry_interests
        : [],

    online_experiences:
      Array.isArray(data.online_experiences)
        ? data.online_experiences
        : [],
  };
}

/* =========================================================
   INITIALIZE STORAGE REPORT
   ========================================================= */

function createStorageReport(
  organization: VerificationOrganization,
  result: AIVerificationResult
): VerificationStorageReport {
  return {
    success: false,

    organizationId:
      organization.id,

    organizationName:
      organization.name,

    verificationRunId: null,

    processingStatus:
      result.status,

    reviewStatus: null,

    evidenceSaved: 0,

    findingsSaved: 0,

    durationSeconds:
      result.durationSeconds,

    warnings:
      [...result.warnings],

    error: null,

    requiresHumanReview: true,

    canAutoPublish: false,
  };
}

/* =========================================================
   SAVE VERIFICATION RESULTS

   All records are saved through one
   atomic Supabase database function.
   ========================================================= */

export async function storeDigitalVerification(
  organization: VerificationOrganization,
  result: AIVerificationResult
): Promise<VerificationStorageReport> {
  const report =
    createStorageReport(
      organization,
      result
    );

  try {
    /* -------------------------------------------------
       STEP 1: Validate organization identity.
       ------------------------------------------------- */

    if (!isValidUUID(organization.id)) {
      throw new Error(
        "Invalid organization ID."
      );
    }

    if (
      result.organizationId !== organization.id ||
      result.verification.organizationId !== organization.id
    ) {
      throw new Error(
        "Verification organization mismatch."
      );
    }

    if (
      result.verification.website !==
      organization.website
    ) {
      throw new Error(
        "Verification website mismatch."
      );
    }

    if (
      result.canAutoPublish !== false ||
      result.requiresHumanReview !== true ||
      result.verification.canAutoPublish !== false ||
      result.verification.requiresHumanReview !== true
    ) {
      throw new Error(
        "Verification safety requirements failed."
      );
    }

    if (
      !Number.isFinite(result.durationSeconds) ||
      result.durationSeconds < 0
    ) {
      throw new Error(
        "Invalid verification duration."
      );
    }

    /* -------------------------------------------------
       STEP 2: Revalidate website evidence.
       ------------------------------------------------- */

    const evidence =
      prepareVerificationEvidence(
        organization,
        result.verification.evidence
      );

    if (
      evidence.length >
      MAX_EVIDENCE_PAGES
    ) {
      throw new Error(
        "Verification evidence limit exceeded."
      );
    }

    /* -------------------------------------------------
       STEP 3: Revalidate findings.

       Do not trust previously generated
       classifications without checking.
       ------------------------------------------------- */

    const verification =
      buildVerificationReport(
        organization,
        evidence,
        result.analysisAvailable
          ? result.verification.findings
          : []
      );

    const findings =
      verification.findings;

    if (
      findings.length === 0 ||
      findings.length > MAX_FINDINGS
    ) {
      throw new Error(
        "Invalid verification findings count."
      );
    }

    /* -------------------------------------------------
       STEP 4: Validate evidence references.
       ------------------------------------------------- */

    const evidenceKeys = new Set(
      evidence.map(
        (item) => item.id
      )
    );

    for (const finding of findings) {
      for (const evidenceId of finding.evidenceIds) {
        if (!evidenceKeys.has(evidenceId)) {
          throw new Error(
            "Finding references missing evidence."
          );
        }
      }

      if (
        finding.status !== "unverified" &&
        finding.evidenceIds.length === 0
      ) {
        throw new Error(
          "Supported finding has no evidence."
        );
      }
    }

    /* -------------------------------------------------
       STEP 5: Determine processing status.

       Completed does not mean approved.
       ------------------------------------------------- */

    let processingStatus = result.status;

    if (evidence.length === 0) {
      processingStatus = "unavailable";

    } else if (
      !result.analysisAvailable ||
      verification.supportedFields.length === 0
    ) {
      processingStatus = "partial";
    }

    report.processingStatus =
      processingStatus;

    /* -------------------------------------------------
       STEP 6: Prepare verification run payload.
       ------------------------------------------------- */

    const completedAt =
      new Date(
        verification.checkedAt
      ).getTime();

    const startedAt = new Date(
      completedAt -
      result.durationSeconds * 1000
    ).toISOString();

    const runPayload = {
      organization_id:
        organization.id,

      website:
        organization.website,

      model:
        result.model,

      processing_status:
        processingStatus,

      recommendation:
        verification.recommendation,

      analysis_available:
        result.analysisAvailable,

      duration_seconds:
        Number(
          result.durationSeconds.toFixed(3)
        ),

      supported_fields:
        verification.supportedFields,

      unresolved_fields:
        verification.unresolvedFields,

      conflicting_fields:
        verification.conflictingFields,

      warnings:
        report.warnings,

      platform_links:
        result.websiteResearch.platformLinks
          .slice(0, 20)
          .map((platform) => ({
            name: platform.name,
            url: platform.url,
            evidenceUrl:
              platform.evidenceUrl,
            verificationStatus:
              "unverified",
          })),

      research_failures:
        result.websiteResearch.failures
          .slice(0, 20),

      started_at:
        startedAt,
    };

    /* -------------------------------------------------
       STEP 7: Prepare evidence payload.
       ------------------------------------------------- */

    const evidencePayload =
      evidence.map((item) => ({
        evidence_key:
          item.id,

        source_url:
          item.url,

        source_title:
          item.title,

        extracted_content:
          item.content,

        retrieved_at:
          item.retrievedAt,
      }));

    /* -------------------------------------------------
       STEP 8: Prepare findings payload.

       No approval fields are supplied.
       All findings remain pending review.
       ------------------------------------------------- */

    const findingsPayload =
      findings.map((finding) => ({
        field_name:
          finding.field,

        proposed_value:
          finding.value,

        evidence_status:
          finding.status,

        evidence_keys:
          finding.evidenceIds,

        evidence_quote:
          finding.evidenceQuote || null,

        explanation:
          finding.explanation,
      }));

    /* -------------------------------------------------
       STEP 9: Save everything atomically.
       ------------------------------------------------- */

    const admin =
      createAdminClient();

    const {
      data: verificationRunId,
      error,
    } = await admin.rpc(
      "save_digital_verification",
      {
        p_run:
          runPayload,

        p_evidence:
          evidencePayload,

        p_findings:
          findingsPayload,
      }
    );

    if (error) {
      console.error(
        "IdeaBulb Verification Storage:",
        {
          organizationId:
            organization.id,

          code:
            error.code,
        }
      );

      throw new Error(
        "Atomic verification storage failed."
      );
    }

    if (
      typeof verificationRunId !== "string" ||
      !isValidUUID(verificationRunId)
    ) {
      throw new Error(
        "Database returned an invalid verification run ID."
      );
    }

    /* -------------------------------------------------
       STEP 10: Confirm storage response.
       ------------------------------------------------- */

    report.success = true;

    report.verificationRunId =
      verificationRunId;

    report.reviewStatus =
      "pending";

    report.evidenceSaved =
      evidencePayload.length;

    report.findingsSaved =
      findingsPayload.length;

    console.info(
      "IdeaBulb Verification Storage",
      {
        organization:
          organization.name,

        verificationRunId,

        evidenceSaved:
          report.evidenceSaved,

        findingsSaved:
          report.findingsSaved,

        reviewStatus:
          report.reviewStatus,

        canAutoPublish:
          false,
      }
    );

    return report;

  } catch (error) {
    report.error =
      error instanceof Error
        ? error.message
        : "Unexpected verification storage failure.";

    console.warn(
      "IdeaBulb Verification Storage Failed",
      {
        organizationId:
          organization.id,

        error:
          report.error,
      }
    );

    return report;
  }
}

/* =========================================================
   COMPLETE VERIFICATION WORKFLOW

   1. Load existing organization.
   2. Retrieve website evidence.
   3. Analyze evidence using OpenAI.
   4. Validate proposed findings.
   5. Save pending verification records.

   This function must only be called by
   an authorized server-side workflow.
   ========================================================= */

export async function verifyAndStoreDigitalOrganization(
  organizationId: string
): Promise<VerificationStorageReport> {
  const organization =
    await loadVerificationOrganization(
      organizationId
    );

  const result =
    await verifyDigitalOrganization(
      organization
    );

  return storeDigitalVerification(
    organization,
    result
  );
}
