"""Looks for sounds that are probably wrong, before a parent has to listen. Never approves anything.

    python check.py                 every sound that is not approved yet
    python check.py --all           the approved ones too
    python check.py words/sit.mp3   only these
    add --json FILE to save the result as well

Three checks: is the recording like the approved ones (length, loudness, start), does the voice hum before or after an
"s", and does a speech recognizer hear the right word or instruction. The recognizer cannot judge single letters or starts of words, and it misses about half of the faulty words,
so a sound without a doubt still has to be heard by a parent.
"""
import argparse
import glob
import hashlib
import json
import os
import re
import subprocess

import numpy as np

from make import LINES

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
SOUNDS = os.path.join(ROOT, "assets", "sounds")
EAR = os.path.join(HERE, "work", "sherpa-onnx-whisper-small.en", "small.en-")
RATE = 16000
WHOLE = ("words", "numbers")  # the kinds the recognizer can judge
DIGITS = {str(n): word for n, word in enumerate("zero one two three four five six seven eight nine ten".split())}
# How far outside the approved sounds of the same kind a new one may be.
MARGIN = dict(seconds=0.05, loudness=1.5, start=0.03)


def load(sound):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(SOUNDS, sound), "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def measure(x):
    step = RATE // 100
    level = np.array([np.sqrt(np.mean(x[i:i + step] ** 2)) for i in range(0, len(x) - step + 1, step)])
    if not len(level) or level.max() < 0.01:
        return None
    on = np.flatnonzero(level > level.max() * 0.05)
    return dict(seconds=round(len(x) / RATE, 3), loudness=round(float(10 * np.log10(np.mean(level[on] ** 2))), 1), start=round(on[0] / 100, 2))


def odd(m, usual, skip=()):
    """What is unlike the approved sounds, in words."""
    if m is None:
        return ["it is silent"]
    names = dict(seconds=("shorter", "longer"), loudness=("quieter", "louder"), start=("starts sooner", "starts later"))
    found = []
    for key, (less, more) in names.items():
        if key in skip:
            continue
        low, high = min(u[key] for u in usual) - MARGIN[key], max(u[key] for u in usual) + MARGIN[key]
        if not low <= m[key] <= high:
            found.append(f"{less if m[key] < low else more} than every approved one ({m[key]}, usually {low:.2f} to {high:.2f})")
    return found


def stray_voice(word, x):
    """The voice sometimes hums before an "s" ("uh-six") or after a last one ("six-uh"). No approved word does so for 30 ms."""
    size, step = RATE // 50, RATE // 100
    tones = np.fft.rfftfreq(size, 1 / RATE)
    power = [np.abs(np.fft.rfft(x[i:i + size] * np.hanning(size))) ** 2 for i in range(0, len(x) - size + 1, step)]
    low, high = (np.array([p[part].sum() for p in power]) for part in (tones < 800, tones > 3000))
    def kinds(faintest):  # voice below this share of the vowel is not heard as a sound of its own
        return "".join("s" if h > v and h > 0.1 else "v" if v > low.max() * faintest else " " for v, h in zip(low, high))
    found = []
    if word[0] == "s" and re.match(" *v{3}", kinds(0.05)):
        found.append(f'it hums before the first "s", like "uh-{word}"')
    if word[-1] in "sx" and re.search("v{3} *$", kinds(0.02)):
        found.append(f'the voice goes on after the last "s", like "{word}-uh"')
    return found


class Ear:
    def __init__(self):
        import cmudict
        import sherpa_onnx

        self.said = cmudict.dict()
        self.whisper = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=EAR + "encoder.int8.onnx", decoder=EAR + "decoder.int8.onnx", tokens=EAR + "tokens.txt", num_threads=os.cpu_count() or 2)

    def hear(self, x):
        quiet, stream = np.zeros(RATE // 2, np.float32), self.whisper.create_stream()
        stream.accept_waveform(RATE, np.concatenate([quiet, x, quiet]))
        self.whisper.decode_stream(stream)
        text = re.sub(r"\d+", lambda n: DIGITS.get(n[0], n[0]), stream.result.text.lower())  # it writes "3" for "three"
        return re.sub("[^a-z0-9 ]", "", text).strip()

    def ways(self, word):
        """How a word can be said. Many people say "cot" and "caught" the same, so those count as one."""
        return {" ".join(re.sub(r"\d", "", p).replace("AO", "AA") for p in way) for way in self.said.get(word, [])}

    def same(self, word, heard):
        return heard == word or bool(self.ways(word) & self.ways(heard))


def check(sounds, approved, sha):
    usual = {}
    for sound, digest in approved.items():
        kind = sound.split("/")[0]
        if kind in {s.split("/")[0] for s in sounds} and sha.get(sound) == digest:
            usual.setdefault(kind, []).append(measure(load(sound)))
    ear, results = None, []
    for sound in sounds:
        kind, word = sound[:-4].split("/")
        x = load(sound)
        m = measure(x)
        doubts = odd(m, usual[kind], ("seconds",) if kind == "voice" else ()) if usual.get(kind) else ([] if m else ["it is silent"])
        if kind in ("stops", *WHOLE) and m:
            doubts += stray_voice(word, x)
        twins = [s for s, d in sha.items() if d == sha[sound] and s.split("/")[1] != sound.split("/")[1]]  # "ten" is also the start of "tent"
        if twins:
            doubts.append(f"it is the same recording as {', '.join(twins)}")
        heard = None
        if kind in WHOLE and m:
            ear = ear or Ear()
            heard = ear.hear(x)
            if not ear.same(word, heard):
                doubts.append(f'the computer heard "{heard}"' if heard else "the computer heard no word")
        if kind == "voice" and m:
            ear = ear or Ear()
            heard, line = ear.hear(x), re.sub("[^a-z ]", "", LINES[word].lower())
            if heard != line:
                doubts.append(f'the computer heard "{heard}" and not "{line}"')
        results.append(dict(sound=sound, approved=approved.get(sound) == sha[sound], heard=heard, doubts=doubts, line=LINES.get(word) if kind == "voice" else None, **(m or {})))
    return results


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("sounds", nargs="*")
    args.add_argument("--all", action="store_true")
    args.add_argument("--json")
    args = args.parse_args()

    approved = json.load(open(os.path.join(ROOT, "data", "approved-sounds.json")))
    files = sorted(os.path.relpath(f, SOUNDS).replace(os.sep, "/") for f in glob.glob(os.path.join(SOUNDS, "*", "*.mp3")))
    sha = {f: hashlib.sha256(open(os.path.join(SOUNDS, f), "rb").read()).hexdigest() for f in files}
    chosen = args.sounds or [f for f in files if args.all or approved.get(f) != sha[f]]
    results = check(chosen, approved, sha)

    for r in results:
        if r["doubts"]:
            print(f'{r["sound"]}: {"; ".join(r["doubts"])}{" (already approved)" if r["approved"] else ""}')
    print(f'{len(results)} checked, {sum(bool(r["doubts"]) for r in results)} with a doubt')
    if args.json:
        with open(args.json, "w") as f:
            json.dump(results, f, indent=2)
