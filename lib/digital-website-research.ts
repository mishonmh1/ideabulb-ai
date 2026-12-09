
import "server-only";

import * as cheerio from "cheerio";
import * as https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import {
  safeDiscoveryUrl,
  canonicalDiscoveryUrl,
  discoveryDomain,
  isBlockedDiscoveryUrl,
  isSharedPlatform,
  identifyPlatform,
} from "@/lib/discovery-intelligence";

import {
  isOrganizationEvidenceUrl,
  type VerificationOrganization,
  type VerificationEvidence,
} from "@/lib/digital-verification";

/* =========================================================
   IDEABULB WEBSITE RESEARCH ENGINE

   Retrieve actual website evidence.
   Protect internal network resources.
   Never automatically verify or publish.
   ========================================================= */

const MAX_PAGES = 6;
const MAX_REDIRECTS = 3;
const MAX_PAGE_BYTES = 1_000_000;
const MAX_CONTENT_LENGTH = 15000;
const MAX_DISCOVERED_LINKS = 150;
const MAX_PLATFORM_LINKS = 20;

const REQUEST_TIMEOUT = 8000;
const RESEARCH_TIMEOUT = 45000;

const USER_AGENT =
  "IdeaBulbResearch/1.0 (Organization verification)";

/* =========================================================
   TYPES
   ========================================================= */

export type WebsitePageType =
  | "homepage"
  | "about"
  | "beliefs"
  | "affirmation"
  | "programs"
  | "online_community"
  | "events"
  | "contact"
  | "other";

export type WebsiteResearchLink = {
  url: string;
  text: string;
  pageType: WebsitePageType;
  priority: number;
};

export type WebsitePlatformLink = {
  name: string;
  url: string;
  evidenceUrl: string;
  verificationStatus: "unverified";
};

export type WebsiteResearchFailure = {
  url: string;
  reason: string;
};

export type WebsiteResearchReport = {
  organizationId: string;
  organizationName: string;
  website: string;
  researchedAt: string;

  evidence: VerificationEvidence[];
  discoveredLinks: WebsiteResearchLink[];
  platformLinks: WebsitePlatformLink[];
  failures: WebsiteResearchFailure[];

  pagesRetrieved: number;

  status:
    | "completed"
    | "partial"
    | "unavailable";

  requiresHumanReview: true;
};

type RetrievedPage = {
  url: string;
  html: string;
};

type RawResponse = {
  status: number;
  location: string;
  html: string;
};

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
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/* =========================================================
   PUBLIC NETWORK ADDRESS VALIDATION

   IPv4 only during initial development.
   Reject private, reserved, local, multicast,
   documentation and special-use addresses.
   ========================================================= */

function isPublicIPv4(
  address: string
): boolean {
  if (isIP(address) !== 4) {
    return false;
  }

  const [a, b, c] = address
    .split(".")
    .map(Number);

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

  if (a === 169 && b === 254) {
    return false;
  }

  if (
    a === 172 &&
    b >= 16 &&
    b <= 31
  ) {
    return false;
  }

  if (a === 192 && b === 168) {
    return false;
  }

  if (a === 192 && b === 0) {
    return false;
  }

  if (
    a === 192 &&
    b === 88 &&
    c === 99
  ) {
    return false;
  }

  if (
    a === 198 &&
    (b === 18 || b === 19)
  ) {
    return false;
  }

  if (
    a === 198 &&
    b === 51 &&
    c === 100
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

/* =========================================================
   SAFE WEBSITE URL VALIDATION
   ========================================================= */

function validateWebsiteUrl(
  value: string
): URL {
  const safeUrl = safeDiscoveryUrl(value);

  if (!safeUrl) {
    throw new Error("Invalid website URL.");
  }

  const url = new URL(safeUrl);

  if (url.protocol !== "https:") {
    throw new Error(
      "Only HTTPS websites are supported."
    );
  }

  if (
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  ) {
    throw new Error(
      "Unsupported website credentials or port."
    );
  }

  const hostname = url.hostname
    .toLowerCase()
    .replace(/\.$/, "");

  if (
    !hostname.includes(".") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".example") ||
    hostname.endsWith(".invalid") ||
    isIP(hostname) !== 0 ||
    hostname.includes(":")
  ) {
    throw new Error(
      "Unsafe or unsupported website hostname."
    );
  }

  if (
    isBlockedDiscoveryUrl(url.href) ||
    isSharedPlatform(url.href)
  ) {
    throw new Error(
      "Unsupported website domain."
    );
  }

  url.hash = "";

  return url;
}

/* =========================================================
   DNS VALIDATION

   Resolve the hostname and select a validated
   public IPv4 address.

   The HTTPS connection will use that exact
   address instead of resolving it again.
   ========================================================= */

async function resolvePublicAddress(
  hostname: string,
  timeout: number
): Promise<string> {
  let timer:
    ReturnType<typeof setTimeout> |
    undefined;

  try {
    const addresses = await Promise.race([
      lookup(hostname, {
        all: true,
        family: 4,
      }),

      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error("DNS lookup timed out.")
            ),
          timeout
        );
      }),
    ]);

    if (addresses.length === 0) {
      throw new Error(
        "No supported public address found."
      );
    }

    if (
      addresses.some(
        (item) =>
          !isPublicIPv4(item.address)
      )
    ) {
      throw new Error(
        "Website resolves to an unsafe address."
      );
    }

    return addresses[0].address;

  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/* =========================================================
   SECURE HTTPS REQUEST

   Pin the validated IP address.
   Preserve TLS hostname verification.
   Do not send cookies or credentials.
   ========================================================= */

