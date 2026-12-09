
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

// =====================================================
// IDEABULB.AI
// P6.1 - PHYSICAL RESEARCH STORAGE FOUNDATION
// =====================================================

export type PhysicalStorageErrorCode =
  | "DATABASE_UNAVAILABLE"
  | "DATABASE_ERROR"
  | "INVALID_INPUT"
  | "RECORD_NOT_FOUND"
  | "CONFLICT"
  | "PERMISSION_DENIED"
  | "UNKNOWN_ERROR";

export type PhysicalStorageSuccess<T> = {
  success: true;
  data: T;
};

export type PhysicalStorageFailure = {
  success: false;
  error: {
    code: PhysicalStorageErrorCode;
    message: string;
    retryable: boolean;
  };
};

export type PhysicalStorageResult<T> =
  | PhysicalStorageSuccess<T>
  | PhysicalStorageFailure;

// =====================================================
// DATABASE TYPES
// =====================================================

export type PhysicalResearchScope =
  | "full_profile"
  | "identity"
  | "denomination"
  | "affirmation"
  | "locations"
  | "programs"
  | "spiritual_interests"
  | "activity"
  | "scheduled_refresh"
  | "targeted_fields";

export type PhysicalResearchTrigger =
  | "manual"
  | "discovery"
  | "scheduled"
  | "stale_evidence"
  | "administrator_request"
  | "community_report"
  | "retry";

export type PhysicalResearchPriority =
  | "critical"
  | "high"
  | "elevated"
  | "normal"
  | "low"
  | "background";

export type PhysicalResearchQueueStatus =
  | "queued"
  | "processing"
  | "retry_wait"
  | "completed"
  | "failed"
  | "cancelled";

export type PhysicalVerificationStatus =
  | "pending"
  | "researched"
  | "verified"
  | "needs_review";

export type PhysicalActivityStatus =
  | "active"
  | "inactive"
  | "unknown";

export type PhysicalAffirmationStatus =
  | "affirming"
  | "non_affirming"
  | "mixed"
  | "unverified";

export type PhysicalEvidenceReviewStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "needs_more_evidence";

export type PhysicalResearchProvider =
  | "brave"
  | "website"
  | "openai";

// =====================================================
// RESEARCH SETTINGS
// =====================================================

export interface PhysicalResearchSettings {
  id: number;

  processing_enabled: boolean;
  automatic_discovery_enabled: boolean;
  automatic_refresh_enabled: boolean;

  maximum_concurrent_jobs: number;
  maximum_daily_attempts: number;
  maximum_attempts_per_job: number;

  lease_duration_seconds: number;
  retry_base_seconds: number;

  maximum_brave_requests: number;
  maximum_website_requests: number;
  maximum_openai_requests: number;

  maximum_pending_jobs: number;

  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhysicalResearchQueueSummary {
  total_jobs: number;
  queued_jobs: number;
  processing_jobs: number;
  retry_wait_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
  cancelled_jobs: number;
  available_jobs: number;
  expired_leases: number;
  oldest_pending_job: string | null;
}

// =====================================================
// STORAGE RESULT HELPERS
// =====================================================

export function physicalStorageSuccess<T>(
  data: T
): PhysicalStorageSuccess<T> {
  return {
    success: true,
    data,
  };
}

export function physicalStorageFailure(
  code: PhysicalStorageErrorCode,
  message: string,
  retryable = false
): PhysicalStorageFailure {
  return {
    success: false,
    error: {
      code,
      message,
      retryable,
    },
  };
}

// =====================================================
// DATABASE ERROR HANDLING
// =====================================================

interface DatabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export function mapPhysicalStorageError(
  error: unknown,
  operation: string
): PhysicalStorageFailure {
  const databaseError: DatabaseErrorLike =
    typeof error === "object" && error !== null
      ? (error as DatabaseErrorLike)
      : {};

  const code = databaseError.code ?? "";

  // Avoid logging source content, credentials,
  // raw provider responses or personal information.

  console.error("[Physical Research Storage]", {
    operation,
    code: code || "UNKNOWN",
  });

  switch (code) {
    case "23505":
      return physicalStorageFailure(
        "CONFLICT",
        "A conflicting database record already exists."
      );

    case "23503":
      return physicalStorageFailure(
        "INVALID_INPUT",
        "A required related record does not exist."
      );

    case "23502":
    case "23514":
    case "22023":
    case "22P02":
      return physicalStorageFailure(
        "INVALID_INPUT",
        "The supplied information failed database validation."
      );

    case "42501":
      return physicalStorageFailure(
        "PERMISSION_DENIED",
        "The database operation is not permitted."
      );

    case "PGRST116":
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "The requested record could not be retrieved."
      );

    case "40001":
    case "40P01":
    case "55P03":
    case "57014":
      return physicalStorageFailure(
        "DATABASE_ERROR",
        "The database operation could not be completed.",
        true
      );

    case "08000":
    case "08001":
    case "08003":
    case "08006":
    case "57P01":
    case "57P03":
      return physicalStorageFailure(
        "DATABASE_UNAVAILABLE",
        "The research database is temporarily unavailable.",
        true
      );

    default:
      return physicalStorageFailure(
        "UNKNOWN_ERROR",
        "The physical research storage operation failed."
      );
  }
}

