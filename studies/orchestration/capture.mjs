// Record preview frames using each composition's own seek implementation.
// No screen recording clock: a slow GPU never skips a frame.
import "./assets.mjs";
import { build } from "esbuild";
import { launch } from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import score from "./score.json" with { type: "json" };

const browser = await launch({
  executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--enable-webgl", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
});
const frames = process.argv.slice(2).map(Number);
if (!frames.length) for (let n = 0; n < score.fps * score.seconds; n++) frames.push(n);
try {
  for (const [name, entry] of [
    ["three", "circuit.js"],
    ["remotion", "player.jsx"],
    ["hyperframes", null],
  ]) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error(name, e));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(name, msg.text());
    });
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    const dir = ".cache/" + name;
    mkdirSync(dir, { recursive: true });
    if (entry) {
      await build({
        entryPoints: [entry],
        bundle: true,
        minify: true,
        define: { "process.env.NODE_ENV": '"production"' },
        outfile: dir + "/main.js",
      });
      writeFileSync(
        dir + "/index.html",
        '<html><body style="margin:0;overflow:hidden"><main></main><script src="main.js"></script></body></html>',
      );
      await page.goto(pathToFileURL(resolve(dir + "/index.html")).href);
    } else {
      await page.goto(pathToFileURL(resolve("hyperframes/index.html")).href);
      await page.evaluate((fps) => {
        window.seekFrame = (n) => window.dispatchEvent(new CustomEvent("hf-seek", { detail: { time: n / fps } }));
      }, score.fps);
    }
    await page.waitForFunction(() => typeof window.seekFrame === "function");
    for (const n of frames) {
      await page.evaluate((n) => window.seekFrame(n), n);
      const path = dir + "/" + String(n).padStart(4, "0") + ".png";
      if (name === "remotion") await page.screenshot({ path });
      else {
        const data = await page.evaluate(() => document.querySelector("canvas").toDataURL());
        writeFileSync(path, Buffer.from(data.split(",")[1], "base64"));
      }
      if (n % 30 === 0) console.log(name, n);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
