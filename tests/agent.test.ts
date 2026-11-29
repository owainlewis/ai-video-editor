import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { agentSetting, loadConfig, transcribeSetting } from "../media/config.ts";
import { buildAgentCommand, parseAgentLine } from "../server/agent.ts";

const dirs: string[] = [];
const makeRoot = (yaml: string) => {
  const d = mkdtempSync(join(tmpdir(), "studio-agent-"));
  dirs.push(d);
  writeFileSync(join(d, "studio.yaml"), yaml);
  return d;
};

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  delete process.env.STUDIO_AGENT;
  delete process.env.STUDIO_AGENT_MODEL;
  delete process.env.STUDIO_TRANSCRIBE;
});

describe("multi-agent command building", () => {
  it("builds claude, codex, agy, and custom commands cleanly", () => {
    const claude = buildAgentCommand({ provider: "claude", request: "add chart", system: "SYS", slug: "demo", session: "s1", model: "sonnet" });
    expect(claude.bin).toBe("claude");
    expect(claude.args).toContain("--resume");
    expect(claude.args).toContain("s1");
    expect(claude.args).toContain("--model");
    expect(claude.args).toContain("sonnet");

    const agy = buildAgentCommand({ provider: "agy", request: "add chart", system: "SYS", slug: "demo", model: "gemini-pro" });
    expect(agy.bin).toBe("agy");
    expect(agy.args).toContain("--output-format");
    expect(agy.args).toContain("stream-json");
    expect(agy.args).toContain("--mode");
    expect(agy.args).toContain("accept-edits");

    const agyResume = buildAgentCommand({ provider: "agy", request: "smaller", system: "SYS", slug: "demo", session: "conv-1" });
    expect(agyResume.args).toContain("-r");
    expect(agyResume.args).toContain("conv-1");

    const codex = buildAgentCommand({ provider: "codex", request: "add chart", system: "SYS", slug: "demo" });
    expect(codex.bin).toBe("codex");
    expect(codex.args.slice(0, 2)).toEqual(["exec", "--json"]);

    const codexResume = buildAgentCommand({ provider: "codex", request: "smaller", system: "SYS", slug: "demo", session: "t1" });
    expect(codexResume.args.slice(0, 3)).toEqual(["exec", "resume", "t1"]);

    const custom = buildAgentCommand({
      provider: "custom",
      request: "Caption $(printf INJECTED) & `rm -rf /`",
      system: "SYS",
      slug: "demo",
      customCommand: 'my-cli --slug {slug} --p "{prompt}"',
    });
    expect(custom.bin).toBe("my-cli");
    expect(custom.args[0]).toBe("--slug");
    expect(custom.args[1]).toBe("demo");
    expect(custom.args[2]).toBe("--p");
    expect(custom.args[3]).toContain("$(printf INJECTED)");
    expect(custom.stdin).toBeUndefined();

    const customStdin = buildAgentCommand({
      provider: "custom",
      request: "hello",
      system: "SYS",
      slug: "demo",
      customCommand: "my-cli --slug {slug}",
    });
    expect(customStdin.bin).toBe("my-cli");
    expect(customStdin.args).toEqual(["--slug", "demo"]);
    expect(customStdin.stdin).toContain("hello");
  });

  it("parses stream events from claude, codex, and agy", () => {
    const claudeEv = parseAgentLine("claude", JSON.stringify({ type: "result", session_id: "s1", result: "Updated edit.json." }));
    expect(claudeEv).toEqual({ sessionId: "s1", result: "Updated edit.json.", isError: false });

    const codexMsg = parseAgentLine("codex", JSON.stringify({ type: "item.completed", thread_id: "th-9", item: { type: "agent_message", text: "Switched to terminal-dark." } }));
    expect(codexMsg).toEqual({ sessionId: "th-9", result: "Switched to terminal-dark." });

    const codexTool = parseAgentLine("codex", JSON.stringify({ type: "item.completed", item: { type: "command_execution", command: "npm run studio -- check demo" } }));
    expect(codexTool?.tool).toContain("check demo");

    const agyTool = parseAgentLine("agy", JSON.stringify({ type: "tool_use", conversation_id: "c-2", name: "edit_file", input: { path: "projects/demo/edit.json" } }));
    expect(agyTool).toEqual({ sessionId: "c-2", tool: "Edited projects/demo/edit.json" });
  });
});

describe("studio.yaml style, agent, and transcribe settings", () => {
  it("loads style, agent, and transcribe fields and honors env overrides", () => {
    const root = makeRoot("style: terminal-dark\nagent:\n  provider: agy\n  model: pro\ntranscribe:\n  provider: faster-whisper\n  vocab: 'Remotion, Studio'\n");
    const cfg = loadConfig(root);
    expect(cfg.style).toBe("terminal-dark");
    expect(agentSetting(root)).toEqual({ provider: "agy", model: "pro", command: undefined });
    expect(transcribeSetting(root)).toEqual({ provider: "faster-whisper", model: undefined, vocab: "Remotion, Studio" });

    process.env.STUDIO_AGENT = "codex";
    expect(agentSetting(root).provider).toBe("codex");
  });
});
