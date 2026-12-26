"""Run with python -m unittest discover -s tests -p test_film.py"""

import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

from media.film import FPS, HZ, caption_at, mix, timeline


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
