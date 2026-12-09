
"use client";

import MiniBible from "@/components/MiniBible";
import DailyReflection from "@/components/DailyReflection";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { createClient } from "@/lib/supabase/client";

// =====================================================
// TYPES
// =====================================================

type EntryType =
  | "think_exploration"
  | "daily_reflection"
  | "free_writing"
  | "scripture_journal"
  | "saved_question"
  | "spiritual_journey";

type ThinkTankEntry = {
  id: string;
  title: string;
  original_idea: string;
  entry_type: EntryType;
  scripture_reference: string | null;
  thinking_response: {
    explore?: string;
    challenge?: string;
    reflect?: string;
    create?: string;
    reflectionQuestions?: string[];
  } | null;
  reflection_question: string | null;
  personal_reflection: string | null;
  ai_reflection_response: string | null;
  created_at: string;
};

type WritingDraft = {
  type: EntryType;
  title: string;
  scripture: string;
  question: string;
  reflection: string;
};

// =====================================================
// ENTRY CATEGORIES
// =====================================================

const ENTRY_LABELS: Record<EntryType, string> = {
  think_exploration: "Think Exploration",
  daily_reflection: "Daily Reflection",
  free_writing: "Free Writing",
  scripture_journal: "Scripture Journal",
  saved_question: "Questions to Revisit",
  spiritual_journey: "Spiritual Journey",
};

const WRITING_TOOLS = [
  {
    type: "free_writing",
    icon: "✍️",
    title: "Free Writing",
    description:
      "Write freely about whatever is on your mind. No AI. No predetermined questions.",
    placeholder:
      "What's on your mind today?",
  },
  {
    type: "scripture_journal",
    icon: "📖",
    title: "Scripture Journal",
    description:
      "Record your observations, questions, and personal understanding of Scripture.",
    placeholder:
      "What did you notice while reading this passage? What questions or interpretations emerged?",
  },
  {
    type: "saved_question",
    icon: "🔖",
    title: "Questions to Revisit",
    description:
      "Preserve the theological and spiritual questions you are still wrestling with.",
    placeholder:
      "What are you questioning? Why does this question matter to you?",
  },
  {
    type: "spiritual_journey",
    icon: "🌱",
    title: "Spiritual Journey",
    description:
      "Document how your beliefs, experiences, and understanding evolve over time.",
    placeholder:
      "What has changed in your understanding? What are you discovering about yourself and your beliefs?",
  },
] as const;

const FILTERS: {
  value: EntryType | "all";
  label: string;
}[] = [
  { value: "all", label: "All Entries" },
  { value: "think_exploration", label: "Think" },
  { value: "daily_reflection", label: "Daily" },
  { value: "free_writing", label: "Free Writing" },
  { value: "scripture_journal", label: "Scripture" },
  { value: "saved_question", label: "Questions" },
  { value: "spiritual_journey", label: "Journey" },
];

const DRAFT_KEY = "ideabulb_personal_writing_draft";
const OLD_DRAFT_KEY = "ideabulb_daily_reflection_draft";
const THINK_DRAFT_KEY = "ideabulb_pending_think_tank_entry";

function makeTitle(text: string) {
  const cleaned = text.trim();

  return cleaned.length > 75
    ? `${cleaned.slice(0, 72)}...`
    : cleaned;
}

function getEntryLabel(type: EntryType) {
  return ENTRY_LABELS[type] ?? "Saved Reflection";
}

// =====================================================
// REFLECTION TANK PAGE
// =====================================================

