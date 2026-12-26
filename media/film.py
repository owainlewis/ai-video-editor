# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10", "numpy>=1.26"]
# ///
"""Local word-anchored reel previews. All paths in the cut are relative to the plan."""

import argparse
import json
import math
import subprocess as sp
import tempfile
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

FPS, HZ = 24, 48000
FF = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y"]
GOLD, WHITE = "#ffdc83", "#fffdf5"


def timeline(plan):
    """Keep adjacent phrases sample-continuous. Round only at actual edits."""
    if not plan["takes"] or plan.get("style", "essay") not in ("essay", "demo"):
        raise ValueError("Provide takes and use essay or demo")
    clips, anchors, cues = [], {}, []
    cursor = 0
    for clip in plan["takes"]:
        phrases = clip["phrases"]
        if not phrases:
            raise ValueError("Each take needs a phrase")
        start = phrases[0][0]
        length = clip["out"] - start
        frames = math.ceil(length * FPS - 1e-8)
        if start < 0 or frames < 1:
            raise ValueError("Invalid take")
        clips.append((cursor, frames, start, length))
        prev = -1
        for src, text in phrases:
            frame = cursor + round((src - start) * FPS)
            if frame <= prev or frame >= cursor + frames or src >= clip["out"] or not text.strip():
                raise ValueError(f"Invalid timing for {text}")
            anchors.setdefault(text, []).append(frame)
            cues.append((frame, text))
            prev = frame
        cursor += frames
        pause = round(clip.get("pause", 0) * FPS)
        if clip.get("pause", 0) < 0:
            raise ValueError("Negative pause")
        if pause:
            cues.append((cursor, ""))
            cursor += pause

    def position(event):
        hits = anchors.get(event["on"], [])
        if len(hits) != 1:
            raise ValueError(f"Missing or ambiguous phrase: {event['on']}")
        frame = hits[0] + event.get("offset", 0)
        if not isinstance(frame, int) or not 0 <= frame < cursor:
            raise ValueError(f"Cue outside film: {event}")
        return frame

    shots = [(position(s), s) for s in plan["shots"]]
    for _, shot in shots:
        layout = shot["layout"]
        if shot.get("mode") not in (None, "end", "shout", "punch"):
            raise ValueError(f"Unknown mode on {shot['on']}")
        if layout in ("paper", "document", "search", "pile", "queue"):
            limit = 3 if layout in ("paper", "document") else 5
            if not 1 <= len(shot.get("cards", [])) <= limit:
                raise ValueError(f"{layout} needs 1 to {limit} cards")
        if layout == "queue" and len(shot["cards"]) == 1:
            raise ValueError("A queue needs at least two cards")
    if not shots or shots[0][0] != 0 or any(a >= b for (a, _), (b, _) in zip(shots, shots[1:])):
        raise ValueError("Shots must start on the first frame and advance")
    return cursor, clips, cues, shots, position


def decode(file, start, length):
    data = sp.check_output(
        FF
        + [
            "-ss",
            str(start),
            "-i",
            str(file),
            "-t",
            str(length),
            "-vn",
            "-ar",
            str(HZ),
            "-ac",
            "2",
            "-f",
            "f32le",
            "-",
        ]
    )
    audio = np.frombuffer(data, np.float32).reshape(-1, 2)
    if not len(audio):
        raise ValueError(f"Empty audio at {start} in {file}")
    return audio


