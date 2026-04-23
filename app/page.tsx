"use client";

import {
  ChangeEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

type SectionView = "notes" | "folders" | "tags" | "voice";

type Folder = {
  id: string;
  name: string;
  description: string;
  color: string;
  tags: string[];
};

type Note = {
  id: string;
  title: string;
  body: string;
  folderId: string;
  updatedAt: string;
  createdAt: string;
  pinned: boolean;
  tags: string[];
};

type WorkspaceData = {
  folders: Folder[];
  notes: Note[];
};

type LegacyFolderName = "Pinned" | "Notes" | "Personal" | "Shared" | "Archive";

type LegacyNote = {
  id: string;
  title: string;
  body: string;
  folder: LegacyFolderName;
  updatedAt: string;
  createdAt: string;
  color: string;
  pinned: boolean;
};

type VoiceMemoResult = {
  transcript: string;
  summary: string;
  title: string;
  highlights: string[];
  actionItems: string[];
};

const STORAGE_KEY = "apple-notes-demo";

const defaultFolders: Folder[] = [
  {
    id: "folder-pinned",
    name: "Pinned",
    description: "Priority notes that should stay visible.",
    color: "bg-amber-300",
    tags: ["priority", "today"],
  },
  {
    id: "folder-notes",
    name: "Notes",
    description: "General writing, drafts, and quick captures.",
    color: "bg-neutral-900",
    tags: ["general", "daily"],
  },
  {
    id: "folder-personal",
    name: "Personal",
    description: "Life admin, planning, and private lists.",
    color: "bg-sky-300",
    tags: ["home", "planning"],
  },
  {
    id: "folder-shared",
    name: "Shared",
    description: "Collaborative notes prepared for others.",
    color: "bg-emerald-300",
    tags: ["team", "review"],
  },
  {
    id: "folder-archive",
    name: "Archive",
    description: "Older notes kept for reference.",
    color: "bg-rose-300",
    tags: ["history", "reference"],
  },
];

const legacyFolderToId: Record<LegacyFolderName, string> = {
  Pinned: "folder-pinned",
  Notes: "folder-notes",
  Personal: "folder-personal",
  Shared: "folder-shared",
  Archive: "folder-archive",
};

const folderMeta = defaultFolders.reduce<Record<string, Folder>>((acc, folder) => {
  acc[folder.id] = folder;
  return acc;
}, {});

const seedNotes: Note[] = [
  {
    id: "note-1",
    title: "Spring product ideas",
    body:
      "Lean into handwritten capture, richer attachments, and a calmer writing surface.\n\nThe demo should feel warm and quiet, with enough polish to sell the interaction story in a room. Focus on live editing, quick note creation, and a note list that feels genuinely usable.",
    folderId: "folder-pinned",
    updatedAt: "2026-04-21T08:42:00.000Z",
    createdAt: "2026-04-20T19:18:00.000Z",
    pinned: true,
    tags: ["product", "demo"],
  },
  {
    id: "note-2",
    title: "Chicago weekend list",
    body:
      "Coffee at Sawada.\nWalk the river before brunch.\nPick up flowers for the apartment.\nReserve the patio table for Saturday night.",
    folderId: "folder-personal",
    updatedAt: "2026-04-20T16:10:00.000Z",
    createdAt: "2026-04-19T11:30:00.000Z",
    pinned: false,
    tags: ["weekend", "errands"],
  },
  {
    id: "note-3",
    title: "Design review notes",
    body:
      "Buttons feel dense. Increase whitespace, reduce border noise, and simplify the toolbar.\n\nThe search field should stay visible, but it should not dominate the composition.",
    folderId: "folder-shared",
    updatedAt: "2026-04-18T14:25:00.000Z",
    createdAt: "2026-04-18T14:25:00.000Z",
    pinned: false,
    tags: ["design", "feedback"],
  },
  {
    id: "note-4",
    title: "Reading queue",
    body:
      "Finish the architecture essay.\nExport highlights.\nDraft a short summary for the team.\nAdd the best pull quotes into the strategy doc.",
    folderId: "folder-archive",
    updatedAt: "2026-04-17T09:12:00.000Z",
    createdAt: "2026-04-14T20:02:00.000Z",
    pinned: false,
    tags: ["reading", "research"],
  },
];

const seedWorkspace: WorkspaceData = {
  folders: defaultFolders,
  notes: seedNotes,
};

const colorOptions = [
  "bg-amber-300",
  "bg-neutral-900",
  "bg-sky-300",
  "bg-emerald-300",
  "bg-rose-300",
  "bg-violet-300",
];

function normalizeTag(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "-");
}

function makeFolderDescription(name: string) {
  return `${name} notes and related collections.`;
}

