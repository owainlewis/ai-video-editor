"""Run with python -m unittest discover -s tests -p test_film.py"""

import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from PIL import Image

from media.film import FPS, HZ, caption_at, follow_view, lift_scan, mark_image, mix, timeline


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

    def test_reorder_and_lead(self):
        frames, clips, cues, shots, locate = timeline(self.plan)
        self.assertEqual(frames, 54)
        self.assertEqual([clip[2] for clip in clips], [9, 1])
        self.assertEqual(cues, [(0, "Costs"), (12, "rise"), (24, ""), (30, "Why?")])
        self.assertEqual(shots[-1][0], 28)
        self.assertEqual(locate({"on": "Why?"}), 30)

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
