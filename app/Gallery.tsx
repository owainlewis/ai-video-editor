import { Player, Thumbnail } from "@remotion/player";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { compositionFor } from "../effects/canvas";
import { cardPlan, type Canvas, settledTime, shotPlan } from "../effects/preview";
import { Reel } from "../effects/Reel";
import { Wide } from "../effects/Wide";
import type { Resolved } from "../engine/schema";
import { api, json, type CardReview, clock, type Effect, type Verdict } from "./api";
import { NewProject } from "./NewProject";
import { Side } from "./ui";

// The gallery: every graphic, played live in the browser with the real compositions. Library cards
// play their samples; project graphics play their own shot from the plan. Nothing is rendered, so a
// change to a visual's code shows here in a second (hot reload), and a change to a plan as soon as
// it is saved. Hover a tile to play it; click it to open it large with controls.
//
// Links: #/gallery?tab=projects&q=flow opens the projects tab filtered to "flow".
//
// Review (2026-11-27): #/gallery?review=1 puts keep, improve and remove under each library card and
// each lab graphic, with Claude's take beside them; a note goes on a card opened large. The marks are
// in styles/library-review.json (media/cardreview.ts), for Claude to act on.

// `card` is set on a library card: its id, and whether it is in the library now (to remove it or add it back).
export type Item = { key: string; title: string; sub: string; plan: Resolved; footage?: Resolved; from: number; to: number; settled: number; visual: unknown; slug?: string; card?: { id: string; inLibrary: boolean } };

const query = () => new URLSearchParams(location.hash.split("?")[1] ?? "");

