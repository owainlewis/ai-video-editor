// Sending an approved reel to Airtime (useairtime.com), Owain's content planner (2026-11-30: "approve
// should update in Airtime"). Airtime has no REST API, only an MCP server, so this speaks MCP over
// HTTP to it: an Instagram post with reel.mp4 and its caption, a TikTok post with reel-no-cta.mp4 and
// the caption without its "Comment AGENT" ask, both Ready, and a LinkedIn text post at Writing. Each post stands
// alone, in no group (Owain, 2026-11-30: "treat each as separate"). The post ids go in approved.json, so approving again updates the same posts.
// The token is AIRTIME_TOKEN in .env. Airtime cannot hold a reel's cover yet (ENG-318).
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { type AirtimePlatform, type AirtimeRecord, type ApprovalRecord, captionWithoutAsk, instagramCaption } from "../engine/approve.ts";
import { envValue, type Log, writeJson } from "./tools.ts";

export const AIRTIME_URL = "https://useairtime.com/mcp";

// A tool call on Airtime's MCP server, returning the tool's JSON answer.
export type AirtimeCall = (tool: string, args: Record<string, unknown>) => Promise<any>;
// Sends a file's bytes where upload_media says; tests pass their own.
export type Put = (url: string, headers: Record<string, string>, file: string) => Promise<void>;
export type Airtime = { call: AirtimeCall; put: Put };

type Rpc = { jsonrpc: "2.0"; id?: number; result?: any; error?: { code: number; message: string } };

// The answer to request `id` in a response, which is JSON or a stream of server-sent events.
async function answer(res: Response, id: number): Promise<Rpc> {
  const type = res.headers.get("content-type") ?? "";
  const text = await res.text();
  if (!type.includes("text/event-stream")) return JSON.parse(text) as Rpc;
  for (const event of text.split(/\r?\n\r?\n/)) {
    const data = event
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    const msg = JSON.parse(data) as Rpc;
    if (msg.id === id) return msg;
  }
  throw new Error("Airtime sent no answer");
}

