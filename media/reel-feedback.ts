import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { verdict, type Ratings, type Verdict } from "../engine/reel-library.ts";
import { readJson, writeJson } from "./tools.ts";

const path = (broll: string) => join(broll, "..", "reel-feedback.json");
export function readFeedback(broll: string): Ratings {
  const file = path(broll);
  if (!existsSync(file)) return {};
  return z.record(z.string(), verdict).parse(readJson(file));
}
export function rate(broll: string, key: string, rating: Verdict | null) {
  const ratings = readFeedback(broll);
  if (rating) ratings[key] = rating;
  else delete ratings[key];
  writeJson(path(broll), ratings);
  return ratings;
}
