
import "server-only";

import * as cheerio from "cheerio";

import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";

import {
  normalizePhysicalText,
  safePhysicalUrl,
  requiresPhysicalEvidence,
  type PhysicalCandidate,
  type PhysicalSearchPreferences,
} from "@/lib/physical-discovery";

import {
  getPhysicalResearchDomain,
  canonicalPhysicalEvidenceUrl,
  isSharedPhysicalPlatform,
  type PhysicalEvidenceReport,
  type PhysicalResearchLead,
} from "@/lib/physical-evidence";

import type {
  PhysicalAuthoritativeDocument,
} from "@/lib/physical-verification";

/* =====================================================
   IDEABULB.AI
   PHYSICAL CONNECTION WEBSITE RESEARCH

   Responsibilities:
   - Retrieve authoritative website content
   - Establish congregation identity
   - Discover relevant internal pages
   - Prevent unsafe network requests
   - Prepare documents for AI evaluation

   This module does not classify congregation beliefs.
   ===================================================== */

/* =====================================================
   01 — CONFIGURATION
   ===================================================== */

export const PHYSICAL_WEBSITE_LIMITS = {
  maximumCandidates: 12,
  maximumPagesPerCandidate: 4,
  maximumTotalPages: 24,
  maximumRedirects: 3,
  maximumResponseBytes: 1000000,
  maximumContentLength: 6000,
  maximumInternalLinks: 30,
  maximumConcurrentCandidates: 4,
  requestTimeoutMs: 5000,
  collectionTimeoutMs: 18000,
} as const;

/* =====================================================
   02 — TYPES
   ===================================================== */

type WebsitePage = {
  url: string;
  title: string;
  content: string;
  identityContent: string;
  links: WebsiteLink[];
  retrievedAt: string;
};

type WebsiteLink = {
  url: string;
  text: string;
  priority: number;
};

type ResearchFailure = {
  candidateId: string;
  url: string;
  reason: string;
};

type CandidateWebsiteResearch = {
  candidateId: string;
  candidateName: string;
  identityConfirmed: boolean;
  pagesAttempted: number;
  pagesRetrieved: number;
  documentsAccepted: number;
};

export type PhysicalWebsiteResearchReport = {
  status:
    | "completed"
    | "partial"
    | "unavailable"
    | "not_required";

  documents: PhysicalAuthoritativeDocument[];

  candidates: CandidateWebsiteResearch[];

  failures: ResearchFailure[];

  statistics: {
    candidatesReceived: number;
    candidatesSelected: number;
    candidatesWithDocuments: number;
    pagesAttempted: number;
    pagesRetrieved: number;
    documentsAccepted: number;
  };

  durationMs: number;

  warnings: string[];

  requiresEvidenceEvaluation: true;

  canAutomaticallyCertify: false;
};

type DownloadResult = {
  status: number;
  location: string | null;
  html: string;
};

/* =====================================================
   03 — APPROVED DIRECTORY DOMAINS

   Third-party listings are not automatically
   authoritative.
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
];

function isApprovedDirectory(
  value: string
): boolean {
  const domain =
    getPhysicalResearchDomain(value);

  if (!domain) {
    return false;
  }

  return DIRECTORY_DOMAINS.some(
    (allowed) =>
      domain === allowed ||
      domain.endsWith(`.${allowed}`)
  );
}

/* =====================================================
   04 — NETWORK SAFETY

   Only HTTPS websites using public IPv4
   addresses are eligible.

   DNS results are validated and pinned to
   the actual HTTPS connection.
   ===================================================== */

