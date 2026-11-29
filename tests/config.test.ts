import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { configProblem, coverCard, folderSetting, loadConfig, safeConfig } from "../media/config.ts";

const dirs: string[] = [];
const root = (yaml?: string) => {
  const dir = mkdtempSync(join(tmpdir(), "studio-config-"));
  dirs.push(dir);
  if (yaml !== undefined) writeFileSync(join(dir, "studio.yaml"), yaml);
  return dir;
};
const saved = process.env.STUDIO_TEST_FOLDER;
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  if (saved === undefined) delete process.env.STUDIO_TEST_FOLDER;
  else process.env.STUDIO_TEST_FOLDER = saved;
});

describe("studio.yaml", () => {
  it("is empty when there is no file", () => {
    expect(loadConfig(root())).toEqual({});
    expect(configProblem(root())).toBeUndefined();
  });

  it("reads every setting, with the music's defaults filled in", () => {
    const dir = root("music:\n  track: reels/b2b.mp3\n  start: 60\nbroll: ~/b-roll\napproved: ~/Approved\ncover: me\n");
    expect(loadConfig(dir)).toEqual({ music: { track: "reels/b2b.mp3", mood: "focus", start: 60, under: 11 }, broll: "~/b-roll", approved: "~/Approved", cover: "me" });
  });

  it("names the setting that is wrong, and a typo in a key", () => {
    expect(configProblem(root("music:\n  under: loud\n"))).toMatch(/music\.under/);
    expect(configProblem(root("brol: ~/b-roll\n"))).toMatch(/brol/);
    expect(configProblem(root("music: [unclosed\n"))).toMatch(/not valid YAML/);
  });

  it("falls back to the defaults on a bad file instead of throwing", () => {
    expect(safeConfig(root("cover: 3\n"))).toEqual({});
  });

  it("finds a folder in the environment first, then the file, then the default", () => {
    const dir = root("broll: ~/from-file\n");
    delete process.env.STUDIO_TEST_FOLDER;
    expect(folderSetting("STUDIO_TEST_FOLDER", "broll", "fallback", dir)).toBe(join(homedir(), "from-file"));
    process.env.STUDIO_TEST_FOLDER = "~/from-env";
    expect(folderSetting("STUDIO_TEST_FOLDER", "broll", "fallback", dir)).toBe(join(homedir(), "from-env"));
    delete process.env.STUDIO_TEST_FOLDER;
    expect(folderSetting("STUDIO_TEST_FOLDER", "approved", "~/default", dir)).toBe(join(homedir(), "default"));
  });

  it("takes the plan's cover card over the setting", () => {
    const dir = root("cover: me\n");
    expect(coverCard(undefined, dir)).toBe("me");
    expect(coverCard("other", dir)).toBe("other");
    expect(coverCard(undefined, root())).toBeUndefined();
  });
});
