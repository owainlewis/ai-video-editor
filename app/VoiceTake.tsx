import React, { useEffect, useRef, useState } from "react";
import type { Brief } from "../engine/reel";
import { openingCheck, talkingPoints } from "../engine/reel-brief";
import { api, json } from "./api";
import { confirmIt } from "./dialog";
import "./voice-take.css";

export function CheckOpening({ script }: { script: string }) {
  const feedback = openingCheck(script);
  if (!feedback) return null;
  return (
    <aside className="opening-check">
      <strong>First five seconds</strong> {feedback.note}
      {feedback.candidate && <div>Could you lead with “{feedback.candidate}”?</div>}
    </aside>
  );
}

type Props = {
  brief: Brief;
  change: (b: Brief) => void;
  slug?: string;
  music?: string;
  musicStart?: number;
  close: () => void;
  submitted: (slug: string) => void;
  problem?: string;
  saved?: string;
};
export function VoiceTake({ brief, change, slug, music, musicStart, close, submitted, problem, saved }: Props) {
  const [mode, setMode] = useState<"notes" | "prompt">(brief.notes || !brief.prompt ? "notes" : "prompt");
  const [error, fail] = useState("");
  const [busy, wait] = useState("");
  const [recording, record] = useState(false);
  const [seconds, tick] = useState(0);
  const [file, pick] = useState<File>();
  const [url, show] = useState(saved && slug ? "/" + slug + "/workspace/" + encodeURIComponent(saved) : "");
  const source = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<MediaRecorder | undefined>(undefined);
  const disposed = useRef(false);
  const target = useRef(slug);
  const ready = !recording && !busy;
  const points = React.useMemo(() => talkingPoints(brief.article || brief.prompt), [brief.article, brief.prompt]);
  const initial = useRef(brief);
  const dirty = !!file || recording || JSON.stringify(initial.current) !== JSON.stringify(brief);
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function changeField(key: keyof Brief, text: string) {
    change({ ...brief, [key]: text });
  }
  useEffect(() => {
    if (!file) return;
    const link = URL.createObjectURL(file);
    show(link);
    return () => URL.revokeObjectURL(link);
  }, [file]);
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
    document.querySelector<HTMLAudioElement>(".voice-room audio")?.pause();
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
        pick(new File(chunks, "voice." + ext, { type: mime }));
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
  const submit = async (render: boolean) => {
    if (!ready) return;
    wait("Saving");
    fail("");
    try {
      const path = target.current ? "/" + target.current + "/prepare" : "?input=voice";
      const draft = await fetch("/api/reels" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, music, musicStart }),
      }).then(json<{ slug: string }>);
      target.current = draft.slug;
      if (render && file) {
        await api.upload(
          file,
          (f) => wait("Uploading " + Math.round(f * 100) + "%"),
          "/api/reels/" + draft.slug + "/voice",
        );
        submitted(draft.slug);
      } else if (render && saved) {
        await fetch("/api/reels/" + draft.slug + "/retry-voice", { method: "POST" }).then(json<{ slug: string }>);
        submitted(draft.slug);
      } else location.hash = "#/";
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait("");
    }
  };
  return (
    <main className={"voice-room" + (recording ? " live" : "")}>
      <header>
        <button
          disabled={!ready}
          onClick={async () => {
            if (
              !dirty ||
              (await confirmIt({
                title: file ? "Discard this take?" : "Discard these changes?",
                ok: "Discard",
                danger: true,
              }))
            )
              close();
          }}
        >
          ‹ &nbsp; {slug ? "Projects" : "Back to reel"}
        </button>
        <span className="spacer" />
        {!file && !recording && (
          <button disabled={!!busy || !Object.values(brief).some((t) => t.trim())} onClick={() => submit(false)}>
            Save for later
          </button>
        )}
      </header>
      <div className="voice-desk">
        <section>
          <h2>Source</h2>
          <div className="voice-link">
            <input
              aria-label="Article URL"
              placeholder="Article link (optional)"
              value={brief.url}
              onChange={(e) => changeField("url", e.target.value)}
            />
            {/^https?:\/\/[^\s]+$/i.test(brief.url) && (
              <a className="button btn" href={brief.url} rel="noreferrer" target="_blank">
                Open ↗
              </a>
            )}
          </div>
          <textarea
            aria-label="Article text"
            placeholder="Paste an article or excerpt here. Highlight a passage to add it to your notes."
            ref={source}
            value={brief.article}
            maxLength={50000}
            onChange={(e) => changeField("article", e.target.value)}
          />
          <div className="voice-tools">
            <button
              className="btn"
              disabled={!points.length || !!brief.notes.trim()}
              onClick={() => {
                changeField("notes", points.join("\n\n"));
                setMode("notes");
              }}
            >
              Pull key lines
            </button>
            <button
              disabled={!brief.article}
              onClick={() => {
                const t = source.current!;
                const clip = t.value.slice(t.selectionStart, t.selectionEnd).trim();
                if (!clip) return fail("Select a passage in the article first.");
                if (brief.notes.length + clip.length + 2 > 6000)
                  return fail("Shorten the selection to fit your notes.");
                changeField("notes", [brief.notes, clip].filter(Boolean).join("\n\n"));
                setMode("notes");
                fail("");
              }}
            >
              Add selection
            </button>
          </div>
        </section>
        <section>
          <div className="voice-tools">
            <button aria-pressed={mode === "notes"} onClick={() => setMode("notes")}>
              Talking points
            </button>
            <button aria-pressed={mode === "prompt"} onClick={() => setMode("prompt")}>
              Script
            </button>
          </div>
          <textarea
            aria-label={mode === "notes" ? "Talking points" : "Reading script"}
            placeholder={
              mode === "notes"
                ? "What happened?\n\nWhat did you see for yourself?\n\nWhat would you tell a friend to try?"
                : "Write it as you’d say it. Use this as a guide and go off script whenever you want."
            }
            maxLength={6000}
            value={brief[mode]}
            onChange={(e) => changeField(mode, e.target.value)}
          />
          {!recording && <CheckOpening script={brief[mode]} />}
        </section>
      </div>
      {(error || problem) && (
        <p role="alert" className="error">
          {error || problem}
        </p>
      )}
      <footer>
        {recording ? (
          <>
            <strong role="timer">
              ● &nbsp;{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </strong>
            <button
              className="voice-action"
              onClick={() => {
                if (current.current?.state === "recording") current.current.stop();
              }}
            >
              Stop recording
            </button>
          </>
        ) : (
          <>
            {url ? (
              <audio key={url} src={url} controls />
            ) : (
              <span>Talk freely. Studio edits from your words. Up to 10 min.</span>
            )}
            <span className="spacer" />
            {url && (
              <a download={file?.name ?? saved} className="button" href={url}>
                Save audio
              </a>
            )}
            <input
              ref={input}
              hidden
              type="file"
              accept=".wav,.webm,.mp3,.ogg,.mp4,.m4a"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  pick(e.target.files[0]);
                  fail("");
                }
                e.target.value = "";
              }}
            />
            <button disabled={!!busy} onClick={() => input.current?.click()}>
              Import audio
            </button>
            <button className={url ? "btn" : "voice-action"} disabled={!!busy} onClick={start}>
              {busy && !url ? busy : url ? "Retake" : "Record voice"}
            </button>
            {(file || saved) && (
              <button className="voice-action" disabled={!!busy} onClick={() => submit(true)}>
                {busy || (file ? "Create reel" : "Retry saved take")}
              </button>
            )}
          </>
        )}
      </footer>
    </main>
  );
}
