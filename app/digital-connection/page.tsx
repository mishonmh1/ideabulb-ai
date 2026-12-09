
"use client";

import { useState } from "react";
import type { FormEvent } from "react";

/* =========================================================
   IDEABULB DIGITAL CONNECTION
   ========================================================= */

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
  pageDate: string | null;
  freshnessLabel: string;
  resourceType: string;
  activityStatus: string;
  relevanceScore: number;

  matchType?: string;
  matchReason?: string;
  verificationStatus?: string;
  evidenceUrl?: string;
};

const TRADITIONS = [
  "All Christian Traditions",
  "African Methodist Episcopal (AME)",
  "African Methodist Episcopal Zion (AME Zion)",
  "Anglican",
  "Baptist",
  "Catholic",
  "Church of God in Christ (COGIC)",
  "Church of Christ",
  "Episcopal",
  "Lutheran",
  "Methodist",
  "Metropolitan Community Church",
  "Nondenominational",
  "Orthodox Christianity",
  "Pentecostal",
  "Presbyterian",
  "Seventh-day Adventist",
  "United Church of Christ",
  "Other Christian Traditions",
];

const INTERESTS = [
  {
    name: "Bible & Theology",
    icon: "📖",
    description: "Scripture, study and theological discussion",
    legacyValue: "Bible Study & Theological Discussion",
  },
  {
    name: "Worship & Prayer",
    icon: "🙏",
    description: "Worship services and prayer gatherings",
    legacyValue: "Worship & Prayer",
  },
  {
    name: "Community & Fellowship",
    icon: "🤝",
    description: "Relationships, belonging and fellowship",
    legacyValue: "Community & Fellowship",
  },
  {
    name: "Spiritual Growth",
    icon: "🌱",
    description: "Discipleship, formation and mentorship",
    legacyValue: "Spiritual Growth",
  },
  {
    name: "Faith Exploration",
    icon: "🧭",
    description: "Questions, deconstruction and discovery",
    legacyValue: "Faith & Deconstruction",
  },
  {
    name: "Social Justice & Service",
    icon: "⚖️",
    description: "Advocacy, outreach and community service",
    legacyValue: "Social Justice & Community Service",
  },
  {
    name: "Meditation & Reflection",
    icon: "☀️",
    description: "Contemplation and spiritual reflection",
    legacyValue: "Meditation & Reflection",
  },
  {
    name: "LGBTQ+ Spirituality",
    icon: "🌈",
    description: "Faith, identity and spiritual belonging",
    legacyValue: "LGBTQ+ Spirituality",
  },
];

const EXPERIENCES = [
  "All Experiences",
  "Online Communities & Groups",
  "Worship & Livestreams",
  "Classes & Workshops",
  "Podcasts & Media",
  "Spiritual Resources",
];

const LEGACY_EXPERIENCES: Record<string, string> = {
  "All Experiences": "All Programs",
  "Online Communities & Groups": "Online Faith Communities",
  "Worship & Livestreams": "Online Worship Services",
  "Classes & Workshops": "Online Spiritual Workshops",
  "Podcasts & Media": "Podcasts",
  "Spiritual Resources": "All Programs",
};

const SEARCH_EXAMPLES = [
  "The Faith Community",
  "I am questioning my faith",
  "Find a virtual Bible study",
  "Black Christian online communities",
  "Explore Christian spiritual practices",
];

const fieldClass =
  "w-full min-w-0 rounded-xl border border-[#DCD8CF] " +
  "bg-white px-4 py-3 text-sm text-[#14213D] " +
  "outline-none transition focus:border-[#DCAA25] " +
  "focus:ring-2 focus:ring-[#DCAA25]/20";

/* =========================================================
   HELPER FUNCTIONS
   ========================================================= */

function safeUrl(value?: string | null): string {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (
      url.protocol === "https:" ||
      url.protocol === "http:"
    ) {
      return url.toString();
    }

    return "";
  } catch {
    return "";
  }
}

function cleanText(value?: string | null): string {
  if (!value) return "";

  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rdquo;/g, "”")
    .replace(/&ldquo;/g, "“")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

function meaningfulValue(value?: string | null) {
  if (!value) return false;

  return ![
    "unknown",
    "not verified",
    "not specified",
    "unconfirmed",
    "not available",
    "n/a",
    "all interests",
    "all programs",
    "all communities",
    "all christian traditions",
  ].includes(value.trim().toLowerCase());
}

