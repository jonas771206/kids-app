"""Makes the app's computer-voice sounds. Not part of the app itself.

    python make.py stops re hu      the start of a word, such as "bu" in "bug"
    python make.py words bug bed    whole words
    python make.py voice            the spoken instructions

Every new sound has to be heard and approved by a parent before the build accepts it.
See README.md for setup.
"""
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
OUT = os.path.join(HERE, "..", "..", "assets", "sounds")
VOICE, SPEED, RATE = "af_heart", 0.9, 24000

VOWELS = dict(a="æ", e="ɛ", i="ɪ", o="ɑ", u="ʌ")
CONSONANTS = dict(c="k", g="ɡ", j="ʤ", r="ɹ", y="j")
LINES = dict(tap="Tap the dot.", slide="Now slide.")

LEAD = 0.395  # Kokoro's silence before a word, in seconds
# How long the vowel of a stop lasts from its loud start. Later, the voice trails off into breath.
VOWEL = 0.24
VOWEL_FOR = dict(hu=0.18)  # this one drifts towards "ee" sooner


def phonemes(text):
    """Letters to sounds, never spelling, so the voice cannot say a letter name."""
    out, stressed = "", False
    for letter in text:
        if letter in VOWELS:
            out += ("" if stressed else "ˈ") + VOWELS[letter]
            stressed = True
        else:
            out += CONSONANTS.get(letter, letter)
    return out


def loud_start(x):
    step = int(0.01 * RATE)
    level = np.array([np.sqrt(np.mean(x[i:i + 2 * step] ** 2)) for i in range(0, len(x) - 2 * step, step)])
    return np.argmax(level >= level.max() * 0.7) * step


def fade(x, start, end):
    x, a, b = x.copy(), int(start * RATE), int(end * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def make(kokoro, kind, name):
    if kind == "voice":
        x, _ = kokoro.create(LINES[name], voice=VOICE, speed=SPEED, lang="en-us")
        x = fade(x.astype(float), 0.004, 0.06)
    else:
        x, _ = kokoro.create(phonemes(name) + ".", voice=VOICE, speed=SPEED, is_phonemes=True, trim=False)
        x = x.astype(float)
        if kind == "stops":
            end = loud_start(x) + int(VOWEL_FOR.get(name, VOWEL) * RATE)
            x = fade(x[int(LEAD * RATE):end], 0.004, 0.09)
        else:
            x = fade(x[int(LEAD * RATE):int(1.0 * RATE)], 0.004, 0.06)
    peak, seconds = abs(x).max(), len(x) / RATE
    if peak < 0.05:
        sys.exit(f"{kind}/{name} is silent")
    if kind != "voice" and seconds > 1.2:
        sys.exit(f"{kind}/{name} is too long: {seconds:.2f} s")
    x = np.concatenate([np.zeros(int(0.03 * RATE)), x / peak * 0.85, np.zeros(int(0.08 * RATE))])
    wav, mp3 = os.path.join(WORK, f"{kind}-{name}.wav"), os.path.join(OUT, kind, f"{name}.mp3")
    os.makedirs(os.path.dirname(mp3), exist_ok=True)
    sf.write(wav, x, RATE)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-b:a", "96k", "-ar", "44100", mp3], check=True)
    print(f"{kind}/{name}.mp3  {seconds:.2f} s")


if __name__ == "__main__":
    kind, names = sys.argv[1], sys.argv[2:]
    if kind not in ("stops", "words", "voice"):
        sys.exit("Say what to make: stops, words or voice")
    kokoro = Kokoro(os.path.join(WORK, "kokoro-v1.0.onnx"), os.path.join(WORK, "voices-v1.0.bin"))
    for name in names or LINES:
        make(kokoro, kind, name)
