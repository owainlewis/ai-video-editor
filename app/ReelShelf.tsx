import React, { useEffect, useState, useRef } from "react";
import type { ReelClip, Shelf, Ratings, Verdict } from "../engine/reel-library";
import { json } from "./api";
import "./reel-shelf.css";

const api = "/api/reel-library";
const choices = ["keep", "improve", "retire"] as const;
const label = { keep: "Keep", improve: "Improve", retire: "Retire" };
const action = { keep: "Preferred", improve: "Needs work", retire: "Retired" };
export const tabs = ["Scenes", "Components", "Footage", "Inspiration"] as const;
export type Tab = (typeof tabs)[number];
function Preview({ clip, large = false }: { clip: ReelClip; large?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(large);
  const [error, fail] = useState(false);
  const [playing, play] = useState(large);
  const start = clip.start ?? 0;
  const poster = clip.end ? start + (clip.end - start) * 0.68 : 0.85;
  useEffect(() => {
    if (large) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [large]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !near) return;
    const go = () => {
      if (!large) v.currentTime = playing ? start : Math.min(poster, v.duration * 0.85);
      else if (v.currentTime < start || (clip.end && v.currentTime >= clip.end)) v.currentTime = start;
      if (playing) void v.play().catch(() => {});
      else v.pause();
    };
    if (v.readyState >= 1) go();
    else v.addEventListener("loadedmetadata", go);
    let frame = 0;
    const loop = () => {
      if (clip.end && (v.currentTime >= clip.end - 0.025 || v.ended)) {
        v.currentTime = start;
        if (v.ended || v.paused) void v.play().catch(() => {});
      }
      frame = requestAnimationFrame(loop);
    };
    if (playing && clip.end) frame = requestAnimationFrame(loop);
    return () => {
      v.removeEventListener("loadedmetadata", go);
      cancelAnimationFrame(frame);
      v.pause();
    };
  }, [playing, near, clip.end, poster, start, large]);
  const still = clip.src.endsWith(".png");
  return (
    <div
      className="shelf-preview"
      ref={box}
      onPointerEnter={() => !large && play(true)}
      onPointerLeave={() => !large && play(false)}
    >
      {error ? (
        <span>Preview unavailable</span>
      ) : (
        near &&
        (still ? (
          <img alt="" src={clip.src} onError={() => fail(true)} />
        ) : (
          <video
            ref={ref}
            playsInline
            muted
            loop={!clip.end}
            preload="metadata"
            src={clip.src}
            onError={() => fail(true)}
          />
        ))
      )}
      {large && !still && (
        <button className="shelf-pause" onClick={() => play(!playing)}>
          {playing ? "Pause" : "Play"}
        </button>
      )}
    </div>
  );
}

