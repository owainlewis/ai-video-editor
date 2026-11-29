import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { libraryFiles, nodeOk, report, type Check } from "../media/doctor.ts";

describe("doctor", () => {
  it("needs Node 22 or later", () => {
    expect(nodeOk("v22.1.0")).toBe(true);
    expect(nodeOk("v24.0.0")).toBe(true);
    expect(nodeOk("v20.11.1")).toBe(false);
  });
  it("counts library files one folder down, skipping READMEs, dotfiles and _folders", () => {
    const dir = mkdtempSync(join(tmpdir(), "doctor-"));
    mkdirSync(join(dir, "reels"));
    mkdirSync(join(dir, "_retired"));
    for (const f of ["README.md", ".DS_Store", "reels/a.mp3", "reels/b.WAV", "_retired/c.mp3"]) writeFileSync(join(dir, f), "");
    expect(libraryFiles(dir, [".mp3", ".wav"])).toBe(2);
    expect(libraryFiles(join(dir, "missing"), [".mp3"])).toBe(0);
  });
  it("fails only on a missing required tool, and says how to fix it", () => {
    const optional: Check = { name: "Music", ok: false, required: false, detail: "none", fix: "add tracks" };
    expect(report([optional]).ok).toBe(true);
    const required: Check = { name: "ffmpeg", ok: false, required: true, detail: "not found", fix: "brew install ffmpeg" };
    const r = report([optional, required]);
    expect(r.ok).toBe(false);
    expect(r.text).toContain("FAIL  ffmpeg");
    expect(r.text).toContain("brew install ffmpeg");
  });
});
