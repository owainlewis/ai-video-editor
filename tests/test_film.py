"""Run with python -m unittest discover -s tests -p test_film.py"""

import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from PIL import Image, ImageOps

from media.film import (
    FPS,
    HZ,
    caption_at,
    document_opening,
    follow_view,
    lift_scan,
    mark_image,
    mix,
    timeline,
    triptych_view,
    ledger_centres,
    queue_position,
    pictures,
)


class Film(unittest.TestCase):
    def setUp(self):
        self.plan = {
            "source": "speaker",
            "takes": [
                {"phrases": [[9, "Costs"], [9.5, "rise"]], "out": 10, "pause": 0.25},
                {"phrases": [[1, "Why?"]], "out": 2},
            ],
            "shots": [{"on": "Costs", "layout": "window"}, {"on": "Why?", "layout": "black", "offset": -2}],
        }

    def test_panels_start_together_and_reveal_in_order(self):
        self.plan["style"] = "seam"
        panels = [{"on": "Costs", "file": "clip", "offset": n} for n in (0, 8, 16)]
        self.plan["shots"][0].update(layout="triptych", panels=panels)
        timeline(self.plan)
        for index, changes in [
            (0, {"offset": 1}),
            (1, {"offset": 16}),
            (2, {"offset": 28}),
            (2, {"offset": 27}),
            (2, {"offset": 10}),
            (1, {"file": ""}),
            (1, {"start": -1}),
            (2, {"x": 2}),
        ]:
            with self.subTest(index=index, changes=changes):
                original = panels[index]
                panels[index] = dict(original, **changes)
                with self.assertRaises(ValueError):
                    timeline(self.plan)
                panels[index] = original
        panels.pop()
        with self.assertRaisesRegex(ValueError, "number"):
            timeline(self.plan)

    def test_triptych_decodes_only_live_frames_above_speaker(self):
        def clip(channel):
            for i in range(24):
                rgb = [0, 0, 0]
                rgb[channel] = 100 + i
                yield Image.new("RGB", (180, 160), tuple(rgb)), 0.5

        pic = Image.new("RGB", (180, 320), "white")
        feeds = [(i * 8, clip(i)) for i in range(3)]
        for frame in range(24):
            triptych_view(pic, feeds, frame)
            if frame == 7:
                self.assertEqual(pic.getpixel((179, 60)), (107, 0, 0))
            if frame == 15:
                self.assertEqual(pic.getpixel((100, 60)), (0, 107, 0))
        self.assertEqual(
            [pic.getpixel((x, 60)) for x in (30, 90, 150)], [(123, 0, 0), (0, 115, 0), (0, 0, 107)]
        )
        self.assertEqual(pic.getpixel((60, 60)), (17, 17, 16))
        self.assertEqual(pic.getpixel((20, 160)), (255, 255, 255))

    def test_ledger_requires_sourced_values_and_keeps_columns_apart(self):
        panels = [dict(on="Costs", label="Time", value="2h"), dict(on="rise", label="Spend", value="$5")]
        shot = self.plan["shots"][0]
        shot.update(layout="ledger", title="Change", panels=panels)
        with self.assertRaisesRegex(ValueError, "source"):
            timeline(self.plan)
        shot.update(source="Log", file="desk")
        timeline(self.plan)
        shot.update(cutaway={"on": "rise"})
        timeline(self.plan)
        shot["cutaway"]["on"] = "Why?"
        with self.assertRaisesRegex(ValueError, "cutaway"):
            timeline(self.plan)
        del shot["cutaway"]
        panels[1]["offset"] = 15
        with self.assertRaisesRegex(ValueError, "settle"):
            timeline(self.plan)
        del panels[1]["offset"]
        for phase in np.linspace(0, 1, 10):
            left, right = ledger_centres(phase)
            self.assertGreater(right - left, 0.42)
        panels[1]["label"] = " "
        with self.assertRaisesRegex(ValueError, "label"):
            timeline(self.plan)

    def test_ledger_keeps_speaker_until_cutaway_and_starts_at_first_clip_frame(self):
        self.plan.update(fonts={}, style="seam")
        self.plan["shots"][0].update(
            layout="ledger",
            title="Cost",
            source="Log",
            file="desk",
            cutaway={"on": "rise"},
            panels=[dict(on="Costs", label="Time", value="2h"), dict(on="rise", label="Spend", value="$5")],
        )

        def frames(file, start, count, size, *args, **kw):
            for n in range(count):
                yield Image.new("RGB", size, (255 if file == "speaker" else 0, n, 0))

        count, clips, cues, shots, position = timeline(self.plan)
        with (
            patch("media.film.footage", side_effect=frames),
            patch("media.film.ledger_view"),
            patch("media.film.draw", side_effect=lambda pic, *args: pic),
        ):
            result = list(pictures(self.plan, str, count, clips, cues, shots, 90, position))
        self.assertEqual(result[11].getpixel((45, 120)), (255, 11, 0))
        self.assertEqual(result[12].getpixel((45, 120)), (0, 0, 0))
        self.assertEqual(result[27].getpixel((45, 120)), (0, 15, 0))

    def test_seam_bridges_only_short_internal_pauses(self):
        cues = [(0, "one"), (10, ""), (12, "two"), (25, ""), (33, "three"), (40, "")]
        self.assertEqual(caption_at(cues, 1, {}, "seam"), "one")
        self.assertEqual(caption_at(cues, 3, {}, "seam"), "")
        self.assertEqual(caption_at(cues, 5, {}, "seam"), "")

    def test_only_one_ticket_ships_and_the_others_advance(self):
        shot = self.plan["shots"][0]
        shot.update(
            layout="queue",
            cards=["A", "B", "C"],
            stages=["Built", "Review", "Shipped"],
            release={"on": "rise"},
        )
        timeline(self.plan)
        shot["cards"].extend(["D", "E"])
        with self.assertRaisesRegex(ValueError, "tickets"):
            timeline(self.plan)
        del shot["cards"][3:]
        for offset in (-1, 7):
            shot["release"]["offset"] = offset
            with self.assertRaisesRegex(ValueError, "enter and exit"):
                timeline(self.plan)
        shot["stages"].pop()
        with self.assertRaisesRegex(ValueError, "stage"):
            timeline(self.plan)
        before = [queue_position(i, 39, 40) for i in range(5)]
        after = [queue_position(i, 49, 40) for i in range(5)]
        self.assertGreater(after[0][0], before[0][0])
        self.assertEqual(after[1:], before[:-1])
        self.assertEqual(len(set(after)), 5)

    def test_reorder_and_lead(self):
        frames, clips, cues, shots, locate = timeline(self.plan)
        self.assertEqual(frames, 54)
        self.assertEqual([clip[2] for clip in clips], [9, 1])
        self.assertEqual(cues, [(0, "Costs"), (12, "rise"), (24, ""), (30, "Why?")])
        self.assertEqual(shots[-1][0], 28)
        self.assertEqual(locate({"on": "Why?"}), 30)

    def test_document_requires_a_complete_split_headline(self):
        shot = self.plan["shots"][0]
        shot.update(layout="split", mode="headline", file="desk", title="Find", subtitle="Risk", document="report")
        timeline(self.plan)
        for change in (dict(layout="full"), dict(mode=None), dict(title=" "), dict(document=123), dict(file="")):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, "split headline"):
                timeline(dict(self.plan, shots=[dict(shot, **change)]))

    @patch("media.film.label")
    def test_document_lands_on_the_same_crop_without_covering_speaker(self, label):
        shot = dict(title="Find", subtitle="Risk")
        source = Image.linear_gradient("L").convert("RGB")
        end = ImageOps.fit(source, (180, 160))
        for frame, span in [(0, 25), (19, 25), (20, 25), (21, 25), (24, 25), (0, 1)]:
            pic = Image.new("RGB", (180, 320), "blue")
            label.reset_mock()
            document_opening(pic, source, shot, frame, span, {"bold": "", "italic": ""})
            self.assertEqual(label.call_count, 2 if frame <= 19 and span == 25 else 0)
            self.assertEqual(pic.crop((0, 160, 180, 320)), Image.new("RGB", (180, 160), "blue"))
            top = pic.crop((0, 0, 180, 160))
            if frame == span - 1:
                self.assertEqual(top, end)
            else:
                self.assertNotEqual(top, end)
                self.assertGreater(top.getpixel((90, 70))[0], 0)

    def test_headline_holds_last_phrase_during_pause(self):
        _, _, cues, _, _ = timeline(self.plan)
        self.assertEqual(caption_at(cues, 2, {"mode": "shout", "on": "Costs"}), "rise")
        self.assertEqual(caption_at(cues, 2, {"on": "Costs"}), "")

    def test_missing_and_ambiguous(self):
        for bad in ["absent", "Costs"]:
            self.plan["takes"][1]["phrases"][0][1] = bad
            with self.assertRaisesRegex(ValueError, "Missing or ambiguous"):
                timeline(self.plan)

    def test_bad_cut_or_alignment(self):
        for offset in [-31, -30, 24, 0.1]:
            self.plan["shots"][1]["offset"] = offset
            with self.assertRaises(ValueError):
                timeline(self.plan)
        self.plan["takes"][0]["out"] = 9.5
        with self.assertRaisesRegex(ValueError, "Invalid timing"):
            timeline(self.plan)

    def test_music_dropout_and_silent_pause(self):
        frames, clips, _, _, locate = timeline(self.plan)
        self.plan["sounds"] = [{"on": "Costs", "until": {"on": "rise"}, "file": "bed", "peak": -20}]

        def samples(file, start, length):
            data = np.zeros((int(length * HZ), 2), np.float32)
            data[:, int(file == "bed")] = 0.6
            return data

        with tempfile.TemporaryDirectory() as tmp, patch("media.film.decode", samples):
            path = Path(tmp) / "test.wav"
            mix(path, self.plan, frames, clips, locate, lambda name: name)
            with wave.open(str(path)) as stream:
                self.assertEqual(stream.getnframes(), frames * HZ // FPS)
                audio = np.frombuffer(stream.readframes(stream.getnframes()), dtype="<i2").reshape(-1, 2)
            self.assertGreater(audio[HZ // 4, 1], 0)
            self.assertTrue((audio[HZ // 2 :, 1] == 0).all())
            self.assertTrue((audio[HZ : HZ * 5 // 4] == 0).all())
            self.assertGreater(audio[-HZ // 2, 0], 0)

    def test_reveal_has_to_belong_to_its_own_shot(self):
        first = self.plan["shots"][0]
        first.update(layout="split", marks=[{"on": "rise", "boxes": [[0.02, 0.7, 0.9, 0.9]]}])
        timeline(self.plan)
        first["marks"][0]["offset"] = 16
        with self.assertRaisesRegex(ValueError, "outside"):
            timeline(self.plan)
        first["marks"][0]["offset"] = 0
        first["marks"] *= 2
        with self.assertRaisesRegex(ValueError, "outside"):
            timeline(self.plan)

    def test_bad_windows_and_multiple_lifts(self):
        event = dict(on="rise", boxes=[(0.8, 0.1, 0.2, 0.3)])
        self.plan["shots"][0].update(layout="page", scan="test.png", marks=[event])
        with self.assertRaisesRegex(ValueError, "rectangle"):
            timeline(self.plan)
        event.update(boxes=[(0.2, 0.1, 0.3, 0.4), (0.6, 0.2, 0.8, 0.4)], lift=True)
        with self.assertRaisesRegex(ValueError, "one rectangle"):
            timeline(self.plan)
        event["lift"] = False
        timeline(self.plan)

    def test_mask_preserves_each_detail_and_releases(self):
        source = Image.new("RGB", (300, 300), "#d7d8ff")
        masked = mark_image(source, [(0.1, 0.1, 0.2, 0.2), (0.5, 0.5, 0.7, 0.7)], 10)
        for point in [(45, 45), (180, 180)]:
            self.assertEqual(masked.getpixel(point), source.getpixel(point))
        self.assertLess(masked.getpixel((99, 99))[0], 100)
        self.assertEqual(mark_image(source, [], 2), source)
        self.assertEqual(source.getpixel((99, 99)), (215, 216, 255))

    def test_lift_samples_original_before_resize(self):
        src = Image.new("RGB", (800, 500), "#111111")
        src.paste((90, 160, 210), (0, 0, 200, 100))
        pic = Image.new("RGB", (300, 534), "black")
        lift_scan(pic, src, [0, 0, 0.25, 0.2], 9)
        self.assertEqual(pic.getpixel((150, 252)), (90, 160, 210))
        self.assertEqual(pic.getpixel((1, 1)), (0, 0, 0))

    def test_follow_requires_a_marked_still(self):
        shot = self.plan["shots"][0]
        shot.update(layout="split", follow=True, marks=[{"on": "rise", "boxes": []}])
        with self.assertRaisesRegex(ValueError, "marked still"):
            timeline(self.plan)
        shot.update(still=True)
        with self.assertRaisesRegex(ValueError, "target"):
            timeline(self.plan)
        shot["marks"][0]["boxes"] = [[0.1, 0.1, 0.4, 0.4]]
        timeline(self.plan)

    def test_follow_travels_between_source_regions(self):
        src = Image.new("RGB", (2400, 1200), "white")
        src.paste("red", (120, 480, 360, 720))
        src.paste("blue", (2040, 480, 2280, 720))
        marks = [(4, [(0.05, 0.4, 0.15, 0.6)], False), (17, [(0.85, 0.4, 0.95, 0.6)], False)]
        for width in [540, 1080]:
            size = (width, width * 8 // 9)

            def sample(frame, x):
                view = follow_view(src, size, marks, frame)
                return view.getpixel((round(width * x), size[1] // 2))

            self.assertEqual(sample(0, 0.5), (255, 255, 255))
            self.assertEqual(sample(15, 0.4), (255, 0, 0))
            self.assertEqual(sample(29, 0.6), (0, 0, 255))
            self.assertLess(sample(29, 0.05)[0], 100)

    def test_follow_rejects_a_group_wider_than_view(self):
        source = Image.new("RGB", (2400, 1200), "white")
        marks = [(0, [(0.05, 0.4, 0.15, 0.6), (0.85, 0.4, 0.95, 0.6)], False)]
        with self.assertRaisesRegex(ValueError, "Split them across cues"):
            follow_view(source, (1080, 960), marks, 11)
