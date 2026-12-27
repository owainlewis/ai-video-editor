// Refresh explicitly chosen public pages in a disposable browser. Scripts are
// never sent to a search service, executed as commands or followed as URLs.
import { openBrowser } from "@remotion/renderer";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Source } from "../engine/reel-sources.ts";
import { ffmpeg } from "./tools.ts";
import { reelFolders } from "./reel.ts";

const Recipe = Source.extend({
  url: z
    .string()
    .url()
    .regex(/^https:\/\//),
  // First visible text match, or an image by its alt text, or a video offset.
  text: z.string().min(1).optional(),
  image: z.string().min(2).optional(),
  video: z.number().nonnegative().optional(),
  top: z.number().min(0).max(1).default(0.35),
  occurrence: z.number().int().nonnegative().default(0),
  width: z.number().int().min(320).max(680).default(380),
  dark: z.boolean().default(false),
}).refine((r) => [r.text, r.image, r.video].filter((x) => x !== undefined).length === 1);
type Recipe = z.infer<typeof Recipe>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const wait = async (condition: () => Promise<boolean>) => {
  for (let i = 0; i < 40; i++) {
    if (await condition()) return;
    await sleep(125);
  }
  throw new Error("Page did not settle");
};
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof openBrowser>>["newPage"]>>;

async function film(page: Page, recipe: Recipe, temp: string) {
  const { width, video, image } = recipe;
  const media = video !== undefined || !!image;
  const height = Math.round(width * 0.76);
  const cdp = (
    page as unknown as {
      _client(): { send: (method: string, p: object) => Promise<{ value?: { data: string }; data?: string }> };
    }
  )._client();
  await page.setViewport({
    width,
    height: 980,
    deviceScaleFactor: Math.max(3, Math.ceil((recipe.image ? 1900 : 1360) / width)),
  });
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: recipe.dark ? "dark" : "light" }],
  });
  await page.goto({ url: recipe.url, timeout: 30000 } as never);
  await sleep(1150);
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const el of document.querySelectorAll("button")) {
      if (
        /^(reject optional|reject all|reject)$/i.test(el.innerText.trim()) &&
        el.closest('[id*="cookie" i],[class*="cookie" i],[id*="onetrust" i],[aria-label*="cookie" i]')
      ) {
        el.click();
        break;
      }
    }
  });
  await sleep(500);
  const found = await page.evaluate(async (r: Recipe) => {
    const w = window as Window & { sourceItem?: HTMLElement; selectionRange?: Range };
    if (r.image || r.video !== undefined) {
      const el = r.image
        ? [...document.images].find((i) => i.alt.includes(r.image!) && i.getBoundingClientRect().width > 0)
        : document.querySelector("video");
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      w.sourceItem = el;
      return true;
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let skip = r.occurrence;
    for (let n; (n = walker.nextNode()); ) {
      const p = n.parentElement;
      if (!p || p.closest('script,style,nav,footer,[aria-hidden="true"]')) continue;
      const start = n.nodeValue?.replaceAll("\u00a0", " ").toLowerCase().indexOf(r.text!.toLowerCase());
      if (start === undefined || start < 0) continue;
      const range = document.createRange();
      range.setStart(n, start);
      range.setEnd(n, start + r.text!.length);
      if (!range.getBoundingClientRect().width || getComputedStyle(p).visibility === "hidden") continue;
      if (skip > 0) {
        skip--;
        continue;
      }
      p.scrollIntoView({ block: "center", behavior: "instant" });
      w.selectionRange = range;
      return true;
    }
    return false;
  }, recipe);
  if (!found) throw new Error("Requested anchor not visible");
  await sleep(400);
  if (media) {
    await wait(() =>
      page.evaluate(() => {
        const el = (window as Window & { sourceItem?: HTMLElement }).sourceItem;
        return el instanceof HTMLVideoElement
          ? el.readyState >= 1
          : el instanceof HTMLImageElement && el.naturalWidth > 0;
      }),
    );
  }
  const clip = await page.evaluate(
    async (r: Recipe, h: number) => {
      const w = window as Window & { sourceItem?: HTMLElement; selectionRange?: Range };
      const e = w.sourceItem;
      if (e) {
        if (e instanceof HTMLVideoElement) {
          e.muted = true;
          e.controls = false;
          e.pause();
        }
        const aspect =
          e instanceof HTMLVideoElement
            ? e.videoWidth / e.videoHeight
            : (e as HTMLImageElement).naturalWidth / (e as HTMLImageElement).naturalHeight;
        if (!aspect || aspect > 4 || aspect < 0.7) throw new Error("Unsupported media aspect");
        // Display the original media pixels at their intrinsic ratio.
        document.body.appendChild(e);
        window.scrollTo({ top: 0, behavior: "instant" });
        e.style.cssText =
          "position:fixed!important;top:0!important;left:0!important;width:100vw!important;height:" +
          innerWidth / aspect +
          "px!important;max-width:none!important;z-index:2147483647!important;margin:0!important;padding:0!important;border:0!important";
        return { x: 0, y: 0, width: innerWidth, height: innerWidth / aspect };
      }
      const range = w.selectionRange!;
      if (!range.toString().toLowerCase().replaceAll("\u00a0", " ").includes(r.text!.toLowerCase()))
        throw new Error("Page changed");
      const rect = range.getBoundingClientRect();
      const y = Math.max(0, rect.top + rect.height / 2 - h * r.top);
      if (y < 0 || y + h > innerHeight || !rect.width) throw new Error("Anchor outside viewport");
      const top = range.getClientRects()[0];
      const node = document.elementFromPoint(top.x + 2, top.y + top.height / 2);
      if (!node?.contains(range.startContainer)) throw new Error("Anchor obstructed");
      return {
        x: 0,
        y: y + scrollY,
        width: innerWidth,
        height: h,
        point: [
          Math.max(0, Math.min(1, (rect.x + rect.width / 2) / innerWidth)),
          (rect.top + rect.height / 2 - y) / h,
        ],
      };
    },
    recipe,
    height,
  );
  if (media) await sleep(350);
  const { point, ...bounds } = clip;
  const still = recipe.file.endsWith(".png");
  // Record the browser's actual scroll, range selection or muted playback.
  const frames = still ? 1 : media ? 54 : 21;
  for (let i = 0; i < frames; i++) {
    const u = still ? 1 : i / (frames - 1);
    if (video !== undefined) {
      await page.evaluate(
        async (t: number) => {
          const v = (window as Window & { sourceItem?: HTMLVideoElement }).sourceItem!;
          if (t >= v.duration) throw new Error("Short recording");
          if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return;
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Video seek timeout")), 4500);
            v.onseeked = () => {
              clearTimeout(timer);
              resolve();
            };
            v.currentTime = t;
          });
        },
        video + (still ? 0 : u * 3.6),
      );
    } else if (!image) {
      await page.evaluate((u: number) => {
        const range = (window as Window & { selectionRange?: Range }).selectionRange!;
        const count = Math.floor(range.toString().length * Math.max(0, Math.min(1, (u - 0.4) * 2)));
        const selection = getSelection()!;
        selection.removeAllRanges();
        if (count > 0) {
          const part = range.cloneRange();
          part.setEnd(range.startContainer, range.startOffset + count);
          selection.addRange(part);
        }
      }, u);
    }
    const y = clip.y - (media ? 0 : Math.min(62, clip.y) * Math.max(0, 1 - u * 1.85) ** 3);
    const shot = await cdp.send("Page.captureScreenshot", {
      format: still ? "png" : "jpeg",
      ...(still ? {} : { quality: 94 }),
      clip: { ...bounds, y, scale: 1 },
      captureBeyondViewport: false,
    });
    const data = (shot.value ?? shot).data;
    if (!data) throw new Error("No pixels returned");
    writeFileSync(join(temp, still ? recipe.file : i + ".jpg"), Buffer.from(data, "base64"));
  }
  if (!still)
    ffmpeg([
      "-framerate",
      media ? "15" : "18",
      "-i",
      join(temp, "%d.jpg"),
      "-vf",
      "fps=30,scale=1440:trunc(ow/a/2)*2:flags=lanczos,tpad=stop_mode=clone:stop_duration=" +
        (media ? "0.5" : "2.5"),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "13",
      "-pix_fmt",
      "yuv420p",
      join(temp, recipe.file),
    ]);
  return Source.parse({ ...recipe, point: point ?? recipe.point });
}

