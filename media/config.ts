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

export const Config = z
  .object({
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
