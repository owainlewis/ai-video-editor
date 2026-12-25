import React from "react";
import {
  AbsoluteFill,
  Composition,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
  cancelRender,
} from "remotion";

const white = "#f7f8fa",
  ink = "#17191c",
  clay = "#e58c69",
  prompt = "Review this PR in parallel.";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
const ramp = (f, s, d) => interpolate(f, [s, s + d], [0, 1], clamp);
const ease = (f, s, d) => interpolate(f, [s, s + d], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
for (const [name, file, weight] of [
  ["Inter", "Inter-Bold.ttf", "700"],
  ["JetBrains Mono", "JetBrainsMono-Regular.ttf", "400"],
]) {
  const handle = delayRender("Load " + name);
  new FontFace(name, "url(" + staticFile(file) + ")", { weight })
    .load()
    .then((font) => {
      document.fonts.add(font);
      continueRender(handle);
    })
    .catch(cancelRender);
}
function Title({ s, y, size, color = white, p }) {
  return (
    <text
      x={540}
      y={y + 45 * (1 - p)}
      textAnchor="middle"
      fontFamily="Inter"
      fontWeight={700}
      fontSize={size}
      letterSpacing={-size * 0.055}
      fill={color}
      opacity={p}
    >
      {s}
    </text>
  );
}

function Terminal({ f }) {
  const enter = ease(f, 72, 12),
    scale = 0.91 + 0.09 * enter + 0.045 * ramp(f, 72, 96);
  const n = Math.floor(ramp(f, 83, 45) * prompt.length);
  return (
    <g transform={`translate(540 ${960 + 70 * (1 - enter)}) scale(${scale}) translate(-470 -307)`} opacity={enter}>
      <rect y="10" width="940" height="614" rx="32" opacity=".25" />
      <rect width="940" height="614" rx="32" fill="#151514" stroke="#474644" strokeWidth="2" />
      {["#f36961", "#f6be50", "#61c45a"].map((color, i) => (
        <circle key={i} cx={45 + i * 37} cy="43" r={11} fill={color} />
      ))}
      <g fontFamily="JetBrains Mono">
        <text x="470" y="52" fill="#b1b1ad" textAnchor="middle" fontSize="25">
          studio — claude
        </text>
        <image href={staticFile("claude-code.png")} x="48" y="145" width="126" height="96" />
        <text x="216" y="163" fontSize="33" fill={white}>
          Claude Code
        </text>
        <text x="216" y="211" fontSize="28" fill="#aba9a5">
          Opus · Claude Max
        </text>
        <text x="216" y="255" fontSize="28" fill="#aba9a5">
          ~/code/studio
        </text>
        <path d="M38 328H902 M38 434H902" stroke="#676761" strokeWidth="2" />
        <text x="42" y="391" fontSize="28" fill={white}>
          {">"}
        </text>
        <text x="82" y="391" fontSize="28" fill={white}>
          {prompt.slice(0, n)}
        </text>
        {f < 135 && <rect x={82 + n * 16.8} y="364" width="16" height="34" fill={white} />}
        <g opacity={ease(f, 135, 8)}>
          <path
            d="M0 -11V11 M-11 0H11 M-8 -8L8 8 M-8 8L8 -8"
            fill="none"
            stroke={clay}
            strokeWidth="3"
            transform={`translate(54 499) rotate(${f * 4})`}
          />
          <text x="82" y="510" fontSize="28" fill={clay}>
            {f < 149 ? "Reading changes…" : "Running 3 agents…"}
          </text>
        </g>
      </g>
    </g>
  );
}

function Junction({ i, f }) {
  const x = 220 + i * 320,
    label = ["Code", "Tests", "Docs"][i];
  const icon = [
    "M-16 -24L-44 0L-16 24M16 -24L44 0L16 24M8 -36L-8 36",
    "M-18 -36H18M-11 -36V-10L-35 29Q-40 38 -28 38H28Q40 38 35 29L11 -10V-36M-23 12H23",
    "M-28 -38H9L28 -19V38H-28ZM9 -38V-19H28M-13 -3H11M-13 12H4",
  ][i];
  const start = 183 + i * 4,
    p = ramp(f, start, 19),
    q = ramp(f, 225 + i * 3, 20),
    reveal = ease(f, start + 14, 11);
  const top = 540 * (1 - p) ** 2 * (1 + 2 * p) + x * p * p * (3 - 2 * p),
    back = x * (1 - q) ** 2 * (1 + 2 * q) + 540 * q * q * (3 - 2 * q);
  return (
    <g>
      <path
        d={`M540 649 C540 729 ${x} 810 ${x} 890 M${x} 1085 C${x} 1164 540 1244 540 1323`}
        stroke="#9d9c96"
        fill="none"
        strokeWidth="2.7"
        opacity={ease(f, 176, 10)}
      />
      {p > 0 && p < 1 && <circle cx={top} cy={649 + 241 * p} r={10} fill={ink} />}
      {q > 0 && q < 1 && <circle cx={back} cy={1085 + 238 * q} r={10} fill={ink} />}
      <g transform={`translate(${x} ${975 + 20 * (1 - reveal)}) scale(${0.86 + 0.14 * reveal})`} opacity={reveal}>
        <rect x="-126" y="-91" width="252" height="201" rx="20" fill="#faf9f5" stroke={ink} strokeWidth="3" />
        <path
          d={icon}
          transform="translate(0 -21)"
          fill="none"
          stroke={ink}
          strokeWidth="6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <text
          textAnchor="middle"
          y="74"
          fontFamily="Inter"
          fontWeight="700"
          fontSize="41"
          letterSpacing="-2"
          fill={ink}
        >
          {label}
        </text>
      </g>
    </g>
  );
}
const grid = Array.from({ length: 28 }, (_, i) => `M${72 * i} 0V1920M0 ${72 * i}H1080`).join("");
function Diagram({ f }) {
  return (
    <g>
      <path d={grid} fill="none" stroke="#18181b" strokeWidth="1" opacity=".068" />
      <Title s="Three agents." y={362} size={130} color={ink} p={ease(f, 168, 14)} />
      <g
        transform={`translate(540 960) scale(${0.96 + 0.07 * ramp(f, 168, 102)}) translate(-540 -960)`}
        fontFamily="Inter"
        fontWeight="700"
        letterSpacing="-2"
        textAnchor="middle"
      >
        {[0, 1, 2].map((i) => (
          <Junction key={i} f={f} i={i} />
        ))}
        <g opacity={ease(f, 171, 11)}>
          <rect x="349" y="539" width="382" height="110" rx="55" fill={ink} />
          <text x="540" y="609" fill={white} fontSize="41">
            Pull request
          </text>
        </g>
        <g opacity={ease(f, 241, 13)}>
          <circle cx="540" cy="1390" r="67" fill={ink} />
          <path
            d="M511 1391l20 20 39 -43"
            fill="none"
            stroke={white}
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="540" y="1537" fontSize="45" fill={ink}>
            Review
          </text>
        </g>
      </g>
    </g>
  );
}
function Ribbons({ f }) {
  const t = ramp(f, 270, 102),
    strokes = [];
  for (let group = 0; group < 3; group++)
    for (let j = 0; j < 60; j++) {
      const v = (j - 30) / 30,
        tick = ((j * 13 + group * 7) * 0.013 + t * 0.84) % 1;
      let line = "",
        cx,
        cy;
      for (let k = 0; k <= 100; k++) {
        const u = k / 100,
          z = 255 + u * 2500 - t * 175,
          phase = group * 2.094395 + u * 4.9 + t * 2.5 + v * (0.25 + 0.48 * Math.sin(8 * u + t * 5));
        const radius = (358 + 110 * Math.cos(u * 9 + t * 4 + v) + v * 41) * (1 - u ** 4);
        const x = 540 + ((radius * Math.cos(phase) - 100 * Math.sin(t * 5 + u * 3)) * 1180) / z;
        const y = 960 + ((radius * Math.sin(phase) + 110 * Math.cos(u * 3 - t * 4)) * 1180) / z;
        line += (k === 0 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
        if (k === Math.floor(tick * 100)) {
          cx = x;
          cy = y;
        }
      }
      const tone = [clay, "#f3ead7", "#bcc9d6"][group];
      strokes.push(
        <g key={group * 60 + j}>
          <path
            d={line}
            stroke={tone}
            fill="none"
            strokeWidth={j % 9 === 0 ? 2.4 : 1.2}
            opacity={0.14 + 0.32 * (1 - Math.abs(v))}
          />
          <circle cx={cx} cy={cy} r={1.3 + 3 * (1 - tick)} fill={tone} opacity=".94" />
        </g>,
      );
    }
  return (
    <g>
      {strokes}
      <Title s="In parallel." y={1450} size={140} p={ease(f, 282, 16)} />
    </g>
  );
}
const shots = [
  [0, 30, 213, 1],
  [30, 42, 155, 1],
  [72, 96, 60, 0.34],
  [372, 78, 280, 0.58],
];
const plate = (name, x = -36, y = -48) => (
  <Img
    src={staticFile(name + ".png")}
    style={{ position: "absolute", left: x, top: y, width: 1152, height: 2016 }}
  />
);

function Reel() {
  const f = useCurrentFrame(),
    onPaper = f >= 168 && f < 270,
    onCarbon = f >= 270 && f < 372;
  return (
    <AbsoluteFill style={{ background: "#07080a" }}>
      {shots.map(([from, duration, trim, rate]) => (
        <Sequence key={from} from={from} durationInFrames={duration}>
          <OffthreadVideo
            muted
            src={staticFile("desk.mp4")}
            trimBefore={trim}
            playbackRate={rate}
            style={{ width: 1080, height: 1920, transform: "scale(" + (3.2 + 0.0031 * (f - from)) + ")" }}
          />
        </Sequence>
      ))}
      {onPaper ? (
        plate("paper")
      ) : onCarbon ? (
        plate("carbon")
      ) : (
        <>
          <AbsoluteFill style={{ background: "#07080a", opacity: f >= 72 && f < 168 ? 0.52 : 0.19 }} />
          {plate("lens")}
        </>
      )}
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute" }}>
        {f < 72 ? (
          <Title s="One prompt." size={142} y={993} p={ease(f, 2, 16)} />
        ) : f < 168 ? (
          <Terminal f={f} />
        ) : onPaper ? (
          <Diagram f={f} />
        ) : onCarbon ? (
          <Ribbons f={f} />
        ) : (
          <Title s="One review." size={145} y={993} p={ease(f, 372, 15)} />
        )}
      </svg>
      {plate("grain", -((f * 23) % 72), -((f * 37) % 96))}
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <Composition id="Parallel" component={Reel} fps={30} width={1080} height={1920} durationInFrames={450} />
));
