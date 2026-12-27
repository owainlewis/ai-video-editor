import React, { useEffect, useRef, useState } from "react";
import { VoiceTake } from "./VoiceTake";
import { ReelSteps, ReelMenu, Icon } from "./ReelChrome";
import { spokenCopy } from "../engine/reel-brief";
import type { Draft } from "../engine/reel";
import { json, type Status } from "./api";
import "./script-reel.css";

let nextDraft: Draft | undefined;
type Reel = Draft & { status: Status; sourceUrl?: string };
const endpoint = "/api/reels";
export function ScriptReel({ slug }: { slug?: string }) {
  const [copy] = useState(() => (slug ? undefined : nextDraft));
  const [draft, setDraft] = useState<Reel>();
  const [version, setVersion] = useState<"faceless" | "camera" | "first">("faceless");
  const [replace, setReplace] = useState<boolean>();
  const [offline, setOffline] = useState(false);
  const [reload, refresh] = useState(0);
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

  const busy = !draft || !!(draft.status && !draft.status.done);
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
  const versionLabel = draft?.voiceFile ? "Your voice" : "Faceless";
  if (!slug || (draft && !busy && ((replace ?? !!draft.stagedTake) || (!draft.faceless && !draft.camera)))) {
    const failedScript = draft && !draft.voiceFirst && !draft.recordingFirst && !draft.faceless && !draft.camera;
    return (
      <VoiceTake
        draft={failedScript ? undefined : draft}
        copy={failedScript ? draft : copy}
        problem={draft?.status?.error}
        back={() => {
          setReplace(false);
          refresh((n) => n + 1);
        }}
        submitted={() => {
          setReplace(undefined);
          setDraft((d) => d && { ...d, status: { stage: "Starting edit", done: false } });
          refresh((n) => n + 1);
        }}
      />
    );
  }
  return (
    <main className="script-reel reel-page">
      <header className="reel-bar">
        <a href="#/">
          <Icon name="back" />
          Projects
        </a>
        <ReelSteps current="edit" />
        <div className="sr-downloads">
          {src && (draft?.voiceFile || draft?.caption || cover) && (
            <ReelMenu label="Files">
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
            </ReelMenu>
          )}
          {src && (
            <a
              className="button flow-primary"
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
              <Icon name="download" /> Save MP4
            </a>
          )}
        </div>
      </header>

      {offline ? (
        <p role="alert" className="reel-status">
          Could not refresh this reel. <button onClick={() => refresh((n) => n + 1)}>Retry</button>
        </p>
      ) : busy ? (
        <div className="reel-status" role="status">
          <h1>{draft?.status?.stage ?? "Opening reel"}…</h1>
          {draft && <p>You can leave this page. Studio will keep editing.</p>}
        </div>
      ) : (
        draft && (
          <div className="sr-body with-film">
            <section className="sr-copy">
              <h1>Transcript</h1>
              <textarea aria-label="Transcript" readOnly value={spokenCopy(draft.script)} />
              <div className="sr-actions">
                <button
                  onClick={() => {
                    nextDraft = draft;
                    location.hash = "#/reel";
                  }}
                >
                  Edit as new
                </button>
                <span className="spacer" />
                <button onClick={() => setReplace(true)}>
                  <Icon name="upload" />
                  {draft.camera ? "Replace footage" : "Upload footage"}
                </button>
              </div>
              {draft.status?.error && (
                <p role="alert" className="error">
                  {draft.status?.error}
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
                      {draft.edit.assets.filter((name) => name.startsWith("captures/auto/")).length} matched
                      screens · {draft.edit.assets.filter((name) => !name.startsWith("captures/auto/")).length}{" "}
                      B-roll clips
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
            </section>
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
          </div>
        )
      )}
    </main>
  );
}
