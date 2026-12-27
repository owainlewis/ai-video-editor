// The editor's view of the server API (server/index.ts).
import type { ActionInput, ActionName } from "../engine/api";
import type { ApprovalRecord, ApprovalState } from "../engine/approve";
import type { Issue } from "../engine/resolve";
import type { Strip } from "./film";
import type { Item, Review } from "../engine/review";
import type { CutPlan, Resolved, Word } from "../engine/schema";
import type { CardReview, Verdict } from "../media/cardreview";
export type { CardReview, Verdict };

export type { ApprovalState, Issue };
// Claude's last message on a note carries `run`: its time and what it changed (engine/changes.ts).
export type ChatMessage = { role: "user" | "claude" | "tool"; text: string; at: string; run?: import("../engine/changes").Run };
export type Status = { stage: string; done: boolean; error?: string } | null;
export type Asset = { path: string; name: string; kind: "video" | "image"; thumb: string; duration?: number };
export type LibraryClip = { id: string; duration: number; description: string; tags: string[]; thumb: string };
export type Suggestion = { id: string; start: number; end: number; layout: string; visual: { kind: string }; reason: string; status: "pending" | "accepted" | "rejected"; note?: string };
export type Effect = { id: string; kind: string; purpose: string; summary: string; name?: string; off?: string; approved?: boolean; removed?: boolean };
export type Version = { n: number; at: string; by: string };
// A version as the History list shows it (server/history.ts, story).
export type HistoryEntry = Version & { note?: string; changes: import("../engine/changes").Change[] };
// Claude's takes on one graphic (server/variants.ts), each resolved against the real words.
export type Take = { id: string; label: string; reason?: string; shot: Record<string, unknown> & { at: string; layout: string }; resolved?: import("../engine/schema").ResolvedShot; problems: string[] };
export type Variants = { start: number; note?: string; items: Take[] };
// A clip in the project's bin. "main" is the one the project was made from.
export type BinClip = { id: string; name: string; duration: number; status: Status; ready: boolean };
export type ProjectSummary = {
  scriptReel?: boolean;
  reelVersion?: "Faceless" | "A-roll" | "Voice" | "Ready to record" | "Script" | "Upload footage" | "Ready to edit";
  slug: string; title: string; canvas: string; duration?: number; status: Status; modified: number; thumb: string | null; exported: boolean; review: { approved: number; total: number } | null;
  // Reels only: where approval has got to, and when it was approved (media/approve.ts).
  approval: { state: ApprovalState; at: string | null } | null;
};
// A reel's approval (engine/approve.ts). `ready`: the final export is current and passed its check.
// `reason` says why not, or what the state means. `reveal`: the server can show files in Finder.
export type Approval = { state: ApprovalState; ready: boolean; reason: string; record: ApprovalRecord | null; where: string | null; folder: string; reveal: boolean };
// Review before render (engine/review.ts): the decisions and notes, the items they are about, and
// how many notes and changes are waiting to go to Claude.
export type ReviewState = { review: Review; items: Item[]; counts: { approved: number; change: number; waiting: number }; open: number };
// The last QC run (media/qc.ts). `stale`: ids of graphics that changed since, or were never checked.
export type QcItem = { id: string; hash: string; index: number; start: number; kind: string; sheet: string; issues: Issue[]; cached: boolean };
export type Qc = { at: string; partial: boolean; stale: string[]; other: Issue[]; overview: string | null; items: QcItem[] };
export type ExportCheck = { at: string; issues: Issue[]; lufs?: number; sections?: number; size?: string };
export type Project = {
  slug: string;
  status: Status;
  resolved?: Resolved;
  issues?: Issue[];
  words?: Word[];
  plan?: string;
  versions?: Version[];
  chat?: ChatMessage[];
  working?: boolean;
  camera?: [number, number][];
  assets?: Asset[];
  suggestions?: Suggestion[];
  variants?: Variants | null;
  render?: { file: string; at: number } | null;
  previews?: Record<string, { file: string; at: number }>;
  // The timeline's filmstrip per clip id (media/strip.ts), once drawn.
  strips?: Record<string, Strip>;
  redo?: number;
  bin?: BinClip[];
  cut?: CutPlan;
  clipWords?: Record<string, Word[]>;
  // Changes when the words do. Sent back as `have`, the reload leaves `words` and `clipWords` out.
  wordsKey?: string;
  review?: ReviewState | null;
  qc?: Qc | null;
  exportCheck?: ExportCheck | null;
  approval?: Approval | null;
  // The sound as the export will mix it (media/previewmix.ts). `fresh`: nothing it is made from has changed since.
  mix?: { file: string; at: number; fresh: boolean } | null;
};
export type Event =
  | { type: "hello"; boot: string; slug?: undefined }
  | { type: "plan" | "status"; slug: string }
  | { type: "library" | "cards" | "styles"; slug?: undefined }
  | { type: "chat"; slug: string; message: ChatMessage | { role: "status"; text: string } };

export type StylePackInfo = { id: string; name: string; description: string; extends?: string; hasPrompt: boolean; refs: string[]; hasSfx: boolean; hasMusic: boolean };
export type MusicTrack = { path: string; group: string; name: string };
export type AgentProvider = "claude" | "codex" | "agy" | "custom" | "external";
export type StylesResponse = { packs: StylePackInfo[]; default: string; agent: { provider: AgentProvider; model?: string } };