function Review({
  clip,
  close,
  rate,
  rating,
  busy,
  error,
}: {
  clip: ReelClip;
  close: () => void;
  rate: (v: Verdict | null) => void;
  rating?: Verdict;
  busy: boolean;
  error: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const type = clip.key.split(":")[0];
  return (
    <dialog
      ref={dialog}
      className={"shelf-dialog " + (clip.slug ? "" : "wide")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="shelf-inside">
        <Preview clip={clip} large />
        <section>
          <button aria-label="Close preview" className="shelf-close" onClick={close}>
            ×
          </button>
          <small>{clip.detail}</small>
          <h2>{clip.title}</h2>
          {clip.line ? <p>{clip.line}</p> : <p>{clip.src.split("/").pop()}</p>}
          <div className="shelf-votes">
            {choices.map((v) => (
              <button
                key={v}
                disabled={busy}
                aria-pressed={rating === v}
                onClick={() => rate(rating === v ? null : v)}
              >
                {label[v]}
              </button>
            ))}
          </div>
          <p role="status">
            {error ||
              (rating
                ? {
                    keep: "Studio will favour this " + type + " when it fits.",
                    improve: "Studio will look for alternatives first.",
                    retire: "Excluded from new automatic edits. Existing cuts stay intact.",
                  }[rating]
                : type === "component"
                  ? "Rate this treatment across reels."
                  : type === "scene"
                    ? "Rate this scene whenever its subject comes up again."
                    : "Rate this file wherever Studio uses it.")}
          </p>
          {rating && (
            <button className="quiet small" disabled={busy} onClick={() => rate(null)}>
              Clear rating
            </button>
          )}
          <footer>
            {clip.slug && (
              <a className="button btn" href={"#/reel/" + clip.slug}>
                Open reel
              </a>
            )}
            {clip.url && (
              <a className="button btn" href={clip.url} target="_blank" rel="noreferrer">
                Source ↗
              </a>
            )}
          </footer>
        </section>
      </div>
    </dialog>
  );
}

export function ReelShelf({ tab, query }: { tab: Exclude<Tab, "Inspiration">; query: string }) {
  const [data, set] = useState<Shelf>();
  const [status, filter] = useState("");
  const [selected, open] = useState<ReelClip>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [all, expand] = useState(false);
  useEffect(() => {
    void fetch(api)
      .then(json<Shelf>)
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  const vote = async (rating: Verdict | null) => {
    if (!selected || !data || busy) return;
    wait(true);
    fail("");
    try {
      const ratings = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: selected.key, rating }),
      }).then(json<Ratings>);
      set({ ...data, ratings });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  };
  if (!data) return <p>{error || "Loading library…"}</p>;
  const section = tab === "Scenes" ? "scenes" : tab === "Components" ? "components" : "footage";
  const list = data[section],
    ratings = data.ratings;
  const matches = list
    .filter(
      (c) =>
        (status ? ratings[c.key] === status : ratings[c.key] !== "retire") &&
        [c.title, c.detail, c.line, c.keywords].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => Number(ratings[b.key] === "keep") - Number(ratings[a.key] === "keep"));
  const limited = tab === "Scenes" && !status && !query && !all;
  const featured = limited
    ? matches.filter((x, i) => ratings[x.key] === "keep" || matches.findIndex((y) => y.detail === x.detail) === i)
    : matches;
  return (
    <>
      <div className="shelf-sub">
        <strong>
          {limited ? "Highlights" : tab} <span>{featured.length}</span>
        </strong>
        {tab === "Scenes" && !status && !query && (
          <button className="small" onClick={() => expand(!all)}>
            {all ? "Highlights" : "All scenes (" + matches.length + ")"}
          </button>
        )}
        {tab === "Components" && (
          <a className="button small" href="#/components">
            Full catalog ↗
          </a>
        )}
        <span className="spacer" />
        <select aria-label="Filter by feedback" value={status} onChange={(e) => filter(e.target.value)}>
          <option value="">Active</option>
          {choices.map((v) => (
            <option key={v} value={v}>
              {action[v]}
            </option>
          ))}
        </select>
      </div>
      {error && !selected && <p className="error">{error}</p>}
      {!featured.length && (
        <p className="ref-empty">
          {!list.length
            ? "New reel drafts and registered captures will appear here."
            : "No matches for this filter."}
        </p>
      )}
      <div className={"shelf-grid " + section}>
        {featured.map((c) => (
          <button className="shelf-tile" key={c.key} onClick={() => open(c)}>
            <Preview clip={c} />
            <b>{c.title}</b>
            <span>
              {ratings[c.key] ? action[ratings[c.key]] : c.detail}
              {c.end ? " · " + (c.end - (c.start ?? 0)).toFixed(1) + "s" : ""}
            </span>
          </button>
        ))}
      </div>
      {selected && (
        <Review
          clip={selected}
          rating={ratings[selected.key]}
          rate={vote}
          busy={busy}
          error={error}
          close={() => open(undefined)}
        />
      )}
    </>
  );
}
