
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Book = {
  id: string;
  name: string;
  chapterCount: number;
};

type Verse = {
  number: number | string;
  text: string;
};

type ScriptureReference = {
  bookName: string;
  chapter: number;
  startVerse: number | null;
  endVerse: number | null;
};

// =====================================================
// SCRIPTURE REFERENCE HELPERS
// =====================================================

function normalizeBookName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/^first\s+/, "1 ")
    .replace(/^second\s+/, "2 ")
    .replace(/^third\s+/, "3 ")
    .replace(/[^a-z0-9]/g, "")
    .replace(/^psalm$/, "psalms");
}

function parseReference(
  reference: string
): ScriptureReference | null {
  const match = reference
    .trim()
    .match(
      /^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-–—]\s*(\d+))?)?$/
    );

  if (!match) return null;

  return {
    bookName: match[1].trim(),
    chapter: Number(match[2]),
    startVerse: match[3] ? Number(match[3]) : null,
    endVerse: match[4]
      ? Number(match[4])
      : match[3]
        ? Number(match[3])
        : null,
  };
}

function findBook(
  books: Book[],
  bookName: string
) {
  const normalized = normalizeBookName(bookName);

  return books.find(
    (item) =>
      normalizeBookName(item.name) === normalized ||
      normalizeBookName(item.id) === normalized
  );
}

// =====================================================
// MINI BIBLE
// =====================================================

