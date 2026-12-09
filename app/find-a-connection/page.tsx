
"use client";

import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";

type Church = {
  id: string;
  name: string;
  address: string;
  website: string | null;
  mapsUrl: string;
  photoName: string | null;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  denomination: string;
  interests: string[];
  interestLabels?: string[];
  interestStatus: string;
  matchExplanation?: string;
};

const STATES = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
  ["DC", "District of Columbia"],
];

const TRADITIONS = [
  ["all_traditions", "All Traditions"],
  ["baptist", "Baptist"],
  ["methodist", "Methodist"],
  ["catholic", "Catholic"],
  ["presbyterian", "Presbyterian"],
  ["episcopal", "Episcopal"],
  ["lutheran", "Lutheran"],
  ["pentecostal", "Pentecostal"],
  ["nondenominational", "Nondenominational"],
  ["united_church_of_christ", "United Church of Christ"],
  ["other_christian_traditions", "Other"],
];

const INTERESTS = [
  ["all_interests", "All Interests"],
  ["bible_theology", "Bible Study & Theological Discussion"],
  ["worship_prayer", "Worship & Prayer"],
  ["social_justice_service", "Social Justice & Community Service"],
  ["faith_exploration", "Spiritual Exploration"],
  ["community_fellowship", "Community & Fellowship"],
  ["meditation_reflection", "Meditation & Reflection"],
  ["lgbtq_spirituality", "LGBTQ+ & Progressive Spirituality"],
];

const INTEREST_LABELS: Record<string, string> =
  Object.fromEntries(INTERESTS);

const fieldClass =
  "w-full min-w-0 rounded-lg border border-[#DCD8CF] " +
  "bg-white px-3 py-2.5 text-sm font-normal text-[#14213D] " +
  "outline-none focus:border-[#C99400] " +
  "focus:ring-2 focus:ring-[#DCAA25]/20";

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-[#14213D]">
      {label}
      {children}
    </label>
  );
}

// =====================================================
// PHYSICAL CONNECTION HERO BANNER
// =====================================================

