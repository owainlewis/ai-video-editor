import { launch } from "puppeteer-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await launch({
  executablePath: process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewport({ width: 1440, height: 940 });
  await page.goto(pathToFileURL(resolve("preview/index.html")).href);
  await page.waitForFunction(() => document.querySelector("video").currentTime > 0.15);
  await page.keyboard.press("Space");
  const read = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll("canvas"), (canvas) => canvas.toDataURL("image/jpeg", 0.4).length),
    );
  const sample = async (n) => {
    await page.evaluate((n) => {
      const input = document.querySelector("input");
      input.value = n;
      input.dispatchEvent(new Event("input"));
    }, n);
    await page.waitForFunction(() => !document.querySelector("video").seeking);
    return read();
  };
  const opening = await sample(0);
  const working = await sample(105);
  const complete = await sample(176);
  await page.screenshot({ path: ".cache/comparison.png" });
  const end = await sample(239);
  for (let i = 0; i < 4; i++) assert.equal(new Set([opening[i], working[i], complete[i], end[i]]).size, 4);
  assert.equal(new Set(working).size, 4);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.$eval("input", (el) => el.value), "238");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.$eval("input", (el) => el.value), "239");
  await sample(105);
  await page.click("#blind");
  assert.equal(await page.$$eval("strong", (els) => els.map((el) => el.textContent).join("")), "");
  const blind = await read();
  await page.click("#blind");
  assert.deepEqual(await read(), blind);
  const names = await page.$$eval("strong", (els) => els.map((el) => el.textContent));
  assert.deepEqual(
    names.map((n) => working[["Remotion", "HyperFrames", "Three.js", "Blender"].indexOf(n)]),
    blind,
  );
  await page.click(".tile");
  assert.equal(await page.$$eval(".tile:not([hidden])", (a) => a.length), 1);
  await page.click("#back");
  assert.equal(await page.$$eval(".tile:not([hidden])", (a) => a.length), 4);
  await page.select("#rate", "0.5");
  assert.equal(await page.$eval("video", (el) => el.playbackRate), 0.5);
  for (const [width, height] of [
    [1440, 940],
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewport({ width, height });
    const [w, h] = await page.evaluate(() => [document.body.scrollWidth, document.body.scrollHeight]);
    assert.ok(w <= width && (width < 550 || h <= height), JSON.stringify({ w, h, width, height }));
  }
  assert.deepEqual(errors, []);
  console.log(
    "Playback, four moving panels, stepping, scrubbing, blind reveal, focus, speed and viewport checks passed",
  );
} finally {
  await browser.close();
}
