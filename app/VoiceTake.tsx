import React, { useEffect, useRef, useState } from "react";
import type { Draft, Brief } from "../engine/reel";
import { openingCheck, talkingPoints, spokenCopy } from "../engine/reel-brief";
import { splitScripts } from "../engine/reel-art";
import { api, json, type Status } from "./api";
import { confirmIt } from "./dialog";
import "./voice-take.css";

import { Icon, ReelSteps, ReelMenu, ReadingTime, timecode } from "./ReelChrome";
type Step = NonNullable<Draft["step"]>;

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
  const readingSeconds = Math.ceil(words / 2.6);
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
    <ReelMenu label="Options">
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
    </ReelMenu>
  );
  return (
    <main
      className={"reel-page voice-room flow-" + step + (recording ? " live" : "")}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
    >
      <header className="reel-bar">
        <button
          disabled={!ready}
          onClick={async () => {
            if (dirty && !(await confirmIt({ title: "Discard unsaved changes?", ok: "Discard", danger: true })))
              return;
            if (fixed && (draft?.camera || draft?.faceless)) back();
            else location.hash = "#/";
          }}
        >
          <Icon name="back" /> {fixed && (draft?.camera || draft?.faceless) ? "Back to edit" : "Projects"}
        </button>
        <ReelSteps current={step} go={ready && !fixed && !fallback ? go : undefined} />
        {step === "script" && !multiple ? (
          <button
            disabled={!ready || !Object.values(brief).some((t) => t.trim())}
            onClick={() => go("script", true)}
          >
            <Icon name="bookmark" /> Save draft
          </button>
        ) : (
          <span />
        )}
      </header>

      <div className={"flow-work" + (hasSource ? " has-source" : "")}>
        {step !== "upload" ? (
          <>
            {hasSource && (
              <aside className="flow-source">
                <div>
                  <h2>Source</h2>
                  <button onClick={() => showSource(false)} aria-label="Hide source">
                    <Icon name="close" />
                  </button>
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
                <h1>{mode === "notes" ? "Talking points" : guidance || slug ? "Script" : "New reel"}</h1>
                <span className="spacer" />
                {!hasSource && (!guidance || brief.url || brief.article) && (
                  <button onClick={() => showSource(true)}>
                    <Icon name="source" />
                    Source
                  </button>
                )}
                {(!guidance || (brief.notes && brief.prompt)) && (
                  <button onClick={() => setMode(mode === "notes" ? "prompt" : "notes")}>
                    <Icon name={mode === "notes" ? "text" : "list"} />
                    {mode === "notes" ? "Script" : "Talking points"}
                  </button>
                )}
                {!guidance && options}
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
              {!guidance && !multiple && <ReadingTime seconds={readingSeconds} />}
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
            <h1>{url ? "Review take" : "Upload footage"}</h1>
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
                <Icon name="upload" />
                <strong>Drop your recording here</strong>
                <span>{fixed ? "One video with sound" : "Video with sound or an audio file"}</span>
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
            <span className="word-count">
              {!multiple && words > 0 && (
                <>
                  <Icon name="clock" />
                  <span title="Estimated read time">{timecode(readingSeconds)}</span>
                  <i />
                </>
              )}
              {words} {words === 1 ? "word" : "words"}
            </span>
            <span className="spacer" />
            {lines.length > 0 && (mode === "prompt" || multiple) && (
              <button
                className={multiple ? "flow-primary" : "faceless-action"}
                disabled={!ready || lines.length > 10}
                onClick={generate}
              >
                {multiple ? "Generate " + lines.length + " reels" : "Faceless draft"}
              </button>
            )}
            {multiple ? (
              lines.length > 10 && <span>Up to 10 scripts at once</span>
            ) : (
              <>
                <button disabled={!ready} onClick={() => go("upload")}>
                  <Icon name="upload" />
                  Upload footage
                </button>
                <button className="flow-primary" disabled={!ready} onClick={() => go("record")}>
                  {busy || (
                    <>
                      Record <Icon name="next" />
                    </>
                  )}
                </button>
              </>
            )}
          </>
        ) : guidance ? (
          recording ? (
            <>
              <strong role="timer">{timecode(seconds)}</strong>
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
              <span>Read to camera or record your voice.</span>
              <span className="spacer" />
              <button disabled={!ready} className="btn record" onClick={start}>
                {busy || "Record voice"}
              </button>
              <button disabled={!ready} className="flow-primary" onClick={() => go("upload")}>
                {saved ? "Review take" : "Upload footage"} <Icon name="next" />
              </button>
            </>
          )
        ) : (
          <>
            {!fixed && (
              <button disabled={!ready || !!fallback} onClick={() => go("record")}>
                <Icon name="back" /> Record
              </button>
            )}
            <span className="spacer" />
            {url && !fallback && (
              <button className="flow-primary" disabled={!ready} onClick={edit}>
                Edit reel <Icon name="next" />
              </button>
            )}
          </>
        )}
      </footer>
    </main>
  );
}