function ConnectionHero() {
  const highlights = [
    "📍 Local Connections",
    "🧭 Spiritual Exploration",
    "🤝 Community & Fellowship",
    "♡ Inclusive Discovery",
  ];

  return (
    <header className="relative isolate overflow-hidden bg-[#14213D] text-white">

      {/* Decorative background circles */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-28 h-[420px] w-[420px] rounded-full border border-white/10 sm:h-[560px] sm:w-[560px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-12 h-[320px] w-[320px] rounded-full border border-[#DCAA25]/20 sm:h-[440px] sm:w-[440px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 py-16 text-center sm:py-20 lg:py-24">

        <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#DCAA25] sm:text-sm">
          Discover × Explore × Connect
        </p>

        <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-7xl">
          Find Your Connection{" "}
          <span className="text-[#DCAA25]">
            Locally.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-white/75 sm:text-lg">
          Discover Christian communities, explore meaningful
          spiritual connections, and find opportunities for
          worship, fellowship, and belonging near you.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">

          {highlights.map((highlight) => (
            <span
              key={highlight}
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-medium text-white/90 sm:text-sm"
            >
              {highlight}
            </span>
          ))}

        </div>

      </div>
    </header>
  );
}

// =====================================================
// CHURCH PHOTO
// =====================================================

function ChurchPhoto({
  photoName,
  name,
}: {
  photoName: string | null;
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!photoName || failed) {
    return (
      <div
        className="flex h-full min-h-36 items-center justify-center bg-[#F8F5ED] text-[#C99400]"
        aria-label={`No photo available for ${name}`}
      >
        <svg
          width="54"
          height="54"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2v5m-3-2h6M4 22V11l8-5 8 5v11M2 22h20M9 22v-7h6v7M7 12h.01M17 12h.01" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={`/api/communities/photo?name=${encodeURIComponent(
        photoName
      )}`}
      alt={`${name} church`}
      className="h-full min-h-36 w-full object-cover"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// =====================================================
// MAIN PAGE
// =====================================================

export default function FindAConnectionPage() {
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [radius, setRadius] = useState("25");

  const [tradition, setTradition] =
    useState("all_traditions");

  const [interest, setInterest] =
    useState("all_interests");

  const [results, setResults] =
    useState<Church[]>([]);

  const [selected, setSelected] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchedLocation, setSearchedLocation] =
    useState("");

  async function search(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setNotice("");
    setSearched(false);
    setResults([]);
    setSelected(null);

    const searchCity = city.trim();
    const searchState = state;

    try {
      const params = new URLSearchParams({
        state: searchState,
        city: searchCity,
        radius,
        tradition,
        interest,
      });

      const response = await fetch(
        `/api/communities/search?${params.toString()}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || "Unable to search churches."
        );
      }

      const churches: Church[] = Array.isArray(
        data.results
      )
        ? data.results
        : [];

      setResults(churches);
      setSelected(churches[0]?.id || null);
      setNotice(data.notice || "");

      setSearchedLocation(
        `${searchCity}, ${searchState}`
      );

      setSearched(true);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to search churches."
      );
    } finally {
      setLoading(false);
    }
  }

  const selectedChurch = useMemo(
    () =>
      results.find(
        (church) => church.id === selected
      ) || results[0],
    [results, selected]
  );

  const osmUrl = selectedChurch
    ? (() => {
        const lat = selectedChurch.latitude;
        const lng = selectedChurch.longitude;
        const d = 0.022;

        return (
          "https://www.openstreetmap.org/export/embed.html" +
          `?bbox=${lng - d}%2C${lat - d}%2C` +
          `${lng + d}%2C${lat + d}` +
          `&layer=mapnik&marker=${lat}%2C${lng}`
        );
      })()
    : "";

  return (
    <div className="min-h-screen bg-[#F8F5ED]">

      {/* FULL-WIDTH HERO BANNER */}

      <ConnectionHero />

      <main className="px-4 py-8 text-[#14213D] sm:px-6 lg:py-12">

        <div className="mx-auto max-w-6xl space-y-6">

          {/* SEARCH FORM */}

          <form
            onSubmit={search}
            className="space-y-4 rounded-2xl border border-[#E6BD61] bg-white p-4 shadow-sm sm:p-6"
          >
            <section className="space-y-3">

              <div>
                <h2 className="text-base font-bold">
                  📍 Location
                </h2>

                <p className="text-xs text-[#65758B]">
                  Choose where you want to discover
                  in-person communities.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

                <Field label="State">
                  <select
                    className={fieldClass}
                    value={state}
                    onChange={(e) =>
                      setState(e.target.value)
                    }
                    required
                  >
                    <option value="">
                      Select state
                    </option>

                    {STATES.map(([code, name]) => (
                      <option
                        key={code}
                        value={code}
                      >
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="City">
                  <input
                    className={fieldClass}
                    value={city}
                    onChange={(e) =>
                      setCity(e.target.value)
                    }
                    placeholder="Enter city"
                    required
                    maxLength={100}
                  />
                </Field>

                <Field label="Search Radius">
                  <select
                    className={fieldClass}
                    value={radius}
                    onChange={(e) =>
                      setRadius(e.target.value)
                    }
                  >
                    {[10, 25, 50, 100].map(
                      (miles) => (
                        <option
                          key={miles}
                          value={miles}
                        >
                          {miles} miles
                        </option>
                      )
                    )}
                  </select>
                </Field>

              </div>
            </section>

            <div className="border-t border-[#ECE6DB]" />

            {/* COMMUNITY PREFERENCES */}

            <section className="space-y-3">

              <div>
                <h2 className="text-base font-bold">
                  ⚙ Community Preferences
                </h2>

                <p className="text-xs text-[#65758B]">
                  Explore communities that may match
                  your interests.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                <Field label="Denomination / Tradition">
                  <select
                    className={fieldClass}
                    value={tradition}
                    onChange={(e) =>
                      setTradition(e.target.value)
                    }
                  >
                    {TRADITIONS.map(
                      ([value, label]) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </Field>

                <Field label="Spiritual Interests">
                  <select
                    className={fieldClass}
                    value={interest}
                    onChange={(e) =>
                      setInterest(e.target.value)
                    }
                  >
                    {INTERESTS.map(
                      ([value, label]) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </Field>

              </div>

              {interest === "lgbtq_spirituality" && (
                <p className="rounded-lg bg-[#F8F5ED] px-3 py-2.5 text-xs leading-relaxed text-[#526789]">
                  Explore LGBTQ+ inclusive ministries,
                  progressive Christian communities,
                  diverse theological perspectives,
                  and spaces for spiritual exploration.
                  Individual congregations may differ
                  in their beliefs and practices.
                </p>
              )}

            </section>

            <div className="flex justify-end">

              <button
                type="submit"
                disabled={
                  loading ||
                  !city.trim() ||
                  !state
                }
                className="rounded-full bg-[#DCAA25] px-6 py-2.5 text-sm font-bold text-[#14213D] transition hover:bg-[#E9BB43] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Searching churches…"
                  : "⌕ Search Churches"}
              </button>

            </div>

          </form>

          {/* SEARCH RESULTS */}

          <section
            className="space-y-4"
            aria-live="polite"
            aria-busy={loading}
          >
            <div>

              <h2 className="text-xl font-bold">
                Church Results
              </h2>

              <p className="text-sm text-[#65758B]">
                {searched
                  ? `${results.length} church listings found near ${searchedLocation}`
                  : "Search to discover local congregations."}
              </p>

            </div>

            {loading && (
              <div className="rounded-xl border border-[#E6BD61] bg-white p-5 text-sm text-[#526789]">
                Searching for churches and researching
                communities that match your preferences.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {notice && (
              <p className="rounded-lg border border-[#E6BD61] bg-white px-4 py-3 text-xs leading-relaxed text-[#526789]">
                {notice}
              </p>
            )}

            {searched &&
              results.length === 0 && (
                <div className="rounded-xl border border-[#E6BD61] bg-white p-6 text-sm text-[#526789]">
                  No church listings matched this
                  search. Try a different tradition,
                  spiritual interest, city, or
                  search radius.
                </div>
              )}

            {!searched &&
              !loading &&
              !error && (
                <div className="rounded-xl border border-[#E6BD61] bg-white p-5 text-sm text-[#65758B]">
                  Your church photos, addresses,
                  websites, and directions will
                  appear here.
                </div>
              )}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.85fr)]">

              {/* CHURCH CARDS */}

              <div className="space-y-3">

                {results.map((church) => {

                  const supportedInterests =
                    Array.isArray(church.interests)
                      ? church.interests
                          .filter(
                            (value) =>
                              value !== "all_interests"
                          )
                          .map(
                            (value) =>
                              INTEREST_LABELS[value] ||
                              value.replace(/_/g, " ")
                          )
                      : [];

                  const displayInterests =
                    supportedInterests.length > 0
                      ? supportedInterests
                      : Array.isArray(
                          church.interestLabels
                        )
                        ? church.interestLabels
                        : [];

                  return (
                    <article
                      key={church.id}
                      className={`overflow-hidden rounded-xl border bg-white shadow-sm transition ${
                        selectedChurch?.id === church.id
                          ? "border-[#DCAA25]"
                          : "border-[#E9DFC9]"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row">

                        <button
                          type="button"
                          className="h-44 w-full shrink-0 overflow-hidden text-left sm:h-auto sm:w-44"
                          onClick={() =>
                            setSelected(church.id)
                          }
                          aria-label={`Show ${church.name} on the map`}
                        >
                          <ChurchPhoto
                            key={church.id}
                            photoName={church.photoName}
                            name={church.name}
                          />
                        </button>

                        <div className="min-w-0 flex-1 space-y-2 p-4">

                          <button
                            type="button"
                            className="text-left text-base font-bold text-[#14213D] hover:underline"
                            onClick={() =>
                              setSelected(church.id)
                            }
                          >
                            {church.name}
                          </button>

                          <p className="text-xs leading-relaxed text-[#526789]">
                            {church.address}
                          </p>

                          <p className="text-xs text-[#856410]">
                            {Number.isFinite(
                              church.distanceMiles
                            )
                              ? `${church.distanceMiles.toFixed(1)} miles from city center`
                              : "Distance unavailable"}
                          </p>

                          {/* DENOMINATION */}

                          <div className="flex flex-wrap gap-1.5 text-[11px]">

                            <span className="rounded-full bg-[#F8F5ED] px-2.5 py-1 text-[#14213D]">
                              Denomination:{" "}
                              {church.denomination ||
                                "Not Verified"}
                            </span>

                          </div>

                          {/* SPIRITUAL INTERESTS */}

                          {displayInterests.length > 0 && (
                            <div className="space-y-1.5">

                              <p className="text-[11px] font-semibold text-[#65758B]">
                                Spiritual Interests
                              </p>

                              <div className="flex flex-wrap gap-1.5">

                                {Array.from(
                                  new Set(displayInterests)
                                ).map((label) => (
                                  <span
                                    key={label}
                                    className="rounded-full bg-[#F8F5ED] px-2.5 py-1 text-[11px] text-[#14213D]"
                                  >
                                    {label}
                                  </span>
                                ))}

                              </div>
                            </div>
                          )}

                          {/* RESEARCH EXPLANATION */}

                          {church.matchExplanation && (
                            <p className="text-xs leading-relaxed text-[#526789]">
                              {church.matchExplanation}
                            </p>
                          )}

                          {/* WEBSITE AND DIRECTIONS */}

                          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm font-semibold text-[#946B00]">

                            {church.website && (
                              <a
                                href={church.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                Visit Website ↗
                              </a>
                            )}

                            <a
                              href={church.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              Get Directions ↗
                            </a>

                            <button
                              type="button"
                              onClick={() =>
                                setSelected(church.id)
                              }
                              className="hover:underline"
                            >
                              View on Map
                            </button>

                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}

              </div>

              {/* INTERACTIVE MAP */}

              {selectedChurch && (
                <aside className="h-fit overflow-hidden rounded-xl border border-[#E6BD61] bg-white lg:sticky lg:top-5">

                  <div className="border-b border-[#ECE6DB] p-3">

                    <h3 className="font-bold">
                      Church Map
                    </h3>

                    <p className="truncate text-xs text-[#65758B]">
                      Showing:{" "}
                      {selectedChurch.name}
                    </p>

                  </div>

                  <iframe
                    title={`Map of ${selectedChurch.name}`}
                    src={osmUrl}
                    loading="lazy"
                    className="h-[340px] w-full border-0"
                    referrerPolicy="no-referrer"
                  />

                  <div className="p-3 text-xs text-[#65758B]">
                    Select any church card to change
                    the map location. Map data ©
                    OpenStreetMap contributors.
                  </div>

                </aside>
              )}

            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
