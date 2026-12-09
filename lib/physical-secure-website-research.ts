
import "server-only";

import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { createHash } from "node:crypto";

import * as cheerio from "cheerio";
import * as ipaddr from "ipaddr.js";

import {
  getPhysicalStorageClient,
  physicalStorageSuccess,
  physicalStorageFailure,
  mapPhysicalStorageError,
  isPhysicalUuid,
  type PhysicalStorageResult,
} from "@/lib/physical-research-storage";

import {
  validatePhysicalPipelineAssignment,
  type PhysicalPipelineInput,
} from "@/lib/physical-research-pipeline";

import {
  authorizePhysicalWebsiteRequest,
  type PhysicalResearchDocument,
} from "@/lib/physical-research-providers";

// =====================================================
// IDEABULB.AI
// P6.6.3C - SECURE WEBSITE RESEARCH
//
// Restricted network access.
// DNS validation and IP pinning.
// Research budget enforcement.
// Source ownership and permission validation.
//
// No automatic approval or publication.
// =====================================================

const WEBSITE_LIMITS = {
  timeoutMs: 12000,
  dnsTimeoutMs: 4000,
  maximumRedirects: 3,
  maximumResponseBytes: 1500000,
  maximumDocumentCharacters: 12000,
  minimumDocumentCharacters: 20,
  maximumUrlLength: 2048,
} as const;

// =====================================================
// TYPES
// =====================================================

export interface SecurePhysicalWebsiteInput {
  assignment: PhysicalPipelineInput;
  sourceId: string;
}

export interface SecurePhysicalWebsiteResult {
  document: PhysicalResearchDocument;

  requestedUrl: string;
  finalUrl: string;

  httpStatus: number;
  contentType: string;
  contentLength: number;
  contentFingerprint: string;

  retrievedAt: string;
  durationMs: number;
  redirectCount: number;

  requiresHumanReview: true;
  canAutoPublish: false;
}

interface ResolvedWebsiteAddress {
  address: string;
  family: 4 | 6;
}

interface WebsiteResponse {
  status: number;
  contentType: string;
  location: string | null;
  body: Buffer;
}

// =====================================================
// SAFE WEBSITE URL VALIDATION
//
// HTTPS only.
// No embedded credentials.
// No nonstandard ports.
// No direct IP destinations.
// =====================================================

function validateWebsiteUrl(
  value: unknown
): URL | null {
  if (
    typeof value !== "string" ||
    value.length > WEBSITE_LIMITS.maximumUrlLength
  ) {
    return null;
  }

  try {
    const url = new URL(value);

    const hostname = url.hostname
      .toLowerCase()
      .replace(/\.$/, "");

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443") ||
      !hostname.includes(".") ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".test") ||
      hostname.endsWith(".invalid") ||
      hostname.endsWith(".onion") ||
      hostname.endsWith(".home.arpa") ||
      ipaddr.isValid(
        hostname.replace(/^\[|\]$/g, "")
      )
    ) {
      return null;
    }

    url.hash = "";

    return url;
  } catch {
    return null;
  }
}

// =====================================================
// PUBLIC IP ADDRESS VALIDATION
//
// Reject private, loopback, link-local,
// multicast, reserved and mapped addresses.
// =====================================================