export default function ReflectionTankPage() {
  const [entries, setEntries] = useState<ThinkTankEntry[]>([]);
  const [dailyScripture, setDailyScripture] = useState("");

  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [expandedId, setExpandedId] =
    useState<string | null>(null);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  // Writing editor

  const [writingType, setWritingType] =
    useState<EntryType | null>(null);

  const [writingTitle, setWritingTitle] = useState("");
  const [writingScripture, setWritingScripture] = useState("");
  const [writingQuestion, setWritingQuestion] = useState("");
  const [reflectionText, setReflectionText] = useState("");

  const [savingReflection, setSavingReflection] =
    useState(false);

  // Search and filtering

  const [search, setSearch] = useState("");

  const [filter, setFilter] =
    useState<EntryType | "all">("all");

  // Editing saved entries

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editReflection, setEditReflection] = useState("");
  const [editScripture, setEditScripture] = useState("");

  const [savingEdit, setSavingEdit] = useState(false);

  const loadingRef = useRef(false);

  // =====================================================
  // LOAD SAVED ENTRIES
  // =====================================================

  const loadEntries = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setSignedIn(false);
        setEntries([]);
        return;
      }

      setSignedIn(true);

      const userId = authData.user.id;

      // Recover pending Think exploration.

      const pendingDraft =
        sessionStorage.getItem(THINK_DRAFT_KEY);

      if (pendingDraft) {
        try {
          const draft = JSON.parse(pendingDraft);

          const { error: saveError } = await supabase
            .from("think_tank_entries")
            .insert({
              user_id: userId,
              title: draft.title,
              original_idea: draft.original_idea,
              entry_type: "think_exploration",
              scripture_reference:
                draft.scripture_reference ?? null,
              thinking_response:
                draft.thinking_response ?? null,
              reflection_question:
                draft.reflection_question ?? null,
              personal_reflection:
                draft.personal_reflection ?? null,
              ai_reflection_response:
                draft.ai_reflection_response ?? null,
            });

          if (saveError) throw saveError;

          sessionStorage.removeItem(THINK_DRAFT_KEY);

          setNotice(
            "Your pending Think exploration has been saved."
          );
        } catch (draftError) {
          console.error(
            "Pending Think entry save failed:",
            draftError
          );

          setError(
            "Your pending Think entry could not be saved. The draft has been retained."
          );
        }
      }

      const { data, error: queryError } = await supabase
        .from("think_tank_entries")
        .select(
          "id, title, original_idea, entry_type, scripture_reference, thinking_response, reflection_question, personal_reflection, ai_reflection_response, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setEntries((data ?? []) as ThinkTankEntry[]);
    } catch (err) {
      console.error("Reflection Tank load error:", err);

      setError(
        "We couldn't load your Reflection Tank. Please try again."
      );
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  // =====================================================
  // RESTORE PERSONAL WRITING DRAFTS
  // =====================================================

  useEffect(() => {
    try {
      const savedDraft =
        sessionStorage.getItem(DRAFT_KEY);

      if (savedDraft) {
        const draft =
          JSON.parse(savedDraft) as WritingDraft;

        const validTypes = [
          "daily_reflection",
          "free_writing",
          "scripture_journal",
          "saved_question",
          "spiritual_journey",
        ];

        if (validTypes.includes(draft.type)) {
          setWritingType(draft.type);
          setWritingTitle(draft.title ?? "");
          setWritingScripture(draft.scripture ?? "");
          setWritingQuestion(draft.question ?? "");
          setReflectionText(draft.reflection ?? "");

          setNotice(
            "Your unfinished reflection has been restored."
          );

          return;
        }
      }

      // Recover drafts created by the previous version.

      const oldDraft =
        sessionStorage.getItem(OLD_DRAFT_KEY);

      if (oldDraft) {
        const draft = JSON.parse(oldDraft);

        const question = String(draft.question ?? "");

        const scriptureMatch = question.match(
          /^Scripture:\s*(.+)$/m
        );

        setWritingType("daily_reflection");
        setWritingTitle(
          makeTitle(question) || "Daily Reflection"
        );

        setWritingQuestion(question);
        setWritingScripture(
          scriptureMatch?.[1]?.trim() ?? ""
        );

        setReflectionText(
          String(draft.reflection ?? "")
        );

        setNotice(
          "Your previous daily reflection draft has been restored."
        );
      }
    } catch (err) {
      console.error("Draft recovery error:", err);

      setError(
        "Your previous writing draft could not be restored."
      );
    }
  }, []);

  // Preserve unfinished writing during navigation.

  useEffect(() => {
    if (!writingType) return;

    try {
      const draft: WritingDraft = {
        type: writingType,
        title: writingTitle,
        scripture: writingScripture,
        question: writingQuestion,
        reflection: reflectionText,
      };

      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify(draft)
      );
    } catch (err) {
      console.error("Draft storage error:", err);
    }
  }, [
    writingType,
    writingTitle,
    writingScripture,
    writingQuestion,
    reflectionText,
  ]);

  // =====================================================
  // WRITING TOOLS
  // =====================================================

  function scrollToEditor() {
    window.setTimeout(() => {
      document
        .getElementById("reflection-writing-editor")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }, 100);
  }

  function canReplaceDraft() {
    if (!writingType) return true;

    if (!reflectionText.trim() && !writingTitle.trim()) {
      return true;
    }

    return window.confirm(
      "You have an unfinished entry. Start a new entry and replace this draft?"
    );
  }

  function chooseQuestion(question: string) {
    if (!canReplaceDraft()) return;

    const questionMatch = question.match(
      /^Question:\s*(.+)$/m
    );

    setWritingType("daily_reflection");

    setWritingTitle(
      makeTitle(questionMatch?.[1] ?? question)
    );

    setWritingScripture(dailyScripture);
    setWritingQuestion(question);
    setReflectionText("");

    setError("");
    setNotice("");

    scrollToEditor();
  }

  function startWriting(type: EntryType) {
    if (!canReplaceDraft()) return;

    setWritingType(type);
    setWritingTitle("");
    setWritingScripture("");
    setWritingQuestion("");
    setReflectionText("");

    setError("");
    setNotice("");

    scrollToEditor();
  }

  function clearDraft() {
    setWritingType(null);
    setWritingTitle("");
    setWritingScripture("");
    setWritingQuestion("");
    setReflectionText("");

    try {
      sessionStorage.removeItem(DRAFT_KEY);
      sessionStorage.removeItem(OLD_DRAFT_KEY);
    } catch (err) {
      console.error("Draft cleanup error:", err);
    }
  }

  function cancelWriting() {
    if (
      (reflectionText.trim() || writingTitle.trim()) &&
      !window.confirm(
        "Discard this unfinished reflection?"
      )
    ) {
      return;
    }

    clearDraft();
    setError("");
  }

  // =====================================================
  // SAVE PERSONAL REFLECTION
  // =====================================================

  async function saveReflection() {
    if (!writingType || savingReflection) return;

    const title = writingTitle.trim();
    const reflection = reflectionText.trim();
    const scripture = writingScripture.trim();

    if (!title) {
      setError("Please give your entry a title.");
      return;
    }

    if (
      !reflection &&
      writingType !== "saved_question"
    ) {
      setError(
        "Write a few thoughts before saving your entry."
      );
      return;
    }

    setSavingReflection(true);
    setError("");
    setNotice("");

    try {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        const draft: WritingDraft = {
          type: writingType,
          title,
          scripture,
          question: writingQuestion,
          reflection,
        };

        sessionStorage.setItem(
          DRAFT_KEY,
          JSON.stringify(draft)
        );

        setSignedIn(false);

        setError(
          "Sign in or create an account to save this entry. Your unfinished draft will remain in this browser tab."
        );

        return;
      }

      const { error: insertError } = await supabase
        .from("think_tank_entries")
        .insert({
          user_id: authData.user.id,
          title,
          entry_type: writingType,
          scripture_reference: scripture || null,
          original_idea:
            writingType === "daily_reflection"
              ? writingQuestion || title
              : title,
          thinking_response: null,
          reflection_question:
            writingType === "daily_reflection"
              ? writingQuestion || null
              : writingType === "saved_question"
                ? title
                : null,
          personal_reflection: reflection || null,
          ai_reflection_response: null,
        });

      if (insertError) throw insertError;

      clearDraft();

      setFilter("all");
      setSearch("");

      setNotice(
        "Your entry has been saved to your Reflection Tank."
      );

      await loadEntries();
    } catch (err) {
      console.error("Reflection save error:", err);

      setError(
        "We couldn't save your entry. Your writing has been retained. Please try again."
      );
    } finally {
      setSavingReflection(false);
    }
  }

  // =====================================================
  // EDIT SAVED ENTRY
  // =====================================================

  function startEditing(entry: ThinkTankEntry) {
    setEditingId(entry.id);
    setEditTitle(entry.title);
    setEditReflection(entry.personal_reflection ?? "");
    setEditScripture(entry.scripture_reference ?? "");

    setError("");
    setNotice("");
  }

  async function saveEdit(id: string) {
    const title = editTitle.trim();
    const reflection = editReflection.trim();
    const scripture = editScripture.trim();

    if (!title) {
      setError("Please enter a title.");
      return;
    }

    setSavingEdit(true);
    setError("");
    setNotice("");

    try {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Authentication required.");
      }

      const { data, error: updateError } = await supabase
        .from("think_tank_entries")
        .update({
          title,
          personal_reflection: reflection || null,
          scripture_reference: scripture || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", authData.user.id)
        .select("id")
        .single();

      if (updateError || !data) {
        throw updateError ?? new Error("Entry not found.");
      }

      setEntries((previous) =>
        previous.map((entry) =>
          entry.id === id
            ? {
                ...entry,
                title,
                personal_reflection: reflection || null,
                scripture_reference: scripture || null,
              }
            : entry
        )
      );

      setEditingId(null);
      setNotice("Your changes have been saved.");
    } catch (err) {
      console.error("Entry update error:", err);

      setError(
        "We couldn't save your changes. Please try again."
      );
    } finally {
      setSavingEdit(false);
    }
  }

  // =====================================================
  // DELETE SAVED ENTRY
  // =====================================================

  async function deleteEntry(id: string) {
    if (
      !window.confirm(
        "Delete this Reflection Tank entry? This cannot be undone."
      )
    ) {
      return;
    }

    setDeletingId(id);
    setError("");
    setNotice("");

    try {
      const supabase = createClient();

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Authentication required.");
      }

      const { data, error: deleteError } = await supabase
        .from("think_tank_entries")
        .delete()
        .eq("id", id)
        .eq("user_id", authData.user.id)
        .select("id")
        .single();

      if (deleteError || !data) {
        throw deleteError ?? new Error("Entry not found.");
      }

      setEntries((previous) =>
        previous.filter((entry) => entry.id !== id)
      );

      if (expandedId === id) setExpandedId(null);
      if (editingId === id) setEditingId(null);

      setNotice("Entry deleted.");
    } catch (err) {
      console.error("Entry delete error:", err);

      setError(
        "We couldn't delete that entry. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  }

  // =====================================================
  // REFLECTION LIBRARY
  // =====================================================

  const thinkCount = entries.filter(
    (entry) => entry.entry_type === "think_exploration"
  ).length;

  const personalCount = entries.filter(
    (entry) => entry.entry_type !== "think_exploration"
  ).length;

  const dailyCount = entries.filter(
    (entry) => entry.entry_type === "daily_reflection"
  ).length;

  const normalizedSearch = search.trim().toLowerCase();

  const filteredEntries = entries.filter((entry) => {
    const matchesFilter =
      filter === "all" || entry.entry_type === filter;

    const searchableText = [
      entry.title,
      entry.original_idea,
      entry.personal_reflection,
      entry.reflection_question,
      entry.scripture_reference,
      entry.ai_reflection_response,
      entry.thinking_response?.explore,
      entry.thinking_response?.challenge,
      entry.thinking_response?.reflect,
      entry.thinking_response?.create,
      getEntryLabel(entry.entry_type),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch ||
      searchableText.includes(normalizedSearch);

    return matchesFilter && matchesSearch;
  });

  const activeWritingTool = WRITING_TOOLS.find(
    (tool) => tool.type === writingType
  );

  const wordCount = reflectionText.trim()
    ? reflectionText.trim().split(/\s+/).length
    : 0;

  // =====================================================
  // PAGE INTERFACE
  // =====================================================

  return (
    <main className="min-h-screen bg-[#f8f5ed] text-[#14213d]">

      <section className="mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-8">

        {/* PAGE HEADING */}

        <header className="mx-auto max-w-3xl text-center">

          <p className="text-xs font-black uppercase tracking-[0.22em] text-[#8b6b11]">
            Your Journey × Your Thoughts × Your Growth
          </p>

          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-6xl">
            The{" "}
            <span className="text-[#d6a72c]">
              Reflection Tank.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-[#14213d]/70 sm:text-lg">
            A personal space to question, reflect,
            preserve your thoughts, and discover
            how your understanding evolves.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">

            {[
              "Your Voice",
              "Your Questions",
              "Your Understanding",
            ].map((item) => (
              <span
                key={item}
                className="rounded-full border border-[#d6a72c]/30 bg-white/60 px-4 py-2 text-xs font-semibold"
              >
                {item}
              </span>
            ))}

          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">

            <a
              href="#personal-writing"
              className="rounded-full bg-[#14213d] px-6 py-3 text-sm font-bold text-white hover:bg-[#1c2e52]"
            >
              Start Writing →
            </a>

            <a
              href="#reflection-library"
              className="rounded-full border border-[#14213d]/20 px-6 py-3 text-sm font-bold hover:bg-white"
            >
              My Reflection Library
            </a>

          </div>

        </header>

        {/* DAILY REFLECTION AND MINI BIBLE */}

        <div className="mt-10 grid items-start gap-5 lg:grid-cols-2">

          <DailyReflection
            onChooseQuestion={chooseQuestion}
            onDailyScriptureChange={setDailyScripture}
          />

          <MiniBible
            initialReference={dailyScripture}
          />

        </div>

        {/* PERSONAL WRITING TOOLS */}

        <section
          id="personal-writing"
          className="mt-12 scroll-mt-8"
        >

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#8b6b11]">
            Your Personal Writing Space
          </p>

          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
            Make room for your thoughts.
          </h2>

          <p className="mt-3 max-w-2xl leading-7 text-[#14213d]/65">
            Not every question needs an immediate answer.
            Sometimes you simply need space to think,
            write, and discover what matters to you.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {WRITING_TOOLS.map((tool) => (
              <button
                key={tool.type}
                type="button"
                aria-pressed={writingType === tool.type}
                onClick={() => startWriting(tool.type)}
                className={`flex min-h-[220px] flex-col rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-[#d6a72c] hover:shadow-md ${
                  writingType === tool.type
                    ? "border-[#d6a72c] ring-1 ring-[#d6a72c]"
                    : "border-[#d6a72c]/25"
                }`}
              >

                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f8f0d8] text-2xl">
                  {tool.icon}
                </span>

                <span className="mt-4 text-lg font-black">
                  {tool.title}
                </span>

                <span className="mt-2 flex-1 text-sm leading-6 text-[#14213d]/65">
                  {tool.description}
                </span>

                <span className="mt-5 text-sm font-bold text-[#8b6b11]">
                  Start writing →
                </span>

              </button>
            ))}

          </div>

          <p className="mt-4 text-sm text-[#14213d]/55">
            These writing tools do not generate AI responses.
            Your reflections remain in your own words.
          </p>

        </section>

        {/* WRITING EDITOR */}

        {writingType && (
          <section
            id="reflection-writing-editor"
            className="mt-8 scroll-mt-8 overflow-hidden rounded-[2rem] border border-[#d6a72c]/30 bg-white shadow-sm"
          >

            <div className="bg-[#14213d] p-6 text-white sm:p-8">

              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#d6a72c]">
                Your Personal Writing Space
              </p>

              <h2 className="mt-3 text-2xl font-black sm:text-3xl">
                {getEntryLabel(writingType)}
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/75">
                Take your time. There is no required
                conclusion or correct answer.
              </p>

            </div>

            <div className="p-5 sm:p-8">

              {writingQuestion && (
                <div className="mb-6 rounded-xl border border-[#d6a72c]/25 bg-[#f8f5ed] p-5">

                  <p className="text-xs font-black uppercase tracking-wider text-[#8b6b11]">
                    Reflection Prompt
                  </p>

                  <p className="mt-3 whitespace-pre-wrap leading-7">
                    {writingQuestion}
                  </p>

                </div>
              )}

              <label className="block text-sm font-bold">

                {writingType === "saved_question"
                  ? "Your question"
                  : "Entry title"}

                <input
                  value={writingTitle}
                  onChange={(event) =>
                    setWritingTitle(event.target.value)
                  }
                  maxLength={200}
                  placeholder={
                    writingType === "saved_question"
                      ? "What question are you wrestling with?"
                      : "Give your reflection a title..."
                  }
                  className="mt-2 w-full rounded-xl border border-[#14213d]/15 px-4 py-3 font-normal outline-none focus:border-[#d6a72c]"
                />

              </label>

              <label className="mt-5 block text-sm font-bold">

                Scripture reference (optional)

                <input
                  value={writingScripture}
                  onChange={(event) =>
                    setWritingScripture(event.target.value)
                  }
                  maxLength={200}
                  placeholder="Example: Daniel 7:13–14"
                  className="mt-2 w-full rounded-xl border border-[#14213d]/15 px-4 py-3 font-normal outline-none focus:border-[#d6a72c]"
                />

              </label>

              <label className="mt-5 block text-sm font-bold">

                Your thoughts

                {writingType === "saved_question" && (
                  <span className="ml-2 font-normal text-[#14213d]/50">
                    (optional)
                  </span>
                )}

                <textarea
                  value={reflectionText}
                  onChange={(event) =>
                    setReflectionText(event.target.value)
                  }
                  placeholder={
                    activeWritingTool?.placeholder ??
                    "What does this passage or question mean to you?"
                  }
                  rows={9}
                  className="mt-2 w-full resize-y rounded-2xl border border-[#14213d]/15 bg-[#f8f5ed]/60 p-5 font-normal leading-8 outline-none focus:border-[#d6a72c] focus:ring-2 focus:ring-[#d6a72c]/20"
                />

              </label>

              <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-[#14213d]/55">

                <span>
                  Your words. No AI assistance.
                </span>

                <span>
                  {wordCount}{" "}
                  {wordCount === 1 ? "word" : "words"}
                </span>

              </div>

              <div className="mt-6 flex flex-wrap gap-3">

                <button
                  type="button"
                  disabled={savingReflection}
                  onClick={() => void saveReflection()}
                  className="rounded-full bg-[#14213d] px-6 py-3 text-sm font-bold text-white hover:bg-[#1c2e52] disabled:opacity-50"
                >
                  {savingReflection
                    ? "Saving..."
                    : "Save to My Reflection Tank"}
                </button>

                <button
                  type="button"
                  disabled={savingReflection}
                  onClick={cancelWriting}
                  className="rounded-full border border-[#14213d]/20 px-6 py-3 text-sm font-semibold hover:bg-[#f8f5ed] disabled:opacity-50"
                >
                  Cancel
                </button>

              </div>

              {!signedIn && !loading && (
                <div className="mt-5 rounded-xl bg-[#f8f5ed] p-4 text-sm leading-6">

                  <p>
                    You can write without an account.
                    Sign in to save your entry permanently.
                    Your unfinished draft is retained
                    in this browser tab.
                  </p>

                  <div className="mt-3 flex gap-4">

                    <a
                      href="/login"
                      className="font-bold underline"
                    >
                      Sign In
                    </a>

                    <a
                      href="/signup"
                      className="font-bold underline"
                    >
                      Create Account
                    </a>

                  </div>

                </div>
              )}

            </div>

          </section>
        )}

        {/* NOTICES AND ERRORS */}

        {notice && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-[#d6a72c]/30 bg-white p-4 text-sm font-semibold"
          >
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >

            {error}

            <button
              type="button"
              onClick={() => void loadEntries()}
              className="ml-3 font-semibold underline"
            >
              Refresh entries
            </button>

          </div>
        )}

        {/* REFLECTION LIBRARY */}

        <section
          id="reflection-library"
          className="mt-14 scroll-mt-8 border-t border-[#14213d]/10 pt-10"
        >

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#8b6b11]">
            Your Growing Collection
          </p>

          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
            Your Reflection Library
          </h2>

          <p className="mt-3 max-w-2xl leading-7 text-[#14213d]/65">
            Revisit your questions, remember your discoveries,
            and see how your understanding changes over time.
          </p>

          {/* LOADING */}

          {loading && (
            <div className="mt-6 rounded-2xl bg-white p-10 text-center">

              <p className="font-semibold">
                Opening your Reflection Tank...
              </p>

            </div>
          )}

          {/* SIGNED OUT */}

          {!loading && !signedIn && (
            <div className="mt-6 rounded-[2rem] border border-[#d6a72c]/30 bg-white p-8 sm:p-10">

              <h3 className="text-2xl font-black">
                Your ideas belong here.
              </h3>

              <p className="mt-4 max-w-2xl leading-7 text-[#14213d]/70">
                Create an account to preserve your reflections,
                organize your Scripture journal, and revisit
                your saved Think explorations.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">

                <a
                  href="/signup"
                  className="rounded-full bg-[#14213d] px-6 py-3 text-sm font-bold text-white"
                >
                  Create Free Account
                </a>

                <a
                  href="/login"
                  className="rounded-full border border-[#14213d]/20 px-6 py-3 text-sm font-bold hover:bg-[#f8f5ed]"
                >
                  Sign In
                </a>

              </div>

            </div>
          )}

          {/* SIGNED IN */}

          {!loading && signedIn && (
            <>

              {/* LIBRARY STATISTICS */}

              <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">

                {[
                  {
                    label: "Saved Entries",
                    value: entries.length,
                  },
                  {
                    label: "Personal Reflections",
                    value: personalCount,
                  },
                  {
                    label: "Think Explorations",
                    value: thinkCount,
                  },
                  {
                    label: "Daily Reflections",
                    value: dailyCount,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#d6a72c]/20 bg-white p-5"
                  >

                    <p className="text-3xl font-black">
                      {stat.value}
                    </p>

                    <p className="mt-2 text-xs font-semibold text-[#14213d]/60 sm:text-sm">
                      {stat.label}
                    </p>

                  </div>
                ))}

              </div>

              {/* SEARCH AND FILTERS */}

              <div className="mt-7 rounded-2xl border border-[#d6a72c]/20 bg-white p-5">

                <label className="block text-sm font-bold">

                  Search your library

                  <input
                    type="search"
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search titles, Scripture, questions, and reflections..."
                    className="mt-3 w-full rounded-xl border border-[#14213d]/15 bg-[#f8f5ed]/50 px-4 py-3 font-normal outline-none focus:border-[#d6a72c]"
                  />

                </label>

                <div className="mt-4 flex flex-wrap gap-2">

                  {FILTERS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={filter === item.value}
                      onClick={() => setFilter(item.value)}
                      className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
                        filter === item.value
                          ? "border-[#14213d] bg-[#14213d] text-white"
                          : "border-[#14213d]/15 bg-white hover:border-[#d6a72c]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}

                </div>

              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">

                <p className="text-sm text-[#14213d]/60">
                  Showing {filteredEntries.length} of{" "}
                  {entries.length} saved entries
                </p>

                <a
                  href="/think"
                  className="rounded-full bg-[#d6a72c] px-5 py-3 text-sm font-bold hover:bg-[#e3b83d]"
                >
                  + Explore a New Idea
                </a>

              </div>

              {/* EMPTY LIBRARY */}

              {entries.length === 0 && (
                <div className="mt-6 rounded-[2rem] border border-dashed border-[#14213d]/20 bg-white p-10 text-center">

                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#d6a72c]/15 text-3xl">
                    ✦
                  </div>

                  <h3 className="mt-5 text-2xl font-black">
                    Every journey begins somewhere.
                  </h3>

                  <p className="mx-auto mt-3 max-w-xl leading-7 text-[#14213d]/65">
                    Write your first reflection, save a question,
                    or explore an idea with Think.
                    This is your space to grow.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      startWriting("free_writing")
                    }
                    className="mt-6 rounded-full bg-[#14213d] px-6 py-3 text-sm font-bold text-white"
                  >
                    Write Your First Entry
                  </button>

                </div>
              )}

              {/* NO MATCHING RESULTS */}

              {entries.length > 0 &&
                filteredEntries.length === 0 && (
                  <div className="mt-6 rounded-2xl bg-white p-8 text-center">

                    <h3 className="text-xl font-bold">
                      No matching entries
                    </h3>

                    <p className="mt-3 text-sm text-[#14213d]/65">
                      Try a different search or category.
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setFilter("all");
                      }}
                      className="mt-5 rounded-full border border-[#14213d]/20 px-5 py-3 text-sm font-bold"
                    >
                      Clear Filters
                    </button>

                  </div>
                )}

              {/* SAVED ENTRIES */}

              <div className="mt-6 grid items-start gap-5 md:grid-cols-2">

                {filteredEntries.map((entry) => {
                  const expanded =
                    expandedId === entry.id;

                  const editing =
                    editingId === entry.id;

                  const sections = [
                    ["Explore", entry.thinking_response?.explore],
                    ["Challenge", entry.thinking_response?.challenge],
                    ["Reflect", entry.thinking_response?.reflect],
                    ["Create", entry.thinking_response?.create],
                  ] as const;

                  return (
                    <article
                      key={entry.id}
                      className="overflow-hidden rounded-2xl border border-[#14213d]/10 bg-white shadow-sm"
                    >

                      <div className="p-6">

                        {/* ENTRY METADATA */}

                        <div className="flex flex-wrap items-center justify-between gap-2">

                          <span className="rounded-full bg-[#f8f5ed] px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-[#8b6b11]">
                            {getEntryLabel(entry.entry_type)}
                          </span>

                          <span className="text-xs text-[#14213d]/50">
                            {new Date(
                              entry.created_at
                            ).toLocaleDateString()}
                          </span>

                        </div>

                        {/* EDIT MODE */}

                        {editing ? (
                          <div className="mt-5 space-y-4">

                            <label className="block text-sm font-bold">

                              Entry title

                              <input
                                value={editTitle}
                                onChange={(event) =>
                                  setEditTitle(event.target.value)
                                }
                                maxLength={200}
                                className="mt-2 w-full rounded-xl border border-[#14213d]/20 p-3 font-normal outline-none focus:border-[#d6a72c]"
                              />

                            </label>

                            <label className="block text-sm font-bold">

                              Scripture reference

                              <input
                                value={editScripture}
                                onChange={(event) =>
                                  setEditScripture(event.target.value)
                                }
                                maxLength={200}
                                className="mt-2 w-full rounded-xl border border-[#14213d]/20 p-3 font-normal outline-none focus:border-[#d6a72c]"
                              />

                            </label>

                            <label className="block text-sm font-bold">

                              Your reflection

                              <textarea
                                value={editReflection}
                                onChange={(event) =>
                                  setEditReflection(event.target.value)
                                }
                                rows={6}
                                className="mt-2 w-full rounded-xl border border-[#14213d]/20 p-3 font-normal leading-7 outline-none focus:border-[#d6a72c]"
                              />

                            </label>

                            <div className="flex flex-wrap gap-3">

                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() =>
                                  void saveEdit(entry.id)
                                }
                                className="rounded-full bg-[#14213d] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
                              >
                                {savingEdit
                                  ? "Saving..."
                                  : "Save Changes"}
                              </button>

                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() =>
                                  setEditingId(null)
                                }
                                className="rounded-full border border-[#14213d]/20 px-5 py-3 text-sm font-semibold"
                              >
                                Cancel
                              </button>

                            </div>

                          </div>
                        ) : (
                          <>

                            {/* ENTRY PREVIEW */}

                            <h3 className="mt-4 break-words text-2xl font-black">
                              {entry.title}
                            </h3>

                            {entry.scripture_reference && (
                              <p className="mt-3 text-sm font-bold text-[#8b6b11]">
                                📖 {entry.scripture_reference}
                              </p>
                            )}

                            {entry.entry_type ===
                              "think_exploration" &&
                              entry.original_idea && (
                                <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#14213d]/70">
                                  {entry.original_idea}
                                </p>
                              )}

                            {entry.personal_reflection &&
                              !expanded && (
                                <div className="mt-4 rounded-xl bg-[#f8f5ed] p-4">

                                  <p className="text-[10px] font-black uppercase tracking-wider text-[#8b6b11]">
                                    Your Reflection
                                  </p>

                                  <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#14213d]/75">
                                    {entry.personal_reflection}
                                  </p>

                                </div>
                              )}

                            {/* ENTRY ACTIONS */}

                            <div className="mt-5 flex flex-wrap gap-2">

                              <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() =>
                                  setExpandedId(
                                    expanded
                                      ? null
                                      : entry.id
                                  )
                                }
                                className="rounded-full bg-[#14213d] px-4 py-2.5 text-xs font-bold text-white"
                              >
                                {expanded
                                  ? "Show Less"
                                  : "Read Entry"}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  startEditing(entry)
                                }
                                className="rounded-full border border-[#14213d]/20 px-4 py-2.5 text-xs font-semibold hover:bg-[#f8f5ed]"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                disabled={
                                  deletingId === entry.id
                                }
                                onClick={() =>
                                  void deleteEntry(entry.id)
                                }
                                className="rounded-full border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                {deletingId === entry.id
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>

                            </div>

                            {/* EXPANDED ENTRY */}

                            {expanded && (
                              <div className="mt-6 space-y-6 border-t border-[#14213d]/10 pt-6">

                                {entry.reflection_question && (
                                  <div>

                                    <h4 className="font-black">
                                      Reflection Question
                                    </h4>

                                    <p className="mt-2 whitespace-pre-wrap break-words leading-7 text-[#14213d]/70">
                                      {entry.reflection_question}
                                    </p>

                                  </div>
                                )}

                                {/* USER'S OWN WORDS FIRST */}

                                {entry.personal_reflection && (
                                  <div className="rounded-xl bg-[#f8f5ed] p-5">

                                    <h4 className="font-black">
                                      Your Reflection
                                    </h4>

                                    <p className="mt-3 whitespace-pre-wrap break-words leading-8 text-[#14213d]/80">
                                      {entry.personal_reflection}
                                    </p>

                                  </div>
                                )}

                                {/* SAVED THINK CONTENT */}

                                {sections.map(
                                  ([heading, content]) =>
                                    content ? (
                                      <div key={heading}>

                                        <h4 className="font-black">
                                          {heading}
                                        </h4>

                                        <div className="prose prose-slate mt-2 max-w-none break-words text-sm leading-7">

                                          <ReactMarkdown>
                                            {content}
                                          </ReactMarkdown>

                                        </div>

                                      </div>
                                    ) : null
                                )}

                                {Boolean(
                                  entry.thinking_response
                                    ?.reflectionQuestions?.length
                                ) && (
                                  <div>

                                    <h4 className="font-black">
                                      Questions for Further Reflection
                                    </h4>

                                    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7">

                                      {entry.thinking_response
                                        ?.reflectionQuestions?.map(
                                          (question, index) => (
                                            <li key={index}>
                                              {question}
                                            </li>
                                          )
                                        )}

                                    </ul>

                                  </div>
                                )}

                                {entry.ai_reflection_response && (
                                  <div>

                                    <h4 className="font-black">
                                      IdeaBulb&apos;s Saved Response
                                    </h4>

                                    <div className="prose prose-slate mt-2 max-w-none break-words text-sm leading-7">

                                      <ReactMarkdown>
                                        {entry.ai_reflection_response}
                                      </ReactMarkdown>

                                    </div>

                                  </div>
                                )}

                              </div>
                            )}

                          </>
                        )}

                      </div>

                    </article>
                  );
                })}

              </div>

            </>
          )}

        </section>

        {/* CONTINUE YOUR JOURNEY */}

        <section className="mt-12 rounded-2xl bg-[#14213d] p-7 text-center text-white sm:p-10">

          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#d6a72c]">
            Continue Your Journey
          </p>

          <h2 className="mt-3 text-2xl font-black sm:text-3xl">
            Growth is not always about finding answers.
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/75">
            Sometimes growth means asking better questions,
            revisiting old beliefs, and making room for
            perspectives you have not considered before.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">

            <a
              href="/think"
              className="rounded-full bg-[#d6a72c] px-5 py-3 text-sm font-bold text-[#14213d]"
            >
              Explore with Think
            </a>

            <a
              href="/bible"
              className="rounded-full border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Discover Scripture
            </a>

            <a
              href="/find-a-connection"
              className="rounded-full border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              Find a Connection
            </a>

          </div>

        </section>

      </section>

      {/* FOOTER */}

      <footer className="border-t border-[#14213d]/10 px-6 py-8 text-center text-xs tracking-wide text-[#14213d]/45">
        THINK BEYOND THE PROMPT. · IDEABULB.AI
      </footer>

    </main>
  );
}