async function requestWebsite(
  url: URL,
  timeout: number
): Promise<RawResponse> {
  const startedAt = Date.now();

  const address =
    await resolvePublicAddress(
      url.hostname,
      timeout
    );

  const remainingTime =
    timeout - (Date.now() - startedAt);

  if (remainingTime <= 0) {
    throw new Error(
      "Website request timed out."
    );
  }

  return new Promise((resolve, reject) => {
    const request = https.request(
      {
        protocol: "https:",
        hostname: address,
        port: 443,

        servername: url.hostname,

        path:
          url.pathname + url.search,

        method: "GET",

        agent: false,

        rejectUnauthorized: true,

        maxHeaderSize: 16384,

        headers: {
          Host: url.host,

          "User-Agent": USER_AGENT,

          Accept:
            "text/html,application/xhtml+xml",

          "Accept-Encoding": "identity",

          Connection: "close",
        },
      },

      (response) => {
        const status =
          response.statusCode || 0;

        const location =
          response.headers.location || "";

        if (
          [301, 302, 303, 307, 308]
            .includes(status)
        ) {
          resolve({
            status,
            location,
            html: "",
          });

          response.destroy();
          return;
        }

        if (status !== 200) {
          reject(
            new Error(
              `Website returned HTTP ${status}.`
            )
          );

          response.destroy();
          return;
        }

        const contentType = String(
          response.headers["content-type"] ||
          ""
        ).toLowerCase();

        if (
          !contentType.includes("text/html") &&
          !contentType.includes(
            "application/xhtml+xml"
          )
        ) {
          reject(
            new Error(
              "Unsupported website content type."
            )
          );

          response.destroy();
          return;
        }

        const encoding = String(
          response.headers["content-encoding"] ||
          "identity"
        ).toLowerCase();

        if (encoding !== "identity") {
          reject(
            new Error(
              "Unsupported content encoding."
            )
          );

          response.destroy();
          return;
        }

        const declaredLength = Number(
          response.headers["content-length"]
        );

        if (
          Number.isFinite(declaredLength) &&
          declaredLength > MAX_PAGE_BYTES
        ) {
          reject(
            new Error(
              "Website exceeds response size limit."
            )
          );

          response.destroy();
          return;
        }

        const chunks: Buffer[] = [];

        let totalBytes = 0;

        response.on("data", (chunk: Buffer) => {
          totalBytes += chunk.length;

          if (totalBytes > MAX_PAGE_BYTES) {
            reject(
              new Error(
                "Website exceeds response size limit."
              )
            );

            response.destroy();
            request.destroy();
            return;
          }

          chunks.push(chunk);
        });

        response.on("end", () => {
          resolve({
            status,
            location: "",
            html: Buffer.concat(chunks)
              .toString("utf8"),
          });
        });

        response.on("error", reject);

        response.on("aborted", () => {
          reject(
            new Error(
              "Website response interrupted."
            )
          );
        });
      }
    );

    const timer = setTimeout(() => {
      request.destroy(
        new Error("Website request timed out.")
      );
    }, remainingTime);

    request.on("error", reject);

    request.on("close", () => {
      clearTimeout(timer);
    });

    request.end();
  });
}

