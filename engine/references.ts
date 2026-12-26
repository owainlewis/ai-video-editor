import { z } from "zod";

const text = z.string().trim().min(1).max(100);
const timing = z.number().nonnegative().finite();
const label = text.max(32);
const id = z.string().uuid();
const details = z.object({ title: text, note: z.string().trim().max(800).default("") });
export const mediaInfo = details.extend({
  kind: z.enum(["video", "image"]),
  file: z.string().regex(/^[a-f0-9-]{36}\.(mp4|mov|webm|jpg|jpeg|png|webp)$/),
  wide: z.boolean().default(false),
  duration: timing,
  start: timing.default(0),
  end: timing,
});
export const referenceInput = z
  .discriminatedUnion("kind", [
    mediaInfo.strict(),
    details
      .extend({
        kind: z.literal("link"),
        url: z
          .string()
          .trim()
          .max(2048)
          .url()
          .regex(/^https?:\/\//i),
      })
      .strict(),
    details
      .extend({
        kind: z.literal("component"),
        card: text,
        longest: z.boolean().optional(),
        canvas: z.enum(["reel", "youtube"]),
        theme: z.enum(["light", "black"]).optional(),
      })
      .strict(),
    details
      .extend({
        kind: z.literal("split"),
        speaker: id,
        start: timing,
        end: timing,
        graphic: z.discriminatedUnion("kind", [
          z
            .object({
              kind: z.literal("branches"),
              title: label,
              lines: z.tuple([label, label]),
              reveal: timing,
              then: z.object({ image: id, at: timing }).strict().optional(),
            })
            .strict(),
          z.object({ kind: z.literal("capture"), image: id }).strict(),
        ]),
      })
      .strict(),
  ])
  .superRefine((r, ctx) => {
    if (r.kind === "split" || r.kind === "video") {
      if (r.start >= r.end || (r.kind === "video" && r.end > r.duration))
        ctx.addIssue({ code: "custom", message: "Choose a start before the end, within the recording." });
      if (
        r.kind === "split" &&
        r.graphic.kind === "branches" &&
        r.graphic.then &&
        !(r.graphic.then.at > r.graphic.reveal && r.graphic.then.at < r.end - r.start)
      )
        ctx.addIssue({ code: "custom", message: "Cut to the image after the reveal and before the end." });
      if (r.kind === "split" && r.graphic.kind === "branches" && r.graphic.reveal >= r.end - r.start)
        ctx.addIssue({ code: "custom", message: "The reveal must fall inside the selected clip." });
    }
  });
export type ReferenceInput = z.infer<typeof referenceInput>;
export type Reference = ReferenceInput & { id: string };
export const mediaPath = (file: string) => "/api/references/media/" + file;