function websiteDomain(value?: string) {
  try {
    return new URL(value || "")
      .hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/* =========================================================
   SEARCH FIELD
   ========================================================= */

function SearchField({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-xs font-semibold text-[#14213D]">
      {label}

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        disabled={disabled}
        className={fieldClass}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

/* =========================================================
   COMMUNITY IMAGE
   ========================================================= */

function CommunityImage({
  image,
  name,
}: {
  image: string | null;
  name: string;
}) {
  const [failed, setFailed] = useState(false);
  const imageUrl = safeUrl(image);

  if (!imageUrl || failed) {
    return (
      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-[#14213D] sm:h-28 sm:w-28">
        <span
          aria-hidden="true"
          className="text-4xl"
        >
          🌐
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6E0D4] bg-white sm:h-28 sm:w-28">
      <img
        src={imageUrl}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain p-2"
      />
    </div>
  );
}

/* =========================================================
   HORIZONTAL COMMUNITY RESULT
   ========================================================= */

function CommunityCard({
  community,
}: {
  community: DigitalCommunity;
}) {
  const name =
    cleanText(community.name) || "Digital Resource";

  const description =
    cleanText(community.description);

  const website = safeUrl(community.website);

  const onlineUrl =
    safeUrl(community.onlineUrl) || website;

  const evidenceUrl =
    safeUrl(community.evidenceUrl);

  const domain = websiteDomain(
    website || onlineUrl
  );

  const details = [
    {
      label: "Christian Tradition",
      value: community.denomination,
    },
    {
      label: "Ministry Focus",
      value: community.focus,
    },
    {
      label: "Online Experience",
      value: community.programType,
    },
    {
      label: "Affirmation",
      value: community.affirmation,
    },
    {
      label: "Schedule",
      value: community.schedule,
    },
  ].filter((detail) =>
    meaningfulValue(detail.value)
  );

  return (
    <article className="rounded-2xl border border-[#E6E0D4] bg-white p-5 shadow-sm transition hover:border-[#DCAA25]/60 sm:p-6">

      <div className="flex flex-col gap-5 sm:flex-row">

        <CommunityImage
          key={community.image || community.id}
          image={community.image}
          name={name}
        />

        <div className="min-w-0 flex-1 space-y-3">

          <div className="flex flex-wrap items-center gap-2">

            <span className="rounded-full bg-[#F8F5ED] px-3 py-1 text-xs font-semibold text-[#856410]">
              {cleanText(community.resourceType) ||
                "Digital Resource"}
            </span>

            {community.matchType === "direct" && (
              <span className="text-xs font-bold text-[#856410]">
                Direct Match
              </span>
            )}

          </div>

          <div>
            <h3 className="break-words text-xl font-bold leading-snug text-[#14213D]">
              {name}
            </h3>

            {domain && (
              <p className="mt-1 break-all text-xs text-[#65758B]">
                {domain}
              </p>
            )}
          </div>

          <p className="break-words text-sm leading-relaxed text-[#526789]">
            {description ||
              "Visit this resource to learn more about its ministry, programs and opportunities to connect."}
          </p>

          {details.length > 0 && (
            <div className="grid gap-3 rounded-xl bg-[#F8F5ED] p-4 sm:grid-cols-2">

              {details.map((detail) => (
                <div key={detail.label}>
                  <p className="text-[11px] font-semibold text-[#65758B]">
                    {detail.label}
                  </p>

                  <p className="mt-1 text-xs font-medium text-[#14213D]">
                    {cleanText(detail.value)}
                  </p>
                </div>
              ))}

            </div>
          )}

          {community.matchReason && (
            <div className="border-l-2 border-[#DCAA25] pl-3">

              <p className="text-xs font-bold text-[#14213D]">
                Why this result appears
              </p>

              <p className="mt-1 text-sm leading-relaxed text-[#526789]">
                {cleanText(community.matchReason)}
              </p>

            </div>
          )}

          {community.verificationStatus && (
            <p className="text-xs text-[#65758B]">
              {cleanText(
                community.verificationStatus
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">

            {onlineUrl && (
              <a
                href={onlineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#E9BB43]"
              >
                Explore Online ↗
              </a>
            )}

            {website && website !== onlineUrl && (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[#DCAA25] px-5 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-[#F8F5ED]"
              >
                Visit Website ↗
              </a>
            )}

            {evidenceUrl && (
              <a
                href={evidenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#856410] hover:underline"
              >
                Supporting Source ↗
              </a>
            )}

          </div>

        </div>

      </div>

    </article>
  );
}

/* =========================================================
   MAIN DIGITAL CONNECTION PAGE
   ========================================================= */

export default function DigitalConnectionPage() {
  const [keyword, setKeyword] = useState("");

  const [tradition, setTradition] = useState(
    "All Christian Traditions"
  );

  const [focus, setFocus] = useState(
    "All Interests"
  );

  const [experience, setExperience] = useState(
    "All Experiences"
  );

  const [affirming, setAffirming] =
    useState(false);

  const [results, setResults] =
    useState<DigitalCommunity[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [searched, setSearched] =
    useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [preferencesOpen, setPreferencesOpen] =
    useState(false);

  const sortedResults = [...results].sort(
    (a, b) =>
      (b.relevanceScore || 0) -
      (a.relevanceScore || 0)
  );

  const directMatches = sortedResults.filter(
    (item) => item.matchType === "direct"
  );

  const relatedMatches = sortedResults.filter(
    (item) => item.matchType === "related"
  );

  const otherResults = sortedResults.filter(
    (item) =>
      item.matchType !== "direct" &&
      item.matchType !== "related"
  );

  /* =======================================================
     SEARCH REQUEST
     ======================================================= */

  async function search(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setNotice("");
    setResults([]);
    setSearched(false);

    try {
      const selectedInterest = INTERESTS.find(
        (item) => item.name === focus
      );

      const params = new URLSearchParams({
        keyword: keyword.trim(),

        tradition,

        focus:
          selectedInterest?.legacyValue ||
          "All Interests",

        programType:
          LEGACY_EXPERIENCES[experience] ||
          "All Programs",

        affirming: affirming
          ? "Discover Affirming Communities"
          : "All Communities",

        freshness: "Any Time",

        interest: focus,

        experience,
      });

      const response = await fetch(
        `/api/digital-communities/search?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal: AbortSignal.timeout(45000),
        }
      );

      const contentType =
        response.headers.get("content-type") || "";

      if (!contentType.includes("application/json")) {
        throw new Error(
          `Unexpected server response (${response.status}).`
        );
      }

      const data = await response.json();

      if (response.status === 429) {
        const minutes = Math.max(
          1,
          Math.ceil(
            Number(data.retryAfter || 60) / 60
          )
        );

        throw new Error(
          `You have reached your current search limit. Please try again in approximately ${minutes} minute(s).`
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Unable to discover digital communities."
        );
      }

      const communities: DigitalCommunity[] =
        Array.isArray(data.results)
          ? data.results
          : Array.isArray(data.communities)
          ? data.communities
          : [];

      setResults(communities);

      setNotice(
        typeof data.notice === "string"
          ? data.notice
          : ""
      );

      setSearched(true);

    } catch (err) {
      if (
        err instanceof Error &&
        (
          err.name === "TimeoutError" ||
          err.name === "AbortError"
        )
      ) {
        setError(
          "Discovery took longer than expected. Please try again."
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again."
        );
      }

    } finally {
      setLoading(false);
    }
  }

  function resetFilters() {
    if (loading) return;

    setKeyword("");
    setTradition("All Christian Traditions");
    setFocus("All Interests");
    setExperience("All Experiences");
    setAffirming(false);
    setResults([]);
    setError("");
    setNotice("");
    setSearched(false);
    setPreferencesOpen(false);
  }

  /* =======================================================
     PAGE LAYOUT
     ======================================================= */

  return (
    <div className="min-h-screen bg-[#F8F5ED] text-[#14213D]">

      {/* HERO SECTION */}

      <section className="relative overflow-hidden bg-[#14213D]">

        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full border border-white/10"
        />

        <div
          aria-hidden="true"
          className="absolute -right-10 -top-10 h-72 w-72 rounded-full border border-[#DCAA25]/20"
        />

        <div className="relative mx-auto max-w-6xl px-6 py-14 text-center sm:py-20">

          <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-[#DCAA25]">
            Discover × Explore × Connect
          </p>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Find Your Connection{" "}
            <span className="text-[#DCAA25]">
              Online.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
            Discover Christian communities, explore
            meaningful questions, deepen your
            understanding and find opportunities
            to connect beyond geographical boundaries.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">

            {[
              "🌐 Worldwide Connections",
              "🧭 Spiritual Exploration",
              "💬 Meaningful Conversations",
              "♡ Inclusive Discovery",
            ].map((item) => (
              <span
                key={item}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/90"
              >
                {item}
              </span>
            ))}

          </div>

        </div>

      </section>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 lg:py-10">

        {/* SEARCH FORM */}

        <form
          onSubmit={search}
          className="space-y-7 rounded-2xl border border-[#E6BD61] bg-white p-5 shadow-sm sm:p-8"
        >

          <div>

            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#856410]">
              Your Journey. Your Discovery.
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              🌐 Discover Digital Communities
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#65758B]">
              Search for a community, ministry,
              spiritual interest or question.
              You do not need to know exactly
              what you are looking for.
            </p>

          </div>

          {/* NATURAL LANGUAGE SEARCH */}

          <div className="space-y-3">

            <label
              htmlFor="digital-keyword"
              className="text-sm font-semibold"
            >
              What are you looking for?
            </label>

            <div className="relative">

              <span
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-[#856410]"
              >
                ⌕
              </span>

              <input
                id="digital-keyword"
                type="text"
                value={keyword}
                onChange={(event) =>
                  setKeyword(event.target.value)
                }
                placeholder="Search a community, ministry, topic or question..."
                maxLength={250}
                disabled={loading}
                className={`${fieldClass} py-4 pl-12`}
              />

            </div>

            <div className="flex flex-wrap gap-2">

              <span className="self-center text-xs text-[#65758B]">
                Try:
              </span>

              {SEARCH_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    setKeyword(example)
                  }
                  className="rounded-full border border-[#E6E0D4] bg-[#F8F5ED] px-3 py-1.5 text-xs text-[#526789] transition hover:border-[#DCAA25] hover:text-[#14213D] disabled:opacity-50"
                >
                  {example}
                </button>
              ))}

            </div>

          </div>

          <div className="border-t border-[#ECE6DB]" />

          {/* MINISTRY INTERESTS */}

          <div className="space-y-4">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>
                <h3 className="text-base font-bold">
                  What interests you?
                </h3>

                <p className="mt-1 text-xs text-[#65758B]">
                  Choose an area to explore, or
                  discover without a specific preference.
                </p>
              </div>

              <button
                type="button"
                disabled={loading}
                aria-pressed={
                  focus === "All Interests"
                }
                onClick={() =>
                  setFocus("All Interests")
                }
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  focus === "All Interests"
                    ? "bg-[#14213D] text-white"
                    : "border border-[#DCD8CF] bg-white text-[#14213D]"
                }`}
              >
                All Interests
              </button>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">

              {INTERESTS.map((interest) => {
                const selected =
                  focus === interest.name;

                return (
                  <button
                    key={interest.name}
                    type="button"
                    disabled={loading}
                    aria-pressed={selected}
                    onClick={() =>
                      setFocus(
                        selected
                          ? "All Interests"
                          : interest.name
                      )
                    }
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-[#14213D] bg-[#14213D] text-white"
                        : "border-[#E6E0D4] bg-[#F8F5ED] text-[#14213D] hover:border-[#DCAA25]"
                    }`}
                  >

                    <span className="text-2xl">
                      {interest.icon}
                    </span>

                    <p className="mt-3 text-sm font-bold leading-snug">
                      {interest.name}
                    </p>

                    <p
                      className={`mt-2 text-xs leading-relaxed ${
                        selected
                          ? "text-white/70"
                          : "text-[#65758B]"
                      }`}
                    >
                      {interest.description}
                    </p>

                  </button>
                );
              })}

            </div>

          </div>

          {/* OPTIONAL PREFERENCES */}

          <div className="overflow-hidden rounded-xl border border-[#E6E0D4] bg-[#F8F5ED]">

            <button
              type="button"
              aria-expanded={preferencesOpen}
              aria-controls="digital-preferences"
              onClick={() =>
                setPreferencesOpen(
                  !preferencesOpen
                )
              }
              className="flex w-full items-center justify-between gap-4 p-5 text-left"
            >

              <div>

                <h3 className="text-sm font-bold">
                  ⚙ Personalize Your Discovery
                </h3>

                <p className="mt-1 text-xs text-[#65758B]">
                  Optional community preferences
                </p>

              </div>

              <span className="text-xl font-semibold text-[#856410]">
                {preferencesOpen ? "−" : "+"}
              </span>

            </button>

            {preferencesOpen && (
              <div
                id="digital-preferences"
                className="space-y-5 border-t border-[#E6E0D4] p-5"
              >

                <div className="grid gap-4 sm:grid-cols-2">

                  <SearchField
                    label="Christian Tradition"
                    value={tradition}
                    options={TRADITIONS}
                    onChange={setTradition}
                    disabled={loading}
                  />

                  <SearchField
                    label="Type of Experience"
                    value={experience}
                    options={EXPERIENCES}
                    onChange={setExperience}
                    disabled={loading}
                  />

                </div>

                <label className="flex cursor-pointer items-start gap-3">

                  <input
                    type="checkbox"
                    checked={affirming}
                    onChange={(event) =>
                      setAffirming(
                        event.target.checked
                      )
                    }
                    disabled={loading}
                    className="mt-1 h-4 w-4 accent-[#DCAA25]"
                  />

                  <div>

                    <p className="text-sm font-semibold">
                      LGBTQ+ Affirming Communities
                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-[#65758B]">
                      Request communities with
                      LGBTQ+ affirming practices
                      or policies. Confirm these
                      directly with the organization.
                    </p>

                  </div>

                </label>

              </div>
            )}

          </div>

          {/* SEARCH ACTIONS */}

          <div className="flex flex-wrap items-center justify-end gap-3">

            <button
              type="button"
              onClick={resetFilters}
              disabled={loading}
              className="rounded-full border border-[#DCD8CF] px-6 py-3 text-sm font-semibold text-[#526789] transition hover:bg-[#F8F5ED] disabled:opacity-50"
            >
              Reset
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-[#DCAA25] px-7 py-3 text-sm font-bold text-[#14213D] transition hover:bg-[#E9BB43] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Discovering Communities..."
                : "⌕ Discover Communities"}
            </button>

          </div>

        </form>

        {/* RESULTS */}

        <section
          aria-live="polite"
          aria-busy={loading}
          className="space-y-6"
        >

          <div>

            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#856410]">
              Explore Beyond Boundaries
            </p>

            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
              Your Discovery Results
            </h2>

            <p className="mt-2 text-sm text-[#65758B]">

              {loading
                ? "Searching for relevant communities and resources..."
                : searched
                ? `${results.length} digital ${
                    results.length === 1
                      ? "connection"
                      : "connections"
                  } found.`
                : "Discover communities and resources that reflect your interests."}

            </p>

          </div>

          {/* ERROR STATE */}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700"
            >
              <p className="font-bold">
                Discovery unavailable
              </p>

              <p className="mt-2">
                {error}
              </p>
            </div>
          )}

          {/* LOADING STATE */}

          {loading && (
            <div className="space-y-4">

              <div className="rounded-xl border border-[#E6E0D4] bg-white p-5">

                <div className="flex items-center gap-4">

                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E6E0D4] border-t-[#DCAA25]" />

                  <div>
                    <p className="text-sm font-bold">
                      Exploring digital connections
                    </p>

                    <p className="mt-1 text-xs text-[#65758B]">
                      Looking for resources related
                      to your search and preferences.
                    </p>
                  </div>

                </div>

              </div>

              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse gap-5 rounded-2xl border border-[#E6E0D4] bg-white p-6"
                >

                  <div className="h-24 w-24 shrink-0 rounded-xl bg-[#E6E0D4]" />

                  <div className="flex-1 space-y-4">

                    <div className="h-3 w-1/4 rounded bg-[#E6E0D4]" />

                    <div className="h-6 w-3/4 rounded bg-[#E6E0D4]" />

                    <div className="h-3 w-full rounded bg-[#E6E0D4]" />

                    <div className="h-3 w-4/5 rounded bg-[#E6E0D4]" />

                    <div className="h-9 w-36 rounded-full bg-[#F8F5ED]" />

                  </div>

                </div>
              ))}

            </div>
          )}

          {/* INITIAL STATE */}

          {!searched && !loading && !error && (
            <div className="rounded-2xl border border-[#E6E0D4] bg-white px-6 py-14 text-center">

              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#F8F5ED] text-4xl">
                🧭
              </div>

              <h3 className="mt-5 text-xl font-bold">
                Your Next Connection Starts Here
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#65758B]">
                Whether you are exploring your faith,
                searching for a community or simply
                curious about spirituality,
                IdeaBulb welcomes you to discover
                at your own pace.
              </p>

              <p className="mt-5 text-xs font-semibold text-[#856410]">
                Explore. Learn. Reflect. Connect.
              </p>

            </div>
          )}

          {/* EMPTY RESULTS */}

          {searched &&
            !loading &&
            results.length === 0 && (
              <div className="rounded-2xl border border-[#E6BD61] bg-white px-6 py-12 text-center">

                <span className="text-4xl">
                  🔎
                </span>

                <h3 className="mt-4 text-lg font-bold">
                  No Relevant Connections Found
                </h3>

                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#65758B]">
                  Try describing what you are looking
                  for differently or removing some
                  optional preferences.
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-full bg-[#DCAA25] px-6 py-3 text-sm font-bold text-[#14213D]"
                >
                  Start a New Discovery
                </button>

              </div>
            )}

          {/* DIRECT MATCHES */}

          {!loading &&
            directMatches.length > 0 && (
              <div className="space-y-4">

                <div>
                  <h3 className="text-lg font-bold">
                    Direct Matches
                  </h3>

                  <p className="mt-1 text-xs text-[#65758B]">
                    Results identified as direct
                    matches to your search.
                  </p>
                </div>

                {directMatches.map((community) => (
                  <CommunityCard
                    key={community.id}
                    community={community}
                  />
                ))}

              </div>
            )}

          {/* RELATED DISCOVERIES */}

          {!loading &&
            relatedMatches.length > 0 && (
              <div className="space-y-4">

                <div>
                  <h3 className="text-lg font-bold">
                    Related Communities & Resources
                  </h3>

                  <p className="mt-1 text-xs text-[#65758B]">
                    Additional opportunities
                    connected to your interests.
                  </p>
                </div>

                {relatedMatches.map((community) => (
                  <CommunityCard
                    key={community.id}
                    community={community}
                  />
                ))}

              </div>
            )}

          {/* GENERAL DISCOVERY RESULTS */}

          {!loading &&
            otherResults.length > 0 && (
              <div className="space-y-4">

                <h3 className="text-lg font-bold">
                  Communities & Resources
                </h3>

                {otherResults.map((community) => (
                  <CommunityCard
                    key={community.id}
                    community={community}
                  />
                ))}

              </div>
            )}

          {/* SEARCH NOTICE */}

          {searched && !loading && notice && (
            <div className="rounded-xl border border-[#E6E0D4] bg-white p-4 text-xs leading-relaxed text-[#65758B]">
              {cleanText(notice)}
            </div>
          )}

          {searched && !loading && (
            <p className="mx-auto max-w-3xl px-2 text-center text-xs leading-relaxed text-[#65758B]">
              Community affiliations, schedules,
              participation opportunities and
              affirmation policies should be
              confirmed directly with each
              organization. Search classifications
              may be incomplete.
            </p>
          )}

        </section>

        {/* MISSION SECTION */}

        <section className="rounded-2xl bg-[#14213D] px-6 py-12 text-center">

          <span className="text-3xl">
            💡
          </span>

          <h2 className="mt-4 text-xl font-bold text-white sm:text-2xl">
            Connection Without{" "}
            <span className="text-[#DCAA25]">
              Boundaries.
            </span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/75">
            IdeaBulb believes spiritual exploration
            should be accessible regardless of
            location, background, identity or
            personal beliefs. Digital Connection
            currently focuses on Christian
            communities and resources, welcoming
            everyone to explore, learn and connect
            at their own pace.
          </p>

        </section>

        <p className="pb-4 text-center text-xs leading-relaxed text-[#65758B]">
          Web discovery powered by Brave Search.
          IdeaBulb provides discovery resources
          and does not independently endorse
          every listed community.
        </p>

      </main>

    </div>
  );
}