/* =========================================================
   SAFE WEBSITE RETRIEVAL

   Validate every redirect.
   Never follow redirects outside the
   organization's original domain.
   ========================================================= */

async function retrieveWebsite(
  website: string,
  organizationWebsite: string,
  deadline: number
): Promise<RetrievedPage> {
  let currentUrl =
    validateWebsiteUrl(website);

  const visited = new Set<string>();

  for (
    let redirect = 0;
    redirect <= MAX_REDIRECTS;
    redirect++
  ) {
    if (
      !isOrganizationEvidenceUrl(
        organizationWebsite,
        currentUrl.href
      )
    ) {
      throw new Error(
        "Website domain does not match organization."
      );
    }

    const canonical = currentUrl.href;

    if (visited.has(canonical)) {
      throw new Error(
        "Website redirect loop detected."
      );
    }

    visited.add(canonical);

    const remaining =
      deadline - Date.now();

    if (remaining <= 0) {
      throw new Error(
        "Research time limit reached."
      );
    }

    const response =
      await requestWebsite(
        currentUrl,
        Math.min(
          REQUEST_TIMEOUT,
          remaining
        )
      );

    if (response.status === 200) {
      return {
        url: currentUrl.href,
        html: response.html,
      };
    }

    if (!response.location) {
      throw new Error(
        "Website redirect has no destination."
      );
    }

    const nextUrl = new URL(
      response.location,
      currentUrl
    );

    currentUrl =
      validateWebsiteUrl(nextUrl.href);
  }

  throw new Error(
    "Website redirect limit exceeded."
  );
}

/* =========================================================
   INTELLIGENT PAGE CLASSIFICATION
   ========================================================= */

function classifyPage(
  url: string,
  text: string
): WebsitePageType {
  const parsed = new URL(url);

  const value = [
    parsed.pathname,
    text,
  ]
    .join(" ")
    .toLowerCase()
    .replace(/[-_]/g, " ");

  if (
    /\b(affirming|affirmation|lgbtq|inclusion|inclusive|sexuality|gender identity|marriage policy|welcoming)\b/
      .test(value)
  ) {
    return "affirmation";
  }

  if (
    /\b(beliefs|what we believe|statement of faith|doctrine|theology|denomination|values)\b/
      .test(value)
  ) {
    return "beliefs";
  }

  if (
    /\b(about|our story|who we are|our mission|our vision|leadership|history)\b/
      .test(value)
  ) {
    return "about";
  }

  if (
    /\b(online|virtual|digital|livestream|zoom|watch live|online church|small groups)\b/
      .test(value)
  ) {
    return "online_community";
  }

  if (
    /\b(programs|ministries|ministry|classes|courses|workshops|formation|resources|podcasts|prayer|fellowship|justice|service)\b/
      .test(value)
  ) {
    return "programs";
  }

  if (
    /\b(events|calendar|schedule|gatherings|registration)\b/
      .test(value)
  ) {
    return "events";
  }

  if (
    /\b(contact|connect|get in touch)\b/
      .test(value)
  ) {
    return "contact";
  }

  if (
    parsed.pathname === "/" ||
    parsed.pathname === ""
  ) {
    return "homepage";
  }

  return "other";
}

function pagePriority(
  pageType: WebsitePageType
): number {
  const priorities:
    Record<WebsitePageType, number> = {
      homepage: 100,
      about: 95,
      beliefs: 90,
      affirmation: 90,
      online_community: 85,
      programs: 80,
      events: 65,
      contact: 40,
      other: 0,
    };

  return priorities[pageType];
}

/* =========================================================
   EXTRACT WEBSITE CONTENT AND LINKS
   ========================================================= */

