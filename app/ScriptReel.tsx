import React, { useEffect, useRef, useState } from "react";
import { splitScripts } from "../engine/reel-art";
import { CheckOpening, VoiceTake } from "./VoiceTake";
import { spokenCopy } from "../engine/reel-brief";
import type { Brief, Draft } from "../engine/reel";
import { api, json, type Status } from "./api";
import "./script-reel.css";

type Settings = Pick<Draft, "script" | "speed" | "music" | "musicStart" | "visuals">;
let nextDraft: Settings | undefined;
type Reel = Draft & { status: Status; sourceUrl?: string };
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
  const [brief, prepare] = useState<Brief>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const [offline, setOffline] = useState(false);
  const [reload, refresh] = useState(0);
  const [take, setTake] = useState<File>();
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
        if (reel.voiceFirst && reel.status?.done && !reel.faceless && reel.brief) prepare(reel.brief);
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
    let target = frozen ? slug : undefined;
    try {
      if (file) {
        target ??= (await post("?input=camera", settings).then(json<{ slug: string }>)).slug;
        await api.upload(
          file,
          (fraction) => setPending("Uploading A-roll " + Math.round(fraction * 100) + "%"),
          endpoint + "/" + target + "/camera",
        );
        if (target !== slug) {
          location.hash = "#/reel/" + target;
          return;
        }
        setDraft((d) => d && { ...d, status: { stage: "Matching your take", done: false } });
        refresh((n) => n + 1);
      } else {
        const result = await post("", settings).then(json<{ slug: string } | { slugs: string[] }>);
        location.hash = "slugs" in result ? "#/" : "#/reel/" + result.slug;
      }
    } catch (e) {
      if (target && target !== slug) location.hash = "#/reel/" + target;
      setError((e as Error).message);
    } finally {
      setPending("");
    }
  };
  const busy =
    pending ||
    (offline ? "Waiting for Studio" : "") ||
    (draft?.status && !draft.status.done ? draft.status.stage : "");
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
  const cover = file && draft?.covers?.[file];
  const frozen = !!(draft?.faceless || draft?.recordingFirst || draft?.camera);
  const choose = (file: File) => {
    if (busy || (slug && !draft)) return;
    if (!/\.(mov|mp4|webm|m4v|mkv)$/i.test(file.name)) return setError("Choose a video file.");
    if (frozen) return void build(file);
    setError("");
    setTake(file);
  };
  const problem = error || draft?.status?.error;
  const versionLabel = draft?.voiceFile ? "Your voice" : "Faceless V1";
  if (brief)
    return (
      <VoiceTake
        brief={brief}
        change={prepare}
        music={track}
        musicStart={cue}
        problem={problem}
        saved={!draft?.faceless ? draft?.voiceFile : undefined}
        slug={draft?.voiceFirst && !draft.faceless ? slug : undefined}
        close={() => {
          if (draft?.voiceFirst && !draft.faceless) location.hash = "#/";
          else prepare(undefined);
        }}
        submitted={(target) => {
          if (target !== slug) {
            location.hash = "#/reel/" + target;
            return;
          }
          prepare(undefined);
          setDraft((d) => d && { ...d, status: { stage: "Transcribing your voice", done: false } });
          refresh((n) => n + 1);
        }}
      />
    );

  return (
    <main
      className="script-reel"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (busy) return;
        const files = event.dataTransfer.files;
        if (files.length !== 1) return setError("Drop one A-roll recording.");
        choose(files[0]);
      }}
    >
      <header>
        <a href="#/">‹ &nbsp; Projects</a>
        <span className="spacer" />
        {src && draft?.voiceFile && (
          <a
            className="button btn"
            href={"/" + slug + "/workspace/" + encodeURIComponent(draft.voiceFile)}
            download
          >
            Voice take
          </a>
        )}
        {src && draft?.caption && (
          <a
            className="button btn"
            href={"data:text/plain;charset=utf-8," + encodeURIComponent(draft.caption)}
            download="caption.txt"
          >
            Caption
          </a>
        )}
        {src && cover && (
          <a className="button btn" href={"/" + slug + "/renders/" + cover} download="cover.jpg">
            Cover
          </a>
        )}
        {src && (
          <a
            className="button btn"
            href={src}
            download={
              version === "camera"
                ? "a-roll.mp4"
                : version === "first"
                  ? "first-cut.mp4"
                  : draft?.voiceFile
                    ? "voice-reel.mp4"
                    : "faceless-v1.mp4"
            }
          >
            Save MP4
          </a>
        )}
      </header>
      <div className={"sr-body" + (slug ? " with-film" : "")}>
        <section className="sr-copy">
          <div className="sr-heading">
            <h1>{slug ? "Reel" : "Instagram Reel"}</h1>
            {!take && (
              <button
                className="voice-enter"
                disabled={!!busy || (!!slug && !draft) || scripts > 1}
                onClick={() => {
                  player.current?.pause();
                  prepare(
                    draft?.brief ?? {
                      article: "",
                      url: draft?.sourceUrl ?? "",
                      prompt: spokenCopy(script).slice(0, 6000),
                      notes: "",
                    },
                  );
                }}
              >
                {draft?.voiceFile ? "Record another take" : "Record voice"}
              </button>
            )}
          </div>
          {!frozen && (!slug || draft?.status?.done) && (
            <div className="sr-take">
              {take ? (
                <>
                  <strong>{take.name}</strong>
                  <button
                    disabled={!!busy}
                    onClick={() => {
                      setTake(undefined);
                      setError("");
                    }}
                  >
                    Remove
                  </button>
                </>
              ) : (
                <>
                  <span>Start with a script or drop in your own take.</span>
                  <button className="btn" disabled={!!busy} onClick={() => upload.current?.click()}>
                    Add A-roll
                  </button>
                </>
              )}
            </div>
          )}
          <textarea
            aria-label="Script"
            autoFocus={!slug}
            readOnly={frozen || !!busy || (!!slug && !draft)}
            placeholder={
              take || draft?.recordingFirst
                ? "Optional script. Leave blank to transcribe your recording."
                : "Paste your script for a faceless draft…"
            }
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
            {frozen && script && (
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
            {!frozen && !take && (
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
                {draft?.camera ? "Replace A-roll" : "Add A-roll"}
              </button>
            ) : (
              <button
                className="primary"
                disabled={(take ? scripts > 1 : !scripts || scripts > 10) || !!busy || (!!slug && !draft)}
                onClick={() => build(take)}
              >
                {take ? "Create reel" : scripts > 1 ? `Generate ${scripts} reels` : "Generate faceless V1"}
              </button>
            )}
            <input
              type="file"
              hidden
              ref={upload}
              accept=".mov,.mp4,.webm,.m4v,.mkv"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) choose(picked);
                e.target.value = "";
              }}
            />
          </div>
          {scripts === 1 && !busy && <CheckOpening script={script} />}
          {take && scripts > 1 && <p className="error">Use one script per recording.</p>}
          {!frozen && !slug && (
            <p className="sr-help">
              {!take && (
                <>
                  Separate up to ten scripts with <code>---</code> on its own line.{" "}
                </>
              )}
              Studio matches named clips in <code>B-roll/captures/auto</code> to your words. Use{" "}
              <code>[show: clip.mp4]</code> to pick a capture yourself.
            </p>
          )}
          {frozen && (
            <p className="sr-help">
              {draft?.faceless
                ? "Drop your take here. Studio keeps the faceless cut and times the graphics to your voice."
                : "Studio uses your recording for the picture, voice and timing."}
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
              {draft?.edit && version !== "first" && (
                <p>
                  {draft.edit.assets.filter((name) => name.startsWith("captures/auto/")).length} matched screens ·{" "}
                  {draft.edit.assets.filter((name) => !name.startsWith("captures/auto/")).length} B-roll clips
                </p>
              )}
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
                poster={
                  cover
                    ? "/" + slug + "/renders/" + cover
                    : version === "faceless"
                      ? "/" + slug + "/checks/frame.jpg"
                      : undefined
                }
              />
            ) : (
              <div className="sr-await">{busy && <i />}</div>
            )}
            <div role="status">
              {busy ? (
                busy + "…"
              ) : draft?.camera && !draft.faceless ? (
                "A-roll"
              ) : draft?.camera || draft?.review?.first ? (
                <div className="seg">
                  {draft.review?.first && (
                    <button className={version === "first" ? "on" : ""} onClick={() => compare("first")}>
                      First cut
                    </button>
                  )}
                  <button className={version === "faceless" ? "on" : ""} onClick={() => compare("faceless")}>
                    {draft.review?.first ? "Revised" : versionLabel}
                  </button>
                  {draft.camera && (
                    <button className={version === "camera" ? "on" : ""} onClick={() => compare("camera")}>
                      A-roll
                    </button>
                  )}
                </div>
              ) : src ? (
                versionLabel
              ) : null}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
