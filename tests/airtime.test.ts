import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type ApprovalRecord, captionWithoutAsk, instagramCaption } from "../engine/approve.ts";
import { type Airtime, mcpClient, sendReel, syncAirtime, withdrawReel } from "../media/airtime.ts";

describe("instagramCaption", () => {
  const cta = 'If you want a full guide on using REVIEW.md in Claude Code, comment "AGENT" below, and I\'ll send it across.';
  const body = [
    "Claude Code now supports REVIEW.md across every plan, not just Team and Enterprise.",
    "Drop a REVIEW.md file in your repository, and Claude reads it and applies your rules directly during code review.",
    "It's a simple way to flag known problem areas in your codebase and enforce consistent team standards.",
  ].join("\n\n");

  it("keeps a CTA-first caption with divider as-is", () => {
    const caption = `${cta}\n\n---\n\n${body}`;
    expect(instagramCaption(caption)).toBe(caption);
  });

  it("adds the divider when the CTA is already first without one", () => {
    expect(instagramCaption(`${cta}\n\n${body}`)).toBe(`${cta}\n\n---\n\n${body}`);
  });

  it("moves a trailing CTA to the top with a divider", () => {
    expect(instagramCaption(`${body}\n\n${cta}`)).toBe(`${cta}\n\n---\n\n${body}`);
    expect(instagramCaption('Top.\n\nThe good news: you can copy this pattern yourself. Comment "AGENT" and I\'ll send you a guide.')).toBe(
      'Comment "AGENT" and I\'ll send you a guide.\n\n---\n\nTop.\n\nThe good news: you can copy this pattern yourself.',
    );
  });

  it("leaves CTA-only and no-CTA captions without a stray divider", () => {
    expect(instagramCaption("Comment AGENT and I'll send the link.  ")).toBe("Comment AGENT and I'll send the link.");
    expect(instagramCaption("Comments are open.\n\nThat's all.")).toBe("Comments are open.\n\nThat's all.");
  });
});

describe("captionWithoutAsk", () => {
  it("cuts a leading CTA and divider", () => {
    const cta = 'If you want a full guide on using REVIEW.md in Claude Code, comment "AGENT" below, and I\'ll send it across.';
    const body = "Claude Code now supports REVIEW.md across every plan, not just Team and Enterprise.\n\nDrop a REVIEW.md file in your repository.";
    expect(captionWithoutAsk(`${cta}\n\n---\n\n${body}`)).toBe(body);
    expect(captionWithoutAsk(`Want the guide? Comment "AGENT" below.\n\n---\n\n${body}`)).toBe(body);
  });
  it("cuts the comment ask at the end", () => {
    expect(captionWithoutAsk('Agents attach proof.\n\nComment "AGENT" and I\'ll send you a guide.')).toBe("Agents attach proof.");
    expect(captionWithoutAsk("Line one.\n\nComment AGENT below and I'll send it across.")).toBe("Line one.");
    expect(captionWithoutAsk('Line one.\n\nIf you want a full guide on REVIEW.md, comment "AGENT" below and I\'ll send it across.')).toBe("Line one.");
  });
  it("keeps the rest of the ask's paragraph", () => {
    expect(captionWithoutAsk('Top.\n\nThe good news: you can copy this pattern yourself. Comment "AGENT" and I\'ll send you a guide.')).toBe("Top.\n\nThe good news: you can copy this pattern yourself.");
  });
  it("leaves a caption with no ask alone", () => {
    expect(captionWithoutAsk("Comments are open.\n\nThat's all.")).toBe("Comments are open.\n\nThat's all.");
  });
});

describe("mcpClient", () => {
  it("initializes once, keeps the session and reads streamed answers", async () => {
    const seen: { method: string; session?: string; auth?: string }[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      const h = init.headers as Record<string, string>;
      seen.push({ method: body.method, session: h["mcp-session-id"], auth: h.authorization });
      if (body.method === "initialize")
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-06-18" } }), { headers: { "content-type": "application/json", "mcp-session-id": "s1" } });
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      const msg = { jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: JSON.stringify({ id: "i_1", echo: body.params.arguments }) }] } };
      return new Response(`event: message\ndata: ${JSON.stringify(msg)}\n\n`, { headers: { "content-type": "text/event-stream" } });
    }) as typeof fetch;
    const call = mcpClient("https://x/mcp", "tok", fetcher);
    expect(await call("get_item", { id: "i_1" })).toEqual({ id: "i_1", echo: { id: "i_1" } });
    await call("get_item", { id: "i_2" });
    expect(seen.map((s) => s.method)).toEqual(["initialize", "notifications/initialized", "tools/call", "tools/call"]);
    expect(seen[2].session).toBe("s1");
    expect(seen[0].auth).toBe("Bearer tok");
  });
  it("throws a tool's error", async () => {
    const fetcher = (async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      const result = body.method === "initialize" ? {} : { isError: true, content: [{ type: "text", text: "no post i_9" }] };
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result }), { headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    await expect(mcpClient("https://x/mcp", "tok", fetcher)("get_item", { id: "i_9" })).rejects.toThrow("no post i_9");
  });
});