// =====================================================
// SERVER-ONLY DATABASE CLIENT
// =====================================================

export function getPhysicalStorageClient() {
  return createAdminClient();
}

// =====================================================
// INPUT VALIDATION
// =====================================================

export function isPhysicalUuid(
  value: unknown
): value is string {
  if (typeof value !== "string") {
    return false;
  }

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export function normalizePhysicalStorageText(
  value: unknown,
  maximumLength = 5000
): string | null {
  if (
    typeof value !== "string" ||
    !Number.isInteger(maximumLength) ||
    maximumLength < 1
  ) {
    return null;
  }

  const normalized = value
    .replace(/\u0000/g, "")
    .trim();

  if (
    !normalized ||
    normalized.length > maximumLength
  ) {
    return null;
  }

  return normalized;
}

export function normalizePhysicalStorageUrl(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 2048) {
    return null;
  }

  try {
    const url = new URL(trimmed);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    if (url.username || url.password) {
      return null;
    }

    url.hash = "";

    const normalized = url.toString();

    if (normalized.length > 2048) {
      return null;
    }

    return normalized;
  } catch {
    return null;
  }
}

export function isPhysicalCoordinate(
  latitude: unknown,
  longitude: unknown
): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function normalizePhysicalState(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const state = value.trim().toUpperCase();

  const supportedStates = new Set([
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

  return supportedStates.has(state)
    ? state
    : null;
}

// =====================================================
// READ RESEARCH SETTINGS
// =====================================================

export async function getPhysicalResearchSettings():
  Promise<
    PhysicalStorageResult<PhysicalResearchSettings>
  > {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_research_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalResearchSettings"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Physical research settings have not been configured."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalResearchSettings
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalResearchSettings"
    );
  }
}

// =====================================================
// READ RESEARCH QUEUE SUMMARY
// =====================================================

export async function getPhysicalResearchQueueSummary():
  Promise<
    PhysicalStorageResult<PhysicalResearchQueueSummary>
  > {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_research_queue_summary")
      .select("*")
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "getPhysicalResearchQueueSummary"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Physical research queue summary is unavailable."
      );
    }

    return physicalStorageSuccess(
      data as PhysicalResearchQueueSummary
    );
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "getPhysicalResearchQueueSummary"
    );
  }
}

// =====================================================
// STORAGE HEALTH CHECK
// =====================================================

export interface PhysicalResearchStorageHealth {
  databaseConnected: boolean;
  settingsAvailable: boolean;
  queueAvailable: boolean;
  processingEnabled: boolean;
  automaticDiscoveryEnabled: boolean;
  automaticRefreshEnabled: boolean;
  checkedAt: string;
}

export async function checkPhysicalResearchStorage():
  Promise<
    PhysicalStorageResult<PhysicalResearchStorageHealth>
  > {
  const [settings, queue] = await Promise.all([
    getPhysicalResearchSettings(),
    getPhysicalResearchQueueSummary(),
  ]);

  if (!settings.success) {
    return settings;
  }

  if (!queue.success) {
    return queue;
  }

  return physicalStorageSuccess({
    databaseConnected: true,
    settingsAvailable: true,
    queueAvailable: true,

    processingEnabled:
      settings.data.processing_enabled,

    automaticDiscoveryEnabled:
      settings.data.automatic_discovery_enabled,

    automaticRefreshEnabled:
      settings.data.automatic_refresh_enabled,

    checkedAt: new Date().toISOString(),
  });
}
