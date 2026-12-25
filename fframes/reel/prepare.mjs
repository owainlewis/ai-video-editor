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
