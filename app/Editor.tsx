import { Player, type PlayerRef } from "@remotion/player";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { compositionFor } from "../effects/canvas";
import { type Beat, beatAt, reelBeats } from "../engine/beats";
import { deleteRange, type Levels, rippleDelete, splitAt, wholeCut } from "../engine/cut";
import type { CutPlan, Resolved, ResolvedShot } from "../engine/schema";
import { noteTime } from "../engine/review";
import { api, clock, type Issue, type MusicTrack, type Project } from "./api";
import { BeatBar } from "./Beats";
import { playhead, usePlayhead } from "./playhead";
import { Preflight } from "./Preflight";
import { ApprovalBadge, useApproval } from "./Approval";
import { useProject } from "./project";
import { IssuesMenu, RedoIcon, UndoIcon, useKeysSheet, type ViewItem, ViewMenu } from "./ui";
import { onScreen, panelItems, panelStyle, Splitters, usePanels } from "./layout";

const KEYS: [string, string][] = [
  ["Space", "Play or pause"],
  ["J K L", "Play back, stop, play forward (again to go faster)"],
  ["← or →", "Step a beat on a reel, a frame on YouTube (Shift: a second)"],
  ["I or O", "Mark the start or end of a selection"],
  ["B", "Split the cut at the playhead"],
  ["Delete", "Remove the picked graphic, segment or selection"],
  ["M", "Write a review note at the playhead"],
  ["⌘Z or ⇧⌘Z", "Undo or redo"],
  ["⌘↩", "Send the note to Claude"],
  ["⌘1 ⌘2 ⌘3 ⌘4", "Show or hide the library, the timeline, Claude, or the inspector"],
  ["G", "Show or hide the safe area over the picture"],
  ["S", "Skim: the viewer follows the pointer over the timeline"],
  ["Esc", "Close the open graphic"],
];
import { component } from "./Gallery";
import { Inspector } from "./Inspector";
import { SafeArea, Transport, useFit } from "./Transport";
import { Library } from "./Library";
import { Ink, marksPng, type Stroke } from "./Ink";
import { freshIds, HistoryMenu, useHistory } from "./History";
import { Chat } from "./Chat";
import { type Range, Timeline } from "./Timeline";

// The player plays the light preview copies, not the 4K master. `mix`: the mixed sound (voice,
// music, effects) in place of the voice alone.
export const playable = (r: Resolved, mix?: string): Resolved => ({
  ...r,
  video: r.video && r.preview?.video ? r.preview.video : r.video,
  audio: mix ?? r.preview?.audio ?? r.audio,
  ...(mix && r.cut ? { cut: r.cut.map((c) => ({ ...c, audio: undefined })) } : {}),
});

// Voice or Mix: what the player sounds like. Mix is the export's own mix of the plan as it is (a
// few seconds on a reel, longer on a long video). While Mix is picked it is made, and remade, on
// its own once the plan has been still for a moment: Owain never heard the music or the effects in
// the editor because the mix waited for a click (2026-11-13). One try per plan, so a mix that fails
// is not retried in a loop.
export const mixPlanKey = (p: Project): string | Resolved | undefined =>
  p.plan !== undefined ? `${p.wordsKey ?? ""}\0${p.plan}` : p.resolved;

export const SoundPick: React.FC<{ slug: string; p: Project; on: boolean; set: (on: boolean) => void }> = ({ slug, p, on, set }) => {
  const [error, setError] = useState("");
  const running = !!p.status && !p.status.done;
  const make = () => api.post(slug, "mix").then(() => setError("")).catch((e) => setError(String(e.message)));
  const tried = useRef<unknown>(null);
  const stale = !p.mix || !p.mix.fresh;
  const planKey = mixPlanKey(p);
  useEffect(() => {
    if (!on || !stale || running || !p.resolved || tried.current === planKey) return;
    const t = setTimeout(() => ((tried.current = planKey), make()), 1500);
    return () => clearTimeout(t);
  }, [on, stale, running, p.resolved, planKey]);
  return (
    <div className="seg sound" title={error || "What the player sounds like: the voice alone, or the mix with music and sound effects"}>
      <button className={!on || !p.mix ? "on" : ""} onClick={() => set(false)}>Voice</button>
      <button className={on && p.mix ? "on" : ""} onClick={() => (set(true), (!p.mix || !p.mix.fresh) && !running && make())}>
        {on && running ? p.status!.stage : on && p.mix && !p.mix.fresh ? "Mix (out of date)" : "Mix"}
      </button>
      {on && p.mix && !p.mix.fresh && !running && <button onClick={make} title="The plan's sound changed since this mix was made">Remix</button>}
    </div>
  );
};

type PlanMusic = { off: boolean; track: string; start: number; under: number };

