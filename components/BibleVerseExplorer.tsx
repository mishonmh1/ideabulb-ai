
"use client";

import { useState } from "react";

type BibleVerse = {
  number: string;
  text: string;
};

type BibleVerseExplorerProps = {
  bookName: string;
  chapterNumber: number;
  verses: BibleVerse[];
};

const EXPLORATION_AREAS = [
  {
    id: "general",
    icon: "💡",
    title: "General Exploration",
    description:
      "Explore the passage's meaning, context, and interpretations.",
    instructions:
      "Explore the historical and literary context, central themes, and different reasonable theological interpretations of this passage.",
  },
  {
    id: "historical",
    icon: "🏛️",
    title: "Historical Context",
    description:
      "Discover the world behind the text.",
    instructions:
      "Explore the historical, political, social, and cultural circumstances surrounding this passage. Distinguish the historical setting of the story from the possible time of composition. Identify relevant historical evidence, scholarly debates, and uncertainties. Do not present disputed historical claims as established facts.",
  },
  {
    id: "audience",
    icon: "👥",
    title: "Original Audience",
    description:
      "Consider who the text was written for and why.",
    instructions:
      "Explore the possible original audience of this passage. Consider their circumstances, cultural assumptions, religious practices, and concerns. Explain how the passage might have been understood in its original setting. Distinguish scholarly reconstruction from established evidence.",
  },
  {
    id: "literary",
    icon: "📖",
    title: "Literary Analysis",
    description:
      "Examine genre, imagery, symbolism, and structure.",
    instructions:
      "Explore the literary genre, structure, symbolism, imagery, repeated language, and narrative techniques in this passage. Consider how its surrounding chapters influence its meaning. Distinguish literary observations from theological interpretations.",
  },
  {
    id: "theological",
    icon: "💬",
    title: "Theological Perspectives",
    description:
      "Discover different ways of interpreting Scripture.",
    instructions:
      "Explore multiple relevant theological interpretations of this passage. Where appropriate, consider historical-critical, traditional Christian, Jewish, womanist, feminist, liberation, and queer theological perspectives. Explain their differences and the assumptions behind them. Do not force every perspective onto the text or present one interpretation as universally authoritative.",
  },
  {
    id: "connections",
    icon: "🔗",
    title: "Scripture Connections",
    description:
      "Discover related passages and continue reading.",
    instructions:
      "Identify relevant passages elsewhere in Scripture that share themes, imagery, language, or literary connections with this passage. Explain why each connection matters. Distinguish direct textual relationships from broader thematic similarities. Recommend three to five passages for further reading and verify their references.",
  },
  {
    id: "critical",
    icon: "🧠",
    title: "Critical Thinking",
    description:
      "Challenge assumptions and examine interpretations.",
    instructions:
      "Guide me through a critical examination of this passage. Identify common assumptions, interpretive challenges, tensions, and alternative readings. Encourage me to evaluate the evidence supporting different interpretations. Ask questions that help me develop my own understanding rather than simply providing a conclusion.",
  },
  {
    id: "reflection",
    icon: "✍️",
    title: "Personal Reflection",
    description:
      "Connect Scripture with your experiences and beliefs.",
    instructions:
      "Guide me through a personal reflection on this passage. Help me consider how its themes might connect with my experiences, values, identity, questions, and beliefs. Respect my freedom to disagree with or question the text. Do not assume that I accept a particular religious belief or that the passage must have a positive personal application.",
  },
];

