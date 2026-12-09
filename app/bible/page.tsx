
import Link from "next/link";

import {
  getBibleBooks,
  getBibleChapter,
  getBibleChapterCount,
} from "@/lib/bible/reader";

import BibleReaderControls from "@/components/BibleReaderControls";
import BibleVerseExplorer from "@/components/BibleVerseExplorer";

type BiblePageProps = {
  searchParams: Promise<{
    book?: string;
    chapter?: string;
  }>;
};

// =====================================================
// DISCOVER SCRIPTURE
// =====================================================

const SCRIPTURE_TOPICS = [
  {
    icon: "⚖️",
    title: "Justice & Liberation",
    description:
      "Explore oppression, freedom, justice, and the struggle for human dignity.",
    passages: [
      { book: "Exodus", chapter: 3 },
      { book: "Amos", chapter: 5 },
      { book: "Luke", chapter: 4 },
    ],
  },
  {
    icon: "🌱",
    title: "Faith & Doubt",
    description:
      "Explore uncertainty, questioning, belief, and the complexities of faith.",
    passages: [
      { book: "Job", chapter: 3 },
      { book: "Mark", chapter: 9 },
      { book: "John", chapter: 20 },
    ],
  },
  {
    icon: "❤️",
    title: "Love & Relationships",
    description:
      "Discover stories of compassion, loyalty, friendship, and human connection.",
    passages: [
      { book: "Ruth", chapter: 1 },
      { book: "1 Corinthians", chapter: 13 },
      { book: "1 John", chapter: 4 },
    ],
  },
  {
    icon: "👑",
    title: "Power & Leadership",
    description:
      "Examine authority, kingdoms, oppression, leadership, and responsibility.",
    passages: [
      { book: "Daniel", chapter: 7 },
      { book: "1 Samuel", chapter: 8 },
      { book: "Mark", chapter: 10 },
    ],
  },
  {
    icon: "🌍",
    title: "Creation & Humanity",
    description:
      "Explore questions about existence, identity, creation, and human purpose.",
    passages: [
      { book: "Genesis", chapter: 1 },
      { book: "Genesis", chapter: 2 },
      { book: "Psalms", chapter: 8 },
    ],
  },
  {
    icon: "🕊️",
    title: "Hope & Transformation",
    description:
      "Discover perspectives on suffering, resilience, renewal, and hope.",
    passages: [
      { book: "Isaiah", chapter: 40 },
      { book: "Romans", chapter: 12 },
      { book: "Revelation", chapter: 21 },
    ],
  },
  {
    icon: "👩",
    title: "Women in Scripture",
    description:
      "Explore women's stories, leadership, experiences, and voices within Scripture.",
    passages: [
      { book: "Judges", chapter: 4 },
      { book: "Esther", chapter: 4 },
      { book: "Luke", chapter: 10 },
    ],
  },
  {
    icon: "📜",
    title: "Difficult Scriptures",
    description:
      "Engage challenging passages involving violence, morality, power, and interpretation.",
    passages: [
      { book: "Genesis", chapter: 22 },
      { book: "Judges", chapter: 19 },
      { book: "Joshua", chapter: 6 },
    ],
  },
];

// =====================================================
// GUIDED EXPLORATION
// =====================================================

const EXPLORATION_AREAS = [
  {
    icon: "🏛️",
    title: "Historical Context",
    description:
      "What was happening politically, socially, and culturally when this text was written?",
  },
  {
    icon: "👥",
    title: "Original Audience",
    description:
      "Who might this passage have been written for? What concerns or experiences shaped its message?",
  },
  {
    icon: "📖",
    title: "Literary Analysis",
    description:
      "What can its genre, structure, imagery, symbolism, and language help us understand?",
  },
  {
    icon: "💬",
    title: "Theological Perspectives",
    description:
      "How might different theological traditions and communities interpret this passage?",
  },
  {
    icon: "🔗",
    title: "Scripture Connections",
    description:
      "Where else in Scripture do similar themes, ideas, stories, or images appear?",
  },
  {
    icon: "💡",
    title: "Critical Thinking",
    description:
      "What assumptions do we bring to this text? What alternative interpretations should we consider?",
  },
  {
    icon: "✍️",
    title: "Personal Reflection",
    description:
      "How does this passage challenge, influence, or expand your understanding?",
  },
];

