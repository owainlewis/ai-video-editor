import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
mkdirSync("hyperframes/assets", { recursive: true });
copyFileSync("node_modules/gsap/dist/gsap.min.js", "hyperframes/assets/gsap.min.js");
writeFileSync("hyperframes/assets/score.js", "window.score=" + readFileSync("score.json", "utf8") + ";");