def mix(path, plan, frames, clips, position, asset):
    track = np.zeros((frames * HZ // FPS, 2), np.float32)

    def add(frame, samples, gain, fade_in, fade_out):
        i = frame * HZ // FPS
        s = samples[: len(track) - i] * gain
        for section, seconds in [(s, fade_in), (s[::-1], fade_out)]:
            n = min(len(s), round(seconds * HZ))
            if n > 0:
                section[:n] *= np.linspace(0, 1, n)[:, None]
        track[i : i + len(s)] += s

    for frame, _, start, length in clips:
        voice = decode(asset(plan["source"]), start, length)
        if len(voice) < (length - 0.05) * HZ:
            raise ValueError("Take runs beyond the recording")
        add(frame, voice, 1, 0.004, 0.008)
    if np.max(np.abs(track)) < 0.0001:
        raise ValueError("Silent recording")
    track *= 0.78 / np.max(np.abs(track))
    for sound in plan.get("sounds", []):
        f = position(sound)
        end = position(sound["until"]) if "until" in sound else frames
        duration = min((end - f) / FPS, sound.get("length", frames / FPS))
        if duration <= 0:
            raise ValueError("Invalid sound duration")
        samples = decode(asset(sound["file"]), sound.get("start", 0), duration)
        gain = 10 ** (sound["peak"] / 20) / max(0.0001, np.max(np.abs(samples)))
        add(f, samples, gain, sound.get("attack", 0.002), sound.get("release", 0.04))
    track /= max(1.0, np.max(np.abs(track)) / 0.97)
    with wave.open(str(path), "wb") as wav:
        wav.setparams((2, 2, HZ, 0, "NONE", "NONE"))
        wav.writeframes((track.clip(-0.97, 0.97) * 32767).astype("<i2").tobytes())


def footage(file, start, count, size, crop=None, x=0.5, y=0.5):
    """Decode only the visible area. Preserve aspect and original colour."""
    w, h = size
    filters = ["fps=24"]
    if crop:
        filters.append("crop=" + ":".join(str(int(v)) for v in crop))
    filters += [
        f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos",
        f"crop={w}:{h}:(iw-ow)*{float(x)}:(ih-oh)*{float(y)}",
    ]
    cmd = FF + [
        "-ss",
        str(start),
        "-threads",
        "3",
        "-i",
        str(file),
        "-an",
        "-vf",
        ",".join(filters),
        "-frames:v",
        str(count),
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
    ]
    with sp.Popen(cmd, stdout=sp.PIPE) as reader:
        try:
            for n in range(count):
                data = reader.stdout.read(w * h * 3)
                if len(data) != w * h * 3:
                    raise ValueError(f"Short video: {file} at {start} + {n}/{count} frames")
                yield Image.frombytes("RGB", size, data)
            if reader.wait():
                raise RuntimeError(f"Decoder failed for {file}")
        finally:
            reader.stdout.close()
            if reader.poll() is None:
                reader.terminate()


def presenter(clips, plan, asset, size):
    for frame, frames, start, _ in clips:
        yield from enumerate(
            footage(asset(plan["source"]), start, frames, size, plan.get("crop"), plan.get("x", 0.5)), frame
        )


def ease(v):
    return 1 - (1 - max(0, min(1, v))) ** 4


@lru_cache(maxsize=64)
def font(path, size):
    return ImageFont.truetype(path, size)


def label(pic, xy, word, face, size, color=WHITE, limit=0.87, shadow=False, align="mm"):
    # Use the same point size across shots, including over live action.
    if not word:
        return
    w = pic.width
    xy = tuple(round(z * w) for z in xy)
    f = font(face, round(size * w))
    width = f.getlength(word)
    if width > w * limit:
        f = font(face, max(1, int(f.size * w * limit / width)))
    if shadow:
        a = Image.new("L", pic.size)
        ImageDraw.Draw(a).text(xy, word, font=f, fill=235, anchor=align, stroke_width=round(w * 0.004))
        pic.paste((5, 4, 3), (0, round(0.003 * w)), a.filter(ImageFilter.GaussianBlur(w * 0.007)))
    ImageDraw.Draw(pic).text(xy, word, font=f, fill=color, anchor=align)


def sheet(pic, card, x, y, angle):
    layer = card.convert("RGBA").rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    pos = (round((x) * pic.width - layer.width / 2), round(y * pic.width - layer.height / 2))
    shade = (
        layer.getchannel("A").point(lambda p: p * 0.52).filter(ImageFilter.GaussianBlur(pic.width * 0.015))
    )
    pic.paste((0, 0, 0), (pos[0], pos[1] + round(0.013 * pic.width)), shade)
    pic.paste(layer, pos, layer)


def objects(pic, s, n, faces):
    """A stack accumulates, search narrows, the paper list becomes a file."""
    w = pic.width
    kind = s["layout"]
    serif, bold, mono = faces["italic"], faces["bold"], faces["mono"]
    lines = s["cards"]
    if kind == "queue":
        # Follow the same numbered sheets as they reach a single review slot.
        d = ImageDraw.Draw(pic)
        d.rounded_rectangle(
            (0.665 * w, 0.235 * w, 0.907 * w, 0.58 * w),
            radius=0.015 * w,
            outline=GOLD,
            width=round(0.003 * w),
        )
        label(pic, (0.785, 0.681), s["title"], serif, 0.054, GOLD)
        for i in range(len(lines)):
            q = ease((n - i * 4 + 1) / 14)
            if q <= 0:
                break
            center = 0.786 if i == 0 else 0.638 - i * 0.13
            x = -0.15 + q * (center + 0.15)
            c = Image.new("RGB", (round(0.198 * w), round(0.27 * w)), "#f4f2e9")
            label(c, (0.5, 0.452), f"{i + 1:02}", mono, 0.332, "#22201d")
            dc = ImageDraw.Draw(c)
            for j in range(3):
                dc.rectangle(
                    (
                        0.16 * c.width,
                        (0.79 + 0.13 * j) * c.width,
                        (0.78 - j * 0.105) * c.width,
                        (0.84 + 0.13 * j) * c.width,
                    ),
                    fill=["#83aa88", "#cc897d", "#83aa88"][j],
                )
            if i:
                c = c.resize((round(w * 0.115), round(w * 0.16)), Image.Resampling.LANCZOS)
            sheet(pic, c, x, 0.407, -12 * (1 - q))
        if n > 17:
            label(pic, (0.313, 0.681), "Waiting", serif, 0.054)
    elif kind == "pile":
        label(pic, (0.5, 0.34), s["title"], serif, 0.067, GOLD)
        for i, text in enumerate(lines):
            q = ease((n - 6 * i + 1) / 9)
            if q <= 0:
                break
            c = Image.new("RGB", (round(w * 0.80), round(w * 0.275)), "#f4f2e9")
            d = ImageDraw.Draw(c)
            d.rectangle((0, 0, c.width - 1, c.height - 1), outline="#c7c4ba", width=max(1, w // 500))
            label(c, (0.05, 0.073), f"PR {i + 1:02}", mono, 0.037, "#5f5950", align="lm")
            label(c, (0.277, 0.071), text, bold, 0.052, "#191815", limit=0.68, align="lm")
            for j, length in enumerate([0.52, 0.34, 0.21]):
                d.rectangle(
                    (
                        int(0.065 * c.width),
                        int((0.19 + j * 0.024) * c.width),
                        int((0.065 + length) * c.width),
                        int((0.204 + j * 0.024) * c.width),
                    ),
                    fill=["#83aa88", "#cc897d", "#83aa88"][j],
                )
            sheet(
                pic,
                c,
                0.5 + (1 - q) * 0.65,
                0.61 + i * 0.133 + (1 - q) * 0.4,
                [2, -1, 1, -2, 2][i % 5] - 22 * (1 - q),
            )
    elif kind == "search":
        d = ImageDraw.Draw(pic)
        d.ellipse((0.11 * w, 0.407 * w, 0.152 * w, 0.449 * w), outline=WHITE, width=max(2, round(0.005 * w)))
        d.line((0.146 * w, 0.443 * w, 0.17 * w, 0.47 * w), fill=WHITE, width=max(2, round(0.005 * w)))
        label(pic, (0.22, 0.44), s["title"][: n // 2 + 1] + "|", mono, 0.062, limit=0.68, align="lm")
        for i, text in enumerate(lines):
            q = ease((n - i * 4) / 9)
            if not q:
                break
            color = GOLD if i == min(len(lines) - 1, n // 6) else WHITE
            label(pic, (0.105 + (1 - q) * 0.55, 0.64 + 0.128 * i), text, bold, 0.056, color, 0.82, align="lm")
    else:
        paper = kind == "paper"
        c = Image.new("RGB", (round(w * 0.83), round(w * 0.89)), "#f8f4e8" if paper else "#191b1e")
        ink = "#211f1c" if paper else WHITE
        label(
            c,
            (0.08, 0.094),
            s["subtitle"].upper() if paper else "SKILL.md",
            mono,
            0.046,
            ink if paper else GOLD,
            align="lm",
        )
        label(
            c,
            (0.08, 0.252),
            s["title"] if paper else "# " + s["title"],
            serif if paper else mono,
            0.12,
            ink,
            align="lm",
        )
        for i, line in enumerate(lines):
            if paper and n < i * 5:
                break
            y = 0.465 + i * 0.158
            label(c, (0.08, y), str(i + 1) + ".", mono, 0.043, ink if paper else GOLD, align="lm")
            shown = line if paper else line[: max(0, round((n - 6 - 12 * i) * 2.4))]
            label(c, (0.18, y), shown, bold if paper else mono, 0.052, ink, 0.77, align="lm")
        if not paper:
            label(c, (0.08, 0.944), "_" if n % 20 < 13 else "", mono, 0.06, GOLD, align="lm")
        q = ease((n + 1) / 9)
        sheet(pic, c, 0.50, 0.83 + (1 - q) * 0.36, 3 - n * 0.057 if paper else 0)


def draw(pic, s, n, caption, faces, style):
    mode = s.get("mode")
    if s["layout"] in ("paper", "document", "search", "pile", "queue"):
        objects(pic, s, n, faces)
    if "title" in s and s["layout"] == "split":
        label(pic, (0.49, 0.419), s["title"], faces["italic"], 0.196, shadow=True)
        label(pic, (0.5, 0.254), " ".join(s["subtitle"]), faces["bold"], 0.04, WHITE, shadow=True)
    if mode == "end":
        title = s["title"]
        label(
            pic,
            (0.5, 0.89),
            title[: int(len(title) * ease((n + 1) / 19))],
            faces["italic"],
            0.059,
            shadow=True,
        )
    elif mode == "punch":
        label(pic, (0.5, 0.89), caption, faces["italic"], 0.076, GOLD)
    elif mode == "shout":
        label(pic, (0.5, 0.89), caption.upper(), faces["bold"], 0.127, shadow=True)
    elif style == "demo":
        y = {"window": 1.402, "split": 0.884, "full": 0.884}.get(s["layout"], 1.46)
        label(pic, (0.5, y), caption.upper(), faces["narrow"], 0.083, shadow=True)
    else:
        y = {"pile": 1.46, "split": 1.45, "queue": 1.45, "window": 1.405}.get(s["layout"], 1.236)
        label(pic, (0.5, y), caption, faces["italic"], 0.062, GOLD, shadow=True)
    if s.get("flash") and n < 3:
        pic = Image.blend(pic, Image.new("RGB", pic.size, "#ffeace"), [0.50, 0.17, 0.04][n])
    return pic


def caption_at(cues, index, shot):
    # The opening headline stays up across a breath. Never replay an earlier word.
    text = cues[index][1]
    if not text and index and shot.get("mode") == "shout":
        return cues[index - 1][1]
    return text


def pictures(plan, asset, frames, clips, cues, shots, w):
    h = w * 16 // 9
    size = (w, h)
    faces = {key: str(asset(path)) for key, path in plan["fonts"].items()}
    camera = presenter(clips, plan, asset, (w, round(w * 0.89)))
    next_frame, person = next(camera)
    previous = None
    cue = 0
    for i, (first, s) in enumerate(shots):
        end = shots[i + 1][0] if i + 1 < len(shots) else frames
        span = end - first
        kind = s["layout"]
        if kind not in ("full", "split", "black", "window", "pile", "search", "paper", "document", "queue"):
            raise ValueError(f"Unknown layout {kind}")
        inset = (w, h // 2) if kind == "split" else size
        if kind in ("split", "full") or s.get("file"):
            if s.get("still"):
                source = Image.open(asset(s["file"])).convert("RGB")
            else:
                video = footage(
                    asset(s["file"]), s.get("start", 0), span, inset, x=s.get("x", 0.5), y=s.get("y", 0.5)
                )
        for f in range(first, end):
            while next_frame is not None and f >= next_frame:
                previous = person
                next_frame, person = next(camera, (None, None))
            while cue + 1 < len(cues) and cues[cue + 1][0] <= f:
                cue += 1
            n = f - first
            pic = Image.new("RGB", size, "#090908" if kind in ("black", "window") else "#121315")
            if kind in ("split", "full") or s.get("file"):
                if s.get("still"):
                    zoom = 1 + 0.16 * ease(n / span)
                    crop = ImageOps.fit(
                        source,
                        tuple(round(t * zoom) for t in inset),
                        centering=tuple(s.get("focus", [0.5, 0.5])),
                    )
                    pic.paste(ImageOps.fit(crop, inset))
                else:
                    layer = next(video)
                    if kind not in ("split", "full"):
                        layer = layer.filter(ImageFilter.GaussianBlur(w * 0.017)).point(lambda v: v * 0.56)
                    pic.paste(layer)
            if kind in ("split", "queue"):
                pic.paste(previous, (0, h // 2))
            elif kind == "window":
                height = round(w * 0.83)
                band = ImageOps.fit(previous, (w, height))
                mask = Image.new("L", band.size)
                ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, height - 1), radius=w * 0.035, fill=255)
                pic.paste(band, (0, (h - height) // 2), mask)
            yield draw(pic, s, n, caption_at(cues, cue, s), faces, plan.get("style", "essay"))


def preview(path, output, width):
    plan = json.loads(path.read_text())

    def asset(name):
        item = (path.parent / Path(name).expanduser()).resolve(strict=True)
        if not item.is_file():
            raise ValueError(name)
        return item

    frames, clips, cues, shots, position = timeline(plan)
    output.parent.mkdir(exist_ok=True, parents=True)
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        music = Path(tmp) / "mix.wav"
        mix(music, plan, frames, clips, position, asset)
        movie = Path(tmp) / "preview.mp4"
        cmd = FF + [
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{width}x{width * 16 // 9}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-i",
            str(music),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-threads",
            "5",
            "-af",
            "loudnorm=I=-15:TP=-2:LRA=7",
            "-ar",
            "48000",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(movie),
        ]
        with sp.Popen(cmd, stdin=sp.PIPE) as writer:
            for pic in pictures(plan, asset, frames, clips, cues, shots, width):
                writer.stdin.write(pic.tobytes())
        if writer.returncode:
            raise RuntimeError("Encoder failed")
        output.hardlink_to(movie)
    print(f"{len(shots)} shots, {frames / FPS:.2f}s: {output}")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("plan", type=Path)
    cli.add_argument("out", type=Path)
    cli.add_argument("--width", type=int, default=1080, choices=(540, 1080))
    args = cli.parse_args()
    preview(args.plan, args.out, args.width)
