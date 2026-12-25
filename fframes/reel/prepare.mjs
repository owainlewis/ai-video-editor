import { Resvg } from "@resvg/resvg-js";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";
import { stage } from "../stage.mjs";

stage(PNG, ".cache/reel/stage");
copyFileSync("/System/Library/Fonts/Supplemental/Georgia Italic.ttf", ".cache/reel/stage/Georgia-Italic.ttf");
const folder = ".cache/reel/stage/";
copyFileSync("/Library/Fonts/Inter-Regular.ttf", folder + "Inter-Regular.ttf");
copyFileSync("library/logos/claude-code.png", folder + "claude-code.png");
for (const mark of ["github", "claude", "openai", "google", "anthropic", "deepseek", "opencode", "grok", "xai"]) {
  const svg = new Resvg(
    readFileSync("library/logos/" + mark + ".svg", "utf8").replace("hsl(14.8, 63.1%, 59.6%)", "#d97757"),
    { fitTo: { mode: "width", value: 512 } },
  );
  writeFileSync(folder + mark + ".png", svg.render().asPng());
}
// A single oversize light leak travels through the cut. Feathered edges, warm halation, hot core.
const burn = new PNG({ width: 2160, height: 1920 });
for (let y = 0; y < 1920; y++)
  for (let x = 0; x < 2160; x++) {
    const i = (y * 2160 + x) * 4;
    const d = Math.abs((x - 1080 + 130 * Math.sin(y * 0.003) + 40 * Math.sin(y * 0.013)) / 875);
    const heat = Math.max(0, 1 - d);
    burn.data[i] = 255;
    burn.data[i + 1] = Math.round(37 + 216 * heat ** 1.4);
    burn.data[i + 2] = Math.round(8 + 216 * heat ** 3);
    burn.data[i + 3] = Math.round(254 * Math.sin((heat * Math.PI) / 2) ** 1.8);
  }
writeFileSync(folder + "burn.png", PNG.sync.write(burn));

// An oversize photographic light field. A low key warm rim moves behind the
// content independently of the foreground. Generated locally, no stock image.
const light = new PNG({ width: 1440, height: 2240 });
let seed = 826;
for (let y = 0; y < light.height; y++) {
  for (let x = 0; x < light.width; x++) {
    const u = x / light.width,
      v = y / light.height;
    const a = v - 0.42 - 0.41 * (u - 0.5) + 0.06 * Math.cos(6 * u + 2);
    const b = v - 0.77 + 0.39 * (u - 0.5) - 0.04 * Math.sin(5 * u);
    const ridge = (d, w) => Math.exp(-Math.abs(d) / w);
    const right = u ** 3,
      left = (1 - u) ** 2;
    const fire = (ridge(a, 0.068) + ridge(a, 0.009) * 0.53) * right + ridge(b, 0.065) * left * 0.72;
    const haze = 0.9 * ridge(a, 0.23) * right + 0.74 * ridge(b, 0.23) * left;
    const sky = ridge(v - 0.3 + 0.23 * u, 0.18) * (1 - u);
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const n = (seed / 2 ** 32) * 6 - 3,
      i = (y * light.width + x) * 4;
    light.data[i] = Math.min(255, 11 + 13 * sky + 142 * haze + 178 * fire + n);
    light.data[i + 1] = Math.min(255, 12 + 21 * sky + 32 * haze + 75 * fire + n);
    light.data[i + 2] = Math.min(255, 14 + 37 * sky + 10 * haze + 26 * fire + n);
    light.data[i + 3] = 255;
  }
}
writeFileSync(folder + "ember.png", PNG.sync.write(light));
