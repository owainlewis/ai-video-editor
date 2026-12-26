// Multi-agent chat bridge: runs headless edits via Claude Code (`claude`), OpenAI Codex (`codex`),
// Antigravity (`agy`), a custom CLI command, or external-agent context export.
// Every provider edits projects/<slug>/edit.json directly; the server's watcher reloads the editor
// and records version history identically regardless of which agent made the edit.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Run } from "../engine/changes.ts";
import type { EditPlan, Word } from "../engine/schema.ts";
import { timeline } from "../media/bin.ts";
import { type AgentProvider, agentSetting, defaultStylePack } from "../media/config.ts";
import { loadStylePack } from "../media/packs.ts";
import { readJson, ROOT, writeJson } from "../media/tools.ts";
import { latest } from "./history.ts";

// The agent's last message on a note carries `run`: its time, and what it changed (engine/changes.ts).
export type ChatMessage = { role: "user" | "claude" | "tool"; text: string; at: string; run?: Run; provider?: AgentProvider };
export type Selection = { start: number; end: number } | undefined;
type ChatState = { session?: string; sessions?: Partial<Record<AgentProvider, string>>; messages: ChatMessage[] };

const chatFile = (project: string) => join(project, "chat.json");
export const loadChat = (project: string): ChatState => {
  if (!existsSync(chatFile(project))) return { messages: [] };
  try {
    const data = readJson<Partial<ChatState>>(chatFile(project));
    return {
      ...(data?.session ? { session: data.session } : {}),
      ...(data?.sessions ? { sessions: data.sessions } : {}),
      messages: Array.isArray(data?.messages) ? data.messages : [],
    };
  } catch {
    return { messages: [] };
  }
};
const saveChat = (project: string, state: ChatState) => writeJson(chatFile(project), state);

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

export function styleContextFor(project: string): { packId: string; brief?: string; refs: string[] } {
  let styleId = defaultStylePack();
  try {
    const plan = readJson<Partial<EditPlan>>(join(project, "edit.json"));
    if (plan?.style && plan.style !== "clean" && plan.style !== "ivory") styleId = plan.style;
  } catch {}
  try {
    const { pack } = loadStylePack(styleId);
    return {
      packId: pack.id,
      brief: pack.prompt,
      refs: pack.refs.map((r) => `styles/${pack.id}/${r}`),
    };
  } catch {
    return { packId: styleId, refs: [] };
  }
}

// What any agent needs to act on "add a graphic here": the project, style pack, moment, and spoken words.
export function promptFor(slug: string, note: string, selection: Selection, playhead: number, words: Word[], style?: { packId: string; refs?: string[] }): string {
  const lines = [`Project: projects/${slug} (plan: projects/${slug}/edit.json). Editing in Studio.`];
  lines.push("If project.json has graphicsOnly enabled, add timed visuals only. Preserve the original edit, grade and audio. Leave cut.json alone.");
  if (style) {
    lines.push(`Style pack: ${style.packId} (config: styles/${style.packId}/pack.yaml).`);
    if (style.refs?.length) lines.push(`Style references: ${style.refs.join(", ")}`);
  }
  if (selection) {
    const said = words.filter((w) => w.start >= selection.start - 0.05 && w.start < selection.end).map((w) => w.text).join(" ");
    lines.push(`Selected: ${fmt(selection.start)} to ${fmt(selection.end)} (${selection.start.toFixed(2)}s to ${selection.end.toFixed(2)}s). Said there: "${said}"`);
  } else {
    const near = words.filter((w) => Math.abs(w.start - playhead) < 3).map((w) => w.text).join(" ");
    lines.push(`Playhead: ${fmt(playhead)} (${playhead.toFixed(2)}s). Said around it: "${near}"`);
  }
  lines.push(`Note: ${note}`);
  return lines.join("\n");
}

export function systemPromptFor(styleBrief?: string): string {
  const base = `You are the video editor inside Studio. Follow AGENTS.md (and docs/RULES.md if present).
For intros and product demos, read docs/studies/workstreams.md. Find the real action and result in the footage first. Leave a clear demo alone. Skip recap panels. Use lift for one excerpt or detail for a linked sequence on the same YouTube recording. Preserve protected stretches, active pack and requested scope.
Make the change by editing the project's edit.json, then run \`npm run studio -- check <slug>\` and fix every error it reports.
Use \`npm run studio -- stills <slug> --at <seconds>\` and inspect the image when a change is visual.
Check the approach, reading hold and return on the spoken words. Run \`npm run studio -- qc <slug>\` after an edit. Fix errors and review warnings.
Do not render the video. Do not touch files outside the project unless the note asks for a change to the editor or a style pack.
End with one or two plain sentences saying what you changed, for the chat panel.`;
  return styleBrief ? `${base}\n\nActive Style Pack Brief:\n${styleBrief}` : base;
}

