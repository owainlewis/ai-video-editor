// Every version of a project's plan and cut, so any change (Owain's or Claude's) can be undone and
// redone. history/ holds numbered copies of edit.json; the newest is the current plan. A project
// with a cut also keeps the cut.json of each version in history/cut/<n>.json (none means no cut
// then). A change is saved when either file differs from the newest version. Undo moves the newest
// version to history/redo/ and writes the one before it back; redo brings it back. Neither is then
// saved again as a change. A new change clears redo (the undone versions are kept in history/undone/).
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Change, planChanges, stampMs } from "../engine/changes.ts";

export type Version = { n: number; at: string; by: string };

const dirOf = (project: string) => join(project, "history");
const redoDir = (project: string) => join(project, "history/redo");
const isVersion = (f: string) => /^\d{5}-.+\.json$/.test(f);
const listIn = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter(isVersion).sort() : []);
const files = (project: string) => listIn(dirOf(project));

const parse = (file: string): Version => {
  const [n, by, ...rest] = file.replace(/\.json$/, "").split("-");
  return { n: +n, by, at: rest.join("-") };
};
const cutName = (file: string) => `${file.slice(0, 5)}.json`;
const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : null);

export const versions = (project: string): Version[] => files(project).map(parse);
export const redoable = (project: string) => listIn(redoDir(project)).length;

// Saves the current plan and cut if either changed. Returns true when a new version was written.
export function snapshot(project: string, by: string): boolean {
  const planFile = join(project, "edit.json");
  if (!existsSync(planFile)) return false;
  const plan = readFileSync(planFile, "utf8");
  const cut = read(join(project, "cut.json"));
  try {
    JSON.parse(plan);
    if (cut !== null) JSON.parse(cut);
  } catch {
    return false;
  }
  const all = files(project);
  const last = all[all.length - 1];
  if (last && readFileSync(join(dirOf(project), last), "utf8") === plan && read(join(dirOf(project), "cut", cutName(last))) === cut) return false;
  mkdirSync(dirOf(project), { recursive: true });
  const n = last ? parse(last).n + 1 : 1;
  const stamp = new Date().toISOString().replace(/[:.]/g, "");
  const name = `${String(n).padStart(5, "0")}-${by.replace(/[^a-z]/gi, "")}-${stamp}.json`;
  writeFileSync(join(dirOf(project), name), plan);
  if (cut !== null) {
    mkdirSync(join(dirOf(project), "cut"), { recursive: true });
    writeFileSync(join(dirOf(project), "cut", cutName(name)), cut);
  }
  // A new change starts a new branch of history: what was undone can no longer be redone.
  for (const f of listIn(redoDir(project))) {
    mkdirSync(join(dirOf(project), "undone/cut"), { recursive: true });
    renameSync(join(redoDir(project), f), join(dirOf(project), "undone", f));
    if (existsSync(join(redoDir(project), "cut", cutName(f)))) renameSync(join(redoDir(project), "cut", cutName(f)), join(dirOf(project), "undone/cut", cutName(f)));
  }
  return true;
}

// Writes a version back as the project's current plan and cut.
const restore = (project: string, dir: string, file: string) => {
  writeFileSync(join(project, "edit.json"), readFileSync(join(dir, file), "utf8"));
  const cut = read(join(dir, "cut", cutName(file)));
  if (cut !== null) writeFileSync(join(project, "cut.json"), cut);
  else rmSync(join(project, "cut.json"), { force: true });
};

// Moves a version file, and its cut if it has one, from one folder to another.
const move = (file: string, from: string, to: string) => {
  mkdirSync(join(to, "cut"), { recursive: true });
  renameSync(join(from, file), join(to, file));
  if (existsSync(join(from, "cut", cutName(file)))) renameSync(join(from, "cut", cutName(file)), join(to, "cut", cutName(file)));
};

