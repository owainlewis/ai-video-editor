import React, { useEffect, useRef, useState } from "react";
import type { Draft } from "../engine/reel";
import { json, type Status } from "./api";
import "./script-reel.css";

type Settings = Pick<Draft, "script" | "speed" | "music" | "musicStart">;
let nextDraft: Settings | undefined;
type Reel = Draft & { status: Status };
const endpoint = "/api/reels";
const post = (path: string, data: unknown) =>
  fetch(endpoint + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

export function ScriptReel({ slug }: { slug?: string }) {
  const [copy] = useState(() => (slug ? undefined : nextDraft));
  const [script, setScript] = useState(copy?.script ?? "");
  const [speed, setSpeed] = useState(copy?.speed ?? 1.12);
  const [draft, setDraft] = useState<Reel>();
  const [version, setVersion] = useState<"faceless" | "camera">("faceless");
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

  const settings: Settings = { script, speed, music: (draft ?? copy)?.music, musicStart: (draft ?? copy)?.musicStart };
  const build = async (file?: File) => {
    setError("");
    setPending(file ? "Uploading A-roll" : "Starting");
    try {
      if (file) {
        await fetch(endpoint + "/" + slug + "/camera?name=" + encodeURIComponent(file.name), { method: "POST", body: file }).then(
          json,
        );
        setDraft((d) => d && { ...d, status: { stage: "Matching your take", done: false } });
        refresh((n) => n + 1);
      } else {
        const result = await post("", settings).then(json<{ slug: string }>);
        location.hash = "#/reel/" + result.slug;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending("");
    }
  };
  const busy =
    pending || (offline ? "Waiting for Studio" : "") || (draft?.status && !draft.status.done ? draft.status.stage : "");
  const count = script.trim() ? script.trim().split(/\s+/).length : 0;
  const file = draft?.[version];
  const src = file && "/" + slug + "/renders/" + file;
  const frozen = !!draft?.faceless;
  const problem = error || draft?.status?.error;

  return (
    <main className="script-reel">
      <header>
        <a href="#/">‹ &nbsp; Projects</a>
        <span className="spacer" />
        {src && (
          <a className="button btn" href={src} download={version === "camera" ? "a-roll.mp4" : "faceless-v1.mp4"}>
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
            value={script}
            maxLength={6000}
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
            <span className="spacer" />
            {frozen ? (
              <button className="primary" disabled={!!busy} onClick={() => upload.current?.click()}>
                {draft.camera ? "Replace A-roll" : "Add A-roll"}
              </button>
            ) : (
              <button className="primary" disabled={!count || !!busy} onClick={() => build()}>
                Generate V1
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
          {frozen && (
            <p className="sr-help">
              Use one clean read of this script. Studio keeps V1 and times the graphics to your recording.
            </p>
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
              ) : draft?.camera ? (
                <div className="seg">
                  <button className={version === "faceless" ? "on" : ""} onClick={() => setVersion("faceless")}>
                    Faceless V1
                  </button>
                  <button className={version === "camera" ? "on" : ""} onClick={() => setVersion("camera")}>
                    A-roll
                  </button>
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
