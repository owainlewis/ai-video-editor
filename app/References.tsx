import {ReelShelf,tabs,type Tab} from "./ReelShelf";
import React, { useState, useEffect, useRef } from "react";
import type { Reference, ReferenceInput } from "../engine/references";
import { Preview } from "./ReferencePreview";
import { json } from "./api";

import { NewProject } from "./NewProject";
import { Side } from "./ui";
import "./references.css";

const base = "/api/references";
type Split = Extract<ReferenceInput, { kind: "split" }>;

type Asset = Extract<Reference, { kind: "image" | "video" }>;
type Data = ReferenceInput | { kind: "upload"; title: string; note: string };
const read = () => fetch(base).then(json<Reference[]>);
export async function saveReference(entry: ReferenceInput, id?: string) {
  return fetch(base + (id ? "/" + id : ""), {
    method: id ? "PUT" : "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(entry),
  }).then(json<Reference[]>);
}

const displayKind = (data: ReferenceInput) =>
  data.kind === "split"
    ? data.graphic.kind === "capture"
      ? "Live excerpt"
      : "Live diagram"
    : data.kind === "component"
      ? "Studio component"
      : data.kind === "link"
        ? "Link"
        : data.kind === "video"
          ? "Video"
          : "Image";
const isWide = (item: ReferenceInput) =>
  item.kind === "link" ||
  ((item.kind === "image" || item.kind === "video") && item.wide) ||
  (item.kind === "component" && item.canvas === "youtube");
function Card({ item, items, open }: { item: Reference; items: Reference[]; open: () => void }) {
  const [active, setActive] = useState(false);
  const tile = useRef<HTMLButtonElement>(null);
  const [near, mount] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => mount(entry.isIntersecting), { rootMargin: "180px" });
    observer.observe(tile.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <button
      ref={tile}
      className={"ref-card" + (isWide(item) ? " ref-wide" : "")}
      onClick={() => {
        setActive(false);
        open();
      }}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
    >
      <div className="ref-window">{near && <Preview data={item} items={items} active={active} />}</div>
      <b>{item.title}</b>
      <span>
        {displayKind(item)}
        {(item.kind === "split" || item.kind === "video") && " · " + (item.end - item.start).toFixed(1) + "s"}
      </span>
    </button>
  );
}

function splitDefaults(v: Asset): Split {
  return {
    kind: "split",
    title: "",
    note: "",
    speaker: v.id,
    start: v.start,
    end: Math.min(v.end, v.start + 6),
    graphic: {
      kind: "branches",
      title: "REVIEW.md",
      lines: ["main", "feature"],
      reveal: Math.min(1, (v.end - v.start) / 2),
    },
  };
}