export default function MiniBible({
  initialReference,
}: {
  initialReference: string;
}) {
  const [open, setOpen] = useState(false);
  const [books, setBooks] = useState<Book[]>([]);
  const [book, setBook] = useState("");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<Verse[]>([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [booksError, setBooksError] = useState("");
  const [error, setError] = useState("");

  const dailyReference = parseReference(initialReference);

  const dailyBook = dailyReference
    ? findBook(books, dailyReference.bookName)
    : undefined;

  const selectedBook = books.find(
    (item) => item.id === book
  );

  const chapterCount =
    selectedBook?.chapterCount ?? 0;

  const firstBook = books[0];
  const lastBook = books[books.length - 1];

  const isDailyChapter =
    Boolean(dailyBook && dailyReference) &&
    book === dailyBook?.id &&
    chapter === dailyReference?.chapter;

  // =====================================================
  // LOAD AVAILABLE BIBLE BOOKS
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    async function loadBooks() {
      setBooksLoading(true);
      setBooksError("");

      try {
        const response = await fetch("/api/bible");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Could not load Bible books."
          );
        }

        if (
          !Array.isArray(data.books) ||
          data.books.length === 0
        ) {
          throw new Error(
            "The Bible book list is empty."
          );
        }

        if (!cancelled) {
          setBooks(data.books);
        }
      } catch (err) {
        if (!cancelled) {
          setBooksError(
            err instanceof Error
              ? err.message
              : "Could not load Bible books."
          );
        }
      } finally {
        if (!cancelled) {
          setBooksLoading(false);
        }
      }
    }

    void loadBooks();

    return () => {
      cancelled = true;
    };
  }, []);

  // =====================================================
  // SYNCHRONIZE WITH DAILY SCRIPTURE
  // =====================================================

  useEffect(() => {
    if (books.length === 0) return;

    const reference = parseReference(initialReference);

    if (!reference) return;

    const target = findBook(
      books,
      reference.bookName
    );

    if (!target) {
      setError(
        `Could not find ${reference.bookName} in the Bible library.`
      );
      return;
    }

    if (
      reference.chapter < 1 ||
      reference.chapter > target.chapterCount
    ) {
      setError(
        "The daily Scripture chapter could not be found."
      );
      return;
    }

    setError("");
    setBook(target.id);
    setChapter(reference.chapter);
  }, [books, initialReference]);

  // =====================================================
  // LOAD SELECTED CHAPTER
  // =====================================================

  useEffect(() => {
    if (!open || !book) return;

    const controller = new AbortController();
    let cancelled = false;

    async function loadChapter() {
      setLoading(true);
      setError("");
      setVerses([]);

      try {
        const params = new URLSearchParams({
          book,
          chapter: String(chapter),
        });

        const response = await fetch(
          `/api/bible?${params.toString()}`,
          {
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ||
              "Could not load this chapter."
          );
        }

        if (!cancelled) {
          setVerses(
            Array.isArray(data.verses)
              ? data.verses
              : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load Scripture."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadChapter();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, book, chapter]);

  // =====================================================
  // NAVIGATION
  // =====================================================

  function selectBook(bookId: string) {
    setBook(bookId);
    setChapter(1);
  }

  function previousChapter() {
    if (chapter > 1) {
      setChapter(chapter - 1);
      return;
    }

    const index = books.findIndex(
      (item) => item.id === book
    );

    const previous = books[index - 1];

    if (previous) {
      setBook(previous.id);
      setChapter(previous.chapterCount);
    }
  }

  function nextChapter() {
    if (chapter < chapterCount) {
      setChapter(chapter + 1);
      return;
    }

    const index = books.findIndex(
      (item) => item.id === book
    );

    const next = books[index + 1];

    if (next) {
      setBook(next.id);
      setChapter(1);
    }
  }

  function returnToDailyScripture() {
    if (!dailyBook || !dailyReference) return;

    setBook(dailyBook.id);
    setChapter(dailyReference.chapter);
    setOpen(true);
  }

  function isHighlightedVerse(
    verseNumber: number | string
  ) {
    if (!isDailyChapter || !dailyReference) {
      return false;
    }

    if (
      dailyReference.startVerse === null ||
      dailyReference.endVerse === null
    ) {
      return false;
    }

    const number = Number(verseNumber);

    return (
      number >= dailyReference.startVerse &&
      number <= dailyReference.endVerse
    );
  }

  const fullBibleLink = book
    ? `/bible?book=${encodeURIComponent(book)}&chapter=${chapter}#scripture-reader`
    : "/bible";

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <section className="rounded-[2rem] border border-[#d6a72c]/30 bg-white p-7 shadow-sm sm:p-10">

      {/* HEADING */}

      <p className="text-xs font-black uppercase tracking-[0.2em] text-[#8b6b11]">
        Scripture at Your Fingertips
      </p>

      <h2 className="mt-5 text-3xl font-black">
        Mini Bible
      </h2>

      <p className="mt-3 leading-7 text-[#14213d]/70">
        Read today's passage, revisit Scripture,
        or explore another book of the Bible
        without leaving your Reflection Tank.
      </p>

      {/* DAILY SCRIPTURE */}

      <div className="mt-6 rounded-2xl border border-[#d6a72c]/20 bg-[#f8f5ed] p-5">

        <p className="text-xs font-black uppercase tracking-[0.15em] text-[#8b6b11]">
          Today's Scripture
        </p>

        <p className="mt-2 text-xl font-black">
          {initialReference || "Loading today's Scripture..."}
        </p>

        <p className="mt-2 text-sm text-[#14213d]/65">
          Berean Standard Bible
        </p>

      </div>

      {/* OPEN AND CLOSE */}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mt-7 rounded-full bg-[#14213d] px-7 py-4 text-sm font-bold text-white transition hover:bg-[#1c2e52]"
      >
        {open
          ? "Close Mini Bible"
          : "Open Mini Bible"}
      </button>

      {/* SCRIPTURE READER */}

      {open && (
        <div className="mt-7 border-t border-[#e8deca] pt-7">

          {booksLoading && (
            <p className="text-sm text-[#14213d]/65">
              Loading Bible library...
            </p>
          )}

          {booksError && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
            >
              {booksError}
            </p>
          )}

          {books.length > 0 && (
            <>

              {/* BOOK SELECTION */}

              <label className="grid gap-2">

                <span className="text-xs font-black uppercase tracking-wider text-[#8b6b11]">
                  Bible Book
                </span>

                <select
                  value={book}
                  onChange={(event) =>
                    selectBook(event.target.value)
                  }
                  className="rounded-xl border border-[#e8deca] bg-white px-4 py-3"
                >
                  <option value="" disabled>
                    Choose a book
                  </option>

                  {books.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                    >
                      {item.name}
                    </option>
                  ))}

                </select>

              </label>

              {/* CHAPTER SELECTION */}

              <label className="mt-4 grid gap-2">

                <span className="text-xs font-black uppercase tracking-wider text-[#8b6b11]">
                  Chapter
                </span>

                <select
                  value={chapter}
                  disabled={!selectedBook}
                  onChange={(event) =>
                    setChapter(
                      Number(event.target.value)
                    )
                  }
                  className="rounded-xl border border-[#e8deca] bg-white px-4 py-3 disabled:opacity-50"
                >
                  {Array.from(
                    { length: chapterCount },
                    (_, index) => index + 1
                  ).map((number) => (
                    <option
                      key={number}
                      value={number}
                    >
                      Chapter {number}
                    </option>
                  ))}

                </select>

              </label>

              {/* CHAPTER NAVIGATION */}

              <div className="mt-5 flex items-center justify-between gap-2">

                <button
                  type="button"
                  onClick={previousChapter}
                  disabled={
                    loading ||
                    !selectedBook ||
                    (book === firstBook?.id &&
                      chapter === 1)
                  }
                  className="rounded-full border border-[#e8deca] px-4 py-3 text-sm font-bold hover:bg-[#f8f5ed] disabled:opacity-40"
                >
                  ← Previous
                </button>

                <p className="text-center text-sm font-black">
                  {selectedBook
                    ? `${selectedBook.name} ${chapter}`
                    : "Select Scripture"}
                </p>

                <button
                  type="button"
                  onClick={nextChapter}
                  disabled={
                    loading ||
                    !selectedBook ||
                    (book === lastBook?.id &&
                      chapter === chapterCount)
                  }
                  className="rounded-full border border-[#e8deca] px-4 py-3 text-sm font-bold hover:bg-[#f8f5ed] disabled:opacity-40"
                >
                  Next →
                </button>

              </div>

            </>
          )}

          {/* ERRORS */}

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          {/* DAILY READING INDICATOR */}

          {isDailyChapter && !loading && !error && (
            <div className="mt-5 rounded-xl border border-[#d6a72c]/30 bg-[#fff8e5] p-4">

              <p className="text-xs font-black uppercase tracking-wider text-[#8b6b11]">
                Today's Reading
              </p>

              <p className="mt-2 font-bold">
                {initialReference}
              </p>

              <p className="mt-2 text-xs leading-5 text-[#14213d]/65">
                {dailyReference?.startVerse !== null
                  ? "The highlighted verses are part of today's spiritual reflection."
                  : "This entire chapter is part of today's spiritual reflection."}
              </p>

            </div>
          )}

          {/* SCRIPTURE TEXT */}

          {loading ? (
            <p
              role="status"
              className="mt-6 text-sm"
            >
              Loading Scripture...
            </p>
          ) : (
            selectedBook &&
            !error && (
              <div className="mt-6 max-h-[560px] space-y-3 overflow-y-auto rounded-2xl border border-[#e8deca] bg-[#fffdf8] p-4">

                {verses.map((verse) => {
                  const highlighted =
                    isHighlightedVerse(verse.number);

                  return (
                    <p
                      key={verse.number}
                      className={`rounded-lg px-3 py-2 leading-8 ${
                        highlighted
                          ? "border-l-4 border-[#d6a72c] bg-[#fff3cf] text-[#14213d]"
                          : "text-[#53617a]"
                      }`}
                    >
                      <sup className="mr-2 font-black text-[#8b6b11]">
                        {verse.number}
                      </sup>

                      {verse.text}
                    </p>
                  );
                })}

                {verses.length === 0 && (
                  <p className="text-sm text-[#53617a]">
                    No verses were found for this chapter.
                  </p>
                )}

              </div>
            )
          )}

          {/* RETURN TO DAILY SCRIPTURE */}

          <div className="mt-5 space-y-3">

            <button
              type="button"
              disabled={!dailyBook || !dailyReference}
              onClick={returnToDailyScripture}
              className="w-full rounded-full border border-[#d6a72c]/50 px-5 py-3 text-sm font-bold text-[#14213d] transition hover:bg-[#f8f5ed] disabled:opacity-40"
            >
              Return to Today's Scripture
            </button>

            <Link
              href={fullBibleLink}
              className="block w-full rounded-full bg-[#14213d] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1c2e52]"
            >
              Explore in Full Bible →
            </Link>

          </div>

          <p className="mt-5 text-center text-xs text-[#53617a]">
            Scripture text: Berean Standard Bible (BSB).
          </p>

        </div>
      )}

    </section>
  );
}
