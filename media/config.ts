// Your settings: studio.yaml at the repo root (git-ignored; studio.example.yaml shows every one).
// Each is optional. An environment variable wins over the file, so tests and the Mac app can point
// a setting elsewhere; a value left in .env from before still works when the file has none.
// Secrets (AUPHONIC_API_KEY) stay in .env, never here.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { envValue, expandHome, ROOT } from "./tools.ts";

export const CONFIG_FILE = "studio.yaml";

export const AgentProvider = z.enum(["claude", "codex", "agy", "custom", "external"]);
export type AgentProvider = z.infer<typeof AgentProvider>;

export const TranscribeProvider = z.enum(["auto", "mlx", "faster-whisper", "whisper-cpp", "openai"]);
export type TranscribeProvider = z.infer<typeof TranscribeProvider>;

export const Config = z
  .object({
    // Default Edit Style Pack id in styles/<id>/pack.yaml. Default: ivory-clean.
    style: z.string().min(1).optional(),
    // Which coding agent runs edits from the chat panel and CLI.
    agent: z
      .object({
        provider: AgentProvider.default("claude"),
        model: z.string().min(1).optional(),
        // For provider: "custom": shell template with {prompt} and optional {slug}.
        command: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
    // Speech-to-text backend and optional domain vocabulary hint.
    transcribe: z
      .object({
        provider: TranscribeProvider.default("auto"),
        model: z.string().min(1).optional(),
        vocab: z.string().optional(),
      })
      .strict()
      .optional(),
    // The music a new reel starts with. `track`: a file under library/music; `start`: seconds into it
    // to begin; `under`: LU under the voice. With no track, the mix picks from the mood's folder.
    music: z
      .object({
        track: z.string().min(1).optional(),
        mood: z.enum(["focus", "uplift", "dark"]).default("focus"),
        start: z.number().min(0).optional(),
        under: z.number().min(0).default(11),
      })
      .strict()
      .optional(),
    // Your b-roll library, shared by every project. Default: library/broll.
    broll: z.string().min(1).optional(),
    // Where `approve` copies finished reels. Default: ~/Reels/Approved.
    approved: z.string().min(1).optional(),
    // The blank portrait card a reel's cover is drawn on: a name in library/covers (no extension).
    cover: z.string().min(1).optional(),
    // Export settings: reelScale 1 = 1080x1920 (Instagram native), 2 = 2160x3840 (4K).
    export: z
      .object({
        reelScale: z.union([z.literal(1), z.literal(2)]).default(1),
      })
      .strict()
      .optional(),
  })
  .strict();
export type Config = z.infer<typeof Config>;

// Read and check studio.yaml. No file is an empty config; a bad one throws, naming the setting.
export function loadConfig(root = ROOT): Config {
  const file = join(root, CONFIG_FILE);
  if (!existsSync(file)) return {};
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, "utf8")) ?? {};
  } catch (e) {
    throw new Error(`${CONFIG_FILE} is not valid YAML: ${(e as Error).message.split("\n")[0]}`);
  }
  const r = Config.safeParse(raw);
  if (!r.success) {
    const what = r.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`).join("; ");
    throw new Error(`${CONFIG_FILE} has a problem: ${what}. See studio.example.yaml.`);
  }
  return r.data;
}

// The config, or {} with the problem logged once: a typo in studio.yaml must not stop the editor
// starting. `check` and `doctor` report the problem itself (configProblem).
let warned = false;
export function safeConfig(root = ROOT): Config {
  try {
    return loadConfig(root);
  } catch (e) {
    if (!warned) (warned = true), console.warn(`  ${(e as Error).message} Using the defaults.`);
    return {};
  }
}

// What is wrong with studio.yaml, or undefined when it is fine or missing.
export function configProblem(root = ROOT): string | undefined {
  try {
    loadConfig(root);
    return undefined;
  } catch (e) {
    return (e as Error).message;
  }
}

// A folder setting as a full path: the environment, then studio.yaml, then .env, then the default.
export function folderSetting(env: string, key: "broll" | "approved", fallback: string, root = ROOT): string {
  const value = process.env[env] || safeConfig(root)[key] || envValue(env) || fallback;
  return expandHome(value);
}

// The blank card a reel's cover is drawn on: the plan's own, else `cover` in studio.yaml.
export const coverCard = (image: string | undefined, root = ROOT) => image ?? safeConfig(root).cover;

// Default style pack id: STUDIO_STYLE env var, then studio.yaml `style`, then "ivory-clean".
export const defaultStylePack = (root = ROOT): string => process.env.STUDIO_STYLE || safeConfig(root).style || "ivory-clean";

// Configured agent runner: STUDIO_AGENT env var overrides studio.yaml's agent.provider.
export function agentSetting(root = ROOT): { provider: AgentProvider; model?: string; command?: string } {
  const cfg = safeConfig(root).agent;
  const envProv = process.env.STUDIO_AGENT;
  const parsed = envProv ? AgentProvider.safeParse(envProv) : undefined;
  return {
    provider: parsed?.success ? parsed.data : (cfg?.provider ?? "claude"),
    model: process.env.STUDIO_AGENT_MODEL || cfg?.model,
    command: cfg?.command,
  };
}

// Default reel export scale: 1 = 1080x1920 (Instagram native), 2 = 2160x3840 (4K).
export const reelExportScale = (root = ROOT): 1 | 2 => (safeConfig(root).export?.reelScale === 2 ? 2 : 1);
export function transcribeSetting(root = ROOT): { provider: TranscribeProvider; model?: string; vocab?: string } {
  const cfg = safeConfig(root).transcribe;
  const envProv = process.env.STUDIO_TRANSCRIBE;
  const parsed = envProv ? TranscribeProvider.safeParse(envProv) : undefined;
  return {
    provider: parsed?.success ? parsed.data : (cfg?.provider ?? "auto"),
    model: cfg?.model,
    vocab: cfg?.vocab,
  };
}
