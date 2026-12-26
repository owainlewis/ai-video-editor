import { Player, Thumbnail } from "@remotion/player";
import React, { useEffect, useRef, useState } from "react";
import { compositionFor } from "../effects/canvas";
import { cardPlan, settledTime } from "../effects/preview";
import { mediaPath, type Reference, type ReferenceInput } from "../engine/references";
import { component } from "./Gallery";
type Split = Extract<ReferenceInput, { kind: "split" }>;
type Branch = Extract<Split["graphic"], { kind: "branches" }>;
// Use the media clock, so scrubbing and paused frames also show the right path.
function Diagram({ art, time }: { art: Branch; time: number }) {
  const p = Math.max(0, Math.min(1, (time - art.reveal) / 0.42));
  const a = 1 - (1 - p) ** 3;
  return (
    <svg className="ref-art" viewBox="0 0 1080 864" aria-label={art.title}>
      <rect x="158" y="118" width="764" height="194" rx="17" fill="white" stroke="#909e97" strokeWidth="2" />
      <text
        x="540"
        y="222"
        dominantBaseline="middle"
        textAnchor="middle"
        fill="#17231f"
        fontWeight="600"
        fontSize={Math.min(82, 790 / Math.max(1, art.title.length))}
        letterSpacing="-.04em"
      >
        {art.title}
      </text>
      <path
        d="M298 559 C298 435 540 435 540 312 C540 435 782 435 782 559"
        stroke="#909e97"
        strokeWidth="4"
        fill="none"
      />
      <path d="M298 559 C298 435 540 435 540 312" stroke="#16493b" strokeWidth="6" opacity={a} fill="none" />
      {art.lines.map((line, i) => {
        const x = i ? 782 : 298;
        const chosen = !i && time >= art.reveal;
        return (
          <g key={i} opacity={i ? 1 - 0.5 * a : 1}>
            <rect
              x={x - 206}
              y="559"
              width="412"
              height="166"
              rx="17"
              fill={chosen ? "#dcebe2" : "white"}
              stroke={chosen ? "#16493b" : "#909e97"}
              strokeWidth={chosen ? 4 : 2}
            />
            <text
              x={x}
              y="649"
              dominantBaseline="middle"
              textAnchor="middle"
              fontFamily="monospace"
              fontSize={Math.min(66, 560 / Math.max(1, line.length))}
              fill="#17231f"
            >
              {line}
            </text>
          </g>
        );
      })}
      {p > 0 && (
        <circle
          cx={298 + 242 * a * a * (3 - 2 * a)}
          cy={559 - 247 * (1.5 * a - 1.5 * a * a + a * a * a)}
          r="13"
          fill="#16493b"
        />
      )}
    </svg>
  );
}

function LiveCard({
  data,
  active,
  large,
}: {
  data: Extract<ReferenceInput, { kind: "component" }>;
  active: boolean;
  large: boolean;
}) {
  try {
    const plan = cardPlan(data.card, data.canvas, data.theme, data.longest);
    const { width, height } = compositionFor(plan.canvas);
    const settings = {
      component: component(plan),
      inputProps: plan,
      durationInFrames: Math.max(1, Math.round(plan.duration * plan.fps)),
      fps: plan.fps,
      compositionWidth: width,
      compositionHeight: height,
      style: { width: "100%", aspectRatio: width / height },
      acknowledgeRemotionLicense: true,
      errorFallback: () => <span>Preview unavailable</span>,
    };
    return active || large ? (
      <Player {...settings} controls={large} autoPlay loop />
    ) : (
      <Thumbnail
        {...settings}
        frameToDisplay={Math.min(settings.durationInFrames - 1, Math.round(settledTime(plan.shots[0]) * plan.fps))}
      />
    );
  } catch {
    return <span>Component unavailable</span>;
  }
}

