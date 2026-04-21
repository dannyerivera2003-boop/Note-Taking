"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

type FolderName = "Pinned" | "Notes" | "Personal" | "Shared" | "Archive";

type Note = {
  id: string;
  title: string;
  body: string;
  folder: FolderName;
  updatedAt: string;
  createdAt: string;
  color: string;
  pinned: boolean;
};

const STORAGE_KEY = "apple-notes-demo";

const folderMeta: Record<
  FolderName,
  { accent: string; chip: string; description: string }
> = {
  Pinned: {
    accent: "bg-amber-300",
    chip: "bg-amber-100 text-amber-900",
    description: "Important notes that stay at the top.",
  },
  Notes: {
    accent: "bg-neutral-900",
    chip: "bg-neutral-200 text-neutral-800",
    description: "Everyday writing and scratchpad notes.",
  },
  Personal: {
    accent: "bg-sky-300",
    chip: "bg-sky-100 text-sky-900",
    description: "Lists, plans, and life admin.",
  },
  Shared: {
    accent: "bg-emerald-300",
    chip: "bg-emerald-100 text-emerald-900",
    description: "Notes prepared for collaboration.",
  },
  Archive: {
    accent: "bg-rose-300",
    chip: "bg-rose-100 text-rose-900",
    description: "Older notes you still want handy.",
  },
};

const seedNotes: Note[] = [
  {
    id: "note-1",
    title: "Spring product ideas",
    body:
      "Lean into handwritten capture, richer attachments, and a calmer writing surface.\n\nThe demo should feel warm and quiet, with enough polish to sell the interaction story in a room. Focus on live editing, quick note creation, and a note list that feels genuinely usable.",
    folder: "Pinned",
    updatedAt: "2026-04-21T08:42:00.000Z",
    createdAt: "2026-04-20T19:18:00.000Z",
    color: "bg-amber-300",
    pinned: true,
  },
  {
    id: "note-2",
    title: "Chicago weekend list",
    body:
      "Coffee at Sawada.\nWalk the river before brunch.\nPick up flowers for the apartment.\nReserve the patio table for Saturday night.",
    folder: "Personal",
    updatedAt: "2026-04-20T16:10:00.000Z",
    createdAt: "2026-04-19T11:30:00.000Z",
    color: "bg-sky-300",
    pinned: false,
  },
  {
    id: "note-3",
    title: "Design review notes",
    body:
      "Buttons feel dense. Increase whitespace, reduce border noise, and simplify the toolbar.\n\nThe search field should stay visible, but it should not dominate the composition.",
    folder: "Shared",
    updatedAt: "2026-04-18T14:25:00.000Z",
    createdAt: "2026-04-18T14:25:00.000Z",
    color: "bg-emerald-300",
    pinned: false,
  },
  {
    id: "note-4",
    title: "Reading queue",
    body:
      "Finish the architecture essay.\nExport highlights.\nDraft a short summary for the team.\nAdd the best pull quotes into the strategy doc.",
    folder: "Archive",
    updatedAt: "2026-04-17T09:12:00.000Z",
    createdAt: "2026-04-14T20:02:00.000Z",
    color: "bg-rose-300",
    pinned: false,
  },
];

const quickActions = [
  "Create a fast note for the demo",
  "Search by title or body",
  "Switch folders without losing context",
  "Edit everything live with local save",
];

function loadStoredNotes() {
  if (typeof window === "undefined") {
    return seedNotes;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return seedNotes;
  }

  try {
    const parsed = JSON.parse(raw) as Note[];
    return parsed.length > 0 ? parsed : seedNotes;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return seedNotes;
  }
}