// The newest version's number, 0 when there is none.
export const latest = (project: string) => {
  const all = files(project);
  return all.length ? parse(all[all.length - 1]).n : 0;
};

const fileOf = (project: string, n: number) => files(project).find((f) => parse(f).n === n);

// A version's plan and cut as text (no cut: null), or null when there is no such version.
export function readVersion(project: string, n: number): { plan: string; cut: string | null } | null {
  const file = fileOf(project, n);
  return file ? { plan: readFileSync(join(dirOf(project), file), "utf8"), cut: read(join(dirOf(project), "cut", cutName(file))) } : null;
}

// Puts version `n` back as the current plan and cut, saved as a new version by `by`, so undo can
// bring back what it replaced. Returns false when there is no such version or nothing changed.
export function revertTo(project: string, n: number, by: string): boolean {
  // A plan edited while nothing was watching (Claude Code with Studio closed) is in no version yet:
  // save it first, so putting an older one back never destroys it.
  snapshot(project, "edit");
  const file = fileOf(project, n);
  if (!file) return false;
  restore(project, dirOf(project), file);
  return snapshot(project, by);
}

// Restores the previous version. Returns false when there is nothing to undo.
export function undo(project: string): boolean {
  snapshot(project, "edit");
  const all = files(project);
  if (all.length < 2) return false;
  move(all[all.length - 1], dirOf(project), redoDir(project));
  restore(project, dirOf(project), all[all.length - 2]);
  return true;
}

// Brings back the version undone last. Returns false when there is nothing to redo.
export function redo(project: string): boolean {
  const waiting = listIn(redoDir(project));
  if (!waiting.length) return false;
  const file = waiting[0];
  move(file, redoDir(project), dirOf(project));
  restore(project, dirOf(project), file);
  return true;
}

// A version as the History list shows it: who saved it, the note to Claude that made it, and what
// it changed from the version before it (engine/changes.ts). A change to the cut is a "cut" field.
export type Entry = Version & { note?: string; changes: Change[] };

// The note behind each version Claude saved: a run's `to` is the version its note ended on, and
// `at` when it ended. Version numbers come back after an undo, so a note belongs to a version only
// when Claude saved it and the two times agree (see `noteFor`).
export type NoteRef = { to: number; at: number; note: string };
export function notesByVersion(messages: { role: string; text: string; at: string; run?: { to?: number } }[]): NoteRef[] {
  const out: NoteRef[] = [];
  let note = "";
  for (const m of messages) {
    if (m.role === "user") note = m.text;
    else if (m.run?.to) out.push({ to: m.run.to, at: Date.parse(m.at), note });
  }
  return out;
}

// How far apart a version's save and its note's last message may be. Both are written as the note
// ends, a moment apart.
const SAME_RUN_MS = 120_000;
export const noteFor = (v: Version, notes: NoteRef[]) =>
  v.by === "claude" ? notes.filter((x) => x.to === v.n && Math.abs(x.at - stampMs(v.at)) < SAME_RUN_MS).at(-1)?.note : undefined;

// Every version, newest first, with what it changed. A version whose plan cannot be read lists no
// changes rather than failing the list.
export function story(project: string, notes: NoteRef[]): Entry[] {
  const all = files(project);
  const out: Entry[] = [];
  let before: { plan: unknown; cut: string | null } | null = null;
  for (const f of all) {
    const v = parse(f);
    let plan: unknown = null;
    try {
      plan = JSON.parse(readFileSync(join(dirOf(project), f), "utf8"));
    } catch {
      // Listed with no changes.
    }
    const cut = read(join(dirOf(project), "cut", cutName(f)));
    const changes: Change[] = before && plan && before.plan ? planChanges(before.plan as never, plan as never) : [];
    if (before && before.cut !== cut) changes.unshift({ type: "plan", field: "cut" });
    const note = noteFor(v, notes);
    out.push({ ...v, ...(note !== undefined ? { note } : {}), changes });
    before = { plan, cut };
  }
  return out.reverse();
}
