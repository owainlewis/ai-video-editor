"""Local narration. Measure the start of each line in the generated waveform."""
import json
import re
import sys
import wave
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from num2words import num2words

cache = Path(__file__).resolve().parents[2] / ".cache" / "reel"
model = Kokoro(str(cache / "kokoro-v1.0.int8.onnx"), str(cache / "voices-v1.0.bin"))
lines, speed = json.load(sys.stdin)
starts = []
with wave.open("media/voice.wav", "wb") as output:
    output.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
    output.writeframes(bytes(4800))
    for line in lines:
        starts.append(output.getnframes() / 24000)
        text = re.sub(r"\b\d{1,3}(?:,\d{3})+\b", lambda m: m[0].replace(",", ""), line)
        text = re.sub(r"(?<![\d.])\b\d{1,12}\b(?!\.\d)", lambda m: num2words(int(m[0])), text)
        text = text.replace("%", " percent")
        audio, rate = model.create(text, voice="bm_george", speed=speed, lang="en-gb")
        if rate != 24000 or not len(audio):
            raise ValueError("The narrator could not read a line. Check the script.")
        output.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
        output.writeframes(bytes(6000))
    output.writeframes(bytes(16800))
print(json.dumps(starts))
