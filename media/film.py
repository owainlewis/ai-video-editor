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
    if not plan["takes"] or plan.get("style", "essay") not in ("essay", "demo", "seam"):
        raise ValueError("Provide takes and use essay, demo or seam")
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
        if shot.get("mode") not in (None, "end", "shout", "punch", "headline"):
            raise ValueError(f"Unknown mode on {shot['on']}")
        if "document" in shot and (
            layout != "split"
            or shot.get("mode") != "headline"
            or any(not isinstance(shot.get(k), str) or not shot[k].strip()
                   for k in ("file", "title", "subtitle", "document"))
        ):
            raise ValueError("A document needs a split headline with a background, title, subtitle and image path")
        if layout in ("paper", "document", "search", "pile", "queue"):
            limit = 3 if layout in ("paper", "document") else 5
            if not 1 <= len(shot.get("cards", [])) <= limit:
                raise ValueError(f"{layout} needs 1 to {limit} cards")
        if layout == "queue" and len(shot["cards"]) == 1:
            raise ValueError("A queue needs at least two cards")
    if not shots or shots[0][0] != 0 or any(a >= b for (a, _), (b, _) in zip(shots, shots[1:])):
        raise ValueError("Shots must start on the first frame and advance")
    for i, (first, shot) in enumerate(shots):
        if "stages" not in shot:
            continue
        stages = shot["stages"]
        if (
            shot["layout"] != "queue"
            or not isinstance(stages, list)
            or len(stages) != 3
            or not all(isinstance(v, str) and v.strip() for v in stages)
        ):
            raise ValueError("Supply three stage labels for a queue")
        if not isinstance(shot.get("release"), dict) or "on" not in shot["release"]:
            raise ValueError("Anchor the first release to a phrase")
        end = shots[i + 1][0] if i + 1 < len(shots) else cursor
        if end - first < 12 + 6 * (len(shot["cards"]) - 1):
            raise ValueError("Leave room for all queue tickets to arrive")
        if not first + 12 <= position(shot["release"]) <= end - 10:
            raise ValueError("Leave room to enter and exit the queue")
    plan_panels(shots, cursor, position)
    plan_marks(shots, cursor, position)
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


def queue_position(index, frame, release):
    """A single ticket clears review. The rest shift forward one place."""
    arrive = ease((frame - index * 6 + 1) / 12)
    advance = ease((frame - release + 1) / 10)
    # New work collects on the left. The centre slot holds a single ticket.
    before, after = max(0, 1 - index), max(0, 2 - index)
    lane = before + (after - before) * advance
    depth = max(0, index - 1 - advance)
    return 0.5 + (lane - 1) * 0.315 - (1 - arrive) * 0.67, 0.326 + depth * 0.108


def workflow(pic, shot, n, faces):
    w = pic.width
    for i, stage in enumerate(shot["stages"]):
        x = 0.185 + i * 0.315
        color = GOLD if i == 1 else WHITE
        label(pic, (x, 0.12), stage, faces["italic"], 0.056, color, limit=0.26)
        ImageDraw.Draw(pic).rounded_rectangle(
            ((x - 0.139) * w, 0.213 * w, (x + 0.139) * w, 0.439 * w),
            radius=0.014 * w,
            outline=GOLD if i == 1 else "#595954",
            width=max(1, round(w * 0.003)),
        )
    for i in range(len(shot["cards"])):
        x, y = queue_position(i, n, shot["release_frame"])
        if x < -0.16:
            break
        ticket = Image.new("RGB", (round(w * 0.25), round(w * 0.19)), "#f4f2e9")
        label(ticket, (0.5, 0.205), f"#{i + 1:02}", faces["mono"], 0.242, "#1a1915")
        for j, color in enumerate(("#7e9481", "#b37565", "#7e9481")):
            top = round(w * (0.106 + 0.02 * j))
            ImageDraw.Draw(ticket).rectangle(
                (0.034 * w, top, (0.205 - 0.033 * j) * w, top + 0.008 * w), fill=color
            )
        sheet(pic, ticket, x, y, 0)


