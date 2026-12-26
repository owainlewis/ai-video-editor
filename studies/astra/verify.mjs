import assert from "node:assert/strict";
import { launch } from "puppeteer-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { frames } from "./cues.js";

const browser = await launch({
  executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.setViewport({ width: 1718, height: 840 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(pathToFileURL(resolve("preview/index.html")).href);
  await page.waitForSelector("canvas[data-frame]", { timeout: 8000 });
  const wait = async (n) =>
    page.waitForFunction(
      (n) => {
        const a = document.querySelector("canvas"),
          b = document.querySelector("iframe").contentDocument.querySelector("canvas");
        return Number(a.dataset.frame) === n && Number(b.dataset.frame) === n;
      },
      { timeout: 3000 },
      n,
    );
  async function sample(n) {
    await page.$eval(
      "#seek",
      (input, n) => {
        input.value = n;
        input.dispatchEvent(new Event("input"));
      },
      n,
    );
    await wait(n);
    return page.evaluate(() => {
      const pixels = (el) => {
        const c = document.createElement("canvas");
        c.width = 480;
        c.height = 270;
        const ctx = c.getContext("2d");
        ctx.drawImage(el, 0, 0, c.width, c.height);
        return ctx.getImageData(0, 0, c.width, c.height).data;
      };
      const a = pixels(document.querySelector("canvas"));
      const b = pixels(document.querySelector("iframe").contentDocument.querySelector("canvas"));
      let diff = 0,
        sum = 0;
      for (let i = 0; i < a.length; i += 4) {
        sum += a[i];
        for (let j = 0; j < 3; j++) diff += Math.abs(a[i + j] - b[i + j]);
      }
      return { diff: diff / (480 * 270 * 3), sum };
    });
  }
  const sums = new Map();
  let max = 0;
  for (const n of [...Array(frames).keys(), 91, 51, 0]) {
    const { diff, sum } = await sample(n);
    if (sums.has(n)) assert.equal(sum, sums.get(n));
    sums.set(n, sum);
    max = Math.max(max, diff);
  }
  const keyFrames = [0, 11, 17, 35, 51, 56, 73, 91, 124, 130, 149];
  assert.equal(new Set(keyFrames.map((n) => sums.get(n))).size, keyFrames.length);
  console.log("Compared", sums.size, "frames at 480 × 270. Largest mean channel difference", max);
  assert.ok(max < 0.25, "frame difference " + max);
  await page.keyboard.press("ArrowRight");
  await wait(1);
  await page.keyboard.press("ArrowLeft");
  await wait(0);
  for (const mode of ["hyperframes", "remotion", "both"]) {
    await page.click('[data-view="' + mode + '"]');
    await sample(91);
    const visible = await page.$$eval(".stage", (els) => els.filter((e) => e.clientWidth > 0).length);
    assert.equal(visible, mode === "both" ? 2 : 1);
  }
  await page.click("#loop");
  await sample(0);
  await page.evaluate(() => {
    const el = document.querySelector("canvas");
    window.seen = new Set([0]);
    new MutationObserver(() => window.seen.add(Number(el.dataset.frame))).observe(el, {
      attributes: true,
      attributeFilter: ["data-frame"],
    });
  });
  await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector("canvas").dataset.frame === "149");
  console.log("Live frames displayed in headless Chrome", await page.evaluate(() => window.seen.size));
  await page.waitForFunction(() => document.querySelector("#play").textContent === "Play");
  await page.click("#play");
  await page.waitForFunction(() => Number(document.querySelector("#seek").value) < 100);
  await page.click("#play");
  await page.setViewport({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Playback, seeking, solo views, steps and mobile layout passed");
} finally {
  await browser.close();
}