function loadWorkspace(): WorkspaceData {
  if (typeof window === "undefined") {
    return seedWorkspace;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return seedWorkspace;
  }

  try {
    const parsed = JSON.parse(raw) as WorkspaceData | LegacyNote[];

    if (Array.isArray(parsed)) {
      const migratedNotes = parsed.map((note) => ({
        id: note.id,
        title: note.title,
        body: note.body,
        folderId: legacyFolderToId[note.folder],
        updatedAt: note.updatedAt,
        createdAt: note.createdAt,
        pinned: note.pinned,
        tags: [],
      }));

      return {
        folders: defaultFolders,
        notes: migratedNotes.length > 0 ? migratedNotes : seedNotes,
      };
    }

    if (
      parsed &&
      Array.isArray(parsed.folders) &&
      Array.isArray(parsed.notes) &&
      parsed.folders.length > 0
    ) {
      return {
        folders: parsed.folders.map((folder) => ({
          ...folder,
          tags: Array.isArray(folder.tags) ? folder.tags : [],
        })),
        notes: parsed.notes.map((note) => ({
          ...note,
          tags: Array.isArray(note.tags) ? note.tags : [],
        })),
      };
    }
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  return seedWorkspace;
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

function makeNote(folderId: string, partial?: Partial<Note>): Note {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title: partial?.title ?? "Untitled Note",
    body:
      partial?.body ??
      "Start typing here.\n\nThis workspace saves folders, notes, and tags in local storage so the structure stays intact.",
    folderId,
    updatedAt: partial?.updatedAt ?? now,
    createdAt: partial?.createdAt ?? now,
    pinned: partial?.pinned ?? false,
    tags: partial?.tags ?? [],
  };
}

function buildVoiceMemoNote(result: VoiceMemoResult) {
  const highlights = result.highlights.length
    ? result.highlights.map((item) => `- ${item}`).join("\n")
    : "- No major highlights captured.";
  const actionItems = result.actionItems.length
    ? result.actionItems.map((item) => `- ${item}`).join("\n")
    : "- No action items detected.";

  return `AI Summary\n${result.summary}\n\nHighlights\n${highlights}\n\nAction Items\n${actionItems}\n\nTranscript\n${result.transcript}`;
}

export default function Home() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(loadWorkspace);
  const [selectedNoteId, setSelectedNoteId] = useState(
    () => loadWorkspace().notes[0]?.id ?? "",
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    () => loadWorkspace().folders[0]?.id ?? "",
  );
  const [activeFolderId, setActiveFolderId] = useState<string | "all">("all");
  const [activeSection, setActiveSection] = useState<SectionView>("notes");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<"updated" | "alphabetical">(
    "updated",
  );
  const [shareState, setShareState] = useState<"idle" | "copied">("idle");
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderTag, setNewFolderTag] = useState("");
  const [newNoteTag, setNewNoteTag] = useState("");
  const [recordingSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof window.MediaRecorder !== "undefined",
  );
  const [isRecording, setIsRecording] = useState(false);
  const [voiceMemoBlob, setVoiceMemoBlob] = useState<File | null>(null);
  const [voiceMemoPreviewUrl, setVoiceMemoPreviewUrl] = useState<string | null>(
    null,
  );
  const [voiceMemoResult, setVoiceMemoResult] = useState<VoiceMemoResult | null>(
    null,
  );
  const [voiceMemoError, setVoiceMemoError] = useState("");
  const [isProcessingVoiceMemo, setIsProcessingVoiceMemo] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const isHydrated = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  const folders = workspace.folders;
  const notes = workspace.notes;
  const selectedFolder =
    folders.find((folder) => folder.id === selectedFolderId) ?? folders[0] ?? null;

  const visibleNotes = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = notes.filter((note) => {
      const matchesFolder =
        activeFolderId === "all" || note.folderId === activeFolderId;
      const haystack = `${note.title} ${note.body} ${note.tags.join(" ")}`.toLowerCase();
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
  }, [activeFolderId, notes, searchQuery, sortMode]);

  const selectedNoteIdForView = visibleNotes.some((note) => note.id === selectedNoteId)
    ? selectedNoteId
    : visibleNotes[0]?.id ?? notes[0]?.id ?? "";

  const selectedNote =
    notes.find((note) => note.id === selectedNoteIdForView) ?? null;

  const noteFolder = selectedNote
    ? folders.find((folder) => folder.id === selectedNote.folderId) ?? null
    : null;

  const folderCounts = useMemo(() => {
    return folders.map((folder) => ({
      ...folder,
      count: notes.filter((note) => note.folderId === folder.id).length,
    }));
  }, [folders, notes]);

  const noteTagSummary = useMemo(() => {
    const counts = new Map<string, number>();

    notes.forEach((note) => {
      note.tags.forEach((tag) => {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      });
    });

    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [notes]);

  const folderTagSummary = useMemo(() => {
    const counts = new Map<string, number>();

    folders.forEach((folder) => {
      folder.tags.forEach((tag) => {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      });
    });

    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [folders]);

  const totalWords = selectedNote ? countWords(selectedNote.body) : 0;
  const bodyLength = selectedNote ? selectedNote.body.length : 0;

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  }, [isHydrated, workspace]);

  useEffect(() => {
    if (!selectedFolder && folders.length > 0) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolder]);

  useEffect(() => {
    if (shareState !== "copied") {
      return;
    }

    const timeout = window.setTimeout(() => setShareState("idle"), 1800);
    return () => window.clearTimeout(timeout);
  }, [shareState]);

  useEffect(() => {
    return () => {
      if (voiceMemoPreviewUrl) {
        URL.revokeObjectURL(voiceMemoPreviewUrl);
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [voiceMemoPreviewUrl]);

  function updateNote(
    noteId: string,
    updates: Partial<Pick<Note, "title" | "body" | "folderId" | "pinned" | "tags">>,
  ) {
    setWorkspace((current) => ({
      ...current,
      notes: current.notes.map((note) =>
        note.id === noteId
          ? {
              ...note,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : note,
      ),
    }));
  }

  function updateFolder(
    folderId: string,
    updates: Partial<Pick<Folder, "name" | "description" | "color" | "tags">>,
  ) {
    setWorkspace((current) => ({
      ...current,
      folders: current.folders.map((folder) =>
        folder.id === folderId ? { ...folder, ...updates } : folder,
      ),
    }));
  }

  function createFolder() {
    const normalizedName = newFolderName.trim();

    if (!normalizedName) {
      return;
    }

    const folder: Folder = {
      id: crypto.randomUUID(),
      name: normalizedName,
      description: makeFolderDescription(normalizedName),
      color: colorOptions[folders.length % colorOptions.length] ?? "bg-neutral-900",
      tags: [],
    };

    setWorkspace((current) => ({
      ...current,
      folders: [...current.folders, folder],
    }));
    setNewFolderName("");
    setSelectedFolderId(folder.id);
    setActiveFolderId(folder.id);
    setActiveSection("folders");
  }

  function createNote(folderId = activeFolderId === "all" ? selectedFolderId : activeFolderId) {
    const fallbackFolderId = folderId || folders[0]?.id || "folder-notes";
    const nextNote = makeNote(fallbackFolderId);

    setWorkspace((current) => ({
      ...current,
      notes: [nextNote, ...current.notes],
    }));
    setSelectedNoteId(nextNote.id);
    setActiveSection("notes");
    setSearchQuery("");
    setActiveFolderId(fallbackFolderId);
  }

  function createNoteFromVoiceMemo() {
    const fallbackFolderId = selectedFolderId || folders[0]?.id || "folder-notes";

    if (!voiceMemoResult) {
      return;
    }

    const nextNote = makeNote(fallbackFolderId, {
      title: voiceMemoResult.title,
      body: buildVoiceMemoNote(voiceMemoResult),
      tags: ["voice-memo", "ai-summary"],
    });

    setWorkspace((current) => ({
      ...current,
      notes: [nextNote, ...current.notes],
    }));
    setSelectedNoteId(nextNote.id);
    setActiveFolderId(fallbackFolderId);
    setActiveSection("notes");
    setSearchQuery("");
  }

  function duplicateSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const duplicatedNote = makeNote(selectedNote.folderId, {
      title: `${selectedNote.title} Copy`,
      body: selectedNote.body,
      pinned: false,
      tags: selectedNote.tags,
    });

    setWorkspace((current) => ({
      ...current,
      notes: [duplicatedNote, ...current.notes],
    }));
    setSelectedNoteId(duplicatedNote.id);
  }

  function deleteSelectedNote() {
    if (!selectedNote) {
      return;
    }

    const remainingNotes = notes.filter((note) => note.id !== selectedNote.id);
    setWorkspace((current) => ({
      ...current,
      notes: remainingNotes,
    }));
    setSelectedNoteId(remainingNotes[0]?.id ?? "");
  }

  function resetDemo() {
    setWorkspace(seedWorkspace);
    setSelectedNoteId(seedWorkspace.notes[0]?.id ?? "");
    setSelectedFolderId(seedWorkspace.folders[0]?.id ?? "");
    setActiveFolderId("all");
    setActiveSection("notes");
    setSearchQuery("");
    setSortMode("updated");
    setNewFolderName("");
    setNewFolderTag("");
    setNewNoteTag("");
    setVoiceMemoResult(null);
    setVoiceMemoError("");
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

  function addTagToNote() {
    if (!selectedNote) {
      return;
    }

    const tag = normalizeTag(newNoteTag);

    if (!tag || selectedNote.tags.includes(tag)) {
      setNewNoteTag("");
      return;
    }

    updateNote(selectedNote.id, { tags: [...selectedNote.tags, tag] });
    setNewNoteTag("");
  }

  function addTagToFolder() {
    if (!selectedFolder) {
      return;
    }

    const tag = normalizeTag(newFolderTag);

    if (!tag || selectedFolder.tags.includes(tag)) {
      setNewFolderTag("");
      return;
    }

    updateFolder(selectedFolder.id, { tags: [...selectedFolder.tags, tag] });
    setNewFolderTag("");
  }

  function handleTagInput(
    event: KeyboardEvent<HTMLInputElement>,
    mode: "note" | "folder",
  ) {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();

    if (mode === "note") {
      addTagToNote();
      return;
    }

    addTagToFolder();
  }

  function removeNoteTag(tag: string) {
    if (!selectedNote) {
      return;
    }

    updateNote(selectedNote.id, {
      tags: selectedNote.tags.filter((item) => item !== tag),
    });
  }

  function removeFolderTag(tag: string) {
    if (!selectedFolder) {
      return;
    }

    updateFolder(selectedFolder.id, {
      tags: selectedFolder.tags.filter((item) => item !== tag),
    });
  }

  function setVoiceMemoFile(file: File | null) {
    setVoiceMemoBlob(file);
    setVoiceMemoResult(null);
    setVoiceMemoError("");

    if (voiceMemoPreviewUrl) {
      URL.revokeObjectURL(voiceMemoPreviewUrl);
    }

    setVoiceMemoPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  async function startRecording() {
    if (!recordingSupported || isRecording) {
      return;
    }

    setVoiceMemoError("");
    setVoiceMemoResult(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const file = new File([blob], `voice-memo-${Date.now()}.webm`, {
          type: blob.type || "audio/webm",
        });

        setVoiceMemoFile(file);
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        chunksRef.current = [];
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setVoiceMemoError(
        "Microphone access was blocked. You can still upload an audio file instead.",
      );
    }
  }

  function stopRecording() {
    if (!recorderRef.current || recorderRef.current.state === "inactive") {
      return;
    }

    recorderRef.current.stop();
  }

  function handleVoiceMemoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setVoiceMemoFile(file);
  }

  async function processVoiceMemo() {
    if (!voiceMemoBlob) {
      setVoiceMemoError("Choose a recording or upload a file first.");
      return;
    }

    setIsProcessingVoiceMemo(true);
    setVoiceMemoError("");

    const formData = new FormData();
    formData.append("file", voiceMemoBlob);

    try {
      const response = await fetch("/api/voice-memo", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as
        | VoiceMemoResult
        | { error?: string };

      if (!response.ok || !("transcript" in payload)) {
        const message =
          "error" in payload
            ? payload.error ?? "Unable to process this voice memo."
            : "Unable to process this voice memo.";
        throw new Error(message);
      }

      setVoiceMemoResult(payload);
    } catch (error) {
      setVoiceMemoError(
        error instanceof Error
          ? error.message
          : "Unable to process this voice memo.",
      );
    } finally {
      setIsProcessingVoiceMemo(false);
    }
  }

  if (!isHydrated) {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.95),_rgba(244,244,246,0.82)_42%,_rgba(232,234,238,0.92)_100%)] px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1600px] items-center justify-center rounded-[32px] border border-white/70 bg-white/55 shadow-[0_24px_80px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-2xl">
          <div className="rounded-full border border-white/70 bg-white/80 px-5 py-3 text-sm font-medium text-neutral-500 shadow-sm">
            Loading your workspace...
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.95),_rgba(244,244,246,0.82)_42%,_rgba(232,234,238,0.92)_100%)] px-4 py-4 text-neutral-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1600px] flex-col overflow-hidden rounded-[32px] border border-white/70 bg-white/55 shadow-[0_24px_80px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/60 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-neutral-500">
              Workspace
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
              Structured notes.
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

        <div className="grid flex-1 gap-px bg-white/50 lg:grid-cols-[280px_minmax(320px,420px)_minmax(0,1fr)]">
          <aside className="flex flex-col gap-5 bg-white/45 p-4 sm:p-5">
            <section className="rounded-[28px] border border-white/70 bg-[linear-gradient(160deg,rgba(255,214,102,0.92),rgba(255,244,204,0.72))] p-5 shadow-[0_16px_40px_rgba(255,193,7,0.2)]">
              <p className="text-sm font-medium text-amber-950/70">Workspace</p>
              <h2 className="mt-2 max-w-[14ch] text-3xl font-semibold tracking-[-0.05em] text-amber-950">
                Separate every tool into its own window.
              </h2>
              <p className="mt-4 max-w-[30ch] text-sm leading-6 text-amber-950/75">
                Notes, folders, tags, and voice memos now each have a dedicated
                section so the app stays organized instead of crowding one screen.
              </p>
            </section>

            <section className="rounded-[28px] border border-white/70 bg-white/75 p-3 shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
              <p className="px-2 pb-3 text-sm font-semibold text-neutral-500">
                Windows
              </p>
              <div className="space-y-2">
                {[
                  {
                    id: "notes",
                    label: "Notes",
                    detail: `${notes.length} total`,
                  },
                  {
                    id: "folders",
                    label: "Folders",
                    detail: `${folders.length} collections`,
                  },
                  {
                    id: "tags",
                    label: "Tags",
                    detail: `${noteTagSummary.length + folderTagSummary.length} active`,
                  },
                  {
                    id: "voice",
                    label: "Voice",
                    detail: "Capture and summarize",
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id as SectionView)}
                    className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                      activeSection === item.id
                        ? "bg-neutral-950 text-white"
                        : "hover:bg-neutral-50/80"
                    }`}
                  >
                    <span className="text-sm font-medium">{item.label}</span>
                    <span
                      className={`text-xs ${
                        activeSection === item.id ? "text-white/70" : "text-neutral-400"
                      }`}
                    >
                      {item.detail}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-[28px] border border-white/70 bg-white/70 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-500">Quick Create</h3>
                <span className="text-xs font-medium text-neutral-400">
                  folders + notes
                </span>
              </div>
              <div className="space-y-3">
                <input
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  placeholder="New folder name"
                  className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700 outline-none placeholder:text-neutral-400"
                />
                <button
                  type="button"
                  onClick={createFolder}
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                >
                  Create Folder
                </button>
                <button
                  type="button"
                  onClick={() => createNote()}
                  className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
                >
                  Create Note in Active Folder
                </button>
              </div>
            </section>

            <section className="rounded-[28px] border border-white/70 bg-neutral-950 p-4 text-white shadow-[0_18px_50px_rgba(15,23,42,0.24)]">
              <p className="text-sm font-medium text-white/60">Structure</p>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-white/90">
                <li>Folders hold the note collections you create.</li>
                <li>Folder tags describe buckets like `team`, `archive`, or `home`.</li>
                <li>Note tags describe individual note topics and can be searched.</li>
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

          {activeSection === "notes" ? (
            <>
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
                    placeholder="Search notes by title, body, or tag"
                    className="w-full bg-transparent text-sm text-neutral-700 outline-none placeholder:text-neutral-400"
                  />
                </label>

                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-neutral-400">
                      {activeFolderId === "all"
                        ? "All folders"
                        : folders.find((folder) => folder.id === activeFolderId)?.name}
                    </p>
                    <h2 className="text-3xl font-semibold tracking-[-0.05em] text-neutral-950">
                      {visibleNotes.length} {visibleNotes.length === 1 ? "Note" : "Notes"}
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

                <div className="mb-4 rounded-[28px] border border-white/70 bg-white/75 p-3 shadow-sm">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-neutral-500">Folder Filter</p>
                    <span className="text-xs text-neutral-400">{folders.length} folders</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveFolderId("all")}
                      className={`rounded-full px-3 py-2 text-xs font-medium transition ${
                        activeFolderId === "all"
                          ? "bg-neutral-950 text-white"
                          : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                      }`}
                    >
                      All Notes
                    </button>
                    {folderCounts.map((folder) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className={`rounded-full px-3 py-2 text-xs font-medium transition ${
                          activeFolderId === folder.id
                            ? "bg-neutral-950 text-white"
                            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                        }`}
                      >
                        {folder.name} · {folder.count}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {visibleNotes.length === 0 ? (
                    <div className="rounded-[28px] border border-dashed border-neutral-200 bg-white/70 p-6 text-center text-sm text-neutral-500">
                      No notes match this filter yet.
                    </div>
                  ) : null}

                  {visibleNotes.map((note) => {
                    const isActive = note.id === selectedNote?.id;
                    const folder = folders.find((item) => item.id === note.folderId);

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
                              className={`mt-1 h-3 w-3 rounded-full ${folder?.color ?? "bg-neutral-300"}`}
                              aria-hidden
                            />
                            <div>
                              <p className="text-xs font-medium uppercase tracking-[0.24em] text-neutral-400">
                                {folder?.name ?? "Unsorted"}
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
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
                              {folder?.name ?? "Unsorted"}
                            </span>
                            {note.tags.slice(0, 2).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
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
                            value={selectedNote.folderId}
                            onChange={(event) =>
                              updateNote(selectedNote.id, {
                                folderId: event.target.value,
                              })
                            }
                            className="rounded-full bg-neutral-100 px-3 py-1 text-sm font-medium text-neutral-700 outline-none"
                          >
                            {folders.map((folder) => (
                              <option key={folder.id} value={folder.id}>
                                {folder.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              updateNote(selectedNote.id, {
                                pinned: !selectedNote.pinned,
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
                          <span>{noteFolder?.description ?? "No folder description"}</span>
                          <span className="h-1 w-1 rounded-full bg-neutral-300" />
                          <span>{bodyLength} characters</span>
                        </div>
                      </div>

                      <div className="mt-6 rounded-[28px] bg-[#f6f6f7] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedNote.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => removeNoteTag(tag)}
                              className="rounded-full bg-white px-3 py-2 text-xs font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100"
                            >
                              #{tag} ×
                            </button>
                          ))}
                        </div>
                        <div className="mt-3 flex gap-2">
                          <input
                            value={newNoteTag}
                            onChange={(event) => setNewNoteTag(event.target.value)}
                            onKeyDown={(event) => handleTagInput(event, "note")}
                            placeholder="Add note tag"
                            className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700 outline-none placeholder:text-neutral-400"
                          />
                          <button
                            type="button"
                            onClick={addTagToNote}
                            className="rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                          >
                            Add Tag
                          </button>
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
            </>
          ) : null}

          {activeSection === "folders" ? (
            <>
              <section className="border-y border-white/60 bg-[#f7f7f8]/90 p-4 sm:border-y-0 sm:border-x sm:p-5">
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-neutral-400">Folder Library</p>
                    <h2 className="text-3xl font-semibold tracking-[-0.05em] text-neutral-950">
                      {folders.length} {folders.length === 1 ? "Folder" : "Folders"}
                    </h2>
                  </div>
                </div>

                <div className="space-y-3">
                  {folderCounts.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        setSelectedFolderId(folder.id);
                        setActiveFolderId(folder.id);
                      }}
                      className={`block w-full rounded-[28px] border p-4 text-left shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition ${
                        selectedFolderId === folder.id
                          ? "border-white/90 bg-white"
                          : "border-transparent bg-white/60 hover:border-white/80 hover:bg-white/80"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <span className={`mt-1 h-3 w-3 rounded-full ${folder.color}`} />
                          <div>
                            <h3 className="text-lg font-semibold tracking-[-0.03em] text-neutral-900">
                              {folder.name}
                            </h3>
                            <p className="mt-1 text-sm leading-6 text-neutral-500">
                              {folder.description}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-neutral-400">
                          {folder.count} notes
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {folder.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="relative flex min-h-[520px] flex-col bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(250,250,251,0.92))] p-5 sm:p-7">
                <article className="relative flex-1 rounded-[36px] border border-white/80 bg-white/88 px-6 py-7 shadow-[0_20px_60px_rgba(15,23,42,0.1)] sm:px-10 sm:py-9">
                  {selectedFolder ? (
                    <div className="flex h-full flex-col">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium uppercase tracking-[0.24em] text-neutral-400">
                            Folder Detail
                          </p>
                          <h2 className="mt-2 text-4xl font-semibold tracking-[-0.06em] text-neutral-950">
                            {selectedFolder.name}
                          </h2>
                        </div>
                        <span className={`mt-2 h-4 w-4 rounded-full ${selectedFolder.color}`} />
                      </div>

                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <label className="rounded-[24px] bg-[#f6f6f7] p-4">
                          <p className="text-sm font-medium text-neutral-400">Folder Name</p>
                          <input
                            value={selectedFolder.name}
                            onChange={(event) =>
                              updateFolder(selectedFolder.id, { name: event.target.value })
                            }
                            className="mt-3 w-full bg-transparent text-2xl font-semibold text-neutral-950 outline-none"
                          />
                        </label>
                        <label className="rounded-[24px] bg-[#f6f6f7] p-4">
                          <p className="text-sm font-medium text-neutral-400">Folder Color</p>
                          <select
                            value={selectedFolder.color}
                            onChange={(event) =>
                              updateFolder(selectedFolder.id, { color: event.target.value })
                            }
                            className="mt-3 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-neutral-700 outline-none"
                          >
                            {colorOptions.map((color) => (
                              <option key={color} value={color}>
                                {color.replace("bg-", "")}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <label className="mt-4 rounded-[24px] bg-[#f6f6f7] p-4">
                        <p className="text-sm font-medium text-neutral-400">Description</p>
                        <textarea
                          value={selectedFolder.description}
                          onChange={(event) =>
                            updateFolder(selectedFolder.id, {
                              description: event.target.value,
                            })
                          }
                          className="mt-3 min-h-32 w-full resize-none bg-transparent text-base leading-7 text-neutral-600 outline-none"
                        />
                      </label>

                      <div className="mt-4 rounded-[24px] bg-[#f6f6f7] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedFolder.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => removeFolderTag(tag)}
                              className="rounded-full bg-white px-3 py-2 text-xs font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100"
                            >
                              #{tag} ×
                            </button>
                          ))}
                        </div>
                        <div className="mt-3 flex gap-2">
                          <input
                            value={newFolderTag}
                            onChange={(event) => setNewFolderTag(event.target.value)}
                            onKeyDown={(event) => handleTagInput(event, "folder")}
                            placeholder="Add folder tag"
                            className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700 outline-none placeholder:text-neutral-400"
                          />
                          <button
                            type="button"
                            onClick={addTagToFolder}
                            className="rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                          >
                            Add Tag
                          </button>
                        </div>
                      </div>

                      <div className="mt-6 rounded-[24px] bg-[#f6f6f7] p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium text-neutral-400">Notes in Folder</p>
                          <button
                            type="button"
                            onClick={() => createNote(selectedFolder.id)}
                            className="rounded-full bg-neutral-950 px-3 py-2 text-xs font-medium text-white transition hover:bg-neutral-800"
                          >
                            New Note Here
                          </button>
                        </div>
                        <div className="space-y-2">
                          {notes
                            .filter((note) => note.folderId === selectedFolder.id)
                            .map((note) => (
                              <button
                                key={note.id}
                                type="button"
                                onClick={() => {
                                  setSelectedNoteId(note.id);
                                  setActiveSection("notes");
                                  setActiveFolderId(selectedFolder.id);
                                }}
                                className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-left text-sm text-neutral-700 shadow-sm transition hover:bg-neutral-50"
                              >
                                <span>{note.title || "Untitled Note"}</span>
                                <span className="text-xs text-neutral-400">
                                  {note.tags.length} tags
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </article>
              </section>
            </>
          ) : null}

          {activeSection === "tags" ? (
            <>
              <section className="border-y border-white/60 bg-[#f7f7f8]/90 p-4 sm:border-y-0 sm:border-x sm:p-5">
                <div className="mb-5">
                  <p className="text-sm font-medium text-neutral-400">Tag Center</p>
                  <h2 className="text-3xl font-semibold tracking-[-0.05em] text-neutral-950">
                    Organize by tag
                  </h2>
                </div>

                <div className="rounded-[28px] border border-white/70 bg-white/75 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-neutral-500">Folder Tags</h3>
                    <span className="text-xs text-neutral-400">{folderTagSummary.length}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {folderTagSummary.map((item) => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => setSearchQuery(item.tag)}
                        className="rounded-full bg-amber-100 px-3 py-2 text-xs font-medium text-amber-900 transition hover:bg-amber-200"
                      >
                        #{item.tag} · {item.count}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 rounded-[28px] border border-white/70 bg-white/75 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-neutral-500">Note Tags</h3>
                    <span className="text-xs text-neutral-400">{noteTagSummary.length}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {noteTagSummary.map((item) => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => {
                          setSearchQuery(item.tag);
                          setActiveSection("notes");
                        }}
                        className="rounded-full bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-200"
                      >
                        #{item.tag} · {item.count}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="relative flex min-h-[520px] flex-col bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(250,250,251,0.92))] p-5 sm:p-7">
                <article className="relative flex-1 rounded-[36px] border border-white/80 bg-white/88 px-6 py-7 shadow-[0_20px_60px_rgba(15,23,42,0.1)] sm:px-10 sm:py-9">
                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className="rounded-[28px] bg-[#f6f6f7] p-5">
                      <p className="text-sm font-medium text-neutral-400">Selected Folder Tags</p>
                      <h3 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
                        {selectedFolder?.name ?? "No folder"}
                      </h3>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {selectedFolder?.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => removeFolderTag(tag)}
                            className="rounded-full bg-white px-3 py-2 text-xs font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100"
                          >
                            #{tag} ×
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <input
                          value={newFolderTag}
                          onChange={(event) => setNewFolderTag(event.target.value)}
                          onKeyDown={(event) => handleTagInput(event, "folder")}
                          placeholder="Add folder tag"
                          className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700 outline-none"
                        />
                        <button
                          type="button"
                          onClick={addTagToFolder}
                          className="rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div className="rounded-[28px] bg-[#f6f6f7] p-5">
                      <p className="text-sm font-medium text-neutral-400">Selected Note Tags</p>
                      <h3 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">
                        {selectedNote?.title ?? "No note selected"}
                      </h3>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {selectedNote?.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => removeNoteTag(tag)}
                            className="rounded-full bg-white px-3 py-2 text-xs font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-100"
                          >
                            #{tag} ×
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <input
                          value={newNoteTag}
                          onChange={(event) => setNewNoteTag(event.target.value)}
                          onKeyDown={(event) => handleTagInput(event, "note")}
                          placeholder="Add note tag"
                          className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700 outline-none"
                        />
                        <button
                          type="button"
                          onClick={addTagToNote}
                          className="rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 rounded-[28px] bg-[#f6f6f7] p-5">
                    <p className="text-sm font-medium text-neutral-400">How tags help</p>
                    <p className="mt-3 max-w-3xl text-base leading-7 text-neutral-600">
                      Folder tags define the role of a collection. Note tags define the
                      topic of a single document. The notes window searches across both,
                      which makes the structure usable instead of cosmetic.
                    </p>
                  </div>
                </article>
              </section>
            </>
          ) : null}

          {activeSection === "voice" ? (
            <>
              <section className="border-y border-white/60 bg-[#f7f7f8]/90 p-4 sm:border-y-0 sm:border-x sm:p-5">
                <div className="rounded-[28px] border border-white/70 bg-white/75 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-neutral-500">Voice Memo</p>
                      <h3 className="mt-1 text-xl font-semibold tracking-[-0.04em] text-neutral-950">
                        Talk it out.
                      </h3>
                    </div>
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-500">
                      AI
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-neutral-500">
                    Record in the browser or upload audio, then generate a transcript
                    and summary you can turn into a note in the selected folder.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={!recordingSupported && !isRecording}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        isRecording
                          ? "bg-rose-500 text-white hover:bg-rose-400"
                          : "bg-neutral-950 text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
                      }`}
                    >
                      {isRecording ? "Stop Recording" : "Record Memo"}
                    </button>
                    <label className="cursor-pointer rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-50">
                      Upload Audio
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleVoiceMemoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <p className="mt-3 text-xs text-neutral-400">
                    Supports browser recordings plus common audio uploads like `mp3`,
                    `m4a`, `wav`, and `webm`.
                  </p>

                  {voiceMemoBlob ? (
                    <div className="mt-4 rounded-[24px] border border-neutral-200 bg-white/90 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-neutral-700">
                            Ready to process
                          </p>
                          <p className="mt-1 text-xs text-neutral-400">
                            {voiceMemoBlob.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setVoiceMemoFile(null)}
                          className="rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-500 transition hover:bg-neutral-50"
                        >
                          Clear
                        </button>
                      </div>

                      {voiceMemoPreviewUrl ? (
                        <audio controls src={voiceMemoPreviewUrl} className="mt-3 w-full" />
                      ) : null}

                      <button
                        type="button"
                        onClick={processVoiceMemo}
                        disabled={isProcessingVoiceMemo}
                        className="mt-4 w-full rounded-2xl bg-neutral-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:bg-neutral-400"
                      >
                        {isProcessingVoiceMemo
                          ? "Transcribing and Summarizing..."
                          : "Generate Transcript + Summary"}
                      </button>
                    </div>
                  ) : null}

                  {voiceMemoError ? (
                    <div className="mt-4 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {voiceMemoError}
                    </div>
                  ) : null}
                </div>
              </section>

              <section className="relative flex min-h-[520px] flex-col bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(250,250,251,0.92))] p-5 sm:p-7">
                <article className="relative flex-1 rounded-[36px] border border-white/80 bg-white/88 px-6 py-7 shadow-[0_20px_60px_rgba(15,23,42,0.1)] sm:px-10 sm:py-9">
                  {voiceMemoResult ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-neutral-400">Memo Summary</p>
                          <h4 className="mt-1 text-3xl font-semibold text-neutral-950">
                            {voiceMemoResult.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={createNoteFromVoiceMemo}
                          className="rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-neutral-800"
                        >
                          Create Note
                        </button>
                      </div>

                      <div className="rounded-[24px] bg-[#f6f6f7] p-4">
                        <p className="text-sm font-medium text-neutral-400">Destination Folder</p>
                        <select
                          value={selectedFolderId}
                          onChange={(event) => setSelectedFolderId(event.target.value)}
                          className="mt-3 w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm font-medium text-neutral-700 outline-none"
                        >
                          {folders.map((folder) => (
                            <option key={folder.id} value={folder.id}>
                              {folder.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <p className="text-sm leading-6 text-neutral-600">
                        {voiceMemoResult.summary}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-[20px] bg-[#f6f6f7] p-4 shadow-sm">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                            Highlights
                          </p>
                          <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
                            {voiceMemoResult.highlights.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-[20px] bg-[#f6f6f7] p-4 shadow-sm">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                            Action Items
                          </p>
                          <ul className="mt-3 space-y-2 text-sm leading-6 text-neutral-600">
                            {voiceMemoResult.actionItems.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-[20px] bg-[#f6f6f7] p-4 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                          Transcript
                        </p>
                        <p className="mt-3 max-h-60 overflow-auto text-sm leading-6 text-neutral-600">
                          {voiceMemoResult.transcript}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <p className="text-sm font-medium uppercase tracking-[0.3em] text-neutral-400">
                        Voice
                      </p>
                      <h2 className="mt-3 text-4xl font-semibold tracking-[-0.06em] text-neutral-950">
                        No memo processed yet
                      </h2>
                      <p className="mt-4 max-w-md text-base leading-7 text-neutral-500">
                        Record or upload audio in the voice window to generate a transcript
                        and turn it into a tagged note.
                      </p>
                    </div>
                  )}
                </article>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </main>
  );
}