// An MCP client for Airtime over streamable HTTP: initialize once, then call tools.
export function mcpClient(url: string, token: string, fetcher: typeof fetch = fetch): AirtimeCall {
  const auth = /^\w+\s/.test(token) ? token : `Bearer ${token}`;
  let session: string | null = null;
  let version = "2025-06-18";
  let next = 1;
  let ready: Promise<void> | null = null;
  const post = async (body: object, expect?: number) => {
    const headers: Record<string, string> = { authorization: auth, "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": version };
    if (session) headers["mcp-session-id"] = session;
    const res = await fetcher(url, { method: "POST", headers, body: JSON.stringify(body) });
    if (res.status === 401 || res.status === 403) throw new Error("Airtime refused the token: check AIRTIME_TOKEN in .env");
    if (!res.ok) throw new Error(`Airtime answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    session = res.headers.get("mcp-session-id") ?? session;
    if (expect === undefined) return null;
    const msg = await answer(res, expect);
    if (msg.error) throw new Error(`Airtime: ${msg.error.message}`);
    return msg.result;
  };
  const init = async () => {
    const id = next++;
    const result = await post({ jsonrpc: "2.0", id, method: "initialize", params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "studio", version: "1" } } }, id);
    if (result?.protocolVersion) version = result.protocolVersion;
    await post({ jsonrpc: "2.0", method: "notifications/initialized" });
  };
  return async (tool, args) => {
    ready ??= init().catch((e) => {
      ready = null;
      throw e;
    });
    await ready;
    const id = next++;
    const result = await post({ jsonrpc: "2.0", id, method: "tools/call", params: { name: tool, arguments: args } }, id);
    const text = (result?.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
    if (result?.isError) throw new Error(`Airtime ${tool}: ${text || "failed"}`);
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  };
}

const putFile: Put = async (url, headers, file) => {
  const res = await fetch(url, { method: "PUT", headers, body: readFileSync(file) });
  if (!res.ok) throw new Error(`uploading ${basename(file)} to Airtime failed: ${res.status}`);
};

// Airtime as set up in .env, or null when there is no token. Never under the test runner, so a test
// can't post to the real planner; tests pass their own client.
export function airtime(): Airtime | null {
  if (process.env.VITEST) return null;
  const token = envValue("AIRTIME_TOKEN");
  if (!token) return null;
  return { call: mcpClient(envValue("AIRTIME_URL") ?? AIRTIME_URL, token), put: putFile };
}

async function upload(a: Airtime, file: string, log?: Log): Promise<string> {
  log?.(`Uploading ${basename(file)} to Airtime`);
  const u = await a.call("upload_media", { name: basename(file), mime: "video/mp4", size: statSync(file).size });
  await a.put(u.url, u.headers ?? { "Content-Type": "video/mp4" }, file);
  await a.call("finish_upload", { id: u.id });
  return u.id as string;
}

// A post in Airtime, or null when it is gone (deleted there).
async function find(a: Airtime, id: string): Promise<any | null> {
  try {
    return await a.call("get_item", { id });
  } catch (e) {
    if (/not found|no post|no item|unknown/i.test(String((e as Error).message))) return null;
    throw e;
  }
}

// Create or update the reel's three posts. Returns what to keep in approved.json.
// LinkedIn gets a native text post, not the video (Owain, 2026-11-30): it starts at Writing with the
// caption, without its ask, as a draft to rewrite, and from then on it is his. Approving again only
// refreshes that draft while he has not touched it.
export async function sendReel(dir: string, record: ApprovalRecord, a: Airtime, opts: { log?: Log; now?: Date; slug?: string } = {}): Promise<AirtimeRecord> {
  const log = opts.log;
  const caption = existsSync(join(dir, "caption.txt")) ? readFileSync(join(dir, "caption.txt"), "utf8").trim() : "";
  const short = record.noCta && existsSync(record.noCta) ? record.noCta : record.video;
  const full = await upload(a, record.video, log);
  const cut = short === record.video ? full : await upload(a, short, log);
  const from = `From Studio${opts.slug ? ` (${opts.slug})` : ""}.`;
  type Post = { platform: AirtimePlatform; format: "reel" | "text"; status: "Ready" | "Writing"; file?: string; body: string; notes: string };
  const plan: Post[] = [
    { platform: "instagram", format: "reel", status: "Ready", file: full, body: instagramCaption(caption), notes: `${from} The full reel, with the call to action. Cover: image.jpg in ${record.folder ?? "the approved folder"}.` },
    { platform: "tiktok", format: "reel", status: "Ready", file: cut, body: captionWithoutAsk(caption), notes: `${from} The reel without the call to action.` },
    { platform: "linkedin", format: "text", status: "Writing", body: captionWithoutAsk(caption), notes: `${from} A native LinkedIn post: the reel's caption as a starting draft, to rewrite for LinkedIn.` },
  ];
  const posts: AirtimeRecord["posts"] = {};
  for (const p of plan) {
    const prev = record.airtime?.posts[p.platform];
    const item = prev ? await find(a, prev.id) : null;
    if (item) {
      const args: Record<string, unknown> = { id: prev!.id };
      if (p.file) args.file_id = p.file;
      // Owain edits captions in Airtime by hand: send the new one only over the one sent last time.
      const untouched = (item.body ?? "").trim() === prev!.sent.trim();
      if (untouched) args.body = p.body;
      else log?.(`Kept the ${p.platform} text you changed in Airtime`);
      // A reel is ready again with its new export; a LinkedIn post moves on only as Owain moves it.
      if (p.status === "Ready" && item.status !== "Published") args.status = "Ready";
      if (Object.keys(args).length > 1) await a.call("update_item", args);
      posts[p.platform] = { id: prev!.id, sent: untouched ? p.body : prev!.sent };
      log?.(`Updated the ${p.platform} post in Airtime`);
    } else {
      const made = await a.call("create_item", {
        title: record.title,
        platform: p.platform,
        format: p.format,
        status: p.status,
        ...(p.file ? { file_id: p.file } : {}),
        body: p.body,
        notes: p.notes,
      });
      posts[p.platform] = { id: made.id, sent: p.body };
      log?.(`Added a ${p.platform} post to Airtime`);
    }
  }
  return { at: (opts.now ?? new Date()).toISOString(), posts };
}

// Send an approved reel to Airtime and keep the result in approved.json. Never throws: the reel is
// approved either way, and a failure is kept in the record and logged, so `airtime <slug>` can retry.
export async function syncAirtime(dir: string, record: ApprovalRecord, opts: { airtime?: Airtime | null; log?: Log; now?: Date; slug?: string } = {}): Promise<ApprovalRecord> {
  const a = opts.airtime === undefined ? airtime() : opts.airtime;
  if (!a) {
    opts.log?.("Airtime skipped: set AIRTIME_TOKEN in .env to send approved reels there");
    return record;
  }
  let next: ApprovalRecord;
  try {
    next = { ...record, airtime: await sendReel(dir, record, a, opts) };
  } catch (e) {
    const error = (e as Error).message;
    opts.log?.(`Airtime failed: ${error}. The reel is approved; run \`npm run studio -- airtime ${opts.slug ?? basename(dir)}\` to try again.`);
    next = { ...record, airtime: { ...(record.airtime ?? { posts: {} }), at: (opts.now ?? new Date()).toISOString(), error } };
  }
  // Unapproved or approved again while this ran (the editor sends in the background): leave that be.
  const file = join(dir, "approved.json");
  const now = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as ApprovalRecord) : null;
  if (now?.at !== record.at) return next;
  writeJson(file, next);
  return next;
}

// After an unapprove: its posts go back to Editing, so they no longer read as ready to post. Nothing
// is deleted (Owain may have dated or edited them), and a published post is left as it is.
export async function withdrawReel(record: ApprovalRecord, opts: { airtime?: Airtime | null; log?: Log } = {}): Promise<void> {
  const a = opts.airtime === undefined ? airtime() : opts.airtime;
  if (!a || !record.airtime) return;
  for (const [platform, post] of Object.entries(record.airtime.posts)) {
    if (!post) continue;
    try {
      const item = await find(a, post.id);
      if (!item || item.status === "Published") continue;
      await a.call("update_item", { id: post.id, status: "Editing" });
      opts.log?.(`Moved the ${platform} post in Airtime back to Editing`);
    } catch (e) {
      opts.log?.(`Airtime: could not move the ${platform} post back: ${(e as Error).message}`);
    }
  }
}