export default function BibleVerseExplorer({
  bookName,
  chapterNumber,
  verses,
}: BibleVerseExplorerProps) {
  const [scope, setScope] = useState<"chapter" | "verse">(
    "chapter"
  );

  const [selectedVerse, setSelectedVerse] =
    useState("");

  const [selectedArea, setSelectedArea] =
    useState("general");

  const verse = verses.find(
    (item) => item.number === selectedVerse
  );

  const area =
    EXPLORATION_AREAS.find(
      (item) => item.id === selectedArea
    ) ?? EXPLORATION_AREAS[0];

  const chapterReference =
    `${bookName} ${chapterNumber}`;

  const passage =
    scope === "verse" && verse
      ? `${chapterReference}:${verse.number}`
      : chapterReference;

  const canExplore =
    verses.length > 0 &&
    (scope === "chapter" || Boolean(verse));

  function exploreScripture() {
    if (!canExplore) return;

    // Preserve the existing Bible-to-Think integration.
    // For chapter exploration, use the chapter reference
    // instead of placing the entire chapter in the URL.

    const scripture =
      scope === "verse" && verse
        ? verse.text
        : "";

    const prompt = [
      `Help me explore ${passage}.`,
      "Translation: Berean Standard Bible (BSB).",
      `Passage: ${passage}.`,
      `Exploration focus: ${area.title}.`,
      ...(scripture
        ? [`Scripture text: "${scripture}"`]
        : [
            "This is a chapter-level exploration.",
            "Do not invent or reproduce an unverified quotation from the chapter.",
          ]),
      "",
      area.instructions,
      "",
      "Distinguish what the biblical text says from historical evidence, scholarly interpretations, theological perspectives, and personal reflection.",
      "Acknowledge uncertainty and disagreements where appropriate.",
      "Do not invent scholarly sources, historical evidence, or biblical references.",
      "Do not assume I belong to a particular faith tradition.",
      "Use clear and accessible language.",
      "Encourage me to read the surrounding passage and relevant related Scriptures.",
      "Finish with three thoughtful questions that help me continue my own exploration.",
      "Support my thinking rather than telling me what to believe.",
    ].join("\n");

    const params = new URLSearchParams({
      source: "bible",
      reference: passage,
      translation: "Berean Standard Bible",
      scripture,
      prompt,
    });

    window.location.href =
      `/think?${params.toString()}`;
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#d6a72c]/40 bg-white p-5 shadow-sm sm:p-8">

      {/* INTRODUCTION */}

      <p className="text-xs font-black uppercase tracking-[0.2em] text-[#b58b18]">
        IdeaBulb Study Tools
      </p>

      <h3 className="mt-3 text-2xl font-black text-[#14213d] sm:text-3xl">
        Explore Beyond the Text
      </h3>

      <p className="mt-3 leading-7 text-[#14213d]/70">
        Every passage offers an opportunity to
        discover something new. Choose what you
        want to study and how you want to explore it.
      </p>

      {/* STEP ONE: SCRIPTURE SELECTION */}

      <div className="mt-8">

        <p className="text-xs font-black uppercase tracking-wider text-[#b58b18]">
          Step 01
        </p>

        <h4 className="mt-2 text-lg font-bold">
          What would you like to explore?
        </h4>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">

          <button
            type="button"
            aria-pressed={scope === "chapter"}
            onClick={() => setScope("chapter")}
            className={`rounded-xl border p-4 text-left transition ${
              scope === "chapter"
                ? "border-[#14213d] bg-[#14213d] text-white"
                : "border-[#14213d]/15 bg-white text-[#14213d] hover:border-[#d6a72c]"
            }`}
          >
            <span className="block text-xl">
              📖
            </span>

            <span className="mt-2 block font-bold">
              Entire Chapter
            </span>

            <span className="mt-1 block text-sm opacity-75">
              Explore the chapter's broader context
              and central themes.
            </span>
          </button>

          <button
            type="button"
            aria-pressed={scope === "verse"}
            onClick={() => setScope("verse")}
            className={`rounded-xl border p-4 text-left transition ${
              scope === "verse"
                ? "border-[#14213d] bg-[#14213d] text-white"
                : "border-[#14213d]/15 bg-white text-[#14213d] hover:border-[#d6a72c]"
            }`}
          >
            <span className="block text-xl">
              🔍
            </span>

            <span className="mt-2 block font-bold">
              Specific Verse
            </span>

            <span className="mt-1 block text-sm opacity-75">
              Examine a particular verse more closely.
            </span>
          </button>

        </div>

      </div>

      {/* VERSE SELECTION */}

      {scope === "verse" && (
        <div className="mt-5">

          <label
            htmlFor="verse-selection"
            className="mb-2 block text-sm font-semibold text-[#14213d]"
          >
            Select a verse
          </label>

          <select
            id="verse-selection"
            value={selectedVerse}
            onChange={(event) =>
              setSelectedVerse(event.target.value)
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[#14213d] outline-none focus:border-[#d6a72c]"
          >
            <option value="">
              Choose a verse...
            </option>

            {verses.map((item) => (
              <option
                key={item.number}
                value={item.number}
              >
                {chapterReference}:{item.number}
              </option>
            ))}

          </select>

        </div>
      )}

      {/* SELECTED SCRIPTURE PREVIEW */}

      <div className="mt-5 rounded-xl border border-[#d6a72c]/25 bg-[#f8f5ed] p-5">

        <p className="text-xs font-black uppercase tracking-wider text-[#b58b18]">
          Selected Scripture
        </p>

        <p className="mt-2 text-xl font-bold text-[#14213d]">
          {scope === "verse" && !verse
            ? "Choose a verse to begin"
            : passage}
        </p>

        {scope === "verse" && verse && (
          <p className="mt-3 leading-8 text-[#14213d]">
            {verse.text}
          </p>
        )}

        {scope === "chapter" && (
          <p className="mt-2 text-sm leading-6 text-[#14213d]/65">
            Explore this chapter's themes, context,
            and interpretations. Return to the Scripture
            above as you develop your understanding.
          </p>
        )}

        <p className="mt-3 text-xs text-[#14213d]/55">
          Berean Standard Bible (BSB)
        </p>

      </div>

      {/* STEP TWO: EXPLORATION APPROACH */}

      <div className="mt-8 border-t border-[#14213d]/10 pt-7">

        <p className="text-xs font-black uppercase tracking-wider text-[#b58b18]">
          Step 02
        </p>

        <h4 className="mt-2 text-lg font-bold">
          How would you like to explore it?
        </h4>

        <p className="mt-2 text-sm leading-6 text-[#14213d]/65">
          Choose an approach that matches your
          curiosity. There is more than one way
          to engage with Scripture.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

          {EXPLORATION_AREAS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={selectedArea === item.id}
              onClick={() => setSelectedArea(item.id)}
              className={`relative flex min-h-[160px] flex-col rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d6a72c] ${
                selectedArea === item.id
                  ? "border-[#d6a72c] bg-[#fff7df] shadow-sm ring-1 ring-[#d6a72c]"
                  : "border-[#14213d]/10 bg-white hover:-translate-y-0.5 hover:border-[#d6a72c] hover:shadow-sm"
              }`}
            >

              <div className="flex items-center justify-between">

                <span className="text-2xl">
                  {item.icon}
                </span>

                {selectedArea === item.id && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#d6a72c] text-xs font-bold text-[#14213d]">
                    ✓
                  </span>
                )}

              </div>

              <span className="mt-3 block text-sm font-bold leading-6 text-[#14213d]">
                {item.title}
              </span>

              <span className="mt-2 block text-xs leading-5 text-[#14213d]/65">
                {item.description}
              </span>

            </button>
          ))}

        </div>

      </div>

      {/* STEP THREE: BEGIN EXPLORATION */}

      <div className="mt-8 rounded-2xl bg-[#14213d] p-6 text-white">

        <p className="text-xs font-black uppercase tracking-wider text-[#d6a72c]">
          Step 03
        </p>

        <h4 className="mt-2 text-xl font-bold">
          Begin your exploration.
        </h4>

        <div className="mt-4 space-y-2 text-sm text-white/80">

          <p>
            <span className="font-semibold text-white">
              Scripture:
            </span>{" "}
            {scope === "verse" && !verse
              ? "No verse selected"
              : passage}
          </p>

          <p>
            <span className="font-semibold text-white">
              Exploration:
            </span>{" "}
            {area.title}
          </p>

        </div>

        <button
          type="button"
          disabled={!canExplore}
          onClick={exploreScripture}
          className="mt-6 w-full rounded-full bg-[#d6a72c] px-6 py-4 text-sm font-black text-[#14213d] transition hover:bg-[#edc45d] disabled:cursor-not-allowed disabled:opacity-40"
        >
          💡 Explore with Think →
        </button>

        <p className="mt-4 text-center text-xs leading-5 text-white/60">
          IdeaBulb supports your exploration.
          It does not determine what you should believe.
        </p>

      </div>

      <p className="mt-5 text-center text-xs leading-6 text-[#14213d]/60">
        Interpretations can differ across traditions,
        communities, and scholars. Read carefully,
        question thoughtfully, and remain open to discovery.
      </p>

    </section>
  );
}
