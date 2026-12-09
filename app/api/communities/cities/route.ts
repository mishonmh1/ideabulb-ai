
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type Prediction = {
  placePrediction?: {
    placeId?: string;
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
};

export async function GET(request: NextRequest) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  const state = (request.nextUrl.searchParams.get("state") || "").trim();
  const query = (request.nextUrl.searchParams.get("q") || "").trim();

  if (!key) {
    return NextResponse.json(
      { error: "Google Maps API key is missing." },
      { status: 503 }
    );
  }

  if (!state || query.length < 2) {
    return NextResponse.json({ cities: [] });
  }

  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
        },
        body: JSON.stringify({
          input: `${query}, ${state}, USA`,
          includedRegionCodes: ["us"],
          includedPrimaryTypes: ["(cities)"],
        }),
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || "City suggestions unavailable."
      );
    }

    const predictions: Prediction[] = data.suggestions || [];

    const cities = predictions
      .map((item) => {
        const place = item.placePrediction;
        const name = place?.structuredFormat?.mainText?.text;
        const secondary =
          place?.structuredFormat?.secondaryText?.text || "";

        return {
          id: place?.placeId || name || "",
          name: name || "",
          secondary,
        };
      })
      .filter(
        (city) =>
          city.name &&
          city.secondary
            .toLowerCase()
            .includes(state.toLowerCase())
      );

    return NextResponse.json({ cities });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load cities.",
      },
      { status: 502 }
    );
  }
}