def objects(pic, s, n, faces):
    """A stack accumulates, search narrows, the paper list becomes a file."""
    w = pic.width
    kind = s["layout"]
    serif, bold, mono = faces["italic"], faces["bold"], faces["mono"]
    lines = s["cards"]
    if kind == "queue" and "stages" in s:
        workflow(pic, s, n, faces)
    elif kind == "queue":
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


def validate_panel_clip(item):
    x, start = item.get("x", 0.5), item.get("start", 0)
    if (
        not isinstance(item.get("file"), str)
        or not item["file"].strip()
        or not isinstance(x, (int, float))
        or not 0 <= x <= 1
        or not isinstance(start, (int, float))
        or not math.isfinite(start)
        or start < 0
    ):
        raise ValueError("Supply a clip, nonnegative start and horizontal focal point")


def plan_panels(shots, frames, position):
    for i, (first, shot) in enumerate(shots):
        layout = shot["layout"]
        panels = shot.get("panels")
        if "cutaway" in shot and (
            layout != "ledger"
            or not shot.get("file")
            or not isinstance(shot["cutaway"], dict)
            or "on" not in shot["cutaway"]
        ):
            raise ValueError("Anchor the ledger cutaway and provide video")
        if layout not in ("triptych", "ledger"):
            if panels is not None:
                raise ValueError("Only triptych and ledger shots use panels")
            continue
        if (
            shot.get("mode")
            or shot.get("marks")
            or shot.get("still")
            or (layout == "triptych" and "file" in shot)
        ):
            raise ValueError("Panel shots provide their own picture and type")
        if not isinstance(panels, list) or len(panels) != (3 if layout == "triptych" else 2):
            raise ValueError(f"Wrong number of panels for {layout}")
        end = shots[i + 1][0] if i + 1 < len(shots) else frames
        if "cutaway" in shot and not first <= position(shot["cutaway"]) < end:
            raise ValueError("Keep the cutaway within the ledger")
        previous = first - 1
        if "file" in shot:
            validate_panel_clip(shot)
        for j, item in enumerate(panels):
            if not isinstance(item, dict) or not isinstance(item.get("on"), str):
                raise ValueError("Anchor each panel to a spoken phrase")
            start = position(item)
            if not previous < start < end or (not j and start != first):
                raise ValueError("Start panels at the shot and advance within it")
            if (j and start + (8 if layout == "triptych" else 9) > end) or (
                (j == 2 or (j == 1 and layout == "ledger")) and start - previous < 8
            ):
                raise ValueError("Leave room for each panel to settle")
            previous = start
            if layout == "triptych":
                validate_panel_clip(item)
            elif not all(isinstance(item.get(k), str) and item[k].strip() for k in ("value", "label")):
                raise ValueError("Each ledger entry needs a value and label")
        if layout == "ledger" and not all(
            isinstance(shot.get(k), str) and shot[k].strip() for k in ("title", "source")
        ):
            raise ValueError("Identify the comparison and its source")