function isPublicIPv4(
  address: string
): boolean {
  if (isIP(address) !== 4) {
    return false;
  }

  const parts =
    address.split(".").map(Number);

  if (
    parts.length !== 4 ||
    parts.some(
      (part) =>
        !Number.isInteger(part) ||
        part < 0 ||
        part > 255
    )
  ) {
    return false;
  }

  const [a, b, c] = parts;

  if (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224
  ) {
    return false;
  }

  if (
    a === 100 &&
    b >= 64 &&
    b <= 127
  ) {
    return false;
  }

  if (
    a === 169 &&
    b === 254
  ) {
    return false;
  }

  if (
    a === 172 &&
    b >= 16 &&
    b <= 31
  ) {
    return false;
  }

  if (
    a === 192 &&
    (
      b === 168 ||
      b === 0 ||
      (b === 88 && c === 99)
    )
  ) {
    return false;
  }

  if (
    a === 198 &&
    (
      b === 18 ||
      b === 19 ||
      (b === 51 && c === 100)
    )
  ) {
    return false;
  }

  if (
    a === 203 &&
    b === 0 &&
    c === 113
  ) {
    return false;
  }

  return true;
}

function validateResearchUrl(
  value: unknown
): URL | null {
  const safe =
    safePhysicalUrl(value);

  if (!safe) {
    return null;
  }

  try {
    const url = new URL(safe);

    const hostname =
      url.hostname.toLowerCase();

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      isIP(hostname) !== 0 ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".test") ||
      hostname.endsWith(".invalid") ||
      hostname.endsWith(".onion") ||
      hostname.endsWith(".home") ||
      hostname.endsWith(".arpa")
    ) {
      return null;
    }

    if (
      !hostname.includes(".") ||
      hostname.endsWith(".")
    ) {
      return null;
    }

    if (
      isSharedPhysicalPlatform(
        url.href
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

/* =====================================================
   05 — TIME BUDGET HELPERS
   ===================================================== */

function remainingTime(
  deadline: number
): number {
  return Math.max(
    0,
    deadline - Date.now()
  );
}

async function resolvePublicAddress(
  hostname: string,
  deadline: number
): Promise<string> {
  const timeoutMs =
    Math.min(
      2000,
      remainingTime(deadline)
    );

  if (timeoutMs <= 0) {
    throw new Error(
      "Research deadline reached."
    );
  }

  let timer:
    ReturnType<typeof setTimeout>
    | undefined;

  try {
    const addresses =
      await Promise.race([
        lookup(hostname, {
          all: true,
          family: 4,
        }),

        new Promise<never>(
          (_, reject) => {
            timer = setTimeout(
              () =>
                reject(
                  new Error(
                    "DNS resolution timed out."
                  )
                ),
              timeoutMs
            );
          }
        ),
      ]);

    if (
      addresses.length === 0 ||
      addresses.some(
        (item) =>
          !isPublicIPv4(
            item.address
          )
      )
    ) {
      throw new Error(
        "Website resolved to an unsupported network address."
      );
    }

    return addresses[0].address;

  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/* =====================================================
   06 — SECURE HTTPS DOWNLOAD

   No cookies, credentials, browser execution,
   or unrestricted redirect following.
   ===================================================== */

async function downloadPage(
  url: URL,
  deadline: number
): Promise<DownloadResult> {
  const address =
    await resolvePublicAddress(
      url.hostname,
      deadline
    );

  const timeoutMs =
    Math.min(
      PHYSICAL_WEBSITE_LIMITS.requestTimeoutMs,
      remainingTime(deadline)
    );

  if (timeoutMs <= 0) {
    throw new Error(
      "Research deadline reached."
    );
  }

  return new Promise<DownloadResult>(
    (resolve, reject) => {
      let settled = false;

      let timer:
        ReturnType<typeof setTimeout>
        | undefined;

      function finish(
        error: Error | null,
        result?: DownloadResult
      ) {
        if (settled) {
          return;
        }

        settled = true;

        if (timer) {
          clearTimeout(timer);
        }

        if (error) {
          reject(error);
        } else if (result) {
          resolve(result);
        } else {
          reject(
            new Error(
              "Empty website response."
            )
          );
        }
      }

      const req = request(
        {
          protocol: "https:",

          // Connect to the validated IP.
          hostname: address,

          // Preserve TLS hostname validation.
          servername: url.hostname,

          port: 443,

          path:
            url.pathname +
            url.search,

          method: "GET",

          agent: false,

          family: 4,

          rejectUnauthorized: true,

          maxHeaderSize: 16384,

          headers: {
            Host: url.hostname,

            "User-Agent":
              "IdeaBulbResearch/1.0",

            Accept:
              "text/html,application/xhtml+xml",

            "Accept-Encoding":
              "identity",

            Connection: "close",
          },
        },

        (response) => {
          response.on(
            "error",
            (error) => finish(error)
          );

          response.on(
            "aborted",
            () =>
              finish(
                new Error(
                  "Website response was interrupted."
                )
              )
          );

          const status =
            response.statusCode ?? 0;

          if (
            [301, 302, 303, 307, 308]
              .includes(status)
          ) {
            finish(null, {
              status,

              location:
                response.headers.location ??
                null,

              html: "",
            });

            response.destroy();
            return;
          }

          if (
            status < 200 ||
            status >= 300
          ) {
            finish(
              new Error(
                `Website returned HTTP ${status}.`
              )
            );

            response.destroy();
            return;
          }

          const contentType =
            String(
              response.headers[
                "content-type"
              ] ?? ""
            ).toLowerCase();

          if (
            !contentType.includes(
              "text/html"
            ) &&
            !contentType.includes(
              "application/xhtml+xml"
            )
          ) {
            finish(
              new Error(
                "Unsupported website content type."
              )
            );

            response.destroy();
            return;
          }

          const encoding =
            String(
              response.headers[
                "content-encoding"
              ] ?? "identity"
            ).toLowerCase();

          if (
            encoding !== "identity"
          ) {
            finish(
              new Error(
                "Unsupported response encoding."
              )
            );

            response.destroy();
            return;
          }

          const declaredLength =
            Number(
              response.headers[
                "content-length"
              ] ?? 0
            );

          if (
            declaredLength >
              PHYSICAL_WEBSITE_LIMITS.maximumResponseBytes
          ) {
            finish(
              new Error(
                "Website response exceeded the size limit."
              )
            );

            response.destroy();
            return;
          }

          const chunks: Buffer[] = [];

          let receivedBytes = 0;

          response.on(
            "data",
            (chunk: Buffer) => {
              if (settled) {
                return;
              }

              const buffer =
                Buffer.isBuffer(chunk)
                  ? chunk
                  : Buffer.from(chunk);

              receivedBytes +=
                buffer.length;

              if (
                receivedBytes >
                  PHYSICAL_WEBSITE_LIMITS.maximumResponseBytes
              ) {
                finish(
                  new Error(
                    "Website response exceeded the size limit."
                  )
                );

                response.destroy();
                req.destroy();
                return;
              }

              chunks.push(buffer);
            }
          );

          response.on(
            "end",
            () => {
              finish(null, {
                status,

                location: null,

                html:
                  Buffer.concat(chunks)
                    .toString("utf8"),
              });
            }
          );
        }
      );

      req.on(
        "error",
        (error) => finish(error)
      );

      timer = setTimeout(
        () => {
          finish(
            new Error(
              "Website request timed out."
            )
          );

          req.destroy();
        },
        timeoutMs
      );

      req.end();
    }
  );
}

/* =====================================================
   07 — SAFE REDIRECT HANDLING

   Redirects cannot leave the original domain.
   Every destination is independently validated.
   ===================================================== */

async function retrieveHtml(
  value: string,
  deadline: number
): Promise<{
  url: string;
  html: string;
}> {
  const initial =
    validateResearchUrl(value);

  if (!initial) {
    throw new Error(
      "Website URL is unsupported."
    );
  }

  const originalDomain =
    getPhysicalResearchDomain(
      initial.href
    );

  let current = initial;

  const visited =
    new Set<string>();

  for (
    let redirect = 0;

    redirect <=
      PHYSICAL_WEBSITE_LIMITS.maximumRedirects;

    redirect++
  ) {
    if (
      remainingTime(deadline) <= 0
    ) {
      throw new Error(
        "Research deadline reached."
      );
    }

    if (
      visited.has(current.href)
    ) {
      throw new Error(
        "Website redirect loop detected."
      );
    }

    visited.add(current.href);

    const result =
      await downloadPage(
        current,
        deadline
      );

    if (
      [301, 302, 303, 307, 308]
        .includes(result.status)
    ) {
      if (!result.location) {
        throw new Error(
          "Website redirect destination was missing."
        );
      }

      const destination =
        validateResearchUrl(
          new URL(
            result.location,
            current
          ).href
        );

      if (
        !destination ||
        getPhysicalResearchDomain(
          destination.href
        ) !== originalDomain
      ) {
        throw new Error(
          "Cross-domain redirect was not permitted."
        );
      }

      current = destination;
      continue;
    }

    return {
      url: current.href,
      html: result.html,
    };
  }

  throw new Error(
    "Website redirect limit reached."
  );
}

/* =====================================================
   08 — RELEVANT PAGE PRIORITIZATION
   ===================================================== */

function getPagePriority(
  url: string,
  text: string,
  preferences: PhysicalSearchPreferences
): number {
  const combined =
    normalizePhysicalText(
      `${url} ${text}`
    );

  let priority = 0;

  if (
    /\b(about|beliefs|values|mission|identity|who we are|what we believe)\b/
      .test(combined)
  ) {
    priority += 40;
  }

  if (
    /\b(contact|location|visit|directions|campus)\b/
      .test(combined)
  ) {
    priority += 25;
  }

  if (
    preferences.affirming !==
      "All Communities" &&

    /\b(lgbtq|lgbt|affirming|inclusion|inclusive|reconciling|sexuality|marriage|welcome|diversity)\b/
      .test(combined)
  ) {
    priority += 100;
  }

  if (
    preferences.tradition !==
      "All Traditions" &&

    /\b(denomination|affiliation|history|beliefs|about)\b/
      .test(combined)
  ) {
    priority += 70;
  }

  const interestPatterns:
    Record<string, RegExp> = {
      "Bible Study & Theological Discussion":
        /\b(bible study|scripture|theology|discipleship|education|classes)\b/,

      "Worship & Prayer":
        /\b(worship|prayer|services|liturgy)\b/,

      "Social Justice & Community Service":
        /\b(justice|outreach|service|volunteer|missions|advocacy)\b/,

      "Spiritual Exploration":
        /\b(explore|faith|questions|discussion|spiritual growth|classes)\b/,

      "Community & Fellowship":
        /\b(fellowship|groups|community|gatherings|connect)\b/,

      "Meditation & Reflection":
        /\b(meditation|contemplative|reflection|centering prayer|silence)\b/,
    };

  const pattern =
    interestPatterns[
      preferences.interest
    ];

  if (
    pattern &&
    pattern.test(combined)
  ) {
    priority += 90;
  }

  if (
    /\b(ministries|ministry|programs|groups|events|calendar)\b/
      .test(combined)
  ) {
    priority += 35;
  }

  if (
    /\b(donate|giving|privacy|login|register|shop|store|checkout)\b/
      .test(combined)
  ) {
    priority -= 100;
  }

  return priority;
}

/* =====================================================
   09 — HTML EXTRACTION
   ===================================================== */

function cleanContent(
  value: string
): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractWebsitePage(
  html: string,
  url: string,
  preferences: PhysicalSearchPreferences
): WebsitePage {
  const $ = cheerio.load(html);

  const title =
    cleanContent(
      $("title").first().text() ||
      $("h1").first().text() ||
      "Congregation website"
    ).slice(0, 300);

  $(
    "script, style, noscript, iframe, svg, canvas, template"
  ).remove();

  const identityContent =
    cleanContent(
      $("body").text()
    ).slice(0, 40000);

  const domain =
    getPhysicalResearchDomain(url);

  const links:
    WebsiteLink[] = [];

  const seen =
    new Set<string>();

  $("a[href]").each(
    (_, element) => {
      const href =
        $(element).attr("href");

      if (!href) {
        return;
      }

      try {
        const destination =
          canonicalPhysicalEvidenceUrl(
            new URL(href, url).href
          );

        if (
          !destination ||
          !validateResearchUrl(
            destination
          ) ||

          getPhysicalResearchDomain(
            destination
          ) !== domain ||

          seen.has(destination)
        ) {
          return;
        }

        const parsed =
          new URL(destination);

        if (
          /\.(pdf|zip|jpg|jpeg|png|gif|webp|mp4|mp3|docx?)$/i
            .test(parsed.pathname)
        ) {
          return;
        }

        const text =
          cleanContent(
            $(element).text()
          ).slice(0, 200);

        const priority =
          getPagePriority(
            destination,
            text,
            preferences
          );

        if (priority <= 0) {
          return;
        }

        seen.add(destination);

        links.push({
          url: destination,
          text,
          priority,
        });

      } catch {
        return;
      }
    }
  );

  /*
    Remove navigation and decorative elements
    before extracting substantive evidence.
  */

  $(
    "nav, header, footer, aside, form, button"
  ).remove();

  const main =
    $("main").first();

  const article =
    $("article").first();

  const mainText =
    cleanContent(
      main.length
        ? main.text()
        : article.length
          ? article.text()
          : $("body").text()
    );

  const content =
    mainText.slice(
      0,
      PHYSICAL_WEBSITE_LIMITS.maximumContentLength
    );

  return {
    url,
    title,
    content,
    identityContent,

    links:
      links.sort(
        (a, b) =>
          b.priority - a.priority
      ).slice(
        0,
        PHYSICAL_WEBSITE_LIMITS.maximumInternalLinks
      ),

    retrievedAt:
      new Date().toISOString(),
  };
}

/* =====================================================
   10 — CONGREGATION IDENTITY

   Require the congregation's name and street
   address to appear in the retrieved material.

   A matching domain alone is insufficient.
   ===================================================== */

function normalizeAddress(
  value: string
): string {
  return normalizePhysicalText(value)
    .replace(/\bstreet\b/g, "st")
    .replace(/\bavenue\b/g, "ave")
    .replace(/\broad\b/g, "rd")
    .replace(/\bdrive\b/g, "dr")
    .replace(/\bboulevard\b/g, "blvd")
    .replace(/\blane\b/g, "ln")
    .replace(/\bcourt\b/g, "ct")
    .replace(/\bparkway\b/g, "pkwy")
    .replace(/\bhighway\b/g, "hwy")
    .replace(/\bnorth\b/g, "n")
    .replace(/\bsouth\b/g, "s")
    .replace(/\beast\b/g, "e")
    .replace(/\bwest\b/g, "w");
}

function confirmsCongregationIdentity(
  candidate: PhysicalCandidate,
  pages: WebsitePage[]
): boolean {
  const name =
    normalizePhysicalText(
      candidate.name
    );

  if (name.length < 5) {
    return false;
  }

  const street =
    normalizeAddress(
      candidate.address.split(",")[0]
    );

  /*
    Require a meaningful street address
    containing a building number.
  */

  if (
    street.length < 5 ||
    !/^\d+\b/.test(street)
  ) {
    return false;
  }

  const identityText =
    pages.map(
      (page) =>
        `${page.title} ${page.identityContent}`
    ).join(" ");

  const normalized =
    normalizePhysicalText(
      identityText
    );

  const addressText =
    normalizeAddress(
      identityText
    );

  const nameMatches =
    ` ${normalized} `.includes(
      ` ${name} `
    );

  const addressMatches =
    ` ${addressText} `.includes(
      ` ${street} `
    );

  const zip =
    candidate.address.match(
      /\b\d{5}(?:-\d{4})?\b/
    )?.[0]?.slice(0, 5);

  const zipMatches =
    !zip ||
    addressText.split(" ").includes(zip);

  return (
    nameMatches &&
    addressMatches &&
    zipMatches
  );
}

/* =====================================================
   11 — OFFICIAL WEBSITE SELECTION
   ===================================================== */

function getOfficialWebsite(
  candidate: PhysicalCandidate
): string | null {
  const safe =
    safePhysicalUrl(
      candidate.website
    );

  if (!safe) {
    return null;
  }

  try {
    const url = new URL(safe);

    /*
      Attempt HTTPS when the provider lists
      an HTTP website.
    */

    url.protocol = "https:";

    return validateResearchUrl(
      url.href
    )?.href ?? null;

  } catch {
    return null;
  }
}

/* =====================================================
   12 — BUILD RESEARCH QUEUE
   ===================================================== */

type QueuedPage = {
  url: string;
  priority: number;
  sourceType:
    | "official_website"
    | "denominational_directory";
};

function buildCandidateQueue(
  candidate: PhysicalCandidate,
  leads: PhysicalResearchLead[],
  preferences: PhysicalSearchPreferences
): QueuedPage[] {
  const queue: QueuedPage[] = [];

  const seen =
    new Set<string>();

  const officialWebsite =
    getOfficialWebsite(candidate);

  const officialDomain =
    getPhysicalResearchDomain(
      officialWebsite
    );

  function add(
    value: string,
    priority: number,
    sourceType: QueuedPage["sourceType"]
  ) {
    const url =
      canonicalPhysicalEvidenceUrl(value);

    if (
      !url ||
      !validateResearchUrl(url) ||
      seen.has(url)
    ) {
      return;
    }

    seen.add(url);

    queue.push({
      url,
      priority,
      sourceType,
    });
  }

  if (officialWebsite) {
    add(
      officialWebsite,
      1000,
      "official_website"
    );
  }

  for (const lead of leads) {
    if (
      lead.candidateId !==
        candidate.id
    ) {
      continue;
    }

    const domain =
      getPhysicalResearchDomain(
        lead.url
      );

    const priority =
      getPagePriority(
        lead.url,
        lead.title,
        preferences
      );

    if (
      officialDomain &&
      domain === officialDomain
    ) {
      add(
        lead.url,
        100 + priority,
        "official_website"
      );

    } else if (
      isApprovedDirectory(
        lead.url
      )
    ) {
      add(
        lead.url,
        80 + priority,
        "denominational_directory"
      );
    }
  }

  return queue.sort(
    (a, b) =>
      b.priority - a.priority
  );
}

/* =====================================================
   13 — COMPLETE WEBSITE RESEARCH
   ===================================================== */

export async function researchPhysicalWebsites(
  candidates: PhysicalCandidate[],

  preferences: PhysicalSearchPreferences,

  evidenceReport: PhysicalEvidenceReport
): Promise<PhysicalWebsiteResearchReport> {
  const startedAt = Date.now();

  const deadline =
    startedAt +
    PHYSICAL_WEBSITE_LIMITS.collectionTimeoutMs;

  const documents:
    PhysicalAuthoritativeDocument[] = [];

  const records:
    CandidateWebsiteResearch[] = [];

  const failures:
    ResearchFailure[] = [];

  const warnings: string[] = [];

  let candidatesSelected = 0;
  let pagesAttempted = 0;
  let pagesRetrieved = 0;

  function buildReport(
    status: PhysicalWebsiteResearchReport["status"]
  ): PhysicalWebsiteResearchReport {
    return {
      status,
      documents,
      candidates: records,
      failures,

      statistics: {
        candidatesReceived:
          candidates.length,

        candidatesSelected,

        candidatesWithDocuments:
          new Set(
            documents.map(
              (document) =>
                document.candidateId
            )
          ).size,

        pagesAttempted,
        pagesRetrieved,

        documentsAccepted:
          documents.length,
      },

      durationMs:
        Date.now() - startedAt,

      warnings,

      requiresEvidenceEvaluation:
        true,

      canAutomaticallyCertify:
        false,
    };
  }

  if (
    !requiresPhysicalEvidence(
      preferences
    )
  ) {
    return buildReport(
      "not_required"
    );
  }

  const candidateMap =
    new Map(
      candidates
        .filter(
          (candidate) =>
            candidate.id &&
            candidate.name &&
            candidate.address &&
            Number.isFinite(
              candidate.distanceMiles
            ) &&
            candidate.distanceMiles >= 0 &&
            candidate.distanceMiles <=
              preferences.radius
        )
        .map(
          (candidate) => [
            candidate.id,
            candidate,
          ]
        )
    );

  const researchMap =
    new Map(
      evidenceReport.research.map(
        (record) => [
          record.candidateId,
          record,
        ]
      )
    );

  /*
    Prioritize congregations with relevant
    research leads, then geographic proximity.
  */

  const selected =
    [...candidateMap.values()]
      .map(
        (candidate) => ({
          candidate,

          leads:
            researchMap.get(
              candidate.id
            )?.leads ?? [],
        })
      )
      .filter(
        (item) =>
          Boolean(
            getOfficialWebsite(
              item.candidate
            )
          ) ||

          item.leads.some(
            (lead) =>
              isApprovedDirectory(
                lead.url
              )
          )
      )
      .sort(
        (a, b) =>
          Number(b.leads.length > 0) -
            Number(a.leads.length > 0) ||

          a.candidate.distanceMiles -
            b.candidate.distanceMiles
      )
      .slice(
        0,
        PHYSICAL_WEBSITE_LIMITS.maximumCandidates
      );

  candidatesSelected =
    selected.length;

  if (selected.length === 0) {
    warnings.push(
      "No eligible authoritative websites were available."
    );

    return buildReport(
      "unavailable"
    );
  }

  const plans =
    selected.map(
      ({ candidate, leads }) => ({
        candidate,

        queue:
          buildCandidateQueue(
            candidate,
            leads,
            preferences
          ),

        visited:
          new Set<string>(),

        officialPages:
          [] as WebsitePage[],

        directoryPages:
          [] as WebsitePage[],

        record: {
          candidateId:
            candidate.id,

          candidateName:
            candidate.name,

          identityConfirmed: false,

          pagesAttempted: 0,

          pagesRetrieved: 0,

          documentsAccepted: 0,
        },
      })
    );

  records.push(
    ...plans.map(
      (plan) => plan.record
    )
  );

  type ResearchPlan =
    (typeof plans)[number];

  /* ===================================================
     14 — RESEARCH ONE PAGE
     =================================================== */

  async function researchNextPage(
    plan: ResearchPlan
  ): Promise<void> {
    if (
      remainingTime(deadline) <= 0 ||

      pagesAttempted >=
        PHYSICAL_WEBSITE_LIMITS.maximumTotalPages ||

      plan.record.pagesAttempted >=
        PHYSICAL_WEBSITE_LIMITS.maximumPagesPerCandidate
    ) {
      return;
    }

    const next =
      plan.queue.find(
        (item) =>
          !plan.visited.has(
            item.url
          )
      );

    if (!next) {
      return;
    }

    plan.visited.add(next.url);

    pagesAttempted += 1;

    plan.record.pagesAttempted += 1;

    try {
      const response =
        await retrieveHtml(
          next.url,
          deadline
        );

      const page =
        extractWebsitePage(
          response.html,
          response.url,
          preferences
        );

      pagesRetrieved += 1;

      plan.record.pagesRetrieved += 1;

      const finalUrl =
        canonicalPhysicalEvidenceUrl(
          page.url
        ) ?? page.url;

      plan.visited.add(finalUrl);

      if (
        next.sourceType ===
          "official_website"
      ) {
        plan.officialPages.push(page);

        /*
          Discover relevant internal pages.
          Never follow unrelated external links.
        */

        for (const link of page.links) {
          if (
            plan.visited.has(link.url) ||

            plan.queue.some(
              (item) =>
                item.url === link.url
            )
          ) {
            continue;
          }

          plan.queue.push({
            url: link.url,

            priority:
              link.priority + 50,

            sourceType:
              "official_website",
          });
        }

        plan.queue.sort(
          (a, b) =>
            b.priority - a.priority
        );

      } else {
        /*
          Directory pages must establish
          identity independently.
        */

        plan.directoryPages.push(page);
      }

    } catch (error) {
      failures.push({
        candidateId:
          plan.candidate.id,

        url: next.url,

        reason:
          error instanceof Error
            ? error.message.slice(0, 200)
            : "Website retrieval failed.",
      });
    }
  }

  /* ===================================================
     15 — ROUND-ROBIN COLLECTION

     Prevent a single congregation from consuming
     the entire research budget.
     =================================================== */

  for (
    let round = 0;

    round <
      PHYSICAL_WEBSITE_LIMITS.maximumPagesPerCandidate;

    round++
  ) {
    if (
      remainingTime(deadline) <= 0 ||

      pagesAttempted >=
        PHYSICAL_WEBSITE_LIMITS.maximumTotalPages
    ) {
      break;
    }

    for (
      let offset = 0;

      offset < plans.length;

      offset +=
        PHYSICAL_WEBSITE_LIMITS.maximumConcurrentCandidates
    ) {
      if (
        remainingTime(deadline) <= 0 ||

        pagesAttempted >=
          PHYSICAL_WEBSITE_LIMITS.maximumTotalPages
      ) {
        break;
      }

      const batch =
        plans.slice(
          offset,

          offset +
            PHYSICAL_WEBSITE_LIMITS.maximumConcurrentCandidates
        );

      await Promise.all(
        batch.map(
          (plan) =>
            researchNextPage(plan)
        )
      );
    }
  }

  /* ===================================================
     16 — AUTHORITATIVE DOCUMENT PREPARATION
     =================================================== */

  const documentKeys =
    new Set<string>();

  for (const plan of plans) {
    const officialIdentityConfirmed =
      confirmsCongregationIdentity(
        plan.candidate,
        plan.officialPages
      );

    function addDocument(
      page: WebsitePage,

      sourceType:
        PhysicalAuthoritativeDocument["sourceType"],

      identityConfirmed: boolean
    ) {
      if (
        !identityConfirmed ||
        page.content.length < 40
      ) {
        return;
      }

      const url =
        canonicalPhysicalEvidenceUrl(
          page.url
        );

      if (!url) {
        return;
      }

      const key =
        `${plan.candidate.id}|${url}`;

      if (
        documentKeys.has(key)
      ) {
        return;
      }

      documentKeys.add(key);

      documents.push({
        id:
          `${plan.candidate.id}-document-${plan.record.documentsAccepted + 1}`,

        candidateId:
          plan.candidate.id,

        url,

        title:
          page.title,

        content:
          page.content,

        retrievedAt:
          page.retrievedAt,

        sourceType,

        contentType:
          "retrieved_page",

        identityConfirmed:
          true,
      });

      plan.record.documentsAccepted += 1;

      plan.record.identityConfirmed = true;
    }

    if (officialIdentityConfirmed) {
      for (
        const page of plan.officialPages
      ) {
        addDocument(
          page,
          "official_website",
          true
        );
      }
    }

    for (
      const page of plan.directoryPages
    ) {
      const directoryIdentityConfirmed =
        isApprovedDirectory(page.url) &&

        confirmsCongregationIdentity(
          plan.candidate,
          [page]
        );

      addDocument(
        page,
        "denominational_directory",
        directoryIdentityConfirmed
      );
    }

    if (
      plan.record.pagesRetrieved > 0 &&
      !plan.record.identityConfirmed
    ) {
      warnings.push(
        `Congregation identity could not be established for ${plan.candidate.name}.`
      );
    }
  }

  /* ===================================================
     17 — FINAL RESEARCH REPORT
     =================================================== */

  if (
    candidatesSelected <
      candidates.length
  ) {
    warnings.push(
      "Website research covered a limited subset of the discovered congregations."
    );
  }

  if (
    remainingTime(deadline) <= 0 ||

    pagesAttempted >=
      PHYSICAL_WEBSITE_LIMITS.maximumTotalPages
  ) {
    warnings.push(
      "Website research reached its time or request budget."
    );
  }

  if (failures.length > 0) {
    warnings.push(
      `${failures.length} website retrieval request(s) could not be completed.`
    );
  }

  warnings.push(
    "Retrieved documents require evidence evaluation before congregation classifications can be established."
  );

  if (documents.length === 0) {
    return buildReport(
      "unavailable"
    );
  }

  if (
    failures.length > 0 ||

    candidatesSelected <
      candidates.length ||

    records.some(
      (record) =>
        record.documentsAccepted === 0
    )
  ) {
    return buildReport(
      "partial"
    );
  }

  return buildReport(
    "completed"
  );
}