const parsePlanMusic = (plan?: string): PlanMusic => {
  try {
    const raw = JSON.parse(plan ?? "{}").music;
    if (raw === false) return { off: true, track: "", start: 0, under: 12 };
    if (raw && typeof raw === "object") {
      return {
        off: false,
        track: typeof raw.track === "string" ? raw.track : "",
        start: typeof raw.start === "number" ? raw.start : 0,
        under: typeof raw.under === "number" ? raw.under : 12,
      };
    }
  } catch {}
  return { off: false, track: "", start: 0, under: 12 };
};

const shortTrackName = (track: string) => {
  const base = track.split("/").pop()?.replace(/\.[^.]+$/, "") ?? "";
  return base.replace(/^ES_/, "");
};

const MusicPick: React.FC<{
  slug: string;
  current: PlanMusic;
  tracks: MusicTrack[];
  running: boolean;
  onApplied: () => void;
  onError: (msg: string) => void;
}> = ({ slug, current, tracks, running, onApplied, onError }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState(current.track);
  const [start, setStart] = useState(current.start);
  const [under, setUnder] = useState(current.under);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (audio.current) {
      audio.current.pause();
      audio.current.removeAttribute("src");
      audio.current.load();
    }
    setPlaying(false);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      return;
    }
    setTrack(current.track || tracks[0]?.path || "");
    setStart(current.start);
    setUnder(current.under);
    setQuery("");
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
      stopPreview();
    };
  }, [open]);

  const playAt = (nextTrack: string, nextStart: number) => {
    if (!nextTrack) return;
    if (!audio.current) audio.current = new Audio();
    const el = audio.current;
    const url = `/music-library/${nextTrack.split("/").map(encodeURIComponent).join("/")}`;
    const same = el.getAttribute("src") === url;
    if (!same) el.src = url;
    const seekAndPlay = () => {
      try {
        el.currentTime = Math.max(0, nextStart);
      } catch {}
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    };
    el.onended = () => setPlaying(false);
    if (same && el.readyState >= 1) seekAndPlay();
    else {
      el.onloadedmetadata = seekAndPlay;
      el.load();
    }
  };

  const togglePreview = () => {
    if (playing) stopPreview();
    else playAt(track, start);
  };

  const jump = (sec: number) => {
    const next = Math.max(0, Math.round(sec));
    setStart(next);
    if (playing && track) playAt(track, next);
  };

  const selectTrack = (p: string, autoPlay = false) => {
    setTrack(p);
    if (autoPlay || playing) playAt(p, start);
  };

  const apply = async (off = false) => {
    setSaving(true);
    stopPreview();
    try {
      if (off) {
        await api.post(slug, "music", { off: true });
      } else {
        await api.post(slug, "music", { track: track || undefined, start: Math.max(0, start), under: Math.min(30, Math.max(4, under)) });
      }
      onApplied();
      if (!running) void api.post(slug, "mix").catch(() => {});
      setOpen(false);
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const q = query.trim().toLowerCase();
  const filtered = q ? tracks.filter((t) => t.name.toLowerCase().includes(q) || t.group.toLowerCase().includes(q)) : tracks;
  const groups = Array.from(new Set(filtered.map((t) => t.group)));
  const label = current.off ? "Music off" : current.track ? shortTrackName(current.track) : "Music";

  return (
    <span className="menu music-menu" ref={box}>
      <button
        className={`music-btn ${open ? "on" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={current.off ? "Music is off; click to pick a track" : `${current.track || "Auto music"} · start ${current.start}s · -${current.under} dB`}
      >
        <span className="note" aria-hidden>♫</span>
        <span className="label">{label}</span>
        {!current.off && current.start > 0 && <span className="meta">{current.start}s</span>}
      </button>
      {open && (
        <div className="pop music-pop">
          <div className="music-head">
            <strong>Music</strong>
            <button className="quiet" disabled={saving} onClick={() => void apply(true)} title="Remove background music from this project">
              Turn off
            </button>
          </div>
          <input
            type="search"
            className="music-search"
            placeholder={`Filter ${tracks.length} tracks…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <div className="music-controls">
            <button className={`audition ${playing ? "on" : ""}`} onClick={togglePreview} disabled={!track} title="Instantly audition the selected track from this start time">
              {playing ? "■ Stop" : "▶ Audition"}
            </button>
            <label className="num">
              <span>Start</span>
              <input type="number" min={0} max={600} step={1} value={start} onChange={(e) => jump(Number(e.target.value) || 0)} />
              <span>s</span>
            </label>
            <label className="num">
              <span>Under</span>
              <input type="number" min={4} max={30} step={1} value={under} onChange={(e) => setUnder(Number(e.target.value) || 12)} />
              <span>dB</span>
            </label>
          </div>
          <div className="music-jumps">
            {[0, 20, 45, 75].map((sec) => (
              <button key={sec} className={start === sec ? "on" : ""} onClick={() => jump(sec)}>{sec}s</button>
            ))}
            <button onClick={() => jump(start - 10)} title="10 seconds earlier">-10s</button>
            <button onClick={() => jump(start + 10)} title="10 seconds later">+10s</button>
          </div>
          <div className="music-list">
            {groups.length === 0 && <p className="muted small pad-s">No matching tracks in library/music.</p>}
            {groups.map((g) => (
              <div key={g} className="music-group">
                <div className="music-group-label">{g}</div>
                {filtered
                  .filter((t) => t.group === g)
                  .map((t) => {
                    const active = track === t.path;
                    return (
                      <div key={t.path} className={`music-row ${active ? "on" : ""}`}>
                        <button className="pick" onClick={() => selectTrack(t.path, false)} title={t.path}>
                          {t.name.replace(/^ES_/, "")}
                        </button>
                        <button
                          className="play-one"
                          onClick={() => (playing && active ? stopPreview() : selectTrack(t.path, true))}
                          title={playing && active ? "Stop preview" : "Audition this track"}
                        >
                          {playing && active ? "■" : "▶"}
                        </button>
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>
          <div className="music-foot">
            <span className="muted small ellipsis">{track ? shortTrackName(track) : "None selected"}</span>
            <button className="primary" disabled={saving || !track} onClick={() => void apply(false)}>
              {saving ? "Saving…" : "Apply & Mix"}
            </button>
          </div>
        </div>
      )}
    </span>
  );
};

export const Editor: React.FC<{ slug: string }> = ({ slug }) => {
  const { p, error, setError, chat, working } = useProject(slug);
  const [selection, setSelection] = useState<Range | null>(null);
  const [note, setNote] = useState("");
  const [dropError, setDropError] = useState("");
  const [segment, setSegment] = useState<string | null>(null);
  const [rate, setRate] = useState(1);
  // The graphic open in the inspector (by its id), and its unsaved look while it is edited.
  // `?shot=<id>` in the address opens one, as the review page's "Open in the editor" does.
  const [picked, setPicked] = useState<string | null>(() => new URLSearchParams(location.hash.split("?")[1] ?? "").get("shot"));
  const [draft, setDraft] = useState<ResolvedShot | null>(null);
  // A note being written for the review (M): the time it was started at.
  const [noting, setNoting] = useState<number | null>(null);
  // Marks drawn on the frame for that note (app/Ink.tsx), while Draw is on.
  const [drawing, setDrawing] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const endNote = () => (setNoting(null), setDrawing(false), setStrokes([]));
  const [preflight, setPreflight] = useState(false);
  const approve = useApproval(slug, setDropError);
  const history = useHistory(slug, p?.versions?.at(-1)?.n ?? 0, setDropError);
  const fresh = useMemo(() => freshIds(history), [history]);
  // The mix by default, so the sound effects are heard; the voice alone until a mix exists.
  const [mixed, setMixed] = useState(true);
  const mix = !p?.resolved?.graphicsOnly && mixed && p?.mix ? p.mix.file : undefined;
  const player = useRef<PlayerRef>(null);
  // The panels' sizes and which are showing (app/layout.tsx), kept apart for reels and YouTube.
  // Wait until the project's canvas is known so opening a YouTube project never touches reel panels.
  const kind = p?.resolved ? (p.resolved.canvas === "youtube" ? "youtube" : "reel") : undefined;
  const layout = usePanels(kind);
  const panels = onScreen(layout.panels, picked !== null);
  // A graphic opened from the timeline or the library needs the inspector on screen.
  useEffect(() => {
    if (kind && picked !== null) layout.set({ showInspector: true });
  }, [kind, picked, layout.set]);
  // The safe area over the picture (G), kept in this browser like the panels.
  const [safe, setSafe] = useState(() => {
    try {
      return localStorage.getItem("studio-safe") === "1";
    } catch {
      return false;
    }
  });
  const toggleSafe = () =>
    setSafe((v) => {
      try {
        localStorage.setItem("studio-safe", v ? "0" : "1");
      } catch {
        // Kept for this visit only.
      }
      return !v;
    });
  // Skimming (S): while on and paused, the viewer shows the frame under the pointer on the timeline
  // and goes back to the playhead when the pointer leaves. The playhead itself does not move.
  const [skim, setSkim] = useState(false);
  const skimming = useRef(false);
  const onSkim = (t: number | null) => {
    const pl = player.current;
    if (!pl || !r) return;
    if (t === null) {
      if (!skimming.current) return;
      skimming.current = false;
      pl.seekTo(Math.round(playhead.get() * r.fps));
      return;
    }
    if (pl.isPlaying()) return;
    skimming.current = true;
    pl.seekTo(Math.round(t * r.fps));
  };
  // Turning skimming off puts the viewer back on the playhead.
  useEffect(() => {
    if (!skim) onSkim(null);
  }, [skim]);
  // The viewer's box, fitted to the space, so the safe area sits on the picture.
  const screen = useRef<HTMLDivElement>(null);
  // ⌘1 to ⌘4 show and hide the library, the timeline, Claude and the inspector, even while typing.
  const toggleRef = useRef(layout.toggle);
  toggleRef.current = layout.toggle;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      const which = ({ "1": "showLeft", "2": "showBottom", "3": "showRight", "4": "showInspector" } as const)[e.key as "1" | "2" | "3" | "4"];
      if (!which) return;
      e.preventDefault();
      toggleRef.current(which);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  // Each clip's loudness, read once, so trims snap to the real pauses between words.
  const [levels, setLevels] = useState<Record<string, Levels>>({});
  const ready = (p?.bin ?? []).filter((c) => c.ready).map((c) => c.id).join(",");
  useEffect(() => {
    for (const id of ready.split(",").filter((x) => x && !levels[x]))
      fetch(`/${id === "main" ? slug : `${slug}/clips/${id}`}/build/level.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((l: Levels | null) => l && setLevels((m) => ({ ...m, [id]: l })))
        .catch(() => {});
  }, [slug, ready]);

  // The player's clock goes to the playhead store (app/playhead.tsx), not to this component's
  // state: only what shows the time is redrawn as it plays.
  useEffect(() => playhead.set(0), [slug]);
  useEffect(() => {
    const pl = player.current;
    if (!pl || !p?.resolved) return;
    const fps = p.resolved.fps;
    // A skim shows another frame without moving the playhead.
    const on = (e: { detail: { frame: number } }) => !skimming.current && playhead.set(e.detail.frame / fps);
    pl.addEventListener("frameupdate", on);
    return () => pl.removeEventListener("frameupdate", on);
  }, [p?.resolved]);

  const r = useMemo(() => {
    if (!p?.resolved) return null;
    const base = playable(p.resolved, mix);
    if (!draft) return base;
    return { ...base, shots: base.shots.map((s) => (s.id === draft.id ? draft : s)) };
  }, [p?.resolved, draft, mix]);
  // The server's next plan includes the edit, so the patch is dropped when it arrives.
  useEffect(() => setDraft(null), [p?.resolved]);
  const seek = (t: number) => {
    skimming.current = false;
    player.current?.seekTo(Math.round(t * (r?.fps ?? 30)));
    playhead.set(t);
  };
  // A reel's beats, for stepping through its graphics one change at a time (app/Beats.tsx).
  const beats = useMemo(() => (r && r.canvas === "reel" && p?.words ? reelBeats(r.shots, p.words, r.duration, r.fps) : []), [r, p?.words]);
  const step = (i: number) => {
    const b = beats[Math.max(0, Math.min(beats.length - 1, i))];
    if (!b) return;
    stopShuttle();
    seek(b.at);
  };

  // Every cut edit writes the whole cut back; the server saves it as a version and resolves the
  // plan on it, and the editor reloads when it says so.
  const duration = r?.duration ?? 0;
  const cut: CutPlan = useMemo(() => p?.cut ?? wholeCut(duration), [p?.cut, duration]);
  // A re-cut moves what plays at every time, so a selected range no longer means the same words.
  const cutKey = JSON.stringify(p?.cut ?? null);
  const firstCut = useRef(cutKey);
  useEffect(() => {
    if (firstCut.current === cutKey) return;
    firstCut.current = cutKey;
    setSelection(null);
    marks.current = {};
  }, [cutKey]);
  const saveCut = (next: CutPlan) =>
    api.post(slug, "cut", { cut: next }).catch((e) => {
      setDropError(String(e.message));
      throw e;
    });
  const shotStart = (from: number, to: number) =>
    api.post(slug, "shot-start", { from, to }).catch((e) => {
      setDropError(String(e.message));
    });

  // The editor's keys, as in Final Cut: J K L to play back, pause and play (again to go faster),
  // I and O to mark a range, B to blade at the playhead, Delete to ripple delete the selected
  // segment or the marked range, Cmd-Z and Shift-Cmd-Z to undo and redo. Not while typing a note.
  const keys = useRef({ selection, segment, cut, rate, picked, locked: r?.graphicsOnly, duration: r?.duration ?? 0, fps: r?.fps ?? 30, beats, step, seek, toggleSafe, setSkim });
  const marks = useRef<{ in?: number; out?: number }>({});
  // J K L: which way the playhead is moving, and the timer that steps it back for J.
  const shuttle = useRef<{ dir: -1 | 0 | 1; speed: number; timer?: number }>({ dir: 0, speed: 1 });
  const stopShuttle = () => {
    clearInterval(shuttle.current.timer);
    shuttle.current = { dir: 0, speed: 1 };
    player.current?.pause();
    setRate(1);
  };
  // Pausing or playing forward from the player's own controls or the space bar ends the shuttle too.
  useEffect(() => () => clearInterval(shuttle.current.timer), []);
  useEffect(() => {
    const pl = player.current;
    if (!pl) return;
    const paused = () => shuttle.current.dir === 1 && ((shuttle.current = { dir: 0, speed: 1 }), setRate(1));
    const played = () => {
      // Playing while skimming plays from the skimmed frame, as in Final Cut: it becomes the
      // playhead, and the playhead follows playback again.
      if (skimming.current) {
        skimming.current = false;
        playhead.set(pl.getCurrentFrame() / (p?.resolved?.fps ?? 30));
      }
      if (shuttle.current.dir === -1) {
        clearInterval(shuttle.current.timer);
        shuttle.current = { dir: 0, speed: 1 };
      }
    };
    pl.addEventListener("pause", paused);
    pl.addEventListener("play", played);
    return () => {
      pl.removeEventListener("pause", paused);
      pl.removeEventListener("play", played);
    };
  }, [p?.resolved]);
  keys.current = { selection, segment, cut, rate, picked, locked: r?.graphicsOnly, duration: r?.duration ?? 0, fps: r?.fps ?? 30, beats, step, seek, toggleSafe, setSkim };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]")) return;
      const k = keys.current;
      const pl = player.current;
      const time = playhead.get();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        api.post(slug, e.shiftKey ? "redo" : "undo");
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "escape" && k.picked !== null) setPicked(null);
      else if ((key === "delete" || key === "backspace") && k.picked !== null) {
        // With a graphic open, Delete takes the graphic off; it never cuts the footage under it.
        e.preventDefault();
        api.post(slug, "shot", { id: k.picked, remove: true }).then(() => setPicked(null)).catch((err) => setDropError(String(err.message)));
      } else if (!k.locked && key === "b") saveCut(splitAt(k.cut, time)).catch(() => {});
      // A note for the review at this moment. The video keeps playing while it is written.
      else if (key === "m") setNoting(time);
      else if (key === "g") k.toggleSafe();
      else if (key === "s") k.setSkim((v) => !v);
      else if (!k.locked && (key === "delete" || key === "backspace")) {
        e.preventDefault();
        if (k.segment) saveCut(rippleDelete(k.cut, k.segment)).then(() => setSegment(null)).catch(() => {});
        else if (k.selection && k.selection.end - k.selection.start > 0.04)
          saveCut(deleteRange(k.cut, k.selection.start, k.selection.end)).then(() => (setSelection(null), k.seek(k.selection!.start))).catch(() => {});
      } else if (key === "i" || key === "o") {
        // The marks outlive the selection, so moving the playhead between I and O keeps the other one.
        const m = marks.current;
        if (key === "i") (m.in = time), m.out !== undefined && m.out <= time && (m.out = undefined);
        else (m.out = time), m.in !== undefined && m.in >= time && (m.in = undefined);
        setSelection({ start: m.in ?? 0, end: m.out ?? k.duration });
      }
      else if (key === "arrowleft" || key === "arrowright") {
        // A reel steps a beat at a time. A video with no beats steps a frame, or a second with Shift.
        const dir = key === "arrowright" ? 1 : -1;
        if (k.beats.length) k.step(beatAt(k.beats, time) + dir);
        else (stopShuttle(), k.seek(Math.max(0, Math.min(k.duration, time + dir * (e.shiftKey ? 1 : 1 / k.fps)))));
      }
      else if (key === "k") stopShuttle();
      else if (key === "l") {
        // Again while playing forward goes faster: 2x, then 4x.
        if (shuttle.current.dir === 1) setRate(Math.min(4, k.rate * 2));
        else {
          clearInterval(shuttle.current.timer);
          shuttle.current = { dir: 1, speed: 1 };
          setRate(1);
          pl?.play();
        }
      } else if (key === "j") {
        // Backwards, silent: the player's audio cannot run in reverse, so the playhead steps back.
        if (shuttle.current.dir === -1) shuttle.current.speed = Math.min(4, shuttle.current.speed * 2);
        else {
          stopShuttle();
          shuttle.current = { dir: -1, speed: 1, timer: window.setInterval(() => {
            const frame = (pl?.getCurrentFrame() ?? 0) - shuttle.current.speed;
            pl?.seekTo(Math.max(0, frame));
            if (frame <= 0) stopShuttle();
          }, 1000 / k.fps) };
        }
      } else if (key === " ") {
        // Let the player's own Space toggle run, but stop reverse shuttle so it does not fight playback.
        if (shuttle.current.dir === -1) {
          clearInterval(shuttle.current.timer);
          shuttle.current = { dir: 0, speed: 1 };
        }
        return;
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", on);
    return () => {
      window.removeEventListener("keydown", on);
      clearInterval(shuttle.current.timer);
      shuttle.current = { dir: 0, speed: 1 };
    };
  }, [slug]);

  const aspect = r ? compositionFor(r.canvas).width / compositionFor(r.canvas).height : 9 / 16;
  const fitted = useFit(screen, aspect, !!(r && p?.words));
  // Available Edit Style Packs and music library tracks.
  const [styles, setStyles] = useState<{ id: string; name: string }[]>([]);
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  useEffect(() => {
    const load = () => api.styles().then((res) => setStyles(res.packs.map((x) => ({ id: x.id, name: x.name })))).catch(() => {});
    load();
    api.music().then((res) => setMusicTracks(res.tracks)).catch(() => {});
    return api.events((ev) => ev.type === "styles" && load());
  }, []);

  if (error) return <Shell title={slug}><p className="error pad">{error}</p></Shell>;
  if (!p) return <Shell title={slug}><p className="pad muted">Loading…</p></Shell>;
  if (!r || !p.words)
    return (
      <Shell title={slug}>
        <div className="pad">
          <p>{p.status?.error ? `Import failed: ${p.status.error}` : `${p.status?.stage ?? "Importing"}…`}</p>
          {!p.status?.done && <p className="muted">The editor opens when the transcript is ready.</p>}
          {p.issues?.map((i, k) => <p key={k} className="error">{i.message}</p>)}
        </div>
      </Shell>
    );

  const comp = compositionFor(r.canvas);
  // A graphic named in the chat or the history: open it, on its settled frame.
  const openShot = (id: string, t: number) => {
    if (r.shots.find((s) => s.id === id)?.visual) setPicked(id);
    seek(t);
  };
  const errors = p.issues?.filter((i) => i.level === "error") ?? [];
  const planMusic = parsePlanMusic(p.plan);
  const music = !planMusic.off && (!!planMusic.track || (() => {
    try {
      return !!JSON.parse(p.plan ?? "{}").music;
    } catch {
      return false;
    }
  })());
  const rendering = p.status && !p.status.done;
  const review = p.review;
  // A reel whose final export is current is approved from here; Approve is then the next step.
  const approval = p.approval;
  const toApprove = !!approval?.ready && approval.state !== "approved" && !rendering;

  // Notes not yet closed, where their words are now.
  const notes = (review?.review.notes ?? []).filter((n) => n.status !== "done").map((n) => ({ ...n, t: noteTime(n, p.words!) }));

  return (
    <Shell
      title={r.title}
      kind={r.graphicsOnly ? "YouTube · Graphics" : r.canvas === "youtube" ? "YouTube" : "Reel"}
      badge={approval && <ApprovalBadge a={approval} />}
      keys={r.graphicsOnly ? KEYS.filter(([key]) => key !== "B").map(([key, label]) => [key, key === "Delete" ? "Remove the picked graphic" : label]) : KEYS}
      issues={p.issues ?? []}
      view={[
        ...panelItems(layout.panels, layout.toggle),
        { label: "Safe area", key: "G", on: safe, act: toggleSafe },
        { label: "Skim", key: "S", on: skim, act: () => setSkim((v) => !v) },
      ]}
      actions={
        <>
          {styles.length > 0 && (
            <select
              aria-label="Style pack"
              title="Switch Edit Style Pack"
              value={r.pack?.id ?? r.style ?? "ivory-clean"}
              onChange={(e) => api.post(slug, "style", { style: e.target.value }).catch(() => {})}
              style={{ height: 28, width: "auto", minWidth: 116, whiteSpace: "nowrap", flexShrink: 0, borderRadius: 6, padding: "0 8px", fontSize: 12 }}
            >
              {styles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {!r.graphicsOnly && <MusicPick
            slug={slug}
            current={planMusic}
            tracks={musicTracks}
            running={!!rendering}
            onApplied={() => setMixed(true)}
            onError={setDropError}
          />}
          <button className="icon" onClick={() => api.post(slug, "undo")} disabled={(p.versions?.length ?? 0) < 2} title="Undo: go back to the previous version of the plan and cut (⌘Z)" aria-label="Undo">
            <UndoIcon />
          </button>
          <button className="icon" onClick={() => api.post(slug, "redo")} disabled={!p.redo} title="Redo: bring back what was undone (⇧⌘Z)" aria-label="Redo">
            <RedoIcon />
          </button>
          <HistoryMenu slug={slug} list={history} count={p.versions?.at(-1)?.n ?? 1} r={r} onOpen={openShot} onError={setDropError} />
          <span className="gap" />
          {review && review.items.length > 0 && (
            <a className="button" href={`#/p/${slug}/review`} title="Watch the video, note what should change, and approve the whole thing">
              Review{review.counts.change ? ` · ${review.counts.change} to change` : ""}
            </a>
          )}
          {p.render && !rendering && (
            <a className="button" href={`/${p.render.file}?t=${p.render.at}`} download>
              Download
            </a>
          )}
          {approval?.record && approval.reveal && approval.state === "approved" && (
            <button onClick={approve.reveal} title={approval.record.video}>
              Show in Finder
            </button>
          )}
          {toApprove && (
            <button className="primary" disabled={!!approve.busy} onClick={approve.approve} title={`Put the export, its image and its caption in a folder in ${approval!.folder}`}>
              {approve.busy === "approve" ? "Approving…" : approval!.state === "stale" ? "Approve again" : "Approve"}
            </button>
          )}
          <button className={toApprove ? "" : "primary"} onClick={() => setPreflight(true)} disabled={!!rendering} title={errors.length ? "The plan has errors; see what is in the way" : "Check the video is ready, then export"}>
            {rendering ? p.status!.stage : "Export"}
          </button>
        </>
      }
    >
      <div
        className={`editor ${r.canvas === "youtube" ? "wide" : ""} ${panels.showLeft ? "" : "no-left"} ${panels.showInspector ? "" : "no-inspector"} ${panels.showRight ? "" : "no-right"} ${panels.showBottom ? "" : "no-bottom"}`}
        style={panelStyle(panels)}
      >
        <Splitters panels={panels} set={layout.set} reset={layout.reset} />
        <Library slug={slug} r={r} picked={picked} onPick={(t) => setPicked(t)} cut={cut} onCut={saveCut} onSelect={setSelection} bin={p.bin ?? []} canvas={r.canvas} theme={r.theme} assets={p.assets ?? []} words={p.words} onSeek={seek} onUse={(ref) => setNote((n) => `${n}${n && !n.endsWith(" ") ? " " : ""}${ref} `)} />
        <section className="stage">
          <div className="screen" ref={screen}>
            <div className="frame" style={{ width: fitted.width, height: fitted.height }}>
              <Player
                ref={player}
                component={component(r)}
                inputProps={r}
                durationInFrames={Math.max(1, Math.round(r.duration * r.fps))}
                fps={r.fps}
                compositionWidth={comp.width}
                compositionHeight={comp.height}
                style={{ width: "100%", height: "100%" }}
                playbackRate={rate}
                clickToPlay
                spaceKeyToPlayOrPause
                acknowledgeRemotionLicense
              />
              {safe && <SafeArea />}
              {noting !== null && drawing && <Ink strokes={strokes} onChange={setStrokes} />}
            </div>
          </div>
          <Transport
            player={player}
            ready={p.resolved}
            duration={r.duration}
            rate={rate}
            aspect={r.canvas === "youtube" ? "16:9" : "9:16"}
            safe={safe}
            onSafe={toggleSafe}
            onToggle={() => {
              // Playing back (J) steps the playhead on a timer; stop it so play does not fight it.
              if (shuttle.current.dir === -1) (clearInterval(shuttle.current.timer), (shuttle.current = { dir: 0, speed: 1 }));
              player.current?.toggle();
            }}
            onFrame={(dir) => (stopShuttle(), seek(Math.max(0, Math.min(r.duration, playhead.get() + dir / r.fps))))}
          >
            {!r.graphicsOnly && <SoundPick slug={slug} p={p} on={mixed} set={setMixed} />}
          </Transport>
          {beats.length > 0 && (
            <div className="stage-foot">
              <LiveBeatBar beats={beats} shots={r.shots} onStep={step} />
            </div>
          )}
          {noting !== null && (
            <NoteBox
              at={noting}
              drawing={drawing}
              marks={strokes.length}
              // The marks go on the frame the note was written at, which is the frame the server draws under them.
              onDraw={() => (stopShuttle(), player.current?.pause(), drawing || seek(noting), setDrawing((d) => !d))}
              onClear={() => setStrokes([])}
              onCancel={endNote}
              onSave={(text) =>
                api
                  .post(slug, "note", { t: noting, text, ...(strokes.length ? { drawing: marksPng(strokes, comp.width, comp.height) } : {}) })
                  .then(endNote)
                  .catch((e) => setDropError(String(e.message)))
              }
            />
          )}
        </section>
        {picked !== null && (
          <Inspector
            key={picked}
            slug={slug}
            r={p.resolved!}
            plan={p.plan ?? "{}"}
            id={picked}
            words={p.words}
            onPreview={setDraft}
            onAsk={() => (layout.set({ showRight: true }), requestAnimationFrame(() => document.getElementById("chat-note")?.focus()))}
            onClose={() => setPicked(null)}
            onSeek={seek}
            variants={p.variants}
            working={working}
          />
        )}
        <Chat
          slug={slug}
          r={r}
          newest={p.versions?.at(-1)?.n ?? 0}
          onOpen={openShot}
          messages={chat}
          working={working}
          selection={selection}
          words={p.words}
          note={note}
          setNote={setNote}
          suggestions={p.suggestions ?? []}
          onSeek={seek}
          onClear={() => setSelection(null)}
        />
        <section className="bottom">
          <Timeline r={r} words={p.words} selection={selection} camera={p.camera} music={music} onSeek={seek} onSelect={setSelection} drafts={(p.suggestions ?? []).filter((x) => x.status === "pending")} onDropClip={(ref, at, length) => api.post(slug, "drop", { ref, at, length }).then(() => setError("")).catch((e) => setDropError(String(e.message)))}
            cut={cut} bin={p.bin ?? []} clipWords={p.clipWords ?? {}} levels={levels} segment={segment} onSegment={setSegment} onCut={saveCut} onShotStart={shotStart}
            picked={picked} fresh={fresh} onPick={(t) => (setPicked(t), setSegment(null))} beats={beats} onBeat={step} notes={notes}
            strips={p.strips ?? {}} skim={skim} onSkim={onSkim}
            previews={p.previews ?? {}} rendering={!!rendering} onParts={(change) => api.post(slug, "parts", change).catch((e) => setDropError(String(e.message)))} onRender={(ask) => api.post(slug, "render", ask).catch((e) => setDropError(String(e.message)))} />
        </section>
        {dropError && (
          <div className="toast" onClick={() => setDropError("")}>
            {dropError}
          </div>
        )}
      </div>
      {preflight && <Preflight slug={slug} p={p} onClose={() => setPreflight(false)} />}
    </Shell>
  );
};

// The beat under the playhead, redrawn only when the playhead crosses into another beat.
const LiveBeatBar: React.FC<{ beats: Beat[]; shots: ResolvedShot[]; onStep: (i: number) => void }> = ({ beats, shots, onStep }) => {
  const current = usePlayhead((t) => beatAt(beats, t));
  return <BeatBar beats={beats} current={current} shots={shots} onStep={onStep} />;
};

// A note for the review, at the moment M was pressed. Enter saves it, Escape drops it.
// With `onDraw`, Draw pauses the video and lets the note carry marks on the frame.
export const NoteBox: React.FC<{ at: number; onSave: (text: string) => void; onCancel: () => void; drawing?: boolean; marks?: number; onDraw?: () => void; onClear?: () => void }> = ({ at, onSave, onCancel, drawing, marks = 0, onDraw, onClear }) => {
  const [text, setText] = useState("");
  return (
    <div className="notebox">
      <span className="muted small">Note at {clock(at)}</span>
      <input
        autoFocus
        value={text}
        placeholder="What is wrong here? Enter to save."
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && text.trim()) onSave(text);
          if (e.key === "Escape") onCancel();
        }}
      />
      {onDraw && (
        <button className={`small ${drawing ? "on" : ""}`} onClick={onDraw} aria-pressed={drawing} title="Pause and draw on the frame. Claude sees the frame with your marks.">
          {drawing ? "Drawing" : "Draw"}
        </button>
      )}
      {marks > 0 && onClear && <button className="small quiet" onClick={onClear}>Clear</button>}
      <button className="small quiet" onClick={onCancel}>Cancel</button>
    </div>
  );
};

// The header of the editor and the review: where you are on the left; the plan's checks, the next
// steps and one View menu on the right.
export const Shell: React.FC<{ title: string; kind?: string; badge?: React.ReactNode; keys?: [string, string][]; issues?: Issue[]; view?: ViewItem[]; actions?: React.ReactNode; children: React.ReactNode }> = ({ title, kind, badge, keys, issues, view, actions, children }) => {
  const sheet = useKeysSheet(keys);
  return (
    <div className="app">
      <header className="bar">
        <a className="brand" href="#/" title="All projects">Studio</a>
        <span className="crumb">
          <a href="#/">Projects</a>
          <span>/</span>
          <span className="title">
            {title}
            {kind && <span className="kind">{kind}</span>}
          </span>
          {badge}
        </span>
        <span className="spacer" />
        {issues && <IssuesMenu issues={issues} />}
        {actions}
        <ViewMenu items={view} onKeys={keys && sheet.show} />
      </header>
      {children}
      {sheet.sheet}
    </div>
  );
};
