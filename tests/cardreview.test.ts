import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readCardReview, saveMark, setMark } from "../media/cardreview.ts";

const now = new Date("2026-11-27T12:00:00Z");

describe("the library review", () => {
  it("merges a verdict and a note, clears each, and drops an empty mark", () => {
    let r = setMark({ owain: {}, claude: {} }, "blueprint.t2.code", { verdict: "improve" }, now);
    expect(r.owain["blueprint.t2.code"]).toEqual({ verdict: "improve", at: now.toISOString() });
    r = setMark(r, "blueprint.t2.code", { note: "  type too small  " }, now);
    expect(r.owain["blueprint.t2.code"]).toMatchObject({ verdict: "improve", note: "type too small" });
    r = setMark(r, "blueprint.t2.code", { verdict: null }, now);
    expect(r.owain["blueprint.t2.code"]).toEqual({ note: "type too small", at: now.toISOString() });
    r = setMark(r, "blueprint.t2.code", { note: "" }, now);
    expect(r.owain["blueprint.t2.code"]).toBeUndefined();
  });

  it("saves Owain's marks and leaves Claude's take alone", () => {
    const file = join(mkdtempSync(join(tmpdir(), "review-")), "library-review.json");
    writeFileSync(file, JSON.stringify({ owain: {}, claude: { "custom:delta": { verdict: "keep", note: "promote it" } } }));
    saveMark("custom:delta", { verdict: "keep" }, file);
    const saved = JSON.parse(readFileSync(file, "utf8"));
    expect(saved.owain["custom:delta"].verdict).toBe("keep");
    expect(saved.claude["custom:delta"]).toEqual({ verdict: "keep", note: "promote it" });
    expect(readCardReview(file)).toEqual(saved);
  });

  it("refuses an unknown key, verdict or an overlong note", () => {
    const file = join(mkdtempSync(join(tmpdir(), "review-")), "library-review.json");
    expect(() => saveMark("../etc", { verdict: "keep" }, file)).toThrow(/not a card/);
    expect(() => saveMark("blueprint.t2.code", { verdict: "love" }, file)).toThrow(/verdict/);
    expect(() => saveMark("blueprint.t2.code", { note: "x".repeat(501) }, file)).toThrow(/500/);
  });
});
