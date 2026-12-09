
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BraveResult = {
  title?: string;
  url?: string;
  description?: string;
  thumbnail?: {
    src?: string;
  };
};

type DigitalCommunity = {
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
};

function cleanText(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function isSafeUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

function isGeneral(value: string) {
  return (
    !value ||
    /^(all\b|any\b|not verified$)/i.test(value)
  );
}

function detectPlatform(url: string) {
  const host = new URL(url).hostname.toLowerCase();

  if (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com")
  ) {
    return "YouTube";
  }

  if (
    host === "facebook.com" ||
    host.endsWith(".facebook.com")
  ) {
    return "Facebook";
  }

  if (
    host === "zoom.us" ||
    host.endsWith(".zoom.us")
  ) {
    return "Zoom";
  }

  if (
    host === "vimeo.com" ||
    host.endsWith(".vimeo.com")
  ) {
    return "Vimeo";
  }

  return "Website";
}

export async function GET(request: NextRequest) {
  const key = process.env.BRAVE_SEARCH_API_KEY;

  if (!key) {
    return NextResponse.json(
      {
        error: "BRAVE_SEARCH_API_KEY is not configured.",
      },
      { status: 503 }
    );
  }

  const params = request.nextUrl.searchParams;

  const keyword = (
    params.get("keyword") ||
    params.get("query") ||
    params.get("q") ||
    ""
  ).trim().slice(0, 150);

  const tradition = (
    params.get("tradition") ||
    params.get("denomination") ||
    "All Traditions"
  ).trim().slice(0, 100);

  const focus = (
    params.get("focus") ||
    params.get("interest") ||
    "All Interests"
  ).trim().slice(0, 100);

  const programType = (
    params.get("programType") ||
    params.get("program") ||
    "All Programs"
  ).trim().slice(0, 100);

  const affirming = (
    params.get("affirming") ||
    params.get("affirmation") ||
    "All Communities"
  ).trim();

  const wantsAffirming =
    /affirming/i.test(affirming);

  const queryParts = [
    wantsAffirming ? "LGBTQ affirming" : "",
    isGeneral(tradition) ? "" : tradition,
    keyword,
    isGeneral(focus) ? "" : focus,
    isGeneral(programType) ? "" : programType,
    "online spiritual community ministry",
  ].filter(Boolean);

  const query = queryParts.join(" ");

  try {
    const url = new URL(
      "https://api.search.brave.com/res/v1/web/search"
    );

    url.searchParams.set("q", query);
    url.searchParams.set("count", "20");
    url.searchParams.set("search_lang", "en");
    url.searchParams.set("safesearch", "moderate");

    const response = await fetch(url, {
      method: "GET",

      headers: {
        Accept: "application/json",
        "X-Subscription-Token": key,
      },

      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.error(
        "Brave Search error:",
        response.status
      );

      if (response.status === 429) {
        throw new Error(
          "Search limit reached. Please try again later."
        );
      }

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        throw new Error(
          "Brave Search authorization failed. Check your API key and subscription."
        );
      }

      throw new Error(
        "Digital community search is temporarily unavailable."
      );
    }

    const data = await response.json();

    const searchResults: BraveResult[] =
      Array.isArray(data.web?.results)
        ? data.web.results
        : [];

    const unique = new Map<
      string,
      DigitalCommunity
    >();

    for (const result of searchResults) {
      if (
        !result.title ||
        !result.url ||
        !isSafeUrl(result.url)
      ) {
        continue;
      }

      const name = cleanText(result.title);

      const description = cleanText(
        result.description || ""
      );

      const image =
        result.thumbnail?.src &&
        isSafeUrl(result.thumbnail.src)
          ? result.thumbnail.src
          : null;

      const parsedUrl = new URL(result.url);

      parsedUrl.hash = "";

      const id = parsedUrl.toString();

      const community: DigitalCommunity = {
        id,

        name,

        description,

        website: result.url,

        onlineUrl: result.url,

        image,

        denomination: "Not Verified",

        affirmation: wantsAffirming
          ? "Potential Match — Not Verified"
          : "Not Verified",

        focus: "Not Verified",

        programType: "Not Verified",

        platform: detectPlatform(result.url),

        schedule: "Check Website",
      };

      unique.set(id, community);
    }

    const results = [...unique.values()];

    const notices = [
      "Live web search results provided by Brave Search.",
      "Results are discovery candidates and may include articles, directories, or ministry websites.",
      "Online programs, schedules, and religious affiliations require verification.",
    ];

    if (wantsAffirming) {
      notices.push(
        "Affirming search results are potential matches, not independently verified LGBTQ+ affirming communities."
      );
    }

    return NextResponse.json({
      results,
      communities: results,
      total: results.length,
      query,
      notice: notices.join(" "),
    });

  } catch (error) {
    console.error(
      "Digital community search failed:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Digital community search failed.",
      },
      { status: 502 }
    );
  }
}