// Build a self-contained context packet for external agents (`studio context <slug>` or UI copy button).
export function buildContextPacket(projects: string, slug: string, opts: { note?: string; selection?: Selection; playhead?: number } = {}): string {
  const project = join(projects, slug);
  const words = timeline(project).words;
  const style = styleContextFor(project);
  const lines = [
    systemPromptFor(style.brief),
    "",
    "---",
    "",
    promptFor(slug, opts.note || "(Describe your edit here)", opts.selection, opts.playhead ?? 0, words, style),
  ];
  return lines.join("\n");
}

export type AgentCommand = { bin: string; args: string[]; stdin?: string };

// Tokenize a command template into argv without invoking a shell (supports quotes and backslash escapes).
export function splitCommand(template: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote: "'" | '"' | null = null;
  let hasToken = false;
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < template.length) cur += template[++i];
      else if (ch === quote) quote = null;
      else cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
    } else if (ch === "\\" && i + 1 < template.length) {
      cur += template[++i];
      hasToken = true;
    } else if (/\s/.test(ch)) {
      if (hasToken) (out.push(cur), (cur = ""), (hasToken = false));
    } else {
      cur += ch;
      hasToken = true;
    }
  }
  if (quote) throw new Error("agent.command has an unclosed quote");
  if (hasToken) out.push(cur);
  return out;
}

const CLAUDE_TOOLS = [
  "Read",
  "Edit",
  "Write",
  "Glob",
  "Grep",
  "Bash(npm run studio:*)",
  "Bash(npm run studio -- *)",
  "Bash(npm run typecheck)",
  "Bash(npm test)",
  "Bash(npx vitest:*)",
];

// Pure builder for spawning each supported agent CLI; unit tested without launching subprocesses.
export function buildAgentCommand(opts: {
  provider: Exclude<AgentProvider, "external">;
  request: string;
  system: string;
  slug: string;
  session?: string;
  model?: string;
  customCommand?: string;
}): AgentCommand {
  const { provider, request, system, slug, session, model, customCommand } = opts;
  const fullPrompt = `${system}\n\n${request}`;

  if (provider === "claude") {
    return {
      bin: "claude",
      args: [
        "-p",
        request,
        "--output-format",
        "stream-json",
        "--verbose",
        "--permission-mode",
        "acceptEdits",
        "--allowedTools",
        ...CLAUDE_TOOLS,
        "--append-system-prompt",
        system,
        ...(model ? ["--model", model] : []),
        ...(session ? ["--resume", session] : []),
      ],
    };
  }

  if (provider === "agy") {
    return {
      bin: "agy",
      args: [
        "-p",
        session ? request : fullPrompt,
        "--output-format",
        "stream-json",
        "--mode",
        "accept-edits",
        ...(model ? ["--model", model] : []),
        ...(session ? ["-r", session] : []),
      ],
    };
  }

  if (provider === "codex") {
    if (session) {
      return {
        bin: "codex",
        args: ["exec", "resume", session, "--json", ...(model ? ["-c", `model="${model}"`] : []), request],
      };
    }
    return {
      bin: "codex",
      args: ["exec", "--json", ...(model ? ["-c", `model="${model}"`] : []), fullPrompt],
    };
  }

  // Custom CLI template from studio.yaml: `agent.command`, tokenized directly into argv with no shell.
  const template = customCommand?.trim();
  if (!template) throw new Error('agent.provider is "custom" but agent.command is not set in studio.yaml');
  const tokens = splitCommand(template);
  if (!tokens.length) throw new Error("agent.command is empty");
  let passedPrompt = false;
  const expanded = tokens.map((tok) => {
    if (tok.includes("{prompt}")) passedPrompt = true;
    return tok.replace(/\{prompt\}/g, fullPrompt).replace(/\{slug\}/g, slug);
  });
  return { bin: expanded[0], args: expanded.slice(1), ...(passedPrompt ? {} : { stdin: fullPrompt }) };
}

export type ParsedStreamEvent = {
  sessionId?: string;
  tool?: string;
  result?: string;
  isError?: boolean;
};