function Edit({
  item,
  items,
  close,
  done,
}: {
  item?: Reference;
  items: Reference[];
  close: () => void;
  done: (items: Reference[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, set] = useState<Data>(() => {
    if (!item) return { kind: "upload", title: "", note: "" };
    const { id, ...input } = item;
    return input;
  });
  const [file, choose] = useState<File>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [remove, confirm] = useState(false);
  const [editing, setEditing] = useState(!item);
  const videos = items.filter((v): v is Asset => v.kind === "video").sort((a, b) => Number(b.wide) - Number(a.wide));
  const images = items.filter((v): v is Asset => v.kind === "image");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>("button[aria-label=Close]")?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  const submit = async (deleting = false) => {
    fail("");
    wait(true);
    try {
      if (deleting && item) done(await fetch(base + "/" + item.id, { method: "DELETE" }).then(json<Reference[]>));
      else if (data.kind === "upload") {
        if (!file) throw new Error("Choose a file.");
        const params = new URLSearchParams({ name: file.name, title: data.title, note: data.note });
        done(await fetch(base + "/media?" + params, { method: "POST", body: file }).then(json<Reference[]>));
      } else done(await saveReference(data, item?.id));
    } catch (e) {
      fail((e as Error).message);
      wait(false);
    }
  };
  const graphic = data.kind === "split" ? data.graphic : null;
  const live = data.kind !== "upload" && data.kind !== "link";
  return (
    <dialog
      className="ref-dialog"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !busy) close();
      }}
    >
      <div className="ref-layout">
        {live && (
          <div className={"ref-screen" + (isWide(data) ? " ref-horizontal" : "")}>
            <Preview data={data} items={items} large />
          </div>
        )}
        {item && !editing ? (
          <section className="ref-inspect">
            <div className="ref-top">
              <span className="muted">{displayKind(item)}</span>
              <button type="button" aria-label="Close" autoFocus onClick={close}>
                ×
              </button>
            </div>
            <h2>{item.title}</h2>
            {item.note && <p>{item.note}</p>}
            <div className="ref-actions">
              {item.kind === "link" && (
                <a className="button btn" href={item.url} target="_blank" rel="noreferrer">
                  Open source ↗
                </a>
              )}
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                Edit reference
              </button>
            </div>
          </section>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="ref-top">
              <h2>{item ? displayKind(item) : "Add reference"}</h2>
              <button type="button" onClick={close} aria-label="Close" disabled={busy}>
                ×
              </button>
            </div>
            {!item && (
              <div className="seg">
                <button
                  type="button"
                  className={data.kind === "upload" ? "on" : ""}
                  onClick={() => set({ kind: "upload", title: file?.name.split(".")[0] || "", note: "" })}
                >
                  File
                </button>
                <button
                  type="button"
                  className={data.kind === "link" ? "on" : ""}
                  onClick={() => set({ kind: "link", title: "", url: "", note: "" })}
                >
                  Link
                </button>
                <button
                  type="button"
                  className={data.kind === "split" ? "on" : ""}
                  disabled={!videos.length}
                  title={!videos.length ? "Save a video first" : "Pair footage with a graphic"}
                  onClick={() => set(splitDefaults(videos[0]))}
                >
                  Live split
                </button>
              </div>
            )}
            {data.kind === "upload" && (
              <>
                <label>
                  Video or image
                  <input
                    type="file"
                    accept=".mp4,.mov,.webm,.png,.jpeg,.jpg,.webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      choose(f);
                      if (f) set({ ...data, title: f.name.replace(/\.[^.]+$/, "").slice(0, 100) });
                    }}
                  />
                </label>
                <a href="#/components" className="button btn">
                  Choose a Studio component ↗
                </a>
              </>
            )}
            {data.kind === "link" && (
              <>
                <label>
                  Source URL
                  <input
                    required
                    type="url"
                    value={data.url}
                    onChange={(e) => set({ ...data, url: e.target.value })}
                    placeholder="https://…"
                  />
                </label>
                {item?.kind === "link" && (
                  <a className="button btn" href={item.url} target="_blank" rel="noreferrer">
                    Open source ↗
                  </a>
                )}
              </>
            )}
            <label>
              Title
              <input
                required
                value={data.title}
                maxLength={100}
                onChange={(e) => set({ ...data, title: e.target.value })}
              />
            </label>
            {data.kind === "split" && graphic && (
              <>
                <label>
                  Presenter
                  <select
                    value={data.speaker}
                    onChange={(e) => {
                      const v = videos.find((x) => x.id === e.target.value)!;
                      set({ ...data, speaker: v.id, start: v.start, end: Math.min(v.end, v.start + 6) });
                    }}
                  >
                    {videos.map((v) => (
                      <option value={v.id} key={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Top panel
                  <select
                    value={graphic.kind === "branches" ? "branches" : graphic.image}
                    onChange={(e) =>
                      set({
                        ...data,
                        graphic:
                          e.target.value === "branches"
                            ? splitDefaults(videos[0]).graphic
                            : { kind: "capture", image: e.target.value },
                      })
                    }
                  >
                    <option value="branches">Branch diagram</option>
                    {images.map((v) => (
                      <option value={v.id} key={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                </label>
                {graphic.kind === "branches" && (
                  <>
                    <label>
                      File
                      <input
                        required
                        maxLength={32}
                        value={graphic.title}
                        onChange={(e) => set({ ...data, graphic: { ...graphic, title: e.target.value } })}
                      />
                    </label>
                    <div className="ref-row">
                      {graphic.lines.map((word, i) => (
                        <label key={i}>
                          {i ? "Alternative" : "Selected"}
                          <input
                            maxLength={32}
                            required
                            value={word}
                            onChange={(e) => {
                              const lines: [string, string] = [...graphic.lines];
                              lines[i] = e.target.value;
                              set({ ...data, graphic: { ...graphic, lines } });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    {!!images.length && (
                      <div className="ref-row">
                        <label>
                          Cut to
                          <select
                            value={graphic.then?.image ?? ""}
                            onChange={(e) =>
                              set({
                                ...data,
                                graphic: {
                                  ...graphic,
                                  then: e.target.value
                                    ? {
                                        image: e.target.value,
                                        at:
                                          graphic.then?.at ??
                                          Number(((data.end - data.start + graphic.reveal) / 2).toFixed(2)),
                                      }
                                    : undefined,
                                },
                              })
                            }
                          >
                            <option value="">Stay on diagram</option>
                            {images.map((i) => (
                              <option value={i.id} key={i.id}>
                                {i.title}
                              </option>
                            ))}
                          </select>
                        </label>
                        {graphic.then && (
                          <label>
                            Cut (+s)
                            <input
                              type="number"
                              min="0"
                              step="any"
                              required
                              value={graphic.then.at}
                              onChange={(e) =>
                                set({
                                  ...data,
                                  graphic: {
                                    ...graphic,
                                    then: { image: graphic.then!.image, at: Number(e.target.value) },
                                  },
                                })
                              }
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {(data.kind === "video" || data.kind === "split") && (
              <div className="ref-row">
                {(["start", "end"] as const).map((k) => (
                  <label key={k}>
                    {k === "start" ? "In" : "Out"} (s)
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      value={data[k]}
                      onChange={(e) => set({ ...data, [k]: Number(e.target.value) })}
                    />
                  </label>
                ))}
                {data.kind === "split" && graphic?.kind === "branches" && (
                  <label title="Seconds after the in point">
                    Reveal (+s)
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      value={graphic.reveal}
                      onChange={(e) => set({ ...data, graphic: { ...graphic, reveal: Number(e.target.value) } })}
                    />
                  </label>
                )}
              </div>
            )}
            <label>
              What works
              <textarea
                rows={3}
                value={data.note}
                maxLength={800}
                placeholder="What should we use again?"
                onChange={(e) => set({ ...data, note: e.target.value })}
              />
            </label>
            {item?.kind === "component" && <code>{item.card}</code>}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {remove ? (
              <>
                <p>Remove from References? Original files stay on disk.</p>
                <div className="ref-actions">
                  <button type="button" onClick={() => confirm(false)}>
                    Cancel
                  </button>
                  <button type="button" disabled={busy} className="danger" onClick={() => void submit(true)}>
                    Confirm removal
                  </button>
                </div>
              </>
            ) : (
              <div className="ref-actions">
                {item && (
                  <button type="button" className="quiet" disabled={busy} onClick={() => confirm(true)}>
                    Remove
                  </button>
                )}
                <button disabled={busy} className="primary">
                  {busy ? "Saving…" : item ? "Save changes" : "Save reference"}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </dialog>
  );
}

export function References() {
  const [items, setItems] = useState<Reference[]>();
  const [error, setError] = useState("");
  const [creating, create] = useState(false);
  const [search, filter] = useState("");
  const initial = () => new URLSearchParams(location.hash.split("?")[1]).get("id");
  const [selected, select] = useState<string | null>(initial);
  const [tab,setTab]=useState<Tab>(selected?"Inspiration":"Scenes");
  useEffect(()=>{if(selected)setTab("Inspiration")},[selected]);
  const close = () => {
    select(null);
    history.replaceState(null, "", "#/references");
  };
  useEffect(() => {
    void read()
      .then(setItems)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    const change = () => select(initial());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const matches = items?.filter((i) =>
    [i.title, i.note, displayKind(i), i.kind === "component" ? i.card : ""]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  const item = items?.find((i) => i.id === selected);
  return (
    <div className="shell references">
      <Side on="gallery" onNew={() => create(true)} />
      <main className="main">
        <div className="page">
          <div className="page-head">
            <h1>Library</h1>
            <span className="spacer" />
            <input
              className="search"
              type="search"
              placeholder={"Search "+tab.toLowerCase()}
              aria-label="Search library"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            {tab==="Inspiration"&&<button className="btn" disabled={!items} onClick={() => select("new")}>
              + Add reference
            </button>}
          </div>
          <nav className="shelf-tabs">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);filter("")}}>{t}</button>)}</nav>
          {tab!=="Inspiration"?<ReelShelf key={tab} tab={tab} query={search}/>:<>
          {error && <p className="error">{error}</p>}
          {matches?.length === 0 && (
            <p className="ref-empty">
              {items?.length
                ? "No matching references."
                : "Save a clip, link or Studio component you want to use again."}
            </p>
          )}
          {[false, true].map((wide) => {
            const group = matches?.filter((i) => isWide(i) === wide);
            return (
              !!group?.length && (
                <div className={"ref-grid" + (wide ? " ref-sources" : "")} key={String(wide)}>
                  {group.map((i) => (
                    <Card
                      key={i.id}
                      item={i}
                      items={items!}
                      open={() => {
                        location.hash = "#/references?id=" + i.id;
                      }}
                    />
                  ))}
                </div>
              )
            );
          })}</>}
        </div>
      </main>
      {creating && <NewProject onClose={() => create(false)} />}
      {items && (item || selected === "new") && (
        <Edit
          key={selected}
          item={item}
          items={items}
          close={close}
          done={(next) => {
            setItems(next);
            filter("");
            close();
          }}
        />
      )}
    </div>
  );
}
