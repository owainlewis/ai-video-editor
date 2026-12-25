import { copyFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { PNG } from "pngjs";

for (const path of ["media", "out", ".cache"]) mkdirSync(path, { recursive: true });
const library = process.argv[2] ?? "../../library";
const takes = process.argv[3] ?? "takes";
copyFileSync(library + "/broll/1.mp4", "media/desk.mp4");
for (const track of ["intro", "voice", "score"]) {
  copyFileSync(takes + "/" + track + ".wav", "media/" + track + ".wav");
}
for (const [name, file] of Object.entries({
  key: "key/01_mech-key",
  tap: "pop/01_ben-click-008",
  bell: "chime/02_ben-accent-005",
  air: "whoosh/01_ben-whoosh-008",
  low: "thud/02_ben-low-whoosh-007",
  hit: "impact/02_ben-hit-003",
})) copyFileSync(library + "/sounds/" + file + ".wav", "media/" + name + ".wav");
copyFileSync("/Library/Fonts/Inter-Bold.ttf", "media/Inter-Bold.ttf");
copyFileSync(homedir() + "/Library/Fonts/JetBrainsMono-Regular.ttf", "media/JetBrainsMono-Regular.ttf");


// Static, full-bleed overlays.
let seed = 2219;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
function texture(name, paint) {
  const img = new PNG({ width: 1152, height: 2016 });
  for (let y = 0, i = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const [r, g, b, a] = paint((x - 576) / 576, (y - 1008) / 1008);
      img.data[i++] = r;
      img.data[i++] = g;
      img.data[i++] = b;
      img.data[i++] = a;
    }
  writeFileSync("media/" + name + ".png", PNG.sync.write(img));
}
texture("grain", () => {
  const v = rand() > 0.5 ? 255 : 0;
  return [v, v, v, Math.floor(rand() * 7)];
});
texture("lens", (x, y) => [
  5,
  6,
  8,
  Math.min(238, Math.round(16 + 120 * y ** 2 + 60 * x ** 2 + 30 * (x * y) ** 2)),
]);
texture("paper", (x, y) => {
  const d = Math.floor(Math.min(19, 10 * ((x + 0.46) ** 2 + (y + 0.45) ** 2)));
  return [247 - d, 245 - d, 240 - d, 255];
});
texture("carbon", (x, y) => {
  const d = Math.round(14 * Math.exp(-((x + 0.35) ** 2 + (y + 0.25) ** 2) * 1.9));
  return [6 + d, 7 + d, 9 + d, 255];
});
