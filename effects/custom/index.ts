// Motion graphics designed for one video's argument (Owain, 2026-10-25). The library is a starting
// kit, not a limit: when a line deserves its own picture, draw it here and use it from the plan as
// { "kind": "custom", "name": "<key>", "props": {...}, "at": ["spoken", "beats"] }.
// A good one that recurs graduates into the schema as a kind of its own.
// Every component gets the shot, the time, its props, the spoken times of its `at` beats, and the box
// it is drawn in (`panel` true inside a split's panel, where the paper shows and the speaker stays).
//
// The motion lab (2026-11-27): bolder takes built from the reels Owain sent (research/reels/LAB.md),
// tried in projects/lab-*, each graduating to the kit once Owain picks it twice.
import type React from "react";
import type { ResolvedShot } from "../../engine/schema";
import { AgentPipe } from "./agentpipe";
import { Arch } from "./arch";
import { BranchGuard } from "./branchguard";
import { Dag } from "./dag";
import { Delta } from "./delta";
import { FanOut } from "./fanout";
import { Hero } from "./hero";
import { LogoStage } from "./logostage";
import { Loop } from "./loop";
import { MeetingCall } from "./meetingcall";
import { Morph } from "./morph";
import { Sandbox } from "./sandbox";
import { T3App } from "./t3app";
import { VoiceSignal } from "./voicesignal";

export type CustomProps = { shot: ResolvedShot; time: number; props: Record<string, unknown>; times: number[]; width: number; height: number; panel: boolean };
export const CUSTOM: Record<string, React.FC<CustomProps>> = {
  agentpipe: AgentPipe,
  arch: Arch,
  branchguard: BranchGuard,
  dag: Dag,
  delta: Delta,
  fanout: FanOut,
  hero: Hero,
  logostage: LogoStage,
  loop: Loop,
  meetingcall: MeetingCall,
  morph: Morph,
  sandbox: Sandbox,
  t3app: T3App,
  voicesignal: VoiceSignal,
};
// Drawn to hold still: the frame stays put and only the parts change. A component that does joins
// this set by its key.
export const STILL = new Set<string>(["agentpipe", "arch", "branchguard", "dag", "delta", "fanout", "loop", "meetingcall", "sandbox", "voicesignal"]);