async function main() {
  const [manifest = "fframes/reel/sources.json", ...only] = process.argv.slice(2);
  const recipes = z
    .array(Recipe)
    .min(1)
    .max(250)
    .parse(JSON.parse(readFileSync(manifest, "utf8")));
  const root = join(reelFolders().broll, "captures");
  if (!lstatSync(root).isDirectory()) throw new Error("Invalid captures folder");
  const folder = join(root, "sources");
  mkdirSync(folder, { recursive: true });
  if (!lstatSync(folder).isDirectory()) throw new Error("Invalid sources folder");
  if (new Set(recipes.map((r) => r.file)).size !== recipes.length) throw new Error("Duplicate source filename");
  const queue = recipes.filter(
    (r) =>
      !only.length ||
      (only.includes(r.file) &&
        !lstatSync(join(folder, r.file), { throwIfNoEntry: false }) &&
        !lstatSync(join(folder, r.file + ".json"), { throwIfNoEntry: false })),
  );
  if (!queue.length) return;
  const browser = await openBrowser("chrome", { logLevel: "error" });

  async function worker() {
    const page = await browser.newPage({
      context: () => null,
      logLevel: "error",
      indent: false,
      pageIndex: 0,
      onBrowserLog: () => {},
      onLog: () => {},
    } as never);
    await page.evaluateOnNewDocument("globalThis.__name = (f) => f");
    for (let recipe; (recipe = queue.shift()); ) {
      const temp = mkdtempSync(join(folder, ".record-"));
      try {
        const item = await film(page, recipe, temp);
        writeFileSync(join(temp, "metadata.json"), JSON.stringify(item, null, 2));
        renameSync(join(temp, recipe.file), join(folder, recipe.file));
        renameSync(join(temp, "metadata.json"), join(folder, recipe.file + ".json"));
        console.log("Saved", recipe.file);
      } catch (error) {
        process.exitCode = 1;
        console.error("Skipped", recipe.file, String(error).slice(0, 190));
      } finally {
        rmSync(temp, { recursive: true, force: true });
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker));
  } finally {
    await browser.close({ silent: true });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