function Film({
  source,
  data,
  active,
  large,
  still,
}: {
  source: Extract<ReferenceInput, { kind: "image" | "video" }>;
  data: Extract<ReferenceInput, { kind: "image" | "video" }> | Split;
  still?: string;
  active: boolean;
  large: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [error, setError] = useState(false);
  const { start, end } = data;
  const graphic = data.kind === "split" ? data.graphic : null;
  const poster = Math.min(
    end - 0.04,
    start + (graphic?.kind === "branches" ? graphic.reveal + 0.5 : Math.min(0.8, (end - start) * 0.3)),
  );
  useEffect(() => {
    const video = ref.current!;
    const begin = () => {
      if (
        !Number.isFinite(start) ||
        end <= start ||
        start < 0 ||
        start >= video.duration ||
        end > video.duration + 0.1
      ) {
        video.pause();
        return;
      }
      video.currentTime = large || active ? start : Math.max(0, poster);
      if (large || active) void video.play().catch(() => {});
      else video.pause();
    };
    if (video.readyState) begin();
    else video.addEventListener("loadedmetadata", begin, { once: true });
    return () => video.removeEventListener("loadedmetadata", begin);
  }, [source.file, start, end, active, large, poster]);
  useEffect(() => {
    const video = ref.current!;
    let frame = 0;
    const tick = () => {
      if (
        start >= 0 &&
        end > start &&
        start < video.duration &&
        (video.currentTime >= end || video.currentTime < start - 0.05) &&
        !video.seeking
      ) {
        video.currentTime = start;
        if (video.paused && (active || large) && end >= video.duration - 0.02) void video.play().catch(() => {});
      }
      if (graphic?.kind === "branches") setTime(video.currentTime - start);
    };
    const loop = () => {
      tick();
      if (!video.paused) frame = requestAnimationFrame(loop);
    };
    const play = () => {
      cancelAnimationFrame(frame);
      loop();
    };
    const hide = () => {
      if (document.hidden) video.pause();
    };
    document.addEventListener("visibilitychange", hide);
    video.addEventListener("timeupdate", tick);
    video.addEventListener("play", play);
    video.addEventListener("seeked", tick);
    video.addEventListener("ended", tick);
    if (!video.paused) play();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", hide);
      video.removeEventListener("timeupdate", tick);
      video.removeEventListener("play", play);
      video.removeEventListener("seeked", tick);
      video.removeEventListener("ended", tick);
    };
  }, [active, large, start, end, graphic?.kind]);

  return (
    <div className={graphic ? "ref-film ref-split" : "ref-film"}>
      {graphic?.kind === "branches" && (!graphic.then || time < graphic.then.at) ? (
        <Diagram art={graphic} time={time} />
      ) : (
        still && <img src={mediaPath(still)} alt="Reference excerpt" className="ref-art" />
      )}
      <video
        key={source.file}
        ref={ref}
        src={mediaPath(source.file)}
        muted={!large}
        playsInline
        controls={large}
        preload="metadata"
        onError={() => setError(true)}
      />
      {error && <span className="ref-fault">Cannot play this file</span>}
    </div>
  );
}

export function Preview({
  data,
  items,
  active = false,
  large = false,
}: {
  data: ReferenceInput;
  items: Reference[];
  active?: boolean;
  large?: boolean;
}) {
  if (data.kind === "link")
    return <span className="ref-site">{new URL(data.url).hostname.replace(/^www\./, "")} ↗</span>;
  if (data.kind === "image") return <img loading="lazy" src={mediaPath(data.file)} alt={data.title} />;
  if (data.kind === "component") return <LiveCard data={data} active={active} large={large} />;
  const source = data.kind === "split" ? items.find((i) => i.id === data.speaker) : data;
  if (source?.kind !== "video") return <span>Select a source video</span>;
  const stillId =
    data.kind !== "split" ? null : data.graphic.kind === "capture" ? data.graphic.image : data.graphic.then?.image;
  const image = items.find((i) => i.id === stillId);
  return (
    <Film
      key={source.file}
      source={source}
      data={data}
      large={large}
      active={active}
      still={image?.kind === "image" ? image.file : undefined}
    />
  );
}