// Parse one NDJSON line emitted by claude, codex, or agy into a unified event shape.
export function parseAgentLine(provider: AgentProvider, line: string): ParsedStreamEvent | undefined {
  if (!line.trim()) return undefined;
  let ev: Record<string, unknown>;
  try {
    ev = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return undefined;
  }

  const out: ParsedStreamEvent = {};
  const sid = ev.session_id ?? ev.thread_id ?? ev.conversation_id;
  if (typeof sid === "string" && sid) out.sessionId = sid;

  // Claude & Agy stream-json format
  if (ev.type === "assistant" && ev.message && typeof ev.message === "object") {
    const content = (ev.message as { content?: { type?: string; name?: string; input?: Record<string, unknown> }[] }).content ?? [];
    for (const c of content) {
      if (c.type === "tool_use") out.tool = describeTool(c.name ?? "", c.input ?? {});
    }
  }
  if (ev.type === "result") {
    const text = typeof ev.result === "string" ? ev.result.trim() : "";
    out.isError = !!ev.is_error;
    out.result = text || (ev.is_error ? "Something went wrong." : "Done.");
  }

  // Codex `--json` event format (item.completed / turn.completed)
  if (provider === "codex" && ev.type === "item.completed" && ev.item && typeof ev.item === "object") {
    const item = ev.item as { type?: string; text?: string; command?: string; name?: string };
    if (item.type === "agent_message" && item.text) out.result = item.text.trim();
    else if (item.type === "command_execution" && item.command) out.tool = describeTool("Bash", { command: item.command });
    else if (item.type === "file_change") out.tool = "Edited files";
  }

  // Agy tool / text event variants
  if (provider === "agy" && ev.type === "tool_use" && typeof ev.name === "string") {
    out.tool = describeTool(ev.name, (ev.input as Record<string, unknown>) ?? {});
  }
  if (provider === "agy" && ev.type === "text" && typeof ev.text === "string" && ev.text.trim()) {
    out.result = ev.text.trim();
  }

  return out.sessionId || out.tool || out.result !== undefined ? out : undefined;
}

const running = new Map<string, ReturnType<typeof spawn>>();
export const isRunning = (slug: string) => running.has(slug);
export const runningNotes = () => [...running.keys()];
export const activeAgent = () => agentSetting();

const providerLabel = (p: AgentProvider) =>
  ({ claude: "Claude Code", codex: "Codex", agy: "Antigravity (agy)", custom: "Custom agent", external: "External agent" })[p];