function extractPage(
  page: RetrievedPage,
  organization: VerificationOrganization,
  evidenceId: string
): {
  evidence: VerificationEvidence;
  links: WebsiteResearchLink[];
  platforms: WebsitePlatformLink[];
} {
  const $ = cheerio.load(page.html);

  const title = cleanText(
    $("title").first().text() ||
    $("h1").first().text() ||
    organization.name,
    200
  );

  const links: WebsiteResearchLink[] = [];

  const platforms: WebsitePlatformLink[] = [];

  const seen = new Set<string>();

  $("a[href]").each((_, element) => {
    if (
      links.length >= MAX_DISCOVERED_LINKS &&
      platforms.length >= MAX_PLATFORM_LINKS
    ) {
      return false;
    }

    const href = $(element).attr("href");

    if (!href) {
      return;
    }

    let resolvedUrl: string;

    try {
      resolvedUrl = new URL(
        href,
        page.url
      ).href;

    } catch {
      return;
    }

    const safeUrl =
      safeDiscoveryUrl(resolvedUrl);

    if (!safeUrl) {
      return;
    }

    const canonical =
      canonicalDiscoveryUrl(safeUrl);

    if (
      !canonical ||
      seen.has(canonical) ||
      isBlockedDiscoveryUrl(canonical)
    ) {
      return;
    }

    seen.add(canonical);

    const text = cleanText(
      $(element).text() ||
      $(element).attr("aria-label") ||
      $(element).attr("title") ||
      "",
      200
    );

    const parsed = new URL(canonical);

    if (
      /\.(pdf|zip|jpg|jpeg|png|gif|svg|mp4|mp3|docx?|xlsx?)$/i
        .test(parsed.pathname)
    ) {
      return;
    }

    if (
      isSharedPlatform(canonical)
    ) {
      const platform =
        identifyPlatform(canonical);

      if (
        platform.type !== "website" &&
        platforms.length < MAX_PLATFORM_LINKS
      ) {
        platforms.push({
          name: platform.name,
          url: canonical,
          evidenceUrl: page.url,
          verificationStatus: "unverified",
        });
      }

      return;
    }

    if (
      !isOrganizationEvidenceUrl(
        organization.website,
        canonical
      )
    ) {
      return;
    }

    if (
      parsed.protocol !== "https:" ||
      parsed.search
    ) {
      return;
    }

    if (
      /\b(login|logout|signin|signup|checkout|cart|admin|account|password|unsubscribe|delete|remove|wp admin)\b/i
        .test(
          parsed.pathname.replace(
            /[-_/]/g,
            " "
          )
        )
    ) {
      return;
    }

    const pageType =
      classifyPage(canonical, text);

    const priority =
      pagePriority(pageType);

    if (
      priority < 40 ||
      links.length >= MAX_DISCOVERED_LINKS
    ) {
      return;
    }

    links.push({
      url: canonical,
      text,
      pageType,
      priority,
    });
  });

  /*
     Remove elements that do not represent
     useful organizational page content.
  */

  $(
    "script, style, noscript, iframe, svg, " +
    "canvas, template, form, nav, header, footer"
  ).remove();

  const main = $(
    "main, [role='main'], article"
  ).first();

  const contentRoot =
    main.length > 0 &&
    main.text().trim().length >= 100
      ? main
      : $("body");

  /*
     Preserve spacing between HTML blocks.
  */

  contentRoot
    .find(
      "p, div, section, h1, h2, h3, h4, " +
      "h5, h6, li, br, td, blockquote"
    )
    .each((_, element) => {
      $(element).append(" ");
    });

  const content = cleanText(
    contentRoot.text(),
    MAX_CONTENT_LENGTH
  );

  return {
    evidence: {
      id: evidenceId,
      url: page.url,
      title,
      content,
      retrievedAt:
        new Date().toISOString(),
    },

    links,

    platforms,
  };
}

/* =========================================================
   SELECT HIGH-VALUE RESEARCH PAGES
   ========================================================= */

function selectNextPage(
  links: WebsiteResearchLink[],
  attempted: Set<string>,
  researchedTypes: Set<WebsitePageType>
): WebsiteResearchLink | undefined {
  return links
    .filter(
      (link) =>
        !attempted.has(link.url)
    )
    .sort((a, b) => {
      const scoreA =
        a.priority +
        (
          researchedTypes.has(a.pageType)
            ? 0
            : 30
        );

      const scoreB =
        b.priority +
        (
          researchedTypes.has(b.pageType)
            ? 0
            : 30
        );

      return scoreB - scoreA;
    })[0];
}

/* =========================================================
   MAIN WEBSITE RESEARCH ENGINE
   ========================================================= */