function isPublicWebsiteAddress(
  value: string
): boolean {
  try {
    const address = ipaddr.parse(value);

    if (address.range() !== "unicast") {
      return false;
    }

    if (address.kind() === "ipv6") {
      const ipv6 = address as ipaddr.IPv6;

      if (ipv6.isIPv4MappedAddress()) {
        return false;
      }

      // Restrict IPv6 to global unicast space.
      if (
        !ipv6.match(
          ipaddr.parse("2000::") as ipaddr.IPv6,
          3
        )
      ) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

// =====================================================
// DNS LOOKUP WITH TIMEOUT
// =====================================================

async function resolveWebsiteAddress(
  hostname: string
): Promise<ResolvedWebsiteAddress> {
  let timeout:
    | ReturnType<typeof setTimeout>
    | undefined;

  try {
    const addresses = await Promise.race([
      lookup(hostname, {
        all: true,
        verbatim: true,
      }),

      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(
            new Error("Website DNS lookup timed out.")
          ),
          WEBSITE_LIMITS.dnsTimeoutMs
        );
      }),
    ]);

    if (
      addresses.length === 0 ||
      addresses.some(
        (entry) =>
          !isPublicWebsiteAddress(entry.address)
      )
    ) {
      throw new Error(
        "Website resolves to a restricted network destination."
      );
    }

    const selected =
      addresses.find(
        (entry) => entry.family === 4
      ) ?? addresses[0];

    if (
      selected.family !== 4 &&
      selected.family !== 6
    ) {
      throw new Error(
        "Unsupported website address family."
      );
    }

    return {
      address: selected.address,
      family: selected.family,
    };
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

// =====================================================
// WEBSITE REQUEST
//
// Connect directly to the validated IP.
// Preserve original hostname for TLS validation.
//
// Prevent DNS rebinding between validation
// and the actual network connection.
//
// Redirects are handled separately.
// =====================================================

async function requestPinnedWebsite(
  url: URL,
  resolved: ResolvedWebsiteAddress
): Promise<WebsiteResponse> {
  return new Promise((resolve, reject) => {
    let settled = false;

    const finish = (
      error: Error | null,
      result?: WebsiteResponse
    ) => {
      if (settled) return;

      settled = true;
      clearTimeout(deadline);

      if (error) {
        reject(error);
      } else if (result) {
        resolve(result);
      } else {
        reject(
          new Error("Website response unavailable.")
        );
      }
    };

    const request = httpsRequest(
      {
        protocol: "https:",

        hostname: resolved.address,

        family: resolved.family,

        port: 443,

        method: "GET",

        path: url.pathname + url.search,

        servername: url.hostname,

        rejectUnauthorized: true,

        agent: false,

        headers: {
          Host: url.host,

          Accept:
            "text/html,application/xhtml+xml,text/plain",

          "Accept-Encoding": "identity",

          "User-Agent":
            "IdeaBulbResearch/1.0",

          Connection: "close",
        },
      },

      (response) => {
        const status =
          response.statusCode ?? 0;

        const contentType = String(
          response.headers["content-type"] ?? ""
        ).toLowerCase();

        const location =
          typeof response.headers.location === "string"
            ? response.headers.location
            : null;

        // Never automatically follow redirects.

        if (
          [301, 302, 303, 307, 308].includes(status)
        ) {
          finish(null, {
            status,
            contentType,
            location,
            body: Buffer.alloc(0),
          });

          response.destroy();
          return;
        }

        if (status < 200 || status >= 300) {
          finish(
            new Error(
              `Website returned HTTP ${status}.`
            )
          );

          response.destroy();
          return;
        }

        const supportedType =
          contentType.startsWith("text/html") ||
          contentType.startsWith(
            "application/xhtml+xml"
          ) ||
          contentType.startsWith("text/plain");

        if (!supportedType) {
          finish(
            new Error(
              "Unsupported website content type."
            )
          );

          response.destroy();
          return;
        }

        const encoding = String(
          response.headers["content-encoding"] ??
          "identity"
        ).toLowerCase();

        if (encoding !== "identity") {
          finish(
            new Error(
              "Unsupported website content encoding."
            )
          );

          response.destroy();
          return;
        }

        const declaredLength = Number(
          response.headers["content-length"] ?? 0
        );

        if (
          declaredLength >
          WEBSITE_LIMITS.maximumResponseBytes
        ) {
          finish(
            new Error(
              "Website response exceeds size limit."
            )
          );

          response.destroy();
          return;
        }

        const chunks: Buffer[] = [];

        let receivedBytes = 0;

        response.on("data", (chunk: Buffer) => {
          if (settled) return;

          const buffer = Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(chunk);

          receivedBytes += buffer.length;

          if (
            receivedBytes >
            WEBSITE_LIMITS.maximumResponseBytes
          ) {
            finish(
              new Error(
                "Website response exceeds size limit."
              )
            );

            response.destroy();
            request.destroy();
            return;
          }

          chunks.push(buffer);
        });

        response.on("end", () => {
          if (!response.complete) {
            finish(
              new Error(
                "Website response was incomplete."
              )
            );
            return;
          }

          finish(null, {
            status,
            contentType,
            location: null,
            body: Buffer.concat(chunks),
          });
        });

        response.on("aborted", () => {
          finish(
            new Error(
              "Website response was interrupted."
            )
          );
        });

        response.on("error", (error) => {
          finish(error);
        });
      }
    );

    const deadline = setTimeout(() => {
      finish(
        new Error("Website request timed out.")
      );

      request.destroy();
    }, WEBSITE_LIMITS.timeoutMs);

    request.on("error", (error) => {
      finish(error);
    });

    request.end();
  });
}

// =====================================================
// EXTRACT READABLE WEBSITE CONTENT
//
// Remove scripts, styling and form elements.
//
// Website content remains untrusted data.
// =====================================================

function extractWebsiteDocument(
  response: WebsiteResponse,
  finalUrl: URL
): {
  title: string;
  content: string;
} | null {
  const raw = response.body.toString("utf8");

  let title = finalUrl.hostname;
  let content = "";

  if (
    response.contentType.startsWith("text/plain")
  ) {
    content = raw;
  } else {
    const $ = cheerio.load(raw);

    title =
      $("title").first().text().trim() ||
      $("h1").first().text().trim() ||
      finalUrl.hostname;

    $(
      [
        "script",
        "style",
        "noscript",
        "iframe",
        "svg",
        "canvas",
        "form",
        "input",
        "button",
        "template",
        "object",
        "embed",
        "[hidden]",
        '[aria-hidden="true"]',
      ].join(",")
    ).remove();

    $("br").replaceWith("\n");

    $(
      "p,div,section,article,li,h1,h2,h3,h4,h5,h6"
    ).each((_, element) => {
      $(element).append("\n");
    });

    content = $("body").text();
  }

  content = content
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(
      0,
      WEBSITE_LIMITS.maximumDocumentCharacters
    );

  if (
    content.length <
    WEBSITE_LIMITS.minimumDocumentCharacters
  ) {
    return null;
  }

  return {
    title: title
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 500),

    content,
  };
}

// =====================================================
// VERIFY SOURCE ELIGIBILITY
//
// Public accessibility does not automatically
// establish content storage or analysis permission.
// =====================================================

async function loadAuthorizedWebsiteSource(
  congregationId: string,
  sourceId: string
) {
  try {
    const supabase = getPhysicalStorageClient();

    const { data, error } = await supabase
      .from("physical_sources")
      .select(`
        id,
        congregation_id,
        source_url,
        canonical_url,
        source_type,
        authority_status,
        relationship_status,
        availability_status,
        storage_permission,
        review_status,
        is_active
      `)
      .eq("id", sourceId)
      .eq("congregation_id", congregationId)
      .maybeSingle();

    if (error) {
      return mapPhysicalStorageError(
        error,
        "loadAuthorizedWebsiteSource"
      );
    }

    if (!data) {
      return physicalStorageFailure(
        "RECORD_NOT_FOUND",
        "Website research source does not exist."
      );
    }

    if (
      data.is_active !== true ||
      data.review_status !== "approved" ||
      data.relationship_status !== "confirmed" ||
      ![
        "official_congregation",
        "official_denomination",
      ].includes(data.authority_status) ||
      [
        "google_places",
        "search_result",
      ].includes(data.source_type) ||
      [
        "removed",
        "restricted",
        "unavailable",
      ].includes(data.availability_status) ||
      data.storage_permission !== "authorized_content"
    ) {
      return physicalStorageFailure(
        "PERMISSION_DENIED",
        "Website source is not authorized for content research."
      );
    }

    const url = validateWebsiteUrl(
      data.canonical_url ?? data.source_url
    );

    if (!url) {
      return physicalStorageFailure(
        "INVALID_INPUT",
        "Website source does not have an eligible HTTPS URL."
      );
    }

    return physicalStorageSuccess({
      sourceId: data.id as string,
      url,
    });
  } catch (error) {
    return mapPhysicalStorageError(
      error,
      "loadAuthorizedWebsiteSource"
    );
  }
}

// =====================================================
// SECURE WEBSITE RESEARCH
//
// Every network request, including redirects,
// requires a separate database budget reservation.
//
// Does not persist raw website content.
// Does not modify source approval or publication.
// =====================================================

export async function researchSecurePhysicalWebsite(
  input: SecurePhysicalWebsiteInput
): Promise<
  PhysicalStorageResult<
    SecurePhysicalWebsiteResult
  >
> {
  if (
    !input ||
    !input.assignment ||
    !isPhysicalUuid(input.sourceId)
  ) {
    return physicalStorageFailure(
      "INVALID_INPUT",
      "Invalid website research assignment."
    );
  }

  const startedAt = Date.now();

  try {
    const assignment =
      await validatePhysicalPipelineAssignment(
        input.assignment
      );

    if (!assignment.success) {
      return assignment;
    }

    const congregationId =
      assignment.data.queue.congregation_id;

    const source =
      await loadAuthorizedWebsiteSource(
        congregationId,
        input.sourceId
      );

    if (!source.success) return source;

    const requestedUrl =
      source.data.url.toString();

    const authorizedOrigin =
      source.data.url.origin;

    let currentUrl = source.data.url;

    const visited = new Set<string>();

    for (
      let redirectCount = 0;
      redirectCount <= WEBSITE_LIMITS.maximumRedirects;
      redirectCount++
    ) {
      const currentAddress =
        currentUrl.toString();

      if (visited.has(currentAddress)) {
        return physicalStorageFailure(
          "CONFLICT",
          "Website redirect loop detected."
        );
      }

      visited.add(currentAddress);

      // Do not follow redirects to another origin.
      // A different domain requires its own source
      // review and content authorization.

      if (
        currentUrl.origin !== authorizedOrigin
      ) {
        return physicalStorageFailure(
          "PERMISSION_DENIED",
          "Website redirected outside the authorized origin."
        );
      }

      // Validate the network destination.

      const resolved =
        await resolveWebsiteAddress(
          currentUrl.hostname
        );

      // Recheck source permissions before retrieval.

      const currentSource =
        await loadAuthorizedWebsiteSource(
          congregationId,
          input.sourceId
        );

      if (!currentSource.success) {
        return currentSource;
      }

      if (
        currentSource.data.url.toString() !==
        requestedUrl
      ) {
        return physicalStorageFailure(
          "CONFLICT",
          "Website source changed during research."
        );
      }

      // Reserve one website request.

      const reservation =
        await authorizePhysicalWebsiteRequest(
          input.assignment
        );

      if (!reservation.success) {
        return reservation;
      }

      const response =
        await requestPinnedWebsite(
          currentUrl,
          resolved
        );

      // Handle redirects manually.

      if (
        [301, 302, 303, 307, 308]
          .includes(response.status)
      ) {
        if (
          !response.location ||
          redirectCount ===
            WEBSITE_LIMITS.maximumRedirects
        ) {
          return physicalStorageFailure(
            "CONFLICT",
            "Website redirect limit reached."
          );
        }

        const nextUrl = validateWebsiteUrl(
          new URL(
            response.location,
            currentUrl
          ).toString()
        );

        if (
          !nextUrl ||
          nextUrl.origin !== authorizedOrigin
        ) {
          return physicalStorageFailure(
            "PERMISSION_DENIED",
            "Website redirect is not authorized."
          );
        }

        currentUrl = nextUrl;

        continue;
      }

      // Confirm the worker still owns the job.

      const currentAssignment =
        await validatePhysicalPipelineAssignment(
          input.assignment
        );

      if (!currentAssignment.success) {
        return currentAssignment;
      }

      // Confirm source authorization has not changed.

      const finalSource =
        await loadAuthorizedWebsiteSource(
          congregationId,
          input.sourceId
        );

      if (!finalSource.success) {
        return finalSource;
      }

      if (
        finalSource.data.url.toString() !==
        requestedUrl
      ) {
        return physicalStorageFailure(
          "CONFLICT",
          "Website authorization changed during retrieval."
        );
      }

      const extracted =
        extractWebsiteDocument(
          response,
          currentUrl
        );

      if (!extracted) {
        return physicalStorageFailure(
          "CONFLICT",
          "Website did not provide sufficient readable content."
        );
      }

      const fingerprint = createHash("sha256")
        .update(extracted.content, "utf8")
        .digest("hex");

      return physicalStorageSuccess({
        document: {
          sourceId: input.sourceId,

          url: currentUrl.toString(),

          title: extracted.title,

          content: extracted.content,
        },

        requestedUrl,

        finalUrl: currentUrl.toString(),

        httpStatus: response.status,

        contentType: response.contentType,

        contentLength: response.body.length,

        contentFingerprint: fingerprint,

        retrievedAt: new Date().toISOString(),

        durationMs: Date.now() - startedAt,

        redirectCount,

        requiresHumanReview: true,

        canAutoPublish: false,
      });
    }

    return physicalStorageFailure(
      "CONFLICT",
      "Website research could not complete."
    );
  } catch {
    // Do not expose internal network details,
    // request headers or raw website content.

    return physicalStorageFailure(
      "DATABASE_ERROR",
      "Secure website retrieval failed."
    );
  }
}

// =====================================================
// VERIFY WEBSITE RESEARCH CONFIGURATION
//
// No network requests.
// No API charges.
// No database writes.
// =====================================================

export function checkSecurePhysicalWebsiteResearch() {
  return {
    websiteResearchAvailable: true,

    httpsRequired: true,

    privateNetworkAccessAllowed: false,

    dnsValidationEnabled: true,

    pinnedNetworkConnectionEnabled: true,

    tlsVerificationEnabled: true,

    crossOriginRedirectsAllowed: false,

    automaticRetriesEnabled: false,

    maximumRedirects:
      WEBSITE_LIMITS.maximumRedirects,

    maximumResponseBytes:
      WEBSITE_LIMITS.maximumResponseBytes,

    maximumDocumentCharacters:
      WEBSITE_LIMITS.maximumDocumentCharacters,

    requestTimeoutMs:
      WEBSITE_LIMITS.timeoutMs,

    sourceAuthorizationRequired: true,

    requestReservationRequired: true,

    rawWebsiteContentPersisted: false,

    requiresHumanReview: true,

    canAutoPublish: false,

    checkedAt: new Date().toISOString(),
  };
}
