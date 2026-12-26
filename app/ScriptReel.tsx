import React, { useEffect, useRef, useState } from "react";
import { splitScripts } from "../engine/reel-art";
import type { Draft } from "../engine/reel";
import { json, type Status } from "./api";
import "./script-reel.css";

type Settings = Pick<Draft, "script" | "speed" | "music" | "musicStart" | "visuals">;
let nextDraft: Settings | undefined;
type Reel = Draft & { status: Status };
const endpoint = "/api/reels";
const post = (path: string, data: unknown) =>
  fetch(endpoint + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

export function ScriptReel({ slug }: { slug?: string }) {
  const [copy] = useState(() => (slug ? undefined : nextDraft));
  const [script, setScript] = useState(copy?.script ?? "");
  const [speed, setSpeed] = useState(copy?.speed ?? 1.12);
  const [tracks, setTracks] = useState<string[]>([]);
  const [track, setTrack] = useState(copy?.music);
  const [cue, setCue] = useState(copy?.musicStart);
  useEffect(() => {
    fetch(endpoint + "/music")
      .then(json<string[]>)
      .then(setTracks)
      .catch(() => setTracks([]));
  }, [slug]);
  const [draft, setDraft] = useState<Reel>();
  const [version, setVersion] = useState<"faceless" | "camera" | "first">("faceless");
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const [offline, setOffline] = useState(false);
  const [reload, refresh] = useState(0);
  const upload = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!slug) {
      nextDraft = undefined;
      return;
    }
    let cancelled = false;
    let timer: number;
    let failures = 0;
    const load = async () => {
      try {
        const reel = await fetch(endpoint + "/" + slug).then(json<Reel>);
        if (cancelled) return;
        failures = 0;
        setOffline(false);
        setDraft(reel);
        setScript(reel.script);
        setSpeed(reel.speed);
        setTrack(reel.music);
        setCue(reel.musicStart);
        if (reel.status && !reel.status.done) timer = window.setTimeout(load, 1000);
        else if (reel.camera) setVersion("camera");
      } catch (e) {
        if (cancelled) return;
        if (++failures < 3) timer = window.setTimeout(load, 1500);
        else setOffline(true);
      }
    };
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, reload]);

  const settings: Settings = {
    visuals: script === (draft ?? copy)?.script ? (draft ?? copy)?.visuals : undefined,
    script,
    speed,
    music: track,
    musicStart: cue,
  };
  const build = async (file?: File) => {
    setError("");
    setPending(file ? "Uploading A-roll" : "Starting");
    try {
      if (file) {
        await fetch(endpoint + "/" + slug + "/camera?name=" + encodeURIComponent(file.name), {
          method: "POST",
          body: file,
        }).then(json);
        setDraft((d) => d && { ...d, status: { stage: "Matching your take", done: false } });
        refresh((n) => n + 1);
      } else {
        const result = await post("", settings).then(json<{ slug: string } | { slugs: string[] }>);
        location.hash = "slugs" in result ? "#/" : "#/reel/" + result.slug;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending("");
    }
  };
  const busy =
    pending || (offline ? "Waiting for Studio" : "") || (draft?.status && !draft.status.done ? draft.status.stage : "");
  const scripts = splitScripts(script).length;
  const count =
    script
      .replace(/\s*\[change:[^\]]+\]/gi, "")
      .replace(/^\s*\[show:[^\]]+\]|^---$/gim, "")
      .match(/\S+/g)?.length ?? 0;
  const player = useRef<HTMLVideoElement>(null);
  const resume = useRef(0);
  function compare(next: typeof version) {
    if (next === version) return;
    resume.current = version === "camera" || next === "camera" ? 0 : (player.current?.currentTime ?? 0);
    setVersion(next);
  }
  const review = version === "camera" ? draft?.takeReview : draft?.review;
  const report = version === "first" ? review?.original : review?.selected;
  const file = version === "first" ? review?.first : draft?.[version];
  const src = file && "/" + slug + "/renders/" + file;
  const frozen = !!draft?.faceless;
  const problem = error || draft?.status?.error;

  return (
    <main
      className="script-reel"
      onDragOver={(event) => {
        if (frozen && event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!frozen) return;
        event.preventDefault();
        if (busy) return;
        const files = event.dataTransfer.files;
        if (files.length !== 1) return setError("Drop one A-roll recording.");
        void build(files[0]);
      }}
    >
      <header>
        <a href="#/">‹ &nbsp; Projects</a>
        <span className="spacer" />
        {src && (
          <a
            className="button btn"
            href={src}
            download={version === "camera" ? "a-roll.mp4" : version === "first" ? "first-cut.mp4" : "faceless-v1.mp4"}
          >
            Save MP4
          </a>
        )}
      </header>
      <div className={"sr-body" + (slug ? " with-film" : "")}>
        <section className="sr-copy">
          <h1>{slug ? "Reel" : "New reel"}</h1>
          <textarea
            aria-label="Script"
            autoFocus={!slug}
            readOnly={frozen || !!busy || (!!slug && !draft)}
            placeholder="Paste your script here…"
            value={
              frozen
                ? script
                    .replace(/^\s*\[show:[^\]]+\]\s*/gim, "")
                    .replace(/\s*\[change:[^\]]+\]/gi, "")
                    .replaceAll("**", "")
                    .replaceAll("\x60", "")
                : script
            }
            maxLength={60100}
            onChange={(e) => setScript(e.target.value)}
          />
          <div className="sr-actions">
            <span>
              {count} {count === 1 ? "word" : "words"}
            </span>
            {frozen && (
              <button
                disabled={!!busy}
                onClick={() => {
                  nextDraft = settings;
                  location.hash = "#/reel";
                }}
              >
                Edit as new
              </button>
            )}
            {!frozen && (
              <label>
                Voice
                <select
                  aria-label="Voice speed"
                  disabled={!!busy}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  {[...new Set([1, 1.12, 1.25, speed])].sort().map((v) => (
                    <option key={v} value={v}>
                      {v}×
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!frozen && (tracks.length > 0 || track) && (
              <label>
                Music
                <select
                  aria-label="Music track"
                  disabled={!!busy}
                  value={track ?? ""}
                  onChange={(e) => {
                    setTrack(e.target.value || undefined);
                    setCue(undefined);
                  }}
                >
                  <option value="">Default</option>
                  {tracks.map((name) => (
                    <option key={name} value={name}>
                      {name
                        .split("/")
                        .at(-1)
                        ?.replace(/^ES_/, "")
                        .replace(/\.[^.]+$/, "")}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!frozen && track && (
              <label>
                Start
                <input
                  aria-label="Music start in seconds"
                  type="number"
                  min={0}
                  max={3600}
                  step="0.01"
                  placeholder="0"
                  disabled={!!busy}
                  value={cue ?? ""}
                  onChange={(e) => setCue(e.target.value === "" ? undefined : Number(e.target.value))}
                />
                s
              </label>
            )}
            <span className="spacer" />
            {frozen ? (
              <button className="primary" disabled={!!busy} onClick={() => upload.current?.click()}>
                {draft.camera ? "Replace A-roll" : "Add A-roll"}
              </button>
            ) : (
              <button className="primary" disabled={!scripts || scripts > 10 || !!busy} onClick={() => build()}>
                {scripts > 1 ? `Generate ${scripts} reels` : "Generate V1"}
              </button>
            )}
            <input
              type="file"
              hidden
              ref={upload}
              accept=".mov,.mp4,.webm,.m4v,.mkv"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) build(picked);
                e.target.value = "";
              }}
            />
          </div>
          {!frozen && !slug && (
            <p className="sr-help">
              Separate scripts with <code>---</code> on its own line (up to ten). For screen footage, put a file in
              B-roll/captures and start the line with <code>[show: clip.mp4]</code>.
            </p>
          )}
          {frozen && (
            <p className="sr-help">
              Drop your take here. Studio keeps the faceless cut and times the graphics to your voice.
            </p>
          )}
          {report && !busy && (
            <details className="sr-qa">
              <summary>
                Automated review · {report.issues.length ? report.issues.length + " to check" : "No flags"}
              </summary>
              <p>
                {report.lufs} LUFS · {report.peak} dBTP{review?.fallback && " · " + review.fallback}
              </p>
              {report.issues.map((issue, i) => (
                <button
                  key={i}
                  onClick={() => {
                    const v = player.current;
                    if (v) {
                      v.pause();
                      v.currentTime = issue.at + 0.15;
                    }
                  }}
                >
                  <time>
                    {Math.floor(issue.at / 60)}:{String(Math.floor(issue.at % 60)).padStart(2, "0")}
                  </time>
                  {issue.message}
                </button>
              ))}
            </details>
          )}
          {offline && (
            <p role="alert">
              Could not refresh this reel. <button onClick={() => refresh((n) => n + 1)}>Retry</button>
            </p>
          )}
          {problem && !busy && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <footer>
            {(["sfx", "broll", "music"] as const).map((k, i) => (
              <button
                key={k}
                title={"Open " + k + " folder"}
                onClick={() =>
                  post("/folder/" + k, {})
                    .then(json)
                    .catch((e) => setError(e.message))
                }
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M2 5a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
                </svg>
                {["SFX", "B-roll", "Music"][i]}
              </button>
            ))}
          </footer>
        </section>
        {slug && (
          <section className="sr-film">
            {src ? (
              <video
                key={src}
                ref={player}
                onLoadedMetadata={(e) => {
                  if (resume.current) e.currentTarget.currentTime = resume.current;
                  resume.current = 0;
                }}
                controls
                playsInline
                preload="metadata"
                src={src}
                poster={version === "faceless" ? "/" + slug + "/checks/frame.jpg" : undefined}
              />
            ) : (
              <div className="sr-await">{busy && <i />}</div>
            )}
            <div role="status">
              {busy ? (
                busy + "…"
              ) : draft?.camera || draft?.review?.first ? (
                <div className="seg">
                  {draft.review?.first && (
                    <button className={version === "first" ? "on" : ""} onClick={() => compare("first")}>
                      First cut
                    </button>
                  )}
                  <button className={version === "faceless" ? "on" : ""} onClick={() => compare("faceless")}>
                    {draft.review?.first ? "Revised" : "Faceless V1"}
                  </button>
                  {draft.camera && (
                    <button className={version === "camera" ? "on" : ""} onClick={() => compare("camera")}>
                      A-roll
                    </button>
                  )}
                </div>
              ) : src ? (
                "Faceless V1"
              ) : null}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