export async function researchOrganizationWebsite(
  organization: VerificationOrganization
): Promise<WebsiteResearchReport> {
  const report: WebsiteResearchReport = {
    organizationId: organization.id,
    organizationName: organization.name,
    website: organization.website,

    researchedAt:
      new Date().toISOString(),

    evidence: [],
    discoveredLinks: [],
    platformLinks: [],
    failures: [],

    pagesRetrieved: 0,

    status: "unavailable",

    requiresHumanReview: true,
  };

  const deadline =
    Date.now() + RESEARCH_TIMEOUT;

  const attempted = new Set<string>();

  const retrievedUrls = new Set<string>();

  const researchedTypes =
    new Set<WebsitePageType>();

  const discoveredLinks =
    new Map<string, WebsiteResearchLink>();

  const platformLinks =
    new Map<string, WebsitePlatformLink>();

  let initialUrl: URL;

  try {
    initialUrl = validateWebsiteUrl(
      organization.website
    );

    if (
      !discoveryDomain(initialUrl.href)
    ) {
      throw new Error(
        "Organization domain is missing."
      );
    }

  } catch {
    report.failures.push({
      url: organization.website,
      reason:
        "Organization website is unsafe or unsupported.",
    });

    return report;
  }

  /*
     Start at the organization's homepage.
     Preserve the original discovered page
     as another potential research source.
  */

  const homepage =
    canonicalDiscoveryUrl(
      initialUrl.origin
    );

  const originalUrl =
    canonicalDiscoveryUrl(
      initialUrl.href
    );

  discoveredLinks.set(homepage, {
    url: homepage,
    text: "Organization homepage",
    pageType: "homepage",
    priority: 100,
  });

  if (originalUrl !== homepage) {
    const pageType =
      classifyPage(originalUrl, "");

    discoveredLinks.set(originalUrl, {
      url: originalUrl,
      text: "Original discovery source",
      pageType,
      priority: Math.max(
        pagePriority(pageType),
        85
      ),
    });
  }

  while (
    attempted.size < MAX_PAGES &&
    Date.now() < deadline
  ) {
    const nextPage =
      selectNextPage(
        Array.from(
          discoveredLinks.values()
        ),
        attempted,
        researchedTypes
      );

    if (!nextPage) {
      break;
    }

    attempted.add(nextPage.url);

    try {
      const page =
        await retrieveWebsite(
          nextPage.url,
          organization.website,
          deadline
        );

      const canonical =
        canonicalDiscoveryUrl(
          page.url
        );

      if (retrievedUrls.has(canonical)) {
        continue;
      }

      retrievedUrls.add(canonical);

      attempted.add(canonical);

      const extracted =
        extractPage(
          page,
          organization,
          `evidence-${report.evidence.length + 1}`
        );

      if (
        extracted.evidence.content.length < 50
      ) {
        report.failures.push({
          url: page.url,
          reason:
            "Insufficient readable website content.",
        });

        continue;
      }

      report.evidence.push(
        extracted.evidence
      );

      researchedTypes.add(
        nextPage.pageType
      );

      for (const link of extracted.links) {
        if (
          !discoveredLinks.has(link.url) &&
          discoveredLinks.size <
            MAX_DISCOVERED_LINKS
        ) {
          discoveredLinks.set(
            link.url,
            link
          );
        }
      }

      for (
        const platform of extracted.platforms
      ) {
        if (
          !platformLinks.has(platform.url) &&
          platformLinks.size <
            MAX_PLATFORM_LINKS
        ) {
          platformLinks.set(
            platform.url,
            platform
          );
        }
      }

    } catch (error) {
      report.failures.push({
        url: nextPage.url,

        reason:
          error instanceof Error
            ? cleanText(error.message, 200)
            : "Website retrieval failed.",
      });
    }
  }

  report.discoveredLinks =
    Array.from(
      discoveredLinks.values()
    ).sort(
      (a, b) => b.priority - a.priority
    );

  report.platformLinks =
    Array.from(
      platformLinks.values()
    );

  report.pagesRetrieved =
    report.evidence.length;

  if (report.pagesRetrieved === 0) {
    report.status = "unavailable";

  } else if (
    report.failures.length > 0 ||
    report.pagesRetrieved < 2
  ) {
    report.status = "partial";

  } else {
    report.status = "completed";
  }

  console.info(
    "IdeaBulb Website Research",
    {
      organization:
        organization.name,

      pagesRetrieved:
        report.pagesRetrieved,

      discoveredLinks:
        report.discoveredLinks.length,

      platformLinks:
        report.platformLinks.length,

      failures:
        report.failures.length,

      status:
        report.status,
    }
  );

  return report;
}
