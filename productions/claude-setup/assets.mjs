import { copyFileSync, mkdirSync } from "node:fs";
import { stage } from "../../fframes/stage.mjs";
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
stage(PNG, "media");