// `prompt` replaces the usual note context, for requests the editor makes itself (suggestions).
// `onDone` runs when the agent stops, before its last message is written; given the plan's version
// when the note started, it may return what the note changed, which goes on that message.
export function ask(
  projects: string,
  slug: string,
  note: string,
  selection: Selection,
  playhead: number,
  emit: (m: ChatMessage | { role: "status"; text: string }) => void,
  onDone: (ok: boolean, from: number) => Omit<Run, "ms" | "from"> | void = () => {},
  prompt?: string,
  overrideProvider?: AgentProvider,
) {
  const cfg = agentSetting();
  const provider = overrideProvider ?? cfg.provider;
  if (running.has(slug)) throw new Error(`${providerLabel(provider)} is still working on the last note`);
  const project = join(projects, slug);
  const state = loadChat(project);
  const words = timeline(project).words;
  const style = styleContextFor(project);
  const request = prompt ?? promptFor(slug, note, selection, playhead, words, style);
  const system = systemPromptFor(style.brief);
  const now = () => new Date().toISOString();
  const add = (m: ChatMessage) => {
    state.messages.push(m);
    saveChat(project, state);
    emit(m);
  };
  add({ role: "user", text: note, at: now() });
  const started = Date.now();
  const from = latest(project);

  if (provider === "external") {
    const packet = buildContextPacket(projects, slug, { note, selection, playhead });
    add({
      role: "claude",
      provider,
      text: `External agent mode is active. Paste this into agy, claude, or codex (Studio reloads automatically when edit.json changes):\n\n${packet}`,
      at: now(),
      run: { ms: Date.now() - started, ...(from ? { from } : {}) },
    });
    emit({ role: "status", text: "idle" });
    return;
  }

  const prevSession = state.sessions?.[provider] ?? (provider === "claude" ? state.session : undefined);
  let cmd: AgentCommand;
  try {
    cmd = buildAgentCommand({
      provider,
      request,
      system,
      slug,
      session: prevSession,
      model: cfg.model,
      customCommand: cfg.command,
    });
  } catch (e) {
    add({ role: "claude", provider, text: (e as Error).message, at: now(), run: { ms: 0, ...(from ? { from } : {}) } });
    emit({ role: "status", text: "idle" });
    return;
  }

  const p = spawn(cmd.bin, cmd.args, { cwd: ROOT, env: process.env });
  let err = "";
  if (cmd.stdin !== undefined && p.stdin) {
    p.stdin.on("error", (e) => {
      err = (err + `stdin error: ${e.message}\n`).slice(-2000);
    });
    p.stdin.write(cmd.stdin);
    p.stdin.end();
  }
  running.set(slug, p);
  emit({ role: "status", text: "working" });

  let buffer = "";
  let plain = "";
  let result: string | undefined;
  const handleLine = (line: string) => {
    if (!line.trim()) return;
    const parsed = parseAgentLine(provider, line);
    if (!parsed) {
      plain = (plain + line + "\n").slice(-4000);
      return;
    }
    if (parsed.sessionId) {
      state.sessions = { ...(state.sessions ?? {}), [provider]: parsed.sessionId };
      if (provider === "claude") state.session = parsed.sessionId;
    }
    if (parsed.tool) add({ role: "tool", provider, text: parsed.tool, at: now() });
    if (parsed.result !== undefined) result = parsed.result;
  };
  p.stdout.on("data", (chunk: Buffer) => {
    const text = chunk.toString();
    buffer += text;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) handleLine(line);
  });
  p.stderr.on("data", (c: Buffer) => (err = (err + c.toString()).slice(-2000)));
  let finished = false;
  const finish = (ok: boolean, failureMessage?: string) => {
    if (finished) return;
    finished = true;
    // Flush any trailing stdout line written without a terminating newline.
    if (buffer.trim()) {
      handleLine(buffer);
      buffer = "";
    }
    running.delete(slug);
    let done: Omit<Run, "ms" | "from"> = {};
    try {
      done = onDone(ok, from) ?? {};
    } catch {
      // Never block returning the UI to idle if post-run hooks fail.
    }
    const run: Run = { ms: Date.now() - started, ...(from ? { from } : {}), ...done };
    const finalText = result || (ok && plain.trim() ? plain.trim() : undefined);
    const last: string[] = [...(finalText ? [finalText] : []), ...(!ok ? [failureMessage || `${providerLabel(provider)} failed.`] : [])];
    if (!last.length) last.push("Done.");
    try {
      last.forEach((text, k) => add({ role: "claude", provider, text, at: now(), ...(k === last.length - 1 ? { run } : {}) }));
    } catch {
      try {
        saveChat(project, state);
      } catch {}
    }
    emit({ role: "status", text: "idle" });
  };
  p.on("error", (e) => {
    finish(false, `${providerLabel(provider)} failed: ${e.message}`);
  });
  p.on("close", (code) => {
    const ok = code === 0;
    const msg = !state.messages.length
      ? `${providerLabel(provider)} failed: ${err.trim() || `exit ${code}`}`
      : `Stopped (${err.trim().split("\n").pop() || `exit ${code}`}).`;
    finish(ok, msg);
  });
}

// Notes the revert on every run that started on version `from`, so the panel says so.
export function markReverted(project: string, from: number, version: number) {
  const state = loadChat(project);
  let hit = false;
  for (const m of state.messages) if (m.run?.from === from && m.run.to) (m.run.reverted = version), (hit = true);
  if (hit) saveChat(project, state);
}

export function stop(slug: string) {
  running.get(slug)?.kill("SIGINT");
}

export function stopAll() {
  for (const p of running.values()) {
    try {
      p.kill("SIGINT");
    } catch {}
  }
  running.clear();
}

// A short line per tool call, so the panel shows what the agent is doing without the noise.
function describeTool(name: string, input: Record<string, unknown>): string {
  const file = String(input.file_path ?? input.path ?? "").replace(ROOT + "/", "");
  if (name === "Edit" || name === "Write" || name === "edit_file" || name === "write_file") return `Edited ${file}`;
  if (name === "Read" || name === "read_file") return /\.(jpe?g|png|webp)$/.test(file) ? `Looked at ${file}` : `Read ${file}`;
  if (name === "Bash" || name === "run_command") {
    const line = String(input.command ?? input.CommandLine ?? "").replace(/^npm run studio -- /, "").split("\n")[0];
    return `Ran ${line.length > 70 ? line.slice(0, 70) + "…" : line}`;
  }
  const short = (s: unknown) => (String(s ?? "").length > 50 ? String(s).slice(0, 50) + "…" : String(s ?? ""));
  if (name === "Grep") return `Searched for "${short(input.pattern)}"`;
  if (name === "Glob") return `Looked for ${short(input.pattern)}`;
  return name;
}
