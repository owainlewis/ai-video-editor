// `studio doctor`: checks this Mac has what Studio needs, and says how to fix what is missing.
// Required tools stop Studio working; optional ones only switch a feature off (or to a fallback).
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { arch, platform } from "node:os";
import { join } from "node:path";
import { agentSetting, CONFIG_FILE, configProblem, defaultStylePack, transcribeSetting } from "./config.ts";
import { listStylePacks } from "./packs.ts";
import { envValue, ROOT } from "./tools.ts";

export type Check = { name: string; ok: boolean; required: boolean; detail: string; fix?: string };

const version = (bin: string, argv = ["--version"]) => {
  const r = spawnSync(bin, argv, { encoding: "utf8" });
  return r.status === 0 ? (r.stdout || r.stderr).trim().split("\n")[0] : undefined;
};

// Files in a library folder, ignoring README.md and dotfiles, searched one level down.
export function libraryFiles(dir: string, exts: string[]): number {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name.startsWith("_")) continue;
    if (e.isDirectory()) n += libraryFiles(join(dir, e.name), exts);
    else if (exts.some((x) => e.name.toLowerCase().endsWith(x))) n++;
  }
  return n;
}

export function nodeOk(v: string): boolean {
  const major = parseInt(v.replace(/^v/, ""));
  return major >= 22;
}

export function runChecks(root = ROOT): Check[] {
  const checks: Check[] = [];
  const mac = platform() === "darwin" && arch() === "arm64";
  const tr = transcribeSetting(root);
  const trActive = tr.provider === "auto" ? (mac ? "mlx" : "faster-whisper") : tr.provider;
  const trOk = trActive === "mlx" ? mac : trActive === "whisper-cpp" ? !!version("whisper-cli", ["--help"]) : true;
  checks.push({
    name: `Transcription (${trActive})`,
    ok: trOk,
    required: true,
    detail: trActive === "mlx" ? (mac ? "mlx-whisper on Apple Silicon" : `${platform()} ${arch()} cannot run mlx-whisper`) : `${trActive} on ${platform()} ${arch()}`,
    fix: trActive === "mlx" ? 'Set transcribe.provider: faster-whisper in studio.yaml on non-Apple-Silicon machines' : "Install whisper-cli or set transcribe.provider: faster-whisper",
  });

  checks.push({ name: "Node.js 22+", ok: nodeOk(process.version), required: true, detail: process.version, fix: "brew install node (or use nvm: nvm install 22)" });

  const ff = version("ffmpeg", ["-version"])?.match(/ffmpeg version (\S+)/)?.[1];
  checks.push({ name: "ffmpeg", ok: !!ff && !!version("ffprobe", ["-version"]), required: true, detail: ff ?? "not found", fix: "brew install ffmpeg" });

  const uv = version("uv")?.split(" (")[0];
  checks.push({ name: "uv (Python runner)", ok: !!uv, required: true, detail: uv ?? "not found", fix: "brew install uv" });

  const agent = agentSetting(root);
  const detectedAgents = (["claude", "codex", "agy"] as const).filter((b) => !!version(b));
  if (agent.provider === "external") {
    checks.push({
      name: "Editing agent",
      ok: true,
      required: false,
      detail: `external mode (detected CLIs: ${detectedAgents.join(", ") || "none"})`,
    });
  } else if (agent.provider === "custom") {
    checks.push({
      name: "Editing agent (custom)",
      ok: !!agent.command,
      required: true,
      detail: agent.command ? agent.command : "agent.command not set",
      fix: "Set agent.command in studio.yaml, or switch agent.provider to claude, codex, agy, or external",
    });
  } else {
    const v = version(agent.provider)?.split(" (")[0];
    checks.push({
      name: `Editing agent (${agent.provider})`,
      ok: !!v,
      required: true,
      detail: v ? `${v} (also found: ${detectedAgents.filter((x) => x !== agent.provider).join(", ") || "none"})` : "not found",
      fix:
        agent.provider === "claude"
          ? "npm install -g @anthropic-ai/claude-code (or set agent.provider to codex, agy, or external in studio.yaml)"
          : agent.provider === "codex"
            ? "npm install -g @openai/codex (or set agent.provider to claude, agy, or external in studio.yaml)"
            : "Install the agy CLI (or set agent.provider to claude, codex, or external in studio.yaml)",
    });
  }

  const packs = listStylePacks(root);
  const activeStyle = defaultStylePack(root);
  const hasActiveStyle = packs.some((p) => p.id === activeStyle);
  checks.push({
    name: "Style packs",
    ok: hasActiveStyle || activeStyle === "ivory-clean",
    required: true,
    detail: `${packs.length} installed (${packs.map((p) => p.id).join(", ") || "default"}); active: ${activeStyle}`,
    fix: `Run npm run studio -- style list and set style: <id> in studio.yaml`,
  });

  const problem = configProblem(root);
  const hasConfig = existsSync(join(root, CONFIG_FILE));
  checks.push({
    name: "Settings",
    ok: !problem,
    required: true,
    detail: problem ?? (hasConfig ? CONFIG_FILE : `no ${CONFIG_FILE}, so the defaults`),
    fix: problem ? `fix ${CONFIG_FILE}; studio.example.yaml shows every setting` : undefined,
  });

  const deps = existsSync(join(root, "node_modules", "remotion"));
  checks.push({ name: "npm packages", ok: deps, required: true, detail: deps ? "installed" : "missing", fix: "npm install" });

  const logos = libraryFiles(join(root, "library", "logos"), [".svg", ".png"]);
  checks.push({ name: "Logos", ok: logos > 0, required: false, detail: `${logos} in library/logos`, fix: "they ship with the repo; run git pull" });

  const music = libraryFiles(join(root, "library", "music"), [".mp3", ".wav", ".m4a", ".aiff"]);
  checks.push({
    name: "Music",
    ok: music > 0,
    required: false,
    detail: music ? `${music} tracks in library/music` : "none, so reels have no music",
    fix: "add your own licensed tracks to library/music/reels/ (see library/music/README.md)",
  });

  const sounds = libraryFiles(join(root, "library", "sounds"), [".mp3", ".wav", ".m4a", ".aiff"]);
  checks.push({
    name: "Sound effects",
    ok: sounds > 0,
    required: false,
    detail: sounds ? `${sounds} in library/sounds` : "none, so reels have no sound effects",
    fix: "add your own to library/sounds/<kind>/ (whoosh, pop, key, ...)",
  });

  const chrome = existsSync("/Applications/Google Chrome.app");
  checks.push({ name: "Google Chrome", ok: chrome, required: false, detail: chrome ? "installed" : "not found", fix: "only needed for signin (pages behind a login)" });

  const auphonic = !!envValue("AUPHONIC_API_KEY");
  checks.push({
    name: "Auphonic key",
    ok: auphonic,
    required: false,
    detail: auphonic ? "set" : "not set",
    fix: "only needed for auphonic <slug>: copy .env.example to .env and add your key",
  });
  return checks;
}

export function report(checks: Check[]): { text: string; ok: boolean } {
  const lines = checks.map((c) => {
    const mark = c.ok ? "ok  " : c.required ? "FAIL" : "--  ";
    const fix = !c.ok && c.fix ? `\n        ${c.fix}` : "";
    return `  ${mark}  ${c.name}: ${c.detail}${fix}`;
  });
  const ok = checks.every((c) => c.ok || !c.required);
  lines.push("", ok ? "  Ready. Try it with: npm run studio -- demo" : "  Fix the FAIL lines above, then run this again.");
  return { text: lines.join("\n"), ok };
}
