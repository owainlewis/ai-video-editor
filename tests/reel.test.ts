import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, basename } from "node:path";
import { tmpdir } from "node:os";
import type { IncomingMessage } from "node:http";
import { alignTake, cameraBeats, phrases, ReelInput, scriptBeats } from "../engine/reel.ts";
import { reelAssets, reelMusic } from "../media/reel.ts";
import { reelRequest } from "../server/reels.ts";

describe("script reels", () => {
  it("defaults to a faster local voice and rejects empty and oversized input", () => {
    expect(ReelInput.parse({ script: "  Hello " })).toEqual({ script: "Hello", speed: 1.12 });
    for (const script of ["", " … ", "a".repeat(6001)]) expect(ReelInput.safeParse({ script }).success).toBe(false);
    expect(() => scriptBeats("Hello.\n".repeat(101))).toThrow("100");
    expect(() => scriptBeats("a".repeat(100))).toThrow("speakable");
    expect(() => ReelInput.parse({ script: "Hi", speed: 2 })).toThrow();
  });
  it("shows the group before its result, keeping the narration intact", () => {
    const text = "We showed a risky command to 1,053 people using a tool.";
    const [hook, answer] = scriptBeats(text + "\n910 of them approved it.");
    expect(hook).toMatchObject({ kind: "title", focus: "1,053 people", text });
    expect(hook.lines.join(" ")).toBe("A RISKY COMMAND");
    expect(phrases(text).some((p) => p.text.startsWith("1,053"))).toBe(true);
    expect(answer.population).toEqual([910, 1053]);
    expect(scriptBeats("200 of them agreed.")[0].population).toBeUndefined();
  });
  it("never rounds a fraction into a different integer chart", () => {
    const [a, b, c] = scriptBeats("Costs fell by 12.5%.\n89 percent of attempts worked.\nIt rose by 120%.");
    expect(a.focus).toBe("12.5%");
    expect(a.population).toBeUndefined();
    expect(b.population).toEqual([89, 100]);
    expect(c.population).toBeUndefined();
  });
  it("separates editorial emphasis from spoken text", () => {
    const [a, b, c] = scriptBeats("Try a **smaller model**.\nA smaller model is cheap.\nTwo. Run the test.");
    expect(a.text).toBe("Try a smaller model.");
    expect(a.lines.join(" ")).toBe("SMALLER MODEL");
    expect(b.kind).toBe("caption");
    expect(c).toMatchObject({ kind: "chapter", focus: "02", text: "Two. Run the test." });
  });
  it("selects a graphic only when the text supplies its contents", () => {
    const beats = scriptBeats("Try `npm test`.\nInput → Output.\nDoes it work?\nComment “GUIDE” for the notes.");
    expect(beats.map((b) => b.kind)).toEqual(["terminal", "flow", "quote", "cta"]);
    expect(beats[0].focus).toBe("npm test");
    expect(beats.at(-1)?.focus).toBe("GUIDE");
  });
  it("uses the named items, file, command and measured count without inventing examples", () => {
    const [tools, file, command, count] = scriptBeats(
      "It works with Git, VS Code, and Cursor.\nOpen RULES.md to see the list.\nUse a slash command called check changes.\nIt passed 1,500 stars.",
    );
    expect(tools.lines).toEqual(["Git", "VS Code", "Cursor"]);
    expect(file.focus).toBe("RULES.md");
    expect(command.focus).toBe("/check-changes");
    expect(count).toMatchObject({ kind: "stat", focus: "1,500", lines: ["stars"] });
  });
  it("treats an unquoted uppercase keyword as a response cue", () => {
    expect(scriptBeats("Comment AGENT and I'll send you the link.")[0]).toMatchObject({ kind: "cta", focus: "AGENT" });
    expect(scriptBeats("Comment on the post.")[0].kind).not.toBe("cta");
  });
  it("follows a slower take across fillers and rejects unrelated speech", () => {
    const beats = scriptBeats("Open the project.\nRun the tests.");
    const words = ["Open", "the", "project", "now", "run", "the", "tests"].map((text, start) => ({ text, start }));
    expect(alignTake(beats, words, 8)).toEqual([0, 4]);
    expect(() => alignTake(beats, [{ text: "different words", start: 0 }], 8)).toThrow("differs");
    expect(() =>
      alignTake(
        beats,
        words.map((w) => ({ ...w, start: 0 })),
        8,
      ),
    ).toThrow("separate");
  });
  it("rejects skipped claims even when most of the script matches", () => {
    const beats = scriptBeats("We interviewed all our customers.\nOnly 5% agreed.\nNext we asked all our colleagues.");
    const heard = "We interviewed all our customers next we asked all our colleagues"
      .split(" ")
      .map((text, start) => ({ text, start }));
    expect(() => alignTake(beats, heard, 14)).toThrow("Only 5%");
  });
  it("keeps the presenter visible on a graphics-only script", () => {
    expect(cameraBeats(scriptBeats("42% are open.\n58% are closed."), true)).toEqual([true, false]);
  });
  it("prefers top level media and ignores hidden and non-media files", () => {
    const dir = mkdtempSync(join(tmpdir(), "reel-assets-"));
    try {
      mkdirSync(join(dir, "alt"));
      for (const f of ["top.wav", "alt/second.mp3", ".hidden.wav", "clip.mov", "notes.md"]) writeFileSync(join(dir, f), "");
      expect(reelAssets(dir).map((f) => basename(f))).toEqual(["top.wav", "second.mp3"]);
      expect(reelMusic(dir)).toBe(join(dir, "top.wav"));
      expect(reelMusic(dir, "alt/second.mp3")).toBe(join(dir, "alt/second.mp3"));
      expect(() => reelMusic(dir, "../top.wav")).toThrow("existing file");
      expect(reelAssets(dir, true).map((f) => basename(f))).toEqual(["clip.mov"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("refuses a camera job while the draft is rendering or for unsupported uploads", async () => {
    const dir = mkdtempSync(join(tmpdir(), "reel-upload-"));
    const request = () =>
      reelRequest(
        dir,
        ["reels", "demo", "camera"],
        { method: "POST" } as IncomingMessage,
        new URL("http://localhost/?name=read.txt"),
        async () => ({}),
      );
    try {
      mkdirSync(join(dir, "demo"));
      writeFileSync(join(dir, "demo/reel.json"), '{"faceless":"v1.mp4"}');
      writeFileSync(join(dir, "demo/status.json"), '{"done":false}');
      await expect(request()).rejects.toMatchObject({ code: 409 });
      writeFileSync(join(dir, "demo/status.json"), '{"done":true}');
      await expect(request()).rejects.toMatchObject({ code: 400 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
