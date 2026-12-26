import { createScene } from "../artwork.js";
import { cues, fps } from "../cues.js";
import { loadFont } from "../font.js";

async function start() {
  await loadFont();
  const draw = createScene(document.querySelector("canvas"));
  const pose = {};
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  for (const [name, keys] of Object.entries(cues)) {
    pose[name] = keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [at, from] = keys[i - 1];
      const [end, to] = keys[i];
      tl.fromTo(
        pose,
        { [name]: from },
        { [name]: to, duration: (end - at) / fps, immediateRender: false },
        at / fps,
      );
    }
  }
  tl.eventCallback("onUpdate", () => draw(pose));
  window.addEventListener("hf-seek", ({ detail }) => {
    tl.time(detail.time, true);
    draw(pose);
  });
  draw(pose);
  window.__timelines = window.__timelines || {};
  window.__timelines.main = tl;
}
start();
