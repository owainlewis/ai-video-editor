import React from "react";
import { createRoot } from "react-dom/client";
import { Player } from "@remotion/player";
import { Astra } from "./Astra.jsx";
import { fps, frames } from "./cues.js";
import { loadFont } from "./font.js";

const $ = (selector) => document.querySelector(selector);
const player = React.createRef();
const hf = $("iframe");
const seek = $("#seek");
const play = $("#play");
const loop = $("#loop");
let frame = 0,
  position = 0,
  last = 0,
  playing = false;
function toggle(value) {
  playing = value;
  last = performance.now();
  play.textContent = value ? "Pause" : "Play";
}

function show(n) {
  const target = Math.floor(n);
  if (target !== frame) player.current.seekTo(target);
}
function step(n) {
  toggle(false);
  position = Math.max(0, Math.min(frames - 1, n));
  show(position);
}
function tick(now) {
  if (playing) {
    position += (Math.max(0, now - last) * fps * Number($("#rate").value)) / 1000;
    if (position >= frames) {
      if (loop.ariaPressed === "true") position %= frames;
      else step(frames - 1);
    }
    show(position);
  }
  last = now;
  requestAnimationFrame(tick);
}

function onFrame(n) {
  // Commit both drawings before the same browser paint, including on a seek.
  const win = hf.contentWindow;
  win.dispatchEvent(new win.CustomEvent("hf-seek", { detail: { time: n / fps } }));
  frame = n;
  seek.value = n;
  $("#time").textContent = (n / fps).toFixed(2) + " / 5.00 s   ·   F" + String(n).padStart(3, "0");
}

async function start() {
  hf.srcdoc = hyperframesHTML;
  await loadFont();
  await new Promise((resolve, reject) => {
    const deadline = performance.now() + 20000;
    function ready() {
      if (hf.contentWindow.__timelines?.main) resolve();
      else if (performance.now() > deadline) reject(new Error("Could not load HyperFrames. Reload to try again."));
      else requestAnimationFrame(ready);
    }
    ready();
  });
  new ResizeObserver(([entry]) => {
    hf.style.transform = "scale(" + entry.contentRect.width / 1920 + ")";
  }).observe(hf.parentElement);
  createRoot($("#player")).render(
    <Player
      component={Astra}
      inputProps={{ onFrame }}
      ref={player}
      compositionWidth={1920}
      compositionHeight={1080}
      fps={fps}
      durationInFrames={frames}
      controls={false}
      clickToPlay={false}
      spaceKeyToPlayOrPause={false}
      style={{ width: "100%" }}
    />,
  );
  play.onclick = () => {
    if (!playing && frame === frames - 1) position = 0;
    toggle(!playing);
  };
  seek.oninput = () => step(Number(seek.value));
  loop.onclick = () => {
    loop.ariaPressed = String(loop.ariaPressed !== "true");
  };
  $("#back").onclick = () => step(frame - 1);
  $("#forward").onclick = () => step(frame + 1);
  document.querySelectorAll(".stage").forEach((el) => (el.onclick = () => play.click()));
  document.querySelectorAll("[data-view]").forEach(
    (el) =>
      (el.onclick = () => {
        $("#panels").dataset.mode = el.dataset.view;
        for (const b of document.querySelectorAll("[data-view]")) b.ariaPressed = String(el === b);
      }),
  );
  document.addEventListener("keydown", (e) => {
    if ((e.target.tagName === "SELECT" && e.code !== "Space") || e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.code === "Space") play.click();
    else if (e.key === "ArrowLeft") step(frame - 1);
    else if (e.key === "ArrowRight") step(frame + 1);
    else return;
    e.preventDefault();
  });
  requestAnimationFrame(() => {
    toggle(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    requestAnimationFrame(tick);
  });
}
start().catch((e) => {
  $("#time").textContent = e.message;
});
