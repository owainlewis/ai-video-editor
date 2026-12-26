import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Player } from "@remotion/player";
import { Orchestration } from "./Orchestration.jsx";
import score from "./score.json";

const player = React.createRef();
flushSync(() =>
  createRoot(document.querySelector("main")).render(
    <Player
      ref={player}
      component={Orchestration}
      compositionWidth={1280}
      compositionHeight={720}
      fps={score.fps}
      durationInFrames={score.fps * score.seconds}
      style={{ width: 1280, height: 720 }}
    />,
  ),
);
window.seekFrame = (frame) => flushSync(() => player.current.seekTo(frame));
