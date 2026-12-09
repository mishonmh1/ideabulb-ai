
import {
  NextRequest,
  NextResponse,
} from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const key = process.env.GOOGLE_MAPS_API_KEY;

  const name =
    request.nextUrl.searchParams.get("name") || "";

  if (!key) {
    return NextResponse.json(
      { error: "Photo service unavailable" },
      { status: 503 }
    );
  }

  if (
    !/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(
      name
    )
  ) {
    return NextResponse.json(
      { error: "Invalid photo reference" },
      { status: 400 }
    );
  }

  const url = new URL(
    `https://places.googleapis.com/v1/${name}/media`
  );

  url.searchParams.set("maxWidthPx", "640");
  url.searchParams.set("key", key);

  try {
    const response = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
    });

    if (!response.ok) {
      return new NextResponse(null, {
        status: 404,
      });
    }

    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.startsWith("image/")) {
      return new NextResponse(null, {
        status: 404,
      });
    }

    const bytes = await response.arrayBuffer();

    if (bytes.byteLength > 6_000_000) {
      return new NextResponse(null, {
        status: 413,
      });
    }

    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control":
          "public, max-age=3600",
      },
    });
  } catch {
    return new NextResponse(null, {
      status: 502,
    });
  }
}
