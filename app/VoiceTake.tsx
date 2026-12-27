import React, { useEffect, useRef, useState } from "react";
import type { Draft, Brief } from "../engine/reel";
import { openingCheck, talkingPoints, spokenCopy } from "../engine/reel-brief";
import { splitScripts } from "../engine/reel-art";
import { api, json, type Status } from "./api";
import { confirmIt } from "./dialog";
import "./voice-take.css";

const steps = { script: "Script", record: "Record", upload: "Upload footage", edit: "Edit" };
type Step = NonNullable<Draft["step"]>;
export function ReelSteps({ current, go }: { current: keyof typeof steps; go?: (step: Step) => void }) {
  return (
    <nav aria-label="Reel progress" className="reel-steps">
      {(Object.keys(steps) as (keyof typeof steps)[]).map((key, i) => {
        const past = i < Object.keys(steps).indexOf(current);
        const label = (
          <>
            <span aria-hidden>{past ? "✓" : i + 1}</span>
            {steps[key]}
          </>
        );
        return past && go && key !== "edit" ? (
          <button key={key} onClick={() => go(key)}>
            {label}
          </button>
        ) : (
          <span key={key} aria-current={key === current ? "step" : undefined}>
            {label}
          </span>
        );
      })}
    </nav>
  );
}

