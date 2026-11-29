import React, { useEffect, useState } from "react";
import type { Resolved } from "../engine/schema";
import { api, type HistoryEntry } from "./api";
import { ChangeRow } from "./Chat";
import { ago, Menu } from "./ui";

// Every version of the plan, newest first, as a short story: the note that made it (or who saved
// it), when, and what it changed. Any older version comes back with Restore, saved as a new
// version, so undo brings back what it replaced. From agentnativeinc/v2, where every version
// carries the prompt that asked for it (2026-11-29).

// "2026-11-13T074934319Z", as the history file names write it, in ms.
export const stampMs = (at: string) => {
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d)(\d\d)(\d\d)(\d{3})Z$/.exec(at);
  return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : NaN;
};

// What a version is, in a few words, when it has no note.
const BY: Record<string, string> = {
  claude: "Claude",
  edit: "Plan edited",
  cut: "Cut edited",
  revert: "Went back to an earlier version",
};
export const entryTitle = (e: HistoryEntry) => e.note ?? BY[e.by] ?? e.by;

const SHOWN = 4;

// The versions, read again whenever one is added.
export function useHistory(slug: string, count: number, onError: (e: string) => void) {
  const [list, setList] = useState<HistoryEntry[] | null>(null);
  useEffect(() => {
    api.history(slug).then(setList).catch((e) => onError(String(e.message)));
  }, [slug, count]);
  return list;
}

// The graphics the newest version added or changed, for the dots on the timeline.
export const freshIds = (list: HistoryEntry[] | null) =>
  new Set((list?.[0]?.changes ?? []).flatMap((c) => (c.type === "added" || c.type === "changed" ? [c.id] : [])));

export const HistoryMenu: React.FC<{ slug: string; list: HistoryEntry[] | null; count: number; r: Resolved | null; onOpen: (id: string, t: number) => void; onError: (e: string) => void }> = ({ slug, list, count, r, onOpen, onError }) => {
  const restore = (n: number) => api.post(slug, "revert", { from: n }).catch((e) => onError(String(e.message)));
  return (
    <Menu className="version" title="Every version of the plan" label={`v${count}`}>
      {(close) => (
        <div className="history">
          <div className="history-head">
            <b>History</b>
            <span className="muted small">Every change is kept. Restore brings one back as a new version.</span>
          </div>
          {!list && <p className="muted small">Loading…</p>}
          <ol>
            {list?.map((e, i) => (
              <li key={e.n}>
                <div className="history-top">
                  <span className="n">v{e.n}</span>
                  <span className="title">{entryTitle(e)}</span>
                  <span className="muted small when">{ago(stampMs(e.at))}</span>
                  {i > 0 && (
                    <button className="restore" onClick={() => (restore(e.n), close())} title={`Put the plan and cut back as they were in v${e.n}, as a new version`}>
                      Restore
                    </button>
                  )}
                </div>
                {e.changes.length > 0 && (
                  <div className="changes">
                    <ul>
                      {e.changes.slice(0, SHOWN).map((c, k) => (
                        <ChangeRow key={k} c={c} r={r} onOpen={(id, t) => (onOpen(id, t), close())} />
                      ))}
                    </ul>
                    {e.changes.length > SHOWN && <span className="label">and {e.changes.length - SHOWN} more</span>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Menu>
  );
};
