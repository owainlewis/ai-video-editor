import { copyFileSync } from "node:fs";
import { PNG } from "pngjs";
import { stage } from "../stage.mjs";

stage(PNG, ".cache/reel/stage");
copyFileSync("/Library/Fonts/Antonio-Bold.ttf", ".cache/reel/stage/Antonio-Bold.ttf");
copyFileSync("/System/Library/Fonts/Supplemental/Georgia Italic.ttf", ".cache/reel/stage/Georgia-Italic.ttf");
