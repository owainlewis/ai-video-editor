import { describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, basename } from "node:path";
import { tmpdir } from "node:os";
import type { IncomingMessage } from "node:http";
import { narrationText, alignTake, phrases, ReelInput, scriptBeats, spokenScript, reelCaption } from "../engine/reel.ts";
import { captionCues, pictures, screenTiming, fitCapture, splitScripts, transitions } from "../engine/reel-art.ts";
import { capturePath, reelAssets, reelMusic } from "../media/reel.ts";
import { reelRequest } from "../server/reels.ts";

describe("script reels", () => {
  it("prepares one recording without launching a faceless job", async () => {
    const dir = mkdtempSync(join(tmpdir(), "recording-"));
    try {
      const prepare = (script: string) =>
        reelRequest(dir, ["reels"], { method: "POST" } as IncomingMessage, new URL("http://localhost/?input=camera"), async () => ({ script }));
      await expect(prepare("First.\n---\nSecond.")).rejects.toMatchObject({ code: 400 });
      expect(readdirSync(dir)).toEqual([]);
      for (const script of ["", "A script for my recording."]) {
        const { slug } = await prepare(script) as { slug: string };
        const draft = await reelRequest(dir, ["reels", slug], { method: "GET" } as IncomingMessage, new URL("http://localhost"), async () => ({}));
        expect(draft).toMatchObject({ recordingFirst: true, script, status: { done: true, stage: "Awaiting A-roll" } });
        expect(readdirSync(join(dir, slug)).sort()).toEqual(["reel.json", "status.json"]);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("cleans the transcript and makes a CTA-first caption without splitting sentences at picture changes", () => {
    expect(spokenScript(["[Music]", "- Hello", " world", "."].map((text) => ({ text })))).toBe("Hello world.");
    expect(() => spokenScript([{ text: "[Music]" }])).toThrow("clear English");
    const line = "There's a new feature inside Claude Code that lets you improve the quality of your code reviews.";
    const beats = scriptBeats("[show: demo.mp4] " + line + "\nComment AGENT for details.");
    expect(beats.length).toBeGreaterThan(2);
    expect(reelCaption(beats)).toBe("Comment AGENT for details.\n\n---\n\n" + line + "\n");
    expect(reelCaption(scriptBeats(line))).toBe(line + "\n");
  });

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
  it("plans a fixed split with content drawn from the spoken line", () => {
    const scene = (text: string) => pictures(scriptBeats(text)[0], captionCues(text, [], 4), 0);
    expect(scene("42% of the tests passed.")).toMatchObject({ graphic: "stat", support: "population" });
    expect(scene("Open GitHub studio/video.")).toMatchObject({ graphic: "repo", detail: "studio/video" });
    expect(scene("Click Send in the toolbar.")).toMatchObject({ graphic: "action", detail: "Send" });
    expect(scene("Chrome works with Claude Code.").subjects.map((x) => x.name)).toEqual(["Chrome", "Claude Code"]);
    expect(scene("Run `npm test`.")).toMatchObject({ graphic: "terminal", detail: "npm test" });
    expect(scene("It supports constructor, test, and code.").subjects[0].mark).toBe("");
    expect(scene("Comment AGENT for details.").graphic).toBe("cta");
  });
  it("only applies burn and glitch on separated chapter and technology cuts", () => {
    expect(
      transitions(
        ["chapter", "repo", "terminal", "chapter", "brand", "chapter"].map((graphic, i) => ({ at: i * 2, graphic })),
      ),
    ).toEqual(["cut", "cut", "glitch", "cut", "cut", "burn"]);
  });
  it("keeps the band readable and breaks a long command on word boundaries", () => {
    const words = "Click the button in the toolbar".split(" ").map((text, i) => ({ text, start: i * 0.07 }));
    const cues = captionCues("Click the button in the toolbar", words, 3);
    expect(cues.map((c) => c.text)).toEqual(["Click the button", "in the toolbar"]);
    expect(cues[0].at).toBe(0);
    expect(cues[1].at).toBeGreaterThanOrEqual(0.38);
    expect(
      phrases("Try `/inspect-in-devtools` now.")
        .map((c) => c.text)
        .join(" "),
    ).toContain("/inspect in devtools");
  });
  it("reads web domains aloud while retaining the original cue for the screen", () => {
    const [beat] = scriptBeats("[show: page.png] Go to example.com");
    expect(narrationText(beat.text)).toBe("Go to example dot com");
    expect(beat.text).toBe("Go to example.com");
    expect(narrationText("Open REVIEW.md at 1.25x")).toBe("Open review dot em dee at 1.25x");
  });
  it("never enlarges a capture or narrates its source", () => {
    const [a, b] = scriptBeats("[show: captures/form.mp4] See this. Next line.");
    expect(a).toMatchObject({ text: "See this.", capture: "captures/form.mp4" });
    expect(b.capture).toBeUndefined();
    expect(screenTiming(2, 5, undefined, true)).toEqual({ visible: 5, ratio: 0.4 });
    expect(screenTiming(3, 5, 2, true)).toEqual({ visible: 5, ratio: 0.6 });
    expect(screenTiming(6, 5, 2, true)).toEqual({ visible: 5, ratio: 1.2 });
    expect(screenTiming(2, 5, 3)).toEqual({ visible: 3, ratio: 2 / 3 });
    expect(screenTiming(5, 3)).toEqual({ visible: 3, ratio: 1 });
    expect(fitCapture(418, 240)).toEqual([418, 240]);
    expect(fitCapture(2160, 1728)).toEqual([1080, 864]);
    expect(fitCapture(1920, 1080)).toEqual([1080, 606]);
    expect(() => scriptBeats("[show: sample.mp4]")).toThrow();
  });
  it("gives a sharp vertical demo the full canvas without enlarging or losing the edges", () => {
    expect(fitCapture(2160, 3840, true)).toEqual([1080, 1920]);
    expect(fitCapture(962, 1710, true)).toEqual([962, 1710]);
    expect(fitCapture(1080, 1920)).toEqual([486, 864]);
    for (const [w, h] of [[1920, 1080], [720, 1280], [900, 2500], [1200, 1500]])
      expect(fitCapture(w, h, true)).toEqual(fitCapture(w, h));
  });
  it("validates an entire batch before creating any projects", async () => {
    const dir = mkdtempSync(join(tmpdir(), "reels-"));
    try {
      const request = (script: string) =>
        reelRequest(dir, ["reels"], { method: "POST" } as IncomingMessage, new URL("http://localhost"), async () => ({
          script,
        }));
      expect(splitScripts("First.\n\n---\r\nSecond.")).toEqual(["First.", "Second."]);
      await expect(request(Array(11).fill("Test.").join("\n---\n"))).rejects.toMatchObject({ code: 400 });
      await expect(request("Valid.\n---\n" + "X".repeat(6010))).rejects.toMatchObject({ code: 400 });
      expect(readdirSync(dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("prefers top level media and ignores hidden and non-media files", () => {
    const dir = mkdtempSync(join(tmpdir(), "reel-assets-"));
    try {
      mkdirSync(join(dir, "alt"));
      for (const f of ["top.wav", "alt/second.mp3", ".hidden.wav", "clip.mov", "notes.md"])
        writeFileSync(join(dir, f), "");
      expect(reelAssets(dir).map((f) => basename(f))).toEqual(["top.wav", "second.mp3"]);
      mkdirSync(join(dir, "captures"));
      writeFileSync(join(dir, "captures", "site.png"), "");
      expect(capturePath(dir, "site.png")).toBe(join(dir, "captures/site.png"));
      expect(() => capturePath(dir, "clip.mov")).toThrow();
      expect(() => capturePath(dir, "../clip.mov")).toThrow();
      expect(reelMusic(dir)).toBe(join(dir, "top.wav"));
      const jazz = join(dir, "alt/ES_You Took My Breath Away - Magnus Ludvigsson.mp3");
      writeFileSync(jazz, "");
      expect(reelMusic(dir)).toBe(jazz);
      const bed = join(dir, "ES_Salt Lamp - Jobii.mp3");
      writeFileSync(bed, "");
      expect(reelMusic(dir)).toBe(bed);
      expect(reelMusic(dir, "top.wav")).toBe(join(dir, "top.wav"));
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
