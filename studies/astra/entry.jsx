import React, { useEffect, useState } from "react";
import { Composition, registerRoot, useDelayRender } from "remotion";
import { Astra } from "./Astra.jsx";
import { loadFont } from "./font.js";
import { fps, frames } from "./cues.js";

function Opening() {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading Inter"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadFont()
      .then(() => setReady(true))
      .catch(cancelRender);
  }, [cancelRender]);
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready, handle, continueRender]);
  return ready ? <Astra /> : null;
}

registerRoot(() => (
  <Composition
    id="AstraOpening"
    component={Opening}
    width={1920}
    height={1080}
    fps={fps}
    durationInFrames={frames}
  />
));