export const Gallery: React.FC = () => {
  const q0 = query();
  const [tab, setTab] = useState<"library" | "projects">(q0.get("tab") === "projects" ? "projects" : "library");
  // Reels first: the library is the reel kit (Owain, 2026-11-14: the YouTube view looked like old
  // cards). YouTube shows its two looks: Ivory, the default, and Black now and then (never dark green).
  const [canvas, setCanvas] = useState<Canvas>(q0.get("canvas") === "youtube" ? "youtube" : "reel");
  const [theme, setTheme] = useState<"black" | "light">(["black","dark"].includes(q0.get("theme") ?? "") ? "black" : "light");
  const [search, setSearch] = useState(q0.get("q") ?? "");
  const [longest, setLongest] = useState(q0.get("text") === "longest");
  // The library's cards, or the ones taken out of it, to add back.
  const [removed, setRemoved] = useState(q0.get("view") === "removed");
  const [effects, setEffects] = useState<Effect[]>([]);
  // null while loading so #/gallery?view=removed is not reset before the count arrives.
  const [removedCount, setRemovedCount] = useState<number | null>(null);
  const [projects, setProjects] = useState<{ slug: string; resolved: Resolved }[]>([]);
  const [open, setOpen] = useState<Item | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [reviewing, setReviewing] = useState(q0.get("review") === "1");
  const [unmarked, setUnmarked] = useState(false);
  const [review, setReview] = useState<CardReview>({ owain: {}, claude: {} });

  useEffect(() => {
    const params = new URLSearchParams({ tab, canvas, theme, ...(longest ? { text: "longest" } : {}), ...(removed ? { view: "removed" } : {}), ...(reviewing ? { review: "1" } : {}), ...(search ? { q: search } : {}) });
    history.replaceState(null, "", `#/components?${params}`);
  }, [tab, canvas, theme, longest, removed, reviewing, search]);

  // The review marks, again whenever anyone changes one.
  useEffect(() => {
    const load = () => api.cardReview().then(setReview).catch(() => {});
    load();
    return api.events((e) => e.type === "cards" && load());
  }, []);
  const mark = (id: string, change: { verdict?: Verdict | null; note?: string }) => api.mark(id, change).then(setReview).catch((e) => setError(String(e.message)));

  // The cards, again whenever the library changes (here, in another window, or by hand).
  useEffect(() => setRemovedCount(null), [canvas]);
  useEffect(() => {
    let active = true;
    const load = () => {
      api.effects(canvas, removed).then((l) => active && setEffects(l)).catch((e) => active && setError(String(e.message)));
      api.effects(canvas, true).then((l) => active && setRemovedCount(l.length)).catch(() => {});
    };
    load();
    const stop = api.events((e) => e.type === "cards" && load());
    return () => {
      active = false;
      stop();
    };
  }, [canvas, removed]);
  // Back to the library once nothing is left to add back.
  useEffect(() => {
    if (removed && removedCount === 0) setRemoved(false);
  }, [removed, removedCount]);

  // Plans change while Claude works; reload the projects a moment after each save.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => api.gallery().then(setProjects).catch((e) => setError(String(e.message)));
    load();
    const stop = api.events((e) => {
      if (e.type !== "plan") return;
      clearTimeout(timer);
      timer = setTimeout(load, 600);
    });
    return () => (clearTimeout(timer), stop());
  }, []);

  const library: Item[] = useMemo(
    () =>
      // A reel shows its clean kit only, as library QC checks it.
      effects.filter((e) => canvas === "youtube" || !e.off).map((e) => {
        const plan = cardPlan(e.id, canvas, canvas === "youtube" ? theme : undefined, longest);
        return { key: e.id, title: e.kind === "custom" ? e.purpose : e.kind, sub: e.summary, plan, from: 0, to: plan.duration, settled: settledTime(plan.shots[0]), visual: plan.shots[0].visual, card: { id: e.id, inLibrary: !!e.approved } };
      }),
    [effects, canvas, theme, longest],
  );

  const groups = useMemo(
    () =>
      projects.map((p) => ({
        slug: p.slug,
        title: p.resolved.title,
        canvas: p.resolved.canvas,
        items: p.resolved.shots.flatMap((s, i): Item[] => {
          if (!s.visual || s.keep) return [];
          const kind = s.visual.kind === "custom" ? `custom: ${(s.visual as { name?: string }).name}` : s.visual.kind;
          return [{
            key: `${p.slug}-${i}`,
            title: kind,
            sub: `${clock(s.start)} · ${s.layout}${s.header ? ` · ${s.header.replace(/\*/g, "")}` : ""} · "${s.anchor}"`,
            plan: shotPlan(p.resolved, i, false),
            footage: shotPlan(p.resolved, i, true),
            from: Math.max(0, s.start - 0.4),
            to: Math.min(p.resolved.duration, s.end + 0.4),
            settled: settledTime(s),
            visual: s.visual,
            slug: p.slug,
          }];
        }),
      })),
    [projects],
  );

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (...text: string[]) => words.every((w) => text.join(" ").toLowerCase().includes(w));

  return (
    <div className="shell gallery">
      <Side on="gallery" onNew={() => setCreating(true)} />
      <main className="main">
        <div className="page">
          <div className="page-head gallery-head">
            <a className="button" href="#/references">‹ References</a><h1>Components</h1>
            <div className="seg">
              <button className={tab === "library" ? "on" : ""} onClick={() => setTab("library")}>Library</button>
              <button className={tab === "projects" ? "on" : ""} onClick={() => setTab("projects")}>In projects</button>
            </div>
            {tab === "library" && (
              <>
                <div className="seg">
                  <button className={canvas === "reel" ? "on" : ""} onClick={() => setCanvas("reel")}>Reel</button>
                  <button className={canvas === "youtube" ? "on" : ""} onClick={() => setCanvas("youtube")}>YouTube</button>
                </div>
                {canvas === "youtube" && (
                  <div className="seg">
                    <button className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>Ivory</button>
                    <button className={theme === "black" ? "on" : ""} onClick={() => setTheme("black")}>Black</button>
                  </div>
                )}
                <label className="small" title="Fill every text slot to its limit, to check the layout holds">
                  <input type="checkbox" checked={longest} onChange={(e) => setLongest(e.target.checked)} /> Longest text
                </label>
                {((removedCount ?? 0) > 0 || removed) && (
                  <div className="seg">
                    <button className={!removed ? "on" : ""} onClick={() => setRemoved(false)}>In library</button>
                    <button className={removed ? "on" : ""} onClick={() => setRemoved(true)} title="Cards taken out of the library, to add back">
                      Removed {removedCount !== null && <span className="muted">{removedCount}</span>}
                    </button>
                  </div>
                )}
              </>
            )}
            <button className={reviewing ? "primary" : ""} onClick={() => setReviewing(!reviewing)} title="Mark each card keep, improve or remove, for Claude to act on">
              Review
            </button>
            {reviewing && tab === "library" && (
              <>
                <span className="muted small">{library.filter((i) => review.owain[i.key]?.verdict).length} of {library.length} marked</span>
                <label className="small">
                  <input type="checkbox" checked={unmarked} onChange={(e) => setUnmarked(e.target.checked)} /> Unmarked only
                </label>
              </>
            )}
            <input className="search" placeholder="Filter: kind, project, words…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {error && <p className="error">{error}</p>}
          {tab === "library" ? (
            <div className={`tiles ${canvas}`}>
              {library
                .filter((i) => match(i.key, i.title, i.sub, String((i.visual as { kind?: string }).kind)))
                .filter((i) => !(reviewing && unmarked && review.owain[i.key]?.verdict))
                .map((i) => (reviewing ? <Reviewed key={i.key} item={i} id={i.key} review={review} onMark={mark} onOpen={() => setOpen(i)} /> : <Tile key={i.key} item={i} onOpen={() => setOpen(i)} />))}
              {!library.length && !error && <p className="muted">{removed ? "Nothing removed." : "The library is empty. Add cards back from Removed."}</p>}
            </div>
          ) : (
            groups.map((g) => {
              const items = g.items.filter((i) => match(g.slug, g.title, i.title, i.sub, JSON.stringify(i.visual)));
              if (!items.length) return null;
              return (
                <section key={g.slug}>
                  <h3>
                    <a href={`#/p/${g.slug}`}>{g.title}</a> <span className="muted">· {g.canvas === "youtube" ? "YouTube" : "Reel"} · {items.length}</span>
                  </h3>
                  <div className={`tiles ${g.canvas}`}>
                    {items.map((i) => {
                      const id = reviewKey(i);
                      return reviewing && id ? <Reviewed key={i.key} item={i} id={id} review={review} onMark={mark} onOpen={() => setOpen(i)} /> : <Tile key={i.key} item={i} onOpen={() => setOpen(i)} />;
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </main>
      {open && <Big item={open} reviewId={reviewKey(open)} review={review} onMark={mark} onClose={() => setOpen(null)} onLibrary={(inLibrary) => api.setInLibrary(open.card!.id, inLibrary).then(() => setOpen(null)).catch((e) => setError(String(e.message)))} />}
      {creating && <NewProject onClose={() => setCreating(false)} />}
    </div>
  );
};

// What a graphic is reviewed as: a library card by its id, a lab graphic by its name.
const reviewKey = (i: Item): string | undefined => {
  if (i.card) return i.card.id;
  const v = i.visual as { kind?: string; name?: string } | undefined;
  return v?.kind === "custom" && v.name ? `custom:${v.name}` : undefined;
};

const VERDICT_LABEL: Record<Verdict, string> = { keep: "Keep", improve: "Improve", remove: "Remove" };

// Keep, improve, remove: a click marks it, a second click on the same one clears it.
const Marks: React.FC<{ id: string; review: CardReview; onMark: (id: string, change: { verdict?: Verdict | null; note?: string }) => void }> = ({ id, review, onMark }) => {
  const mine = review.owain[id];
  const theirs = review.claude[id];
  return (
    <div className="marks">
      <div className="seg">
        {(Object.keys(VERDICT_LABEL) as Verdict[]).map((v) => (
          <button key={v} className={`${v} ${mine?.verdict === v ? "on" : ""}`} onClick={() => onMark(id, { verdict: mine?.verdict === v ? null : v })}>
            {VERDICT_LABEL[v]}
          </button>
        ))}
      </div>
      {theirs && (
        <p className="take" title={theirs.note}>
          <b>Claude: {VERDICT_LABEL[theirs.verdict].toLowerCase()}.</b>{" "}
          {theirs.note}
        </p>
      )}
      {mine?.note && <p className="take mine">“{mine.note}”</p>}
    </div>
  );
};

const Reviewed: React.FC<{ item: Item; id: string; review: CardReview; onMark: (id: string, change: { verdict?: Verdict | null; note?: string }) => void; onOpen: () => void }> = ({ item, id, review, onMark, onOpen }) => (
  <div className={`reviewed ${review.owain[id]?.verdict ?? ""}`}>
    <Tile item={item} onOpen={onOpen} />
    <Marks id={id} review={review} onMark={onMark} />
  </div>
);

export const component = (r: Resolved) => (r.canvas === "youtube" ? Wide : Reel) as React.FC<Resolved>;
const frames = (r: Resolved) => Math.max(1, Math.round(r.duration * r.fps));
const Broken = ({ error }: { error: Error }) => <div className="broken">{error?.message || String(error)}</div>;

// A still of the settled graphic until the pointer is over it, then it plays on a loop. Tiles mount
// only near the screen, so a long list stays light.
export const Tile: React.FC<{ item: Item; onOpen: () => void }> = ({ item, onOpen }) => {
  const r = item.plan;
  const comp = compositionFor(r.canvas);
  const box = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  const [hover, setHover] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "400px" });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const size = { width: "100%", aspectRatio: `${comp.width} / ${comp.height}` };
  return (
    <button ref={box} className="tile" onClick={onOpen} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} title={item.sub}>
      <div className="view" style={size}>
        {near &&
          (hover ? (
            <Player component={component(r)} inputProps={r} durationInFrames={frames(r)} fps={r.fps} compositionWidth={comp.width} compositionHeight={comp.height}
              style={size} inFrame={Math.round(item.from * r.fps)} outFrame={Math.min(frames(r) - 1, Math.round(item.to * r.fps))} autoPlay loop errorFallback={Broken} acknowledgeRemotionLicense />
          ) : (
            <Thumbnail component={component(r)} inputProps={r} durationInFrames={frames(r)} fps={r.fps} compositionWidth={comp.width} compositionHeight={comp.height}
              style={size} frameToDisplay={Math.min(frames(r) - 1, Math.round(item.settled * r.fps))} errorFallback={Broken} />
          ))}
      </div>
      <b>{item.title}</b>
      <span>{item.sub}</span>
    </button>
  );
};

// One graphic large, with controls, on a loop; with the footage for a project's graphic.
const Big: React.FC<{ item: Item; reviewId?: string; review: CardReview; onMark: (id: string, change: { verdict?: Verdict | null; note?: string }) => void; onClose: () => void; onLibrary: (inLibrary: boolean) => void }> = ({ item, reviewId, review, onMark, onClose, onLibrary }) => {
  const [footage, setFootage] = useState(!!item.footage);
  const saved = reviewId ? review.owain[reviewId]?.note ?? "" : "";
  const [note, setNote] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const pin = async () => {
    if (!item.card) return;
    setSaving(true);
    try {
      const body = { kind: "component", title: item.title, card: item.card.id, canvas: item.plan.canvas, longest: query().get("text") === "longest", theme: item.plan.theme === "black" ? "black" : "light", note };
      const [saved] = await fetch("/api/references", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body)}).then(json<{id:string}[]>);
      location.hash = "#/references?id=" + saved.id;
    } catch (err) {
      setSaveError((err as Error).message);
      setSaving(false);
    }
  };
  useEffect(() => setNote(saved), [saved]);
  const r = footage && item.footage ? item.footage : item.plan;
  const comp = compositionFor(r.canvas);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="big" onClick={onClose}>
      <div className="big-body" onClick={(e) => e.stopPropagation()}>
        <div className="big-head">
          <b>{item.title}</b>
          <span className="muted">{item.sub}</span>
          {item.footage && (
            <label className="small">
              <input type="checkbox" checked={footage} onChange={(e) => setFootage(e.target.checked)} /> Footage
            </label>
          )}
          {saveError && <span className="error">{saveError}</span>}
          {item.card && <button disabled={saving} className="primary" onClick={pin}>Save reference</button>}
          {item.slug && <a href={`#/p/${item.slug}`}>Open project</a>}
          {item.card &&
            (item.card.inLibrary ? (
              <button onClick={() => onLibrary(false)} title="Take this card out of the library. It stays under Removed, to add back.">Remove from library</button>
            ) : (
              <button className="primary" onClick={() => onLibrary(true)}>Add back to library</button>
            ))}
          <button onClick={onClose}>Close</button>
        </div>
        <Player key={footage ? "f" : "p"} component={component(r)} inputProps={r} durationInFrames={frames(r)} fps={r.fps} compositionWidth={comp.width} compositionHeight={comp.height}
          style={{ width: "100%", maxHeight: "70vh", aspectRatio: `${comp.width} / ${comp.height}` }}
          inFrame={Math.round(item.from * r.fps)} outFrame={Math.min(frames(r) - 1, Math.round(item.to * r.fps))}
          autoPlay loop controls clickToPlay spaceKeyToPlayOrPause errorFallback={Broken} acknowledgeRemotionLicense />
        {reviewId && (
          <div className="big-review">
            <Marks id={reviewId} review={review} onMark={onMark} />
            <textarea rows={2} maxLength={500} placeholder="Why? What would make it better? (saved when you click away)" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note.trim() !== saved && onMark(reviewId, { note })} />
          </div>
        )}
        <pre>{JSON.stringify(item.visual, null, 2)}</pre>
      </div>
    </div>
  );
};