def triptych_view(pic, feeds, frame):
    """Bring in each live angle from the right, compressing the others without stretching."""
    w, h = pic.width, pic.height // 2
    active = [(start, clip) for start, clip in feeds if frame >= start]
    count = len(active)
    phase = ease((frame - active[-1][0] + 1) / 8)
    last = w if count == 1 else round(w * phase / count)
    gap = max(2, round(w * 0.007))
    left = 0
    for i, (_, clip) in enumerate(active):
        right = w if i == count - 1 else round((w - last) * (i + 1) / (count - 1))
        image, focus = next(clip)
        width = right - left
        x = round((w - width) * focus)
        pic.paste(image.crop((x, 0, x + width, h)), (left, 0))
        if left:
            pic.paste("#111110", (left - gap // 2, 0, left + gap // 2, h))
        left = right


def panel_feed(panel, asset, count, size):
    x = panel.get("x", 0.5)
    for image in footage(asset(panel["file"]), panel.get("start", 0), count, size, panel.get("crop"), x):
        yield image, x


def ledger_centres(phase):
    # Give the second figure room throughout the move, even on its first frame.
    return 0.5 - 0.25 * phase, 1.25 - 0.5 * phase


def ledger_view(pic, shot, frame, position, faces):
    """Show only the two supplied values. Never invent a trend between observations."""
    w = pic.width
    paper, ink, red = "#f1efe7", "#151512", "#a33725"
    pic.paste(paper, (0, 0, w, pic.height // 2))
    label(pic, (0.5, 0.134), shot["title"], faces["italic"], 0.066, ink)
    panels = shot["panels"]
    phase = ease((frame - position(panels[1]) + 1) / 9)
    centres = ledger_centres(phase)
    face = font(faces["narrow"], round(0.254 * w))
    longest = max(face.getlength(item["value"]) for item in panels)
    size = max(1, int(face.size * min(1, w * 0.38 / max(1, longest)))) / w
    for i, item in enumerate(panels):
        age = frame - position(item)
        if age < 0:
            break
        x = centres[i]
        y = 0.414 + 0.055 * (1 - ease((age + 1) / 8))
        color = red if i else ink
        label(pic, (x, y), item["value"], faces["narrow"], size, color, limit=0.40)
        label(pic, (x, 0.590), item["label"], faces.get("body", faces["mono"]), 0.046, ink, limit=0.42)
    label(pic, (0.5, 0.758), shot["source"], faces["mono"], 0.032, "#4b4b45")


def plan_marks(shots, frames, position):
    """Bind a set of light windows to each reveal, in source viewing order."""
    for idx, (first, shot) in enumerate(shots):
        last = shots[idx + 1][0] if idx + 1 < len(shots) else frames
        if shot.get("follow") and (
            shot["layout"] not in ("full", "split") or not shot.get("still") or not shot.get("marks")
        ):
            raise ValueError("Follow needs a marked still in a full or split shot")
        previous = first - 1
        for event in shot.get("marks", []):
            f = position(event)
            if not previous < f < last or shot["layout"] not in ("full", "split", "page"):
                raise ValueError(f"Highlight outside its shot: {event}")
            if event.get("lift") and (
                shot["layout"] != "page" or not shot.get("scan") or len(event["boxes"]) != 1
            ):
                raise ValueError("Lift needs one rectangle on a scanned page")
            if shot.get("follow") and not event["boxes"]:
                raise ValueError("A camera move needs a target")
            previous = f
            for box in event["boxes"]:
                left, top, right, bottom = box
                if not (0 <= left < right <= 1 and 0 <= top < bottom <= 1):
                    raise ValueError(f"Invalid highlight rectangle: {box}")


def follow_view(source, size, marks, frame):
    """Track a document across spoken cues without resampling a previous crop."""
    w, h = size
    sw, sh = source.size
    widest = min(sw, sh * w / h)
    # Start wide. Interpolate from the actual previous position even on rapid cuts.
    left, top, span = max(0, (sw - widest) / 2), max(0, (sh - widest * h / w) / 2), widest
    active = None
    for start, boxes, _ in marks:
        if start > frame:
            break
        x, y, r, b = (
            min(a[0] for a in boxes) * sw,
            min(a[1] for a in boxes) * sh,
            max(a[2] for a in boxes) * sw,
            max(a[3] for a in boxes) * sh,
        )
        if max(r - x, (b - y) * w / h) > widest + 1e-6:
            raise ValueError(f"Targets at frame {start} cannot fit the view. Split them across cues.")
        target = min(widest, max(1080 / 1.85, (r - x) * 1.36, (b - y) * w / h * 1.5))
        tx = max(0, min(sw - target, (x + r - target) / 2))
        ty = max(0, min(sh - target * h / w, (y + b - target * h / w) / 2))
        age = frame - start
        q = ease((age + 1) / 10)
        span += q * (target - span)
        left += q * (tx - left)
        top += q * (ty - top)
        active = (age, boxes)
    bounds = (left, top, min(sw, left + span), min(sh, top + span * h / w))
    view = source.resize(size, Image.Resampling.LANCZOS, box=bounds)
    if not active:
        return view
    age, boxes = active
    visible = []
    for x, y, r, b in boxes:
        x, r = max(0, (x * sw - left) / span), min(1, (r * sw - left) / span)
        y, b = max(0, (y * sh - top) * w / (span * h)), min(1, (b * sh - top) * w / (span * h))
        if x < r and y < b:
            visible.append((x, y, r, b))
    return mark_image(view, visible, age)


def mark_image(image, windows, age):
    """Expose original pixels, with one moving edge and a short snap into focus."""
    if not windows:
        return image
    w, h = image.size
    mask = Image.new("L", image.size)
    pen = ImageDraw.Draw(mask)
    amount = ease((age + 1) / 6)
    for left, top, right, bottom in windows:
        pen.rounded_rectangle(
            (left * w, top * h, (left + (right - left) * amount) * w, bottom * h), radius=0.01 * w, fill=255
        )
    shade = image.point(lambda x: x * (1 - 0.68 * amount))
    return Image.composite(image, shade, mask.filter(ImageFilter.GaussianBlur(w * 0.003)))


def page_image(file, width, faces, heading):
    """Typeset a short real note. Never truncate input to fit a shot."""
    rows = file.read_text(encoding="utf-8").strip().splitlines()
    if not rows:
        raise ValueError(f"Empty note: {file}")
    page = Image.new("RGB", (width, round(1.14 * width)), "#f8f5eb")
    ink = "#252523"
    label(page, (0.08, 0.092), heading.upper(), faces["mono"], 0.034, "#676351", 0.85, align="lm")
    label(page, (0.08, 0.228), rows[0], faces["italic"], 0.084, ink, 0.84, align="lm")
    d = ImageDraw.Draw(page)
    y = 0.333
    body = font(faces["body"], round(0.047 * width))
    for text in rows[1:]:
        if not text.strip():
            y += 0.04
            continue
        line = ""
        for word in text.split():
            trial = (line + " " + word).strip()
            if d.textlength(trial, font=body) > 0.84 * width:
                d.text((0.08 * width, y * width), line, font=body, fill=ink, anchor="lt")
                y += 0.064
                line = word
            else:
                line = trial
            if d.textlength(line, font=body) > 0.84 * width:
                raise ValueError(f"Word too long in {file}")
        d.text((0.08 * width, y * width), line, font=body, fill=ink, anchor="lt")
        y += 0.064
    if y > 1.1:
        raise ValueError(f"Use a shorter excerpt from {file}")
    return page


def lift_scan(pic, source, box, age):
    """Move the cited pixels to reading size. Sample before the page is reduced."""
    width = pic.width
    x, y, r, b = box
    sw, sh = source.size
    crop = source.crop((round(x * sw), round(y * sh), round(r * sw), round(b * sh)))
    if min(crop.size) < 2:
        raise ValueError("Scan excerpt is too small")
    q = ease((age + 1) / 8)
    base = 0.91 * width / sw
    target = min(0.9 * width / crop.width, 1.04 * width / crop.height, 1.85 * width / 1080)
    scale = base + (target - base) * q
    crop = crop.resize(
        (max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.Resampling.LANCZOS
    )
    # Extend the paper in the source colour for short lines.
    pad = round(min(0.04 * width, crop.height * 0.38) * q)
    crop = ImageOps.expand(crop, pad, crop.getpixel((0, 0)))
    sheet(
        pic,
        crop,
        0.5 + ((x + r) / 2 - 0.5) * 0.91 * (1 - q),
        0.84 + ((y + b) / 2 - 0.5) * 0.91 * sh / sw * (1 - q),
        0,
    )


def document_opening(pic, source, shot, n, span, faces):
    """Expand the actual page into the upper panel on the next spoken cue."""
    w, h = pic.width, pic.height // 2
    remaining = span - 1 - n
    if remaining == 0:
        # Match the normal split still exactly, ready for a highlight.
        pic.paste(ImageOps.fit(source, (w, h)))
        return
    t = 1 - min(1, remaining / min(6, span - 1))
    q = t * t * (3 - 2 * t)
    panel = pic.crop((0, 0, w, h)).point(lambda v: v * 0.55)
    # Clear the type before the lower edge of the page reaches the subtitle.
    if q < 0.1:
        label(panel, (0.5, 0.633), " ".join(shot["subtitle"].upper()), faces["bold"], 0.034, shadow=True)
        label(panel, (0.5, 0.753), shot["title"], faces["italic"], 0.14, GOLD, shadow=True)
    hold = ease(n / span)
    scale = 1 - (0.47 - 0.04 * hold) * (1 - q)
    page = ImageOps.fit(source, (round(w * scale), round(h * scale)), Image.Resampling.LANCZOS)
    centre = 0.303 + (h / (2 * w) - 0.303) * q
    sheet(panel, page, 0.5, centre, (4 - hold * 2) * (1 - q))
    pic.paste(panel)


def headline(pic, shot, n, faces):
    """A two-level print title that clears the speaker and the split seam."""
    w = pic.width
    entry = ease((n + 2) / 10)
    y = 0.43 if shot["layout"] == "split" else 0.85
    ink = Image.new("RGBA", (w, round(0.42 * w)))
    label(ink, (0.5, 0.085), " ".join(shot["subtitle"].upper()), faces["bold"], 0.034, WHITE)
    label(ink, (0.5, 0.265), shot["title"], faces["italic"], 0.19, GOLD)
    angle = 5.5 + (1 - entry) * 3
    ink = ink.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    pos = (round((w - ink.width) / 2), round((y + (1 - entry) * 0.12) * w - ink.height / 2))
    shade = ink.getchannel("A").filter(ImageFilter.GaussianBlur(0.012 * w))
    pic.paste((10, 9, 7), (pos[0], pos[1] + round(w * 0.006)), shade)
    pic.paste(ink, pos, ink)


def draw(pic, s, n, caption, faces, style):
    mode = s.get("mode")
    if s["layout"] in ("paper", "document", "search", "pile", "queue"):
        objects(pic, s, n, faces)
    if mode == "headline":
        headline(pic, s, n, faces)
        return pic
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
    elif style == "seam" and caption:
        words = caption.upper()
        face = font(faces["mono"], round(pic.width * 0.042))
        width = min(0.89, face.getlength(words) / pic.width + 0.046)
        y = 0.889 if s["layout"] in ("triptych", "ledger", "split", "queue", "full") else 1.41
        box = tuple(round(v * pic.width) for v in (0.5 - width / 2, y - 0.038, 0.5 + width / 2, y + 0.038))
        ImageDraw.Draw(pic).rounded_rectangle(box, radius=round(pic.width * 0.01), fill="#111110")
        label(pic, (0.5, y), words, faces["mono"], 0.042, WHITE, limit=0.845)
    elif style == "demo":
        y = {"window": 1.402, "split": 0.884, "full": 0.884}.get(s["layout"], 1.46)
        label(pic, (0.5, y), caption.upper(), faces["narrow"], 0.083, shadow=True)
    else:
        y = {"pile": 1.46, "split": 1.45, "queue": 1.45, "window": 1.405}.get(s["layout"], 1.236)
        label(pic, (0.5, y), caption, faces["italic"], 0.062, GOLD, shadow=True)
    if s.get("flash") and n < 3:
        pic = Image.blend(pic, Image.new("RGB", pic.size, "#ffeace"), [0.50, 0.17, 0.04][n])
    return pic


def caption_at(cues, index, shot, style="essay"):
    # The opening headline stays up across a breath. Never replay an earlier word.
    text = cues[index][1]
    breath = style == "seam" and index + 1 < len(cues) and cues[index + 1][0] - cues[index][0] <= 4
    if not text and index and (shot.get("mode") == "shout" or breath):
        return cues[index - 1][1]
    return text


def pictures(plan, asset, frames, clips, cues, shots, w, position):
    h = w * 16 // 9
    size = (w, h)
    faces = {key: str(asset(path)) for key, path in plan["fonts"].items()}
    camera = presenter(clips, plan, asset, (w, round(w * 0.89)))
    next_frame, person = next(camera)
    previous = None
    cue = 0
    style = plan.get("style", "essay")
    for i, (first, s) in enumerate(shots):
        end = shots[i + 1][0] if i + 1 < len(shots) else frames
        span = end - first
        kind = s["layout"]
        if kind not in (
            "full",
            "split",
            "black",
            "window",
            "pile",
            "search",
            "paper",
            "document",
            "queue",
            "page",
            "ledger",
            "triptych",
        ):
            raise ValueError(f"Unknown layout {kind}")
        marks = [(position(m), m["boxes"], m.get("lift")) for m in s.get("marks", [])]
        document = None
        if "document" in s:
            with Image.open(asset(s["document"])) as src:
                document = src.convert("RGB")
        if kind == "page":
            if "scan" in s:
                with Image.open(asset(s["scan"])) as src:
                    if src.height / src.width > 1.25:
                        raise ValueError("Choose a shorter scan for the page")
                    original = src.convert("RGB")
                    page = original.resize(
                        (round(0.91 * w), round(0.91 * w * src.height / src.width)), Image.Resampling.LANCZOS
                    )
            else:
                page = page_image(asset(s["note"]), round(0.87 * w), faces, s["heading"])
        if kind == "queue" and "stages" in s:
            s = dict(s, release_frame=position(s["release"]) - first)
        if kind == "triptych":
            feeds = [(position(p), panel_feed(p, asset, end - position(p), (w, h // 2))) for p in s["panels"]]
        video_start = position(s["cutaway"]) if "cutaway" in s else first
        inset = (w, h // 2) if kind in ("split", "ledger") else size
        if kind in ("split", "full") or s.get("file"):
            if s.get("still"):
                source = Image.open(asset(s["file"])).convert("RGB")
            else:
                video = footage(
                    asset(s["file"]),
                    s.get("start", 0),
                    end - video_start,
                    inset,
                    crop=s.get("crop"),
                    x=s.get("x", 0.5),
                    y=s.get("y", 0.5),
                )
        for f in range(first, end):
            while next_frame is not None and f >= next_frame:
                previous = person
                next_frame, person = next(camera, (None, None))
            while cue + 1 < len(cues) and cues[cue + 1][0] <= f:
                cue += 1
            n = f - first
            pic = Image.new("RGB", size, "#090908" if kind in ("black", "window") else "#121315")
            if kind in ("split", "full") or (s.get("file") and f >= video_start):
                if s.get("follow"):
                    pic.paste(follow_view(source, inset, marks, f))
                elif s.get("still"):
                    zoom = 1 if marks else 1 + 0.16 * ease(n / span)
                    crop = ImageOps.fit(
                        source,
                        tuple(round(t * zoom) for t in inset),
                        centering=tuple(s.get("focus", [0.5, 0.5])),
                    )
                    pic.paste(ImageOps.fit(crop, inset))
                else:
                    layer = next(video)
                    if kind not in ("split", "full", "ledger"):
                        layer = layer.filter(ImageFilter.GaussianBlur(w * 0.017)).point(lambda v: v * 0.56)
                    pic.paste(layer, (0, h // 2) if kind == "ledger" else (0, 0))
            event = next(
                ((f - start, boxes, lift) for start, boxes, lift in reversed(marks) if f >= start), None
            )
            if kind == "page":
                lift = event and event[2]
                if lift:
                    alpha = 0.79 * ease((event[0] + 1) / 6)
                    layer = page.point(lambda v: v * (1 - alpha))
                else:
                    layer = mark_image(page, event[1], event[0]) if event else page
                t = ease((n + 2) / 11)
                sheet(pic, layer, 0.5, 0.84 + 0.41 * (1 - t), 3 * (1 - t) + 1.8 - n * 0.035)
                if lift:
                    lift_scan(pic, original, event[1][0], event[0])
            elif event and not s.get("follow"):
                pic.paste(mark_image(pic.crop((0, 0, *inset)), event[1], event[0]))
            if kind == "triptych":
                triptych_view(pic, feeds, f)
                if s.get("title"):
                    label(pic, (0.5, 0.66), s["title"], faces["italic"], 0.134, WHITE, shadow=True)
            elif kind == "ledger":
                ledger_view(pic, s, f, position, faces)
            if kind in ("split", "queue", "triptych") or (
                kind == "ledger" and (not s.get("file") or f < video_start)
            ):
                pic.paste(previous, (0, h // 2))
            elif kind == "window":
                height = round(w * 0.83)
                band = ImageOps.fit(previous, (w, height))
                mask = Image.new("L", band.size)
                ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, height - 1), radius=w * 0.035, fill=255)
                pic.paste(band, (0, (h - height) // 2), mask)
            if document is not None:
                document_opening(pic, document, s, n, span, faces)
                yield pic
            else:
                yield draw(pic, s, n, caption_at(cues, cue, s, style), faces, style)
        if kind == "triptych":
            for _, clip in feeds:
                next(clip, None)
        if s.get("file") and not s.get("still"):
            next(video, None)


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
            for pic in pictures(plan, asset, frames, clips, cues, shots, width, position):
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
