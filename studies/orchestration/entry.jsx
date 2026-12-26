import React from "react";
import { Composition, registerRoot } from "remotion";
import { Orchestration } from "./Orchestration.jsx";
import score from "./score.json";

registerRoot(() => (
  <Composition
    id="Orchestration"
    component={Orchestration}
    width={1280}
    height={720}
    fps={score.fps}
    durationInFrames={score.fps * score.seconds}
  />
));