export type EventSourceLike = { onmessage: ((m: MessageEvent) => unknown) | null; close: () => void };

// One shared EventSource per tab: every page and panel subscribes through this multiplexer so
// multiple open tabs stay well under Chromium's 6-connection HTTP/1.1 pool.
export function createEventBus(connect: () => EventSourceLike = () => new EventSource("/api/events")) {
  let es: EventSourceLike | null = null;
  const listeners = new Set<(e: Event) => void>();
  return (on: (e: Event) => void) => {
    listeners.add(on);
    if (!es) {
      es = connect();
      es.onmessage = (m) => {
        let ev: Event;
        try {
          ev = JSON.parse(m.data) as Event;
        } catch {
          return;
        }
        for (const fn of [...listeners]) fn(ev);
      };
    }
    return () => {
      listeners.delete(on);
      if (listeners.size === 0 && es) {
        es.close();
        es = null;
      }
    };
  };
}

const sharedEvents = createEventBus();

// Reload only when the server actually restarted (a new boot ID), not on a transient SSE drop or
// Mac sleep/wake, so in-progress notes and edits are never wiped.
export function watchRestarts(
  subscribe: (on: (e: Event) => void) => () => void = sharedEvents,
  reload: () => void = () => location.reload(),
) {
  let boot: string | null = null;
  return subscribe((e) => {
    if (e.type !== "hello") return;
    if (boot !== null && e.boot !== boot) reload();
    boot = e.boot;
  });
}

export const json = async <T,>(res: Response): Promise<T> => {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data as T;
};

export const api = {
  projects: () => fetch("/api/projects").then((r) => json<ProjectSummary[]>(r)),
  styles: () => fetch("/api/styles").then((r) => json<StylesResponse>(r)),
  music: () => fetch("/api/music").then((r) => json<{ tracks: MusicTrack[] }>(r)),
  context: (slug: string, opts: { note?: string; start?: number; end?: number; at?: number } = {}) => {
    const q = new URLSearchParams();
    if (opts.note) q.set("note", opts.note);
    if (opts.start !== undefined && opts.end !== undefined) (q.set("start", String(opts.start)), q.set("end", String(opts.end)));
    else if (opts.at !== undefined) q.set("at", String(opts.at));
    return fetch(`/api/projects/${slug}/context?${q}`).then((r) => json<{ context: string }>(r));
  },
  library: () => fetch("/api/library").then((r) => json<{ busy: boolean; clips: LibraryClip[] }>(r)),
  effects: (canvas: string, removed = false) => fetch(`/api/effects?canvas=${canvas}${removed ? "&removed=1" : ""}`).then((r) => json<Effect[]>(r)),
  // Take a card out of the library, or add it back (media/cardlibrary.ts).
  setInLibrary: (id: string, inLibrary: boolean) =>
    fetch("/api/cards", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, inLibrary }) }).then((r) => json<{ cards: string[]; removed: string[] }>(r)),
  // The library review (media/cardreview.ts): Owain's marks and Claude's take on each card.
  cardReview: () => fetch("/api/card-review").then((r) => json<CardReview>(r)),
  mark: (id: string, change: { verdict?: Verdict | null; note?: string }) =>
    fetch("/api/card-review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ...change }) }).then((r) => json<CardReview>(r)),
  gallery: () => fetch("/api/gallery").then((r) => json<{ slug: string; resolved: Resolved }[]>(r)),
  history: (slug: string) => fetch(`/api/projects/${slug}/history`).then((r) => json<HistoryEntry[]>(r)),
  project: (slug: string, have?: string) => fetch(`/api/projects/${slug}${have ? `?have=${have}` : ""}`).then((r) => json<Project>(r)),
  upload: (file: File, onProgress: (f: number) => void, to = "/api/upload", params: Record<string, string> = {}) =>
    new Promise<{ slug?: string; path?: string }>((ok, fail) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${to}?${new URLSearchParams({ name: file.name, ...params })}`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) ok(data);
          else fail(new Error(data.error || "Upload failed"));
        } catch {
          fail(new Error("Studio returned an invalid upload response."));
        }
      };
      xhr.onerror = () => fail(new Error("upload failed"));
      xhr.send(file);
    }),
  // An action on a project. Its payload is checked against the action's schema (engine/api.ts) here
  // by the compiler and on the server as it arrives.
  post: <K extends ActionName>(slug: string, action: K, payload?: ActionInput<K>) =>
    fetch(`/api/projects/${slug}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload ?? {}) }).then((r) => json<{ ok?: boolean }>(r)),
  // Moves the project to projects/.trash/. The caller asks first (app/dialog.tsx).
  remove: (slug: string) => fetch(`/api/projects/${slug}/delete`, { method: "POST" }).then((r) => json<{ ok?: boolean }>(r)),
  events: sharedEvents,
};

export const clock = (t: number) => {
  const safe = Number.isFinite(t) ? Math.max(0, t) : 0;
  const tenths = Math.round(safe * 10);
  const mins = Math.floor(tenths / 600);
  const secs = (tenths % 600) / 10;
  return `${mins}:${secs.toFixed(1).padStart(4, "0")}`;
};