type Props = {
  draft?: Draft & { status: Status };
  copy?: Draft & { sourceUrl?: string };
  problem?: string;
  submitted: () => void;
  back: () => void;
};
const post = (path: string, body: unknown = {}) =>
  fetch("/api/reels" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(json<{ slug: string; slugs?: string[] }>);
const videos = ".mov,.mp4,.webm,.m4v,.mkv";
const sounds = ".wav,.m4a,.mp3,.ogg";
export function VoiceTake({ draft, copy, submitted, back, problem }: Props) {
  const slug = draft?.slug;
  const fixed = !!draft && (!draft.voiceFirst || !!draft.faceless || !!draft.camera);
  const initial = useRef<Brief>(
    draft?.brief ?? {
      prompt: copy?.script ?? draft?.script ?? "",
      notes: copy?.brief?.notes ?? "",
      article: copy?.brief?.article ?? "",
      url: copy?.brief?.url ?? copy?.sourceUrl ?? "",
    },
  );
  const [brief, setBrief] = useState(initial.current);
  const [mode, setMode] = useState<"prompt" | "notes">(
    brief.reading ?? (brief.notes && (!brief.prompt || !!draft) ? "notes" : "prompt"),
  );
  const [step, setStep] = useState<Step>(
    fixed ? "upload" : (draft?.step ?? (draft?.voiceFile ? "upload" : draft ? "record" : "script")),
  );
  const [sourceOpen, showSource] = useState(!!(brief.article || brief.url));
  const [take, setTake] = useState(draft?.stagedTake);
  const [fallback, keep] = useState<File>();
  const [busy, wait] = useState("");
  const [recording, record] = useState(false);
  const [seconds, tick] = useState(0);
  const [error, fail] = useState(problem ?? "");
  const [tracks, setTracks] = useState<string[]>([]);
  const [music, setMusic] = useState((draft ?? copy)?.music);
  const [musicStart, setCue] = useState((draft ?? copy)?.musicStart);
  const [speed, setSpeed] = useState((draft ?? copy)?.speed ?? 1.12);
  const source = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<MediaRecorder | undefined>(undefined);
  const disposed = useRef(false);
  const ready = !recording && !busy;
  const saved = take?.file ?? (fixed ? undefined : draft?.voiceFile);
  const url = saved && slug ? "/" + slug + "/workspace/" + encodeURIComponent(saved) : "";
  const camera = take?.kind === "camera";
  const lines = splitScripts(brief.prompt);
  const multiple = lines.length > 1;
  const words = spokenCopy(brief[mode]).match(/\S+/g)?.length ?? 0;
  const points = React.useMemo(() => talkingPoints(brief.article || brief.prompt), [brief.article, brief.prompt]);
  const feedback = step === "script" && !multiple && mode === "prompt" && openingCheck(brief.prompt);
  const settings = {
    music,
    musicStart,
    speed,
    visuals: brief.prompt === (copy?.script ?? draft?.brief?.prompt) ? (copy ?? draft)?.visuals : undefined,
  };
  const dirty =
    !!fallback ||
    !ready ||
    (step === "script" &&
      (initial.current !== brief ||
        music !== (draft ?? copy)?.music ||
        musicStart !== (draft ?? copy)?.musicStart ||
        speed !== ((draft ?? copy)?.speed ?? 1.12)));
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  useEffect(() => {
    fetch("/api/reels/music")
      .then(json<string[]>)
      .then(setTracks)
      .catch(() => {});
  }, []);
  function change(key: keyof Brief, value: string) {
    setBrief({ ...brief, [key]: value });
    fail("");
  }
  async function run(label: string, fn: () => Promise<void>) {
    wait(label);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait("");
    }
  }
  async function go(next: Step, leave = false) {
    if (!ready || fixed || multiple || fallback) return;
    if (brief.prompt.length > 6000) return fail("Shorten the script to 6,000 characters before recording.");
    if (!slug && leave && !Object.values(brief).some((t) => t.trim())) return;
    await run("Saving", async () => {
      const result = await post(slug ? "/" + slug + "/prepare" : "?input=voice", {
        brief: { ...brief, reading: mode },
        step: next,
        ...settings,
      });
      initial.current = brief;
      if (leave) location.hash = "#/";
      else if (!slug) location.hash = "#/reel/" + result.slug;
      else setStep(next);
    });
  }
  function generate() {
    void run("Starting", async () => {
      const result = await post("", { script: brief.prompt, ...settings });
      location.hash = result.slugs ? "#/" : "#/reel/" + result.slug;
    });
  }
  function stage(file: File, voice = false) {
    if (disposed.current) return;
    const kind =
      voice || /\.(mp3|m4a|wav|ogg)$/i.test(file.name) || file.type.startsWith("audio/") ? "voice" : "camera";
    if (fixed && kind === "voice") return fail("Choose camera footage with sound.");
    const ext = file.name.match(/\.[^.]+$/)?.[0].toLowerCase();
    if (!ext || !(kind === "voice" ? sounds + ",.mp4,.webm" : videos).split(",").includes(ext))
      return fail("Choose one video or audio recording.");
    setStep("upload");
    keep(file);
    void run("Uploading", async () => {
      if (voice && !fixed) {
        await post("/" + slug + "/prepare", { brief: { ...brief, reading: mode }, step: "upload", ...settings });
      }
      const result = await api.upload(
        file,
        (f) => wait("Uploading " + Math.round(f * 100) + "%"),
        "/api/reels/" + slug + "/" + kind,
        { stage: "1" },
      );
      if (!result.path) throw new Error("Studio did not save the take. Reload Studio and try again.");
      setTake({ kind, file: result.path, name: file.name });
      keep(undefined);
    });
  }
  const edit = () =>
    run("Starting edit", async () => {
      await post("/" + slug + (take ? "/edit?file=" + encodeURIComponent(take.file) : "/retry-voice"));
      submitted();
    });

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      const r = current.current;
      if (r?.state === "recording") r.stop();
      r?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const now = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - now) / 1000);
      tick(elapsed);
      if (elapsed >= 598 && current.current?.state === "recording") current.current.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recording]);
  const start = async () => {
    if (!ready) return;
    fail("");
    wait("Connecting microphone");
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Microphone recording is unavailable here. Open Studio in Chrome or import audio.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (disposed.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream);
      current.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onerror = () => {
        fail("The microphone stopped. Try another take.");
        r.stream.getTracks().forEach((t) => t.stop());
        record(false);
      };
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        if (disposed.current) return;
        record(false);
        if (!chunks.length) {
          fail("No audio received. Check your microphone.");
          return;
        }
        const mime = chunks[0].type || r.mimeType;
        const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        stage(new File(chunks, "voice." + ext, { type: mime }), true);
      };
      r.start();
      tick(0);
      record(true);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      fail(
        (e as Error).name === "NotAllowedError"
          ? "Allow microphone access for Studio, or import a recording."
          : (e as Error).message,
      );
    } finally {
      wait("");
    }
  };
  const [previewError, badPreview] = useState("");
  const text = spokenCopy(brief[mode]);
  const hasSource = step !== "upload" && sourceOpen && (step === "script" || !!(brief.article || brief.url));
  const guidance = step === "record";
  const options = (
    <details className="flow-options">
      <summary>Options</summary>
      <div>
        <label>
          Music
          <select
            value={music ?? ""}
            onChange={(e) => {
              setMusic(e.target.value || undefined);
              setCue(undefined);
            }}
          >
            <option value="">Default</option>
            {tracks.map((t) => (
              <option key={t} value={t}>
                {t
                  .split("/")
                  .at(-1)
                  ?.replace(/^ES_/, "")
                  .replace(/\.[^.]+$/, "")}
              </option>
            ))}
          </select>
        </label>
        {music && (
          <label>
            Start (s)
            <input
              type="number"
              min={0}
              max={3600}
              step={0.01}
              value={musicStart ?? ""}
              onChange={(e) => setCue(e.target.value === "" ? undefined : Number(e.target.value))}
            />
          </label>
        )}
        <label>
          AI voice speed
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {[...new Set([1, 1.12, 1.25, speed])].sort().map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>Separate up to ten scripts with --- on its own line for faceless drafts.</p>
      <div>
        {(["sfx", "broll", "music"] as const).map((k, i) => (
          <button key={k} onClick={() => post("/folder/" + k).catch((e) => fail(e.message))}>
            {["SFX folder", "B-roll folder", "Music folder"][i]}
          </button>
        ))}
      </div>
    </details>
  );
  return (
    <main
      className={"voice-room flow-" + step + (recording ? " live" : "")}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
    >
      <header>
        <button
          disabled={!ready}
          onClick={async () => {
            if (dirty && !(await confirmIt({ title: "Discard unsaved changes?", ok: "Discard", danger: true })))
              return;
            if (fixed && (draft?.camera || draft?.faceless)) back();
            else location.hash = "#/";
          }}
        >
          ‹ {fixed && (draft?.camera || draft?.faceless) ? "Back to edit" : "Projects"}
        </button>
        <strong>{slug ? "Reel" : "New reel"}</strong>
        {step === "script" && !multiple ? (
          <button
            disabled={!ready || !Object.values(brief).some((t) => t.trim())}
            onClick={() => go("script", true)}
          >
            Save for later
          </button>
        ) : (
          <span />
        )}
      </header>
      <ReelSteps current={step} go={ready && !fixed && !fallback ? go : undefined} />
      <div className={"flow-work" + (hasSource ? " has-source" : "")}>
        {step !== "upload" ? (
          <>
            {hasSource && (
              <aside className="flow-source">
                <div>
                  <h2>Source</h2>
                  <button onClick={() => showSource(false)}>Hide</button>
                </div>
                <div>
                  {!guidance && (
                    <input
                      aria-label="Article URL"
                      placeholder="Article link (optional)"
                      value={brief.url}
                      onChange={(e) => change("url", e.target.value)}
                    />
                  )}
                  {/^https?:\/\/[^\s]+$/i.test(brief.url) && (
                    <a className="button btn" href={brief.url} target="_blank" rel="noreferrer">
                      Open article ↗
                    </a>
                  )}
                </div>
                <textarea
                  ref={source}
                  readOnly={guidance}
                  aria-label="Article text"
                  value={brief.article}
                  placeholder="Paste an article or highlight a passage to add to your notes."
                  maxLength={50000}
                  onChange={(e) => change("article", e.target.value)}
                />
                {!guidance && (
                  <div>
                    {!brief.notes.trim() && (
                      <button
                        className="btn"
                        disabled={!points.length}
                        onClick={() => {
                          change("notes", points.join("\n\n"));
                          setMode("notes");
                        }}
                      >
                        Pull key lines
                      </button>
                    )}
                    <button
                      disabled={!brief.article}
                      onClick={() => {
                        const t = source.current!,
                          clip = t.value.slice(t.selectionStart, t.selectionEnd).trim();
                        if (!clip) return fail("Select a passage first.");
                        const notes = [brief.notes, clip].filter(Boolean).join("\n\n");
                        if (notes.length > 6000) return fail("Select a shorter passage.");
                        change("notes", notes);
                        setMode("notes");
                      }}
                    >
                      Add selection
                    </button>
                  </div>
                )}
              </aside>
            )}
            <section className="flow-text">
              <div className="flow-heading">
                <h1>{guidance ? "Record" : mode === "prompt" ? "Script" : "Talking points"}</h1>
                <span className="spacer" />
                {!hasSource && (!guidance || brief.url || brief.article) && (
                  <button onClick={() => showSource(true)}>
                    {brief.url || brief.article ? "Show source" : "+ Source"}
                  </button>
                )}
                {(!guidance || (brief.notes && brief.prompt)) && (
                  <button onClick={() => setMode(mode === "notes" ? "prompt" : "notes")}>
                    {mode === "notes" ? "Script" : "Talking points"}
                  </button>
                )}
              </div>
              {guidance ? (
                <div className="prompter" tabIndex={0} key={mode}>
                  {text || "Talk through your idea. Studio will transcribe your take."}
                </div>
              ) : (
                <textarea
                  autoFocus
                  aria-label={mode === "prompt" ? "Script" : "Talking points"}
                  value={brief[mode]}
                  placeholder={
                    mode === "notes"
                      ? "What happened? What did you see for yourself?"
                      : "Write or paste your script…"
                  }
                  maxLength={mode === "prompt" ? 60100 : 6000}
                  onChange={(e) => change(mode, e.target.value)}
                />
              )}
              {feedback && (
                <aside className="opening-check">
                  <strong>First five seconds</strong> {feedback.note}
                  {feedback.candidate && <div>Could you lead with “{feedback.candidate}”?</div>}
                </aside>
              )}
              {step === "script" && (
                <div className="flow-meta">
                  <span>
                    {words} {words === 1 ? "word" : "words"}
                    {words > 0 && !multiple ? " · ~" + Math.ceil(words / 2.6) + " sec" : ""}
                  </span>
                  <span className="spacer" />
                  {options}
                </div>
              )}
            </section>
          </>
        ) : (
          <section
            className="flow-upload"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!ready) return;
              const files = e.dataTransfer.files;
              if (files.length !== 1) return fail("Drop one recording.");
              stage(files[0]);
            }}
          >
            <h1>Upload footage</h1>
            <input
              hidden
              ref={input}
              type="file"
              accept={fixed ? videos : videos + "," + sounds}
              onChange={(e) => {
                if (e.target.files?.[0]) stage(e.target.files[0]);
                e.target.value = "";
              }}
            />
            {busy ? (
              <div role="status">{busy}…</div>
            ) : fallback ? (
              <div>
                <strong>{fallback.name}</strong>
                <button className="btn" onClick={() => stage(fallback)}>
                  Retry upload
                </button>
                <button onClick={() => keep(undefined)}>Discard</button>
              </div>
            ) : url ? (
              <div className="flow-preview">
                {previewError === url ? (
                  <p>Your browser can’t preview this file. You can still try editing it.</p>
                ) : camera ? (
                  <video src={url} controls playsInline onError={() => badPreview(url)} />
                ) : (
                  <audio src={url} controls onError={() => badPreview(url)} />
                )}
                <div>
                  <strong>{take?.name ?? "Voice recording"}</strong>
                  <a className="button" download={take?.name ?? saved} href={url}>
                    Download
                  </a>
                  <button className="btn" onClick={() => input.current?.click()}>
                    Replace
                  </button>
                </div>
                <p>
                  {camera
                    ? "Studio will use the picture and sound from this video."
                    : "Studio will use this voice take with graphics and B-roll."}
                </p>
              </div>
            ) : (
              <button className="flow-drop" onClick={() => input.current?.click()}>
                <svg viewBox="0 0 32 32" aria-hidden>
                  <path d="M16 21V4m-7 7 7-7 7 7M5 20v5q0 3 3 3h16q3 0 3-3v-5" />
                </svg>
                <strong>Drop your recording here</strong>
                <span>{fixed ? "One video with sound" : "One video with sound or an audio take"}</span>
                <span className="flow-primary">Choose file</span>
              </button>
            )}
          </section>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer>
        {step === "script" ? (
          <>
            {!multiple && (
              <button disabled={!ready} onClick={() => go("upload")}>
                I have footage
              </button>
            )}
            <span className="spacer" />
            {lines.length > 0 && (mode === "prompt" || multiple) && (
              <button
                className={multiple ? "flow-primary" : ""}
                disabled={!ready || lines.length > 10}
                onClick={generate}
              >
                {multiple ? "Generate " + lines.length + " reels" : "Faceless draft"}
              </button>
            )}
            {multiple ? (
              lines.length > 10 && <span>Up to 10 scripts at once</span>
            ) : (
              <button className="flow-primary" disabled={!ready} onClick={() => go("record")}>
                {busy || "Record →"}
              </button>
            )}
          </>
        ) : guidance ? (
          recording ? (
            <>
              <strong role="timer">
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
              </strong>
              <button
                className="flow-primary record"
                onClick={() => {
                  if (current.current?.state === "recording") current.current.stop();
                }}
              >
                Stop recording
              </button>
            </>
          ) : (
            <>
              <span>Read to camera or record audio here.</span>
              <span className="spacer" />
              <button disabled={!ready} className="btn record" onClick={start}>
                {busy || "Record voice"}
              </button>
              <button disabled={!ready} className="flow-primary" onClick={() => go("upload")}>
                {saved ? "Review take →" : "Upload footage →"}
              </button>
            </>
          )
        ) : (
          <>
            {!fixed && (
              <button disabled={!ready || !!fallback} onClick={() => go("record")}>
                ‹ Record
              </button>
            )}
            <span className="spacer" />
            {url && !fallback && (
              <button className="flow-primary" disabled={!ready} onClick={edit}>
                Edit reel →
              </button>
            )}
          </>
        )}
      </footer>
    </main>
  );
}
