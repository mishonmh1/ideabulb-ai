
import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_HTML_BYTES = 500_000;
const MAX_IMAGE_BYTES = 3_000_000;
const TIMEOUT_MS = 7000;

function isPrivateIP(ip: string): boolean {
  const version = net.isIP(ip);

  if (version === 4) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;

    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 0 && parts[2] === 0) ||
      (a === 192 && b === 0 && parts[2] === 2) ||
      (a === 198 && b >= 18 && b <= 19) ||
      (a === 198 && b === 51 && parts[2] === 100) ||
      (a === 203 && b === 0 && parts[2] === 113)
    );
  }

  if (version === 6) {
    const value = ip.toLowerCase();

    if (
      value === "::" ||
      value === "::1" ||
      value.startsWith("fc") ||
      value.startsWith("fd") ||
      value.startsWith("fe8") ||
      value.startsWith("fe9") ||
      value.startsWith("fea") ||
      value.startsWith("feb") ||
      value.startsWith("ff")
    ) {
      return true;
    }

    if (value.startsWith("::ffff:")) {
      const embedded = value.slice(7);
      return net.isIP(embedded) === 4
        ? isPrivateIP(embedded)
        : true;
    }
  }

  return version === 0;
}

async function validateUrl(value: string): Promise<URL> {
  const url = new URL(value);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !["80", "443"].includes(url.port))
  ) {
    throw new Error("Unsupported website URL.");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".invalid")
  ) {
    throw new Error("Private hostname.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new Error("Private IP address.");
    }
  } else {
    const addresses = await dns.lookup(hostname, {
      all: true,
      verbatim: true,
    });

    if (
      addresses.length === 0 ||
      addresses.some((entry) => isPrivateIP(entry.address))
    ) {
      throw new Error("Unsafe destination.");
    }
  }

  return url;
}

async function safeFetch(
  input: string,
  accept: string
): Promise<Response> {
  let current = input;

  for (let redirects = 0; redirects <= 3; redirects++) {
    const url = await validateUrl(current);

    const response = await fetch(url, {
      headers: {
        Accept: accept,
        "User-Agent": "IdeaBulbCommunityDiscovery/1.0",
      },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (
      [301, 302, 303, 307, 308].includes(response.status)
    ) {
      const location = response.headers.get("location");

      if (!location) {
        throw new Error("Redirect without location.");
      }

      current = new URL(location, url).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return response;
  }

  throw new Error("Too many redirects.");
}

async function readLimited(
  response: Response,
  limit: number
): Promise<Uint8Array> {
  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("Empty response.");
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > limit) {
        throw new Error("Response too large.");
      }

      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const result = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

function extractMeta(
  html: string,
  attribute: "property" | "name",
  key: string
): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];

  for (const tag of tags) {
    const attrs: Record<string, string> = {};

    const regex =
      /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

    let match: RegExpExecArray | null;

    while ((match = regex.exec(tag))) {
      attrs[match[1].toLowerCase()] =
        match[2] ?? match[3] ?? "";
    }

    if (
      attrs[attribute]?.toLowerCase() === key.toLowerCase() &&
      attrs.content
    ) {
      return attrs.content.replace(/&amp;/g, "&");
    }
  }

  return null;
}

function findIcon(html: string): string | null {
  const links = html.match(/<link\b[^>]*>/gi) || [];

  for (const tag of links) {
    if (!/rel\s*=\s*["'][^"']*icon/i.test(tag)) {
      continue;
    }

    const match = tag.match(
      /href\s*=\s*(?:"([^"]+)"|'([^']+)')/i
    );

    if (match) {
      return match[1] || match[2];
    }
  }

  return null;
}

function imageResponse(
  bytes: Uint8Array,
  contentType: string
): NextResponse {
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: NextRequest) {
  const website = request.nextUrl.searchParams.get("url");

  if (!website || website.length > 2048) {
    return NextResponse.json(
      { error: "A valid website URL is required." },
      { status: 400 }
    );
  }

  try {
    const siteUrl = await validateUrl(website);

    const pageResponse = await safeFetch(
      siteUrl.toString(),
      "text/html"
    );

    const pageType =
      pageResponse.headers.get("content-type") || "";

    if (!pageType.includes("text/html")) {
      throw new Error("Not an HTML website.");
    }

    const htmlBytes = await readLimited(
      pageResponse,
      MAX_HTML_BYTES
    );

    const html = new TextDecoder().decode(htmlBytes);

    const preview =
      extractMeta(html, "property", "og:image") ||
      extractMeta(html, "name", "twitter:image") ||
      findIcon(html) ||
      "/favicon.ico";

    const imageUrl = new URL(
      preview,
      pageResponse.url || siteUrl
    );

    const imageResult = await safeFetch(
      imageUrl.toString(),
      "image/*"
    );

    const imageType = (
      imageResult.headers.get("content-type") || ""
    ).split(";")[0].toLowerCase();

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/x-icon",
      "image/vnd.microsoft.icon",
    ];

    if (!allowedTypes.includes(imageType)) {
      throw new Error("Unsupported image type.");
    }

    const imageBytes = await readLimited(
      imageResult,
      MAX_IMAGE_BYTES
    );

    return imageResponse(imageBytes, imageType);
  } catch (error) {
    console.warn(
      "Community website image unavailable:",
      error instanceof Error ? error.message : error
    );

    return new NextResponse(null, {
      status: 404,
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    });
  }
}