// A fake Airtime holding posts in memory.
function fake() {
  const posts = new Map<string, any>();
  const calls: [string, any][] = [];
  let n = 0;
  const a: Airtime = {
    put: async () => {},
    call: async (tool, args: any) => {
      calls.push([tool, args]);
      if (tool === "upload_media") return { id: `f${++n}`, url: "https://upload", headers: {} };
      if (tool === "finish_upload") return { id: args.id };
      if (tool === "create_item") {
        const id = `i_${++n}`;
        posts.set(id, { id, status: "Idea", ...args, groups: (args.groups ?? []).map((name: string) => ({ name })) });
        return posts.get(id);
      }
      if (tool === "get_item") {
        if (!posts.has(args.id)) throw new Error(`Airtime get_item: no post ${args.id}`);
        return posts.get(args.id);
      }
      if (tool === "update_item") {
        const p = posts.get(args.id);
        Object.assign(p, args, args.groups ? { groups: args.groups.map((name: string) => ({ name })) } : {});
        return p;
      }
      throw new Error(`unexpected ${tool}`);
    },
  };
  return { a, posts, calls };
}

function approved(caption = 'Agents attach proof.\n\nComment "AGENT" and I\'ll send you a guide.') {
  const dir = mkdtempSync(join(tmpdir(), "studio-airtime-"));
  const into = join(dir, "out");
  mkdirSync(into);
  writeFileSync(join(into, "reel.mp4"), "full");
  writeFileSync(join(into, "reel-no-cta.mp4"), "short");
  writeFileSync(join(dir, "caption.txt"), caption);
  const record: ApprovalRecord = { at: "2026-11-30T10:00:00.000Z", folder: into, video: join(into, "reel.mp4"), noCta: join(into, "reel-no-cta.mp4"), cover: join(into, "image.jpg"), title: "Proof of work" };
  writeFileSync(join(dir, "approved.json"), JSON.stringify(record));
  return { dir, record };
}

describe("sending a reel to Airtime", () => {
  it("adds Ready reels on Instagram and TikTok, in no group, and a LinkedIn text draft", async () => {
    const { a, posts } = fake();
    const { dir, record } = approved();
    const r = await sendReel(dir, record, a);
    expect(Object.keys(r.posts)).toEqual(["instagram", "tiktok", "linkedin"]);
    const ig = posts.get(r.posts.instagram!.id);
    const tt = posts.get(r.posts.tiktok!.id);
    expect(ig).toMatchObject({ platform: "instagram", status: "Ready", format: "reel", groups: [] });
    expect(ig.body).toBe('Comment "AGENT" and I\'ll send you a guide.\n\n---\n\nAgents attach proof.');
    expect(tt.body).toBe("Agents attach proof.");
    expect(tt.file_id).not.toBe(ig.file_id);
    const li = posts.get(r.posts.linkedin!.id);
    expect(li).toMatchObject({ platform: "linkedin", format: "text", status: "Writing", body: "Agents attach proof." });
    expect(li.file_id).toBeUndefined();
  });

  it("updates the same posts when approved again, keeping a caption changed in Airtime", async () => {
    const { a, posts, calls } = fake();
    const { dir, record } = approved();
    const first = await sendReel(dir, record, a);
    posts.get(first.posts.instagram!.id).body = "Owain's own caption";
    posts.get(first.posts.linkedin!.id).status = "Editing";
    writeFileSync(join(dir, "caption.txt"), "New caption.");
    calls.length = 0;
    const second = await sendReel(dir, { ...record, airtime: first }, a);
    expect(calls.filter(([t]) => t === "create_item")).toHaveLength(0);
    expect(posts.get(first.posts.instagram!.id).body).toBe("Owain's own caption");
    expect(posts.get(first.posts.tiktok!.id).body).toBe("New caption.");
    expect(second.posts.instagram!.sent).toBe(first.posts.instagram!.sent);
    expect(posts.get(first.posts.linkedin!.id)).toMatchObject({ status: "Editing", body: "New caption." });
  });

  it("makes a post again when it was deleted in Airtime", async () => {
    const { a, posts } = fake();
    const { dir, record } = approved();
    const first = await sendReel(dir, record, a);
    posts.delete(first.posts.tiktok!.id);
    const second = await sendReel(dir, { ...record, airtime: first }, a);
    expect(second.posts.tiktok!.id).not.toBe(first.posts.tiktok!.id);
    expect(second.posts.instagram!.id).toBe(first.posts.instagram!.id);
  });

  it("records a failure without throwing, and writes the posts on success", async () => {
    const { dir, record } = approved();
    const broken: Airtime = { put: async () => {}, call: async () => { throw new Error("down"); } };
    const failed = await syncAirtime(dir, record, { airtime: broken });
    expect(failed.airtime?.error).toBe("down");
    const { a } = fake();
    await syncAirtime(dir, record, { airtime: a });
    const saved = JSON.parse(readFileSync(join(dir, "approved.json"), "utf8")) as ApprovalRecord;
    expect(Object.keys(saved.airtime!.posts)).toHaveLength(3);
    expect(saved.airtime!.error).toBeUndefined();
  });

  it("skips without a token", async () => {
    const { dir, record } = approved();
    expect(await syncAirtime(dir, record, { airtime: null })).toEqual(record);
  });

  it("moves posts back to Editing on unapprove, leaving published ones", async () => {
    const { a, posts } = fake();
    const { dir, record } = approved();
    const r = await sendReel(dir, record, a);
    posts.get(r.posts.linkedin!.id).status = "Published";
    await withdrawReel({ ...record, airtime: r }, { airtime: a });
    expect(posts.get(r.posts.instagram!.id).status).toBe("Editing");
    expect(posts.get(r.posts.linkedin!.id).status).toBe("Published");
  });
});