// =====================================================
// BIBLE HERO
// =====================================================

function BibleHero() {
  return (
    <header className="relative isolate overflow-hidden bg-[#14213d] text-white">

      {/* Decorative circles */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-28 h-[560px] w-[560px] rounded-full border border-white/10"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-12 h-[440px] w-[440px] rounded-full border border-[#d6a72c]/20"
      />

      <div className="relative mx-auto max-w-7xl px-6 py-14 text-center sm:py-20">

        <p className="text-xs font-black uppercase tracking-[0.25em] text-[#d6a72c] sm:text-sm">
          Scripture × Understanding × Discovery
        </p>

        {/* Open Bible illustration */}

        <svg
          viewBox="0 0 120 80"
          className="mx-auto mt-6 h-20 w-28"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M60 20 Q36 4 10 16 L10 65 Q36 53 60 70 Q84 53 110 65 L110 16 Q84 4 60 20Z"
            fill="#d6a72c"
            fillOpacity="0.12"
            stroke="#d6a72c"
            strokeWidth="2"
          />

          <path
            d="M60 20V70 M20 27Q37 20 49 30 M20 38Q37 31 49 41 M20 49Q37 42 49 52 M71 30Q85 20 100 27 M71 41Q85 31 100 38 M71 52Q85 42 100 49"
            stroke="#e5c779"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          <path
            d="M60 0V8 M43 2L48 10 M77 2L72 10"
            stroke="#d6a72c"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-6xl lg:text-7xl">
          Read Deeper.
          <span className="block text-[#d6a72c]">
            Think Beyond the Text.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-white/75 sm:text-lg">
          Explore the stories, history, cultures, and
          theological perspectives behind Scripture.
          Discover connections, ask difficult questions,
          and develop your own understanding.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">

          {[
            "📖 Read",
            "🏛️ Understand",
            "💭 Question",
            "💡 Discover",
          ].map((item) => (
            <span
              key={item}
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm text-white/90"
            >
              {item}
            </span>
          ))}

        </div>

        <div className="mt-9 flex flex-wrap justify-center gap-3">

          <a
            href="#scripture-reader"
            className="rounded-full bg-[#d6a72c] px-6 py-3 text-sm font-bold text-[#14213d] transition hover:bg-[#edc45d]"
          >
            Start Reading →
          </a>

          <a
            href="#discover-scripture"
            className="rounded-full border border-white/30 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
          >
            Discover Scripture
          </a>

        </div>
      </div>
    </header>
  );
}

// =====================================================
// MAIN BIBLE PAGE
// =====================================================

export default async function BiblePage({
  searchParams,
}: BiblePageProps) {
  const params = await searchParams;

  const baseBooks = getBibleBooks();

  const books = baseBooks.map((book) => ({
    ...book,
    chapters: getBibleChapterCount(book.id),
  }));

  const requestedBook =
    params.book?.toUpperCase() ?? "GEN";

  const book =
    books.find((item) => item.id === requestedBook) ??
    books[0];

  const requestedChapter =
    Number(params.chapter ?? "1");

  const safeChapter =
    Number.isInteger(requestedChapter) &&
    requestedChapter >= 1
      ? requestedChapter
      : 1;

  let chapterNumber = safeChapter;
  let verses;

  try {
    if (chapterNumber > book.chapters) {
      throw new Error("Chapter does not exist.");
    }

    verses = getBibleChapter(book.id, chapterNumber);
  } catch {
    chapterNumber = 1;
    verses = getBibleChapter(book.id, chapterNumber);
  }

  const currentPassage =
    `${book.name} ${chapterNumber}`;

  function normalizeBookName(name: string) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/^first/, "1")
      .replace(/^second/, "2")
      .replace(/^third/, "3")
      .replace(/^psalm$/, "psalms");
  }

  function getPassageLink(
    bookName: string,
    chapter: number
  ) {
    const target = books.find(
      (item) =>
        normalizeBookName(item.name) ===
        normalizeBookName(bookName)
    );

    if (!target || chapter > target.chapters) {
      return null;
    }

    return (
      `/bible?book=${encodeURIComponent(target.id)}` +
      `&chapter=${chapter}#scripture-reader`
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f5ed] text-[#14213d]">

      {/* HERO */}

      <BibleHero />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-8 lg:py-14">

        {/* DISCOVER SCRIPTURE */}

        <section
          id="discover-scripture"
          className="scroll-mt-8"
        >

          <div className="mb-8 text-center">

            <p className="text-xs font-black uppercase tracking-[0.25em] text-[#b58b18]">
              Your Journey Starts Here
            </p>

            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Discover Scripture
            </h2>

            <p className="mx-auto mt-4 max-w-2xl leading-7 text-[#14213d]/65">
              You don't need to know where to begin.
              Choose a topic that interests you and
              discover passages that invite deeper
              reading and exploration.
            </p>

          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {SCRIPTURE_TOPICS.map((topic) => (
              <article
                key={topic.title}
                className="flex flex-col rounded-2xl border border-[#d6a72c]/25 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#d6a72c] hover:shadow-md"
              >

                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#f8f0d8] text-2xl">
                  {topic.icon}
                </div>

                <h3 className="text-lg font-bold">
                  {topic.title}
                </h3>

                <p className="mt-2 flex-1 text-sm leading-6 text-[#14213d]/65">
                  {topic.description}
                </p>

                <div className="mt-5 border-t border-[#14213d]/10 pt-4">

                  <p className="mb-3 text-[10px] font-black uppercase tracking-wider text-[#b58b18]">
                    Suggested Reading
                  </p>

                  <div className="flex flex-wrap gap-2">

                    {topic.passages.map((passage) => {
                      const href = getPassageLink(
                        passage.book,
                        passage.chapter
                      );

                      if (!href) return null;

                      return (
                        <Link
                          key={`${passage.book}-${passage.chapter}`}
                          href={href}
                          className="rounded-full border border-[#d6a72c]/30 bg-[#f8f5ed] px-3 py-1.5 text-xs font-semibold text-[#14213d] transition hover:bg-[#d6a72c]"
                        >
                          {passage.book} {passage.chapter} ↗
                        </Link>
                      );
                    })}

                  </div>
                </div>
              </article>
            ))}

          </div>

        </section>

        {/* SCRIPTURE READER */}

        <section
          id="scripture-reader"
          className="mx-auto mt-16 max-w-5xl scroll-mt-8"
        >

          <div className="mb-6">

            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#b58b18]">
              IdeaBulb Library
            </p>

            <h2 className="mt-2 text-3xl font-black sm:text-4xl">
              Read Scripture
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#14213d]/65 sm:text-base">
              Choose a book and chapter. Take your time,
              notice what stands out, and bring your
              questions into deeper exploration.
            </p>

          </div>

          {/* EXISTING BIBLE CONTROLS */}

          <BibleReaderControls
            books={books}
            initialBook={book.id}
            initialChapter={chapterNumber}
          />

          {/* READING GUIDE */}

          <div className="mt-6 rounded-2xl border border-[#d6a72c]/30 bg-[#fffaf0] p-5 sm:p-6">

            <p className="text-xs font-black uppercase tracking-wider text-[#b58b18]">
              Before You Read
            </p>

            <h3 className="mt-2 text-lg font-bold">
              Read with curiosity.
            </h3>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">

              <div>
                <p className="font-semibold">
                  01. Observe
                </p>

                <p className="mt-1 text-sm leading-6 text-[#14213d]/65">
                  What people, events, images, or
                  repeated words stand out?
                </p>
              </div>

              <div>
                <p className="font-semibold">
                  02. Question
                </p>

                <p className="mt-1 text-sm leading-6 text-[#14213d]/65">
                  What surprises you? What would
                  you like to understand better?
                </p>
              </div>

              <div>
                <p className="font-semibold">
                  03. Consider
                </p>

                <p className="mt-1 text-sm leading-6 text-[#14213d]/65">
                  How might another reader understand
                  this passage differently?
                </p>
              </div>

            </div>
          </div>

          {/* SCRIPTURE TEXT */}

          <section className="mt-6 rounded-2xl border border-[#d6a72c]/30 bg-white p-6 shadow-sm sm:p-10">

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b58b18] sm:text-sm">
              Berean Standard Bible
            </p>

            <h2 className="mt-3 text-3xl font-black sm:text-4xl">
              {currentPassage}
            </h2>

            <div className="my-6 h-px bg-[#d6a72c]/30" />

            <div className="space-y-5">

              {verses.map((verse) => (
                <p
                  key={verse.number}
                  className="text-lg leading-9 text-slate-700"
                >
                  <sup className="mr-2 font-bold text-[#b58b18]">
                    {verse.number}
                  </sup>

                  {verse.text}
                </p>
              ))}

            </div>

            {verses.length === 0 && (
              <p className="mt-6 text-slate-600">
                No verses were found for this chapter.
              </p>
            )}

            {/* CONTINUE READING */}

            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-[#14213d]/10 pt-6">

              {chapterNumber > 1 ? (
                <Link
                  href={`/bible?book=${book.id}&chapter=${chapterNumber - 1}#scripture-reader`}
                  className="rounded-full border border-[#14213d]/20 px-5 py-3 text-sm font-semibold transition hover:bg-[#f8f5ed]"
                >
                  ← Previous Chapter
                </Link>
              ) : (
                <span />
              )}

              {chapterNumber < book.chapters ? (
                <Link
                  href={`/bible?book=${book.id}&chapter=${chapterNumber + 1}#scripture-reader`}
                  className="rounded-full bg-[#14213d] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#243653]"
                >
                  Continue Reading →
                </Link>
              ) : (
                <p className="text-sm text-[#14213d]/65">
                  End of {book.name}
                </p>
              )}

            </div>

          </section>

          {/* GUIDED SCRIPTURE EXPLORATION */}

          <section className="mt-10 overflow-hidden rounded-2xl border border-[#d6a72c]/30 bg-white shadow-sm">

            <div className="bg-[#14213d] p-6 text-white sm:p-8">

              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d6a72c]">
                Beyond the Text
              </p>

              <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                Go deeper into {currentPassage}.
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
                Reading is only the beginning.
                Consider these different approaches
                to understanding the passage before you.
              </p>

            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-8">

              {EXPLORATION_AREAS.map((area) => (
                <article
                  key={area.title}
                  className="rounded-xl border border-[#14213d]/10 bg-[#f8f5ed] p-5"
                >

                  <div className="mb-3 text-2xl">
                    {area.icon}
                  </div>

                  <h3 className="font-bold">
                    {area.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#14213d]/70">
                    {area.description}
                  </p>

                </article>
              ))}

            </div>

            <div className="px-5 pb-7 text-center sm:px-8">

              <a
                href="#verse-explorer"
                className="inline-block rounded-full bg-[#d6a72c] px-6 py-3 text-sm font-bold text-[#14213d] transition hover:bg-[#edc45d]"
              >
                Explore a Passage →
              </a>

            </div>

          </section>

          {/* EXISTING BIBLE VERSE EXPLORER */}

          <section
            id="verse-explorer"
            className="mt-10 scroll-mt-8"
          >

            <div className="mb-5">

              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#b58b18]">
                Scripture Meets Curiosity
              </p>

              <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                Explore with Think
              </h2>

              <p className="mt-3 leading-7 text-[#14213d]/65">
                Select the verses you want to examine
                more closely. Bring your observations,
                questions, and interpretations into
                guided theological exploration.
              </p>

            </div>

            <BibleVerseExplorer
              bookName={book.name}
              chapterNumber={chapterNumber}
              verses={verses}
            />

          </section>

          {/* CONTINUE YOUR JOURNEY */}

          <section className="mt-10 rounded-2xl bg-[#14213d] p-7 text-center text-white sm:p-10">

            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#d6a72c]">
              Continue Your Journey
            </p>

            <h2 className="mt-3 text-2xl font-black sm:text-3xl">
              Your reading doesn't have to end here.
            </h2>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/75">
              Revisit your reflections, explore new
              questions, and continue meaningful
              conversations with spiritual communities.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">

              <Link
                href="/think"
                className="rounded-full bg-[#d6a72c] px-5 py-3 text-sm font-bold text-[#14213d]"
              >
                💭 Think
              </Link>

              <Link
                href="/reflection-tank"
                className="rounded-full border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                📝 Reflection Tank
              </Link>

              <Link
                href="/find-a-connection"
                className="rounded-full border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                ⛪ Find a Connection
              </Link>

            </div>

          </section>

          {/* SCRIPTURE ATTRIBUTION */}

          <footer className="mt-8 text-center text-sm text-[#14213d]/60">
            Scripture text: Berean Standard Bible (BSB).
          </footer>

        </section>

      </main>
    </div>
  );
}