function formatTimestamp(value: string) {
  const date = new Date(value);

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function previewFromBody(body: string) {
  const compact = body.replace(/\s+/g, " ").trim();
  return compact.length > 110 ? `${compact.slice(0, 107)}...` : compact;
}

function countWords(text: string) {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

function makeNote(partial?: Partial<Note>): Note {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title: partial?.title ?? "Untitled Note",
    body:
      partial?.body ??
      "Start typing here.\n\nThis demo saves your notes in local storage so the content persists across reloads.",
    folder: partial?.folder ?? "Notes",
    updatedAt: partial?.updatedAt ?? now,
    createdAt: partial?.createdAt ?? now,
    color: partial?.color ?? folderMeta[partial?.folder ?? "Notes"].accent,
    pinned: partial?.pinned ?? false,
  };
}

export default function Home() {
  const [notes, setNotes] = useState<Note[]>(loadStoredNotes);
  const [selectedNoteId, setSelectedNoteId] = useState(() => loadStoredNotes()[0]?.id ?? "");
  const [activeFolder, setActiveFolder] = useState<FolderName | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<"updated" | "alphabetical">("updated");
  const [shareState, setShareState] = useState<"idle" | "copied">("idle");
  const isHydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  }, [isHydrated, notes]);

  const visibleNotes = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = notes.filter((note) => {
      const matchesFolder =
        activeFolder === "All" || note.folder === activeFolder;
      const haystack = `${note.title} ${note.body}`.toLowerCase();
      const matchesSearch =
        normalizedQuery.length === 0 || haystack.includes(normalizedQuery);

      return matchesFolder && matchesSearch;
    });

    return filtered.sort((a, b) => {
      if (sortMode === "alphabetical") {
        return a.title.localeCompare(b.title);
      }

      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [activeFolder, notes, searchQuery, sortMode]);

  const selectedNoteIdForView = visibleNotes.some((note) => note.id === selectedNoteId)
    ? selectedNoteId
    : visibleNotes[0]?.id ?? "";

  const selectedNote =
    notes.find((note) => note.id === selectedNoteIdForView) ?? null;

  useEffect(() => {
    if (shareState !== "copied") {
      return;
    }

    const timeout = window.setTimeout(() => setShareState("idle"), 1800);
    return () => window.clearTimeout(timeout);
  }, [shareState]);

  const folderCounts = useMemo(() => {
    return (["Pinned", "Notes", "Personal", "Shared", "Archive"] as FolderName[]).map(
      (folder) => ({
        name: folder,
        count: notes.filter((note) => note.folder === folder).length,
        ...folderMeta[folder],
      }),
    );
  }, [notes]);

  const totalWords = selectedNote ? countWords(selectedNote.body) : 0;
  const bodyLength = selectedNote ? selectedNote.body.length : 0;
  const totalNotes = visibleNotes.length;

  if (!isHydrated) {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.95),_rgba(244,244,246,0.82)_42%,_rgba(232,234,238,0.92)_100%)] px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1600px] items-center justify-center rounded-[32px] border border-white/70 bg-white/55 shadow-[0_24px_80px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-2xl">
          <div className="rounded-full border border-white/70 bg-white/80 px-5 py-3 text-sm font-medium text-neutral-500 shadow-sm">
            Loading your notes...
          </div>
        </div>
      </main>
    );
  }

  function updateNote(
    noteId: string,
    updates: Partial<Pick<Note, "title" | "body" | "folder" | "pinned">>,
  ) {
    setNotes((currentNotes) =>
      currentNotes.map((note) => {
        if (note.id !== noteId) {
          return note;
        }

        const nextFolder = updates.folder ?? note.folder;

        return {
          ...note,
          ...updates,
          folder: nextFolder,
          color: folderMeta[nextFolder].accent,
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  }

  function createNote(folder: FolderName = activeFolder === "All" ? "Notes" : activeFolder) {
    const nextNote = makeNote({ folder });
    setNotes((currentNotes) => [nextNote, ...currentNotes]);
    setSelectedNoteId(nextNote.id);
    setActiveFolder("All");
    setSearchQuery("");
  }

  function duplicateSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const duplicatedNote = makeNote({
      title: `${selectedNote.title} Copy`,
      body: selectedNote.body,
      folder: selectedNote.folder,
      pinned: false,
    });

    setNotes((currentNotes) => [duplicatedNote, ...currentNotes]);
    setSelectedNoteId(duplicatedNote.id);
  }

  function deleteSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const remainingNotes = notes.filter((note) => note.id !== selectedNote.id);
    setNotes(remainingNotes);
    setSelectedNoteId(remainingNotes[0]?.id ?? "");
  }

  function resetDemo() {
    setNotes(seedNotes);
    setSelectedNoteId(seedNotes[0].id);
    setActiveFolder("All");
    setSearchQuery("");
    setSortMode("updated");
    window.localStorage.removeItem(STORAGE_KEY);
  }

  async function shareSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const payload = `${selectedNote.title}\n\n${selectedNote.body}`;

    try {
      await navigator.clipboard.writeText(payload);
      setShareState("copied");
    } catch {
      setShareState("idle");
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.95),_rgba(244,244,246,0.82)_42%,_rgba(232,234,238,0.92)_100%)] px-4 py-4 text-neutral-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1600px] flex-col overflow-hidden rounded-[32px] border border-white/70 bg-white/55 shadow-[0_24px_80px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/60 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-neutral-500">
              Notes
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
              Think clearly.
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={shareSelectedNote}
              className="rounded-full border border-white/70 bg-white/80 px-4 py-2 text-sm font-medium text-neutral-700 shadow-sm transition hover:bg-white"
            >
              {shareState === "copied" ? "Copied" : "Copy Note"}
            </button>
            <button
              type="button"
              onClick={() => createNote()}
              className="rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:bg-neutral-800"
            >
              New Note
            </button>
          </div>
        </div>

        <div className="grid flex-1 gap-px bg-white/50 lg:grid-cols-[280px_340px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-6 bg-white/45 p-4 sm:p-5">
            <section className="rounded-[28px] border border-white/70 bg-[linear-gradient(160deg,rgba(255,214,102,0.92),rgba(255,244,204,0.72))] p-5 shadow-[0_16px_40px_rgba(255,193,7,0.2)]">
              <p className="text-sm font-medium text-amber-950/70">Quick Note</p>
              <h2 className="mt-2 max-w-[14ch] text-3xl font-semibold tracking-[-0.05em] text-amber-950">
                Capture what matters before it slips.
              </h2>
              <p className="mt-4 max-w-[30ch] text-sm leading-6 text-amber-950/75">
                A demo-ready writing space with search, folders, editing, and
                local persistence.
              </p>
              <button
                type="button"
                onClick={() => createNote("Pinned")}
                className="mt-5 rounded-full bg-amber-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-900"
              >
                Quick Note
              </button>
            </section>

            <section className="rounded-[28px] border border-white/70 bg-white/70 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-500">Folders</h3>
                <span className="text-xs font-medium text-neutral-400">
                  {notes.length}
                </span>
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setActiveFolder("All")}
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition ${
                    activeFolder === "All"
                      ? "bg-neutral-950 text-white"
                      : "hover:bg-neutral-50/80"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full bg-yellow-400" aria-hidden />
                    <span className="text-sm font-medium">All Notes</span>
                  </div>
                  <span
                    className={`text-sm ${
                      activeFolder === "All" ? "text-white/70" : "text-neutral-400"
                    }`}
                  >
                    {notes.length}
                  </span>
                </button>
                {folderCounts.map((folder) => (
                  <button
                    key={folder.name}
                    type="button"
                    onClick={() => setActiveFolder(folder.name)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition ${
                      activeFolder === folder.name
                        ? "bg-neutral-950 text-white"
                        : "hover:bg-neutral-50/80"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`h-3 w-3 rounded-full ${folder.accent}`} />
                      <span className="text-sm font-medium">{folder.name}</span>
                    </div>
                    <span
                      className={`text-sm ${
                        activeFolder === folder.name
                          ? "text-white/70"
                          : "text-neutral-400"
                      }`}
                    >
                      {folder.count}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-[28px] border border-white/70 bg-neutral-950 p-4 text-white shadow-[0_18px_50px_rgba(15,23,42,0.24)]">
              <p className="text-sm font-medium text-white/60">Demo Checklist</p>
              <ul className="mt-4 space-y-3">
                {quickActions.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-6">
                    <span className="mt-1 h-4 w-4 rounded-full border border-white/40" />
                    <span className="text-white/90">{item}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={resetDemo}
                className="mt-5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15"
              >
                Reset Demo Data
              </button>
            </section>
          </aside>

          <section className="border-y border-white/60 bg-[#f7f7f8]/90 p-4 sm:border-y-0 sm:border-x sm:p-5">
            <label className="mb-4 flex items-center gap-3 rounded-full border border-white/70 bg-white/80 px-4 py-3 shadow-sm">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-4 w-4 text-neutral-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search all notes"
                className="w-full bg-transparent text-sm text-neutral-700 outline-none placeholder:text-neutral-400"
              />
            </label>

            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-neutral-400">
                  {activeFolder === "All" ? "Inbox" : activeFolder}
                </p>
                <h2 className="text-3xl font-semibold tracking-[-0.05em] text-neutral-950">
                  {totalNotes} {totalNotes === 1 ? "Note" : "Notes"}
                </h2>
              </div>
              <select
                value={sortMode}
                onChange={(event) =>
                  setSortMode(event.target.value as "updated" | "alphabetical")
                }
                className="rounded-full border border-white/70 bg-white/75 px-4 py-2 text-sm font-medium text-neutral-600 shadow-sm outline-none transition hover:bg-white"
              >
                <option value="updated">Recently Edited</option>
                <option value="alphabetical">Alphabetical</option>
              </select>
            </div>

            <div className="space-y-3">
              {visibleNotes.length === 0 ? (
                <div className="rounded-[28px] border border-dashed border-neutral-200 bg-white/70 p-6 text-center text-sm text-neutral-500">
                  No notes match this filter yet.
                </div>
              ) : null}

              {visibleNotes.map((note) => {
                const isActive = note.id === selectedNote?.id;

                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    className={`block w-full rounded-[28px] border p-4 text-left shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition ${
                      isActive
                        ? "border-white/90 bg-white"
                        : "border-transparent bg-white/60 hover:border-white/80 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 h-3 w-3 rounded-full ${note.color}`}
                          aria-hidden
                        />
                        <div>
                          <p className="text-xs font-medium uppercase tracking-[0.24em] text-neutral-400">
                            {note.folder}
                          </p>
                          <h3 className="mt-1 text-lg font-semibold tracking-[-0.03em] text-neutral-900">
                            {note.title || "Untitled Note"}
                          </h3>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-neutral-400">
                        {formatTimestamp(note.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-neutral-500">
                      {previewFromBody(note.body) || "No additional text yet."}
                    </p>
                    <div className="mt-4 flex items-center justify-between">
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${folderMeta[note.folder].chip}`}>
                        {note.folder}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {countWords(note.body)} words
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="relative flex min-h-[520px] flex-col bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(250,250,251,0.92))] p-5 sm:p-7">
            <div className="pointer-events-none absolute inset-x-10 top-0 h-32 rounded-b-[48px] bg-[radial-gradient(circle,_rgba(255,229,154,0.32),_transparent_68%)] blur-2xl" />

            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/80 px-3 py-2 shadow-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
                <button
                  type="button"
                  onClick={duplicateSelectedNote}
                  disabled={!selectedNote}
                  className="rounded-full border border-neutral-200 px-3 py-1 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedNote}
                  disabled={!selectedNote}
                  className="rounded-full border border-neutral-200 px-3 py-1 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Delete
                </button>
                <span className="rounded-full border border-neutral-200 px-3 py-1">
                  {isHydrated ? "Saved locally" : "Loading"}
                </span>
              </div>
            </div>

            <article className="relative mt-8 flex-1 rounded-[36px] border border-white/80 bg-white/88 px-6 py-7 shadow-[0_20px_60px_rgba(15,23,42,0.1)] sm:px-10 sm:py-9">
              {selectedNote ? (
                <div className="flex h-full flex-col">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={selectedNote.folder}
                        onChange={(event) =>
                          updateNote(selectedNote.id, {
                            folder: event.target.value as FolderName,
                          })
                        }
                        className={`rounded-full px-3 py-1 text-sm font-medium outline-none ${folderMeta[selectedNote.folder].chip}`}
                      >
                        {(Object.keys(folderMeta) as FolderName[]).map((folder) => (
                          <option key={folder} value={folder}>
                            {folder}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updateNote(selectedNote.id, {
                            pinned: !selectedNote.pinned,
                            folder: !selectedNote.pinned ? "Pinned" : "Notes",
                          })
                        }
                        className="rounded-full border border-neutral-200 px-3 py-1 text-sm font-medium text-neutral-500 transition hover:bg-neutral-50"
                      >
                        {selectedNote.pinned ? "Unpin" : "Pin"}
                      </button>
                    </div>

                    <input
                      value={selectedNote.title}
                      onChange={(event) =>
                        updateNote(selectedNote.id, { title: event.target.value })
                      }
                      placeholder="Untitled Note"
                      className="mt-4 w-full bg-transparent text-4xl font-semibold tracking-[-0.06em] text-neutral-950 outline-none placeholder:text-neutral-300 sm:text-5xl"
                    />

                    <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-neutral-400">
                      <span>{formatTimestamp(selectedNote.updatedAt)}</span>
                      <span className="h-1 w-1 rounded-full bg-neutral-300" />
                      <span>{folderMeta[selectedNote.folder].description}</span>
                      <span className="h-1 w-1 rounded-full bg-neutral-300" />
                      <span>{bodyLength} characters</span>
                    </div>
                  </div>

                  <textarea
                    value={selectedNote.body}
                    onChange={(event) =>
                      updateNote(selectedNote.id, { body: event.target.value })
                    }
                    placeholder="Start writing..."
                    className="mt-8 min-h-[280px] flex-1 resize-none bg-transparent text-[17px] leading-8 text-neutral-600 outline-none placeholder:text-neutral-300"
                  />

                  <div className="mt-8 grid gap-4 rounded-[28px] bg-[#f6f6f7] p-4 sm:grid-cols-3">
                    <div className="rounded-[24px] bg-white p-4 shadow-sm">
                      <p className="text-sm font-medium text-neutral-400">Words</p>
                      <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
                        {totalWords}
                      </p>
                    </div>
                    <div className="rounded-[24px] bg-white p-4 shadow-sm">
                      <p className="text-sm font-medium text-neutral-400">Created</p>
                      <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
                        {formatTimestamp(selectedNote.createdAt)}
                      </p>
                    </div>
                    <div className="rounded-[24px] bg-white p-4 shadow-sm">
                      <p className="text-sm font-medium text-neutral-400">Status</p>
                      <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
                        {selectedNote.pinned ? "Pinned" : "Active"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium uppercase tracking-[0.3em] text-neutral-400">
                    Notes
                  </p>
                  <h2 className="mt-3 text-4xl font-semibold tracking-[-0.06em] text-neutral-950">
                    Nothing selected
                  </h2>
                  <p className="mt-4 max-w-md text-base leading-7 text-neutral-500">
                    Create a new note or clear your search to continue editing.
                  </p>
                  <button
                    type="button"
                    onClick={() => createNote()}
                    className="mt-6 rounded-full bg-neutral-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                  >
                    Create a Note
                  </button>
                </div>
              )}
            </article>
          </section>
        </div>
      </div>
    </main>
  );
}
