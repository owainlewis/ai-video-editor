import React, { useEffect, useRef, useState } from "react";
import { api, json } from "./api";
import { Icon, ReelSteps } from "./ReelChrome";
import type { Draft } from "../engine/reel";
import "./footage.css";

type Channel = "instagram" | "youtube";
type Clip = { path: string; size: number; modified: number };
type Shelf = { folder: string; files: Clip[] };
type Props = {
  channel: Channel;
  draft?: Draft;
  problem?: string;
  back?: () => void;
  submitted?: () => void;
};
const post = (url: string, data: object = {}) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }).then(
    json<{ slug: string }>,
  );
const displaySize = (size: number) =>
  size >= 1e9 ? (size / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(size / 1e6)) + " MB";
const media = (base: string, path: string) => base + "/media/" + path.split("/").map(encodeURIComponent).join("/");

export function NewProject({ channel, draft, problem, back, submitted }: Props) {
  const youtube = channel === "youtube";
  const base = "/api/footage/" + channel;
  const input = useRef<HTMLInputElement>(null);
  const [refresh, reload] = useState(0);
  const [shelf, setShelf] = useState<Shelf>();
  const [selected, select] = useState<string>();
  const [title, name] = useState("");
  const [busy, wait] = useState("");
  const [error, fail] = useState(problem ?? "");
  const [over, hover] = useState(false);
  const [unsupported, bad] = useState("");
  const [legacy, resume] = useState(
    draft?.stagedTake ??
      (draft?.voiceFile && !draft.faceless && !draft.camera
        ? { file: draft.voiceFile, name: "Voice recording", kind: "voice" }
        : undefined),
  );
  const url = selected
    ? media(base, selected)
    : legacy
      ? "/" + draft?.slug + "/workspace/" + encodeURIComponent(legacy.file)
      : "";
  const canReturn = !!(draft?.camera || draft?.faceless);
  useEffect(() => {
    let disposed = false;
    const load = () =>
      fetch(base)
        .then(json<Shelf>)
        .then((data) => {
          if (!disposed) setShelf(data);
        })
        .catch((e) => {
          if (!disposed) fail(e.message);
        });
    load();
    window.addEventListener("focus", load);
    return () => {
      disposed = true;
      window.removeEventListener("focus", load);
    };
  }, [base, refresh]);
  useEffect(() => {
    if (!busy) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [busy]);
  function choose(path?: string) {
    select(path);
    resume(undefined);
    bad("");
    fail("");
    name(
      path
        ?.split("/")
        .at(-1)
        ?.replace(/\.[^.]+$/, "") ?? "",
    );
    if (!path) reload((n) => n + 1);
  }
  async function upload(file: File) {
    if (busy) return;
    if (!/\.(mp4|mov|m4v|mkv|webm)$/i.test(file.name)) return fail("Choose an MP4, MOV, M4V, MKV or WebM video.");
    fail("");
    wait("Saving footage");
    try {
      const result = await api.upload(file, (f) => wait("Saving footage · " + Math.round(100 * f) + "%"), base);
      if (!result.path) throw new Error("Studio could not save this file.");
      choose(result.path);
      reload((n) => n + 1);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait("");
    }
  }
  async function edit() {
    if (busy || !url) return;
    fail("");
    wait("Starting edit");
    try {
      const { slug } = selected
        ? await post(base + "/edit", { path: selected, title: title.trim(), slug: draft?.slug })
        : await post(
            "/api/reels/" +
              draft?.slug +
              (draft?.stagedTake ? "/edit?file=" + encodeURIComponent(draft.stagedTake.file) : "/retry-voice"),
          );
      if (submitted) submitted();
      else location.hash = (youtube ? "#/p/" : "#/reel/") + slug;
    } catch (e) {
      fail((e as Error).message);
      wait("");
    }
  }
  const folder = shelf?.folder.replace(/^\/(Users|home)\/[^/]+\//, "~/") ?? "~/Video/" + channel;
  return (
    <main
      className="reel-page footage-page"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        if (!busy) {
          const files = e.dataTransfer.files;
          if (files.length === 1) void upload(files[0]);
          else fail("Choose one video at a time.");
        }
      }}
    >
      <header className="reel-bar">
        <button disabled={!!busy} onClick={() => (canReturn && back ? back() : (location.hash = "#/"))}>
          <Icon name="back" />
          {canReturn ? "Back to edit" : "Projects"}
        </button>
        <ReelSteps current="upload" />
        <span />
      </header>
      <section className="footage-desk">
        <div className="footage-heading">
          <h1>{url ? "Review footage" : "Upload footage"}</h1>
          {!draft ? (
            <nav aria-label="Format" className="seg">
              {(["instagram", "youtube"] as const).map((c) => (
                <button
                  key={c}
                  aria-pressed={channel === c}
                  className={channel === c ? "on" : ""}
                  disabled={!!busy}
                  onClick={() => {
                    if (c !== channel) location.hash = c === "instagram" ? "#/reel" : "#/youtube";
                  }}
                >
                  {c === "instagram" ? "Instagram" : "YouTube"}
                </button>
              ))}
            </nav>
          ) : (
            <span>Instagram</span>
          )}
        </div>
        <p>
          {youtube
            ? "Add graphics to a finished 16:9 video. Your sound mix stays intact."
            : draft?.faceless
              ? "Match the existing graphics to your camera take."
              : "Studio transcribes your footage and cuts a vertical reel."}
        </p>
        <input
          type="file"
          accept=".mov,.mp4,.mkv,.m4v,.webm"
          hidden
          ref={input}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
        {busy ? (
          <div className="footage-busy" role="status">
            {busy}…
          </div>
        ) : url ? (
          <div className="take">
            {unsupported === url ? (
              <p>This browser can’t preview the file. You can still try editing it.</p>
            ) : legacy?.kind === "voice" ? (
              <audio controls src={url} />
            ) : (
              <video key={url} controls playsInline preload="metadata" src={url} onError={() => bad(url)} />
            )}
            <div className="take-fields">
              {draft ? (
                <strong>{selected ?? legacy?.name}</strong>
              ) : (
                <input
                  value={title}
                  onChange={(e) => name(e.target.value)}
                  maxLength={150}
                  placeholder="Project name"
                  aria-label="Project name"
                />
              )}
              {legacy && (
                <a className="button" download={legacy.name} href={url}>
                  Download
                </a>
              )}
              <button onClick={() => choose()}>Change</button>
              <button className="flow-primary" onClick={edit}>
                Edit <Icon name="next" />
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              className={"footage-drop" + (over ? " over" : "")}
              onClick={() => input.current?.click()}
              onDragOver={() => hover(true)}
              onDragLeave={() => hover(false)}
            >
              <Icon name="upload" />
              <strong>Drop a video here</strong>
              <span className="flow-primary">Choose file</span>
            </button>
            <div className="local-head">
              <button
                title="Open footage folder"
                onClick={() => post(base + "/open").catch((e) => fail(e.message))}
              >
                <Icon name="folder" />
                {folder} ↗
              </button>
              <button
                onClick={() => {
                  fail("");
                  reload((n) => n + 1);
                }}
              >
                Refresh
              </button>
            </div>
            {!!shelf?.files.length && (
              <div className="local-clips">
                {shelf.files.map((f) => (
                  <button key={f.path} onClick={() => choose(f.path)}>
                    <Icon name="video" />
                    <span>{f.path}</span>
                    <small>{displaySize(f.size)}</small>
                    <Icon name="chevron" />
                  </button>
                ))}
              </div>
            )}
            {shelf && !shelf.files.length && (
              <p>Uploads are saved here. You can also add videos directly to this folder.</p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
