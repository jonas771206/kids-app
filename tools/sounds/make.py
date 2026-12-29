"""Makes the app's computer-voice sounds. Not part of the app itself.

    python make.py letters a s      a letter's own sound, from the recipes below
    python make.py stops re hu      the start of a word, such as "bu" in "bug"
    python make.py words bug bed    whole words
    python make.py voice            the spoken instructions
    python make.py numbers          the counting words, "one" to "ten"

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
LINES = dict(tap="Tap the dot.", slide="Now slide.", count="Tap and count.",
             more="Which has more?", left="How many are left?", next="What comes next?",
             long="Which is longer?", longer="This one is longer.",
             takeone="Take one away.", taketwo="Take two away.", takethree="Take three away.", takefour="Take four away.", takefive="Take five away.")
NUMBERS = dict(one="wˈʌn", two="tˈu", three="θɹˈi", four="fˈɔɹ", five="fˈIv", six="sˈɪks", seven="sˈɛvən", eight="ˈAt", nine="nˈIn", ten="tˈɛn")

LOUD_FOR = dict.fromkeys("longer takeone takethree takefour takefive".split(), 0.95)  # one loud moment makes the rest of these too quiet

LEAD = 0.395  # Kokoro's silence before a word, in seconds
# How long the vowel of a stop lasts from its loud start. Later, the voice trails off into breath.
VOWEL = 0.24
# "hu" drifts towards "ee" sooner. In the others the first sound is as loud as the vowel, so it counts too.
VOWEL_FOR = dict(hu=0.18, ma=0.35, na=0.35, mo=0.35, no=0.35, mu=0.35, nu=0.35, ne=0.35, ra=0.33, li=0.33, ri=0.33, wi=0.33, zi=0.33,
                 ru=0.33, le=0.33, we=0.33, ve=0.33, me=0.35, la=0.33, lo=0.33, ro=0.33, wa=0.33, za=0.33, ya=0.33, ye=0.33, yu=0.33)
BREATHY = "cfhkpst"
# On its own, this voice says short "i" so close to short "e" that "sit" is heard as "set",
# and short "o" so close to short "u" that "cot" is heard as "cut". "u" and "e" need a little too. Lowering the vowel's main
# tones fixes it: by how much, fully below which tone (Hz), and not at all 800 Hz above that.
CLEARER = dict(i=(0.3, 1000), o=(0.1, 1700), u=(0.12, 1000), e=(0.12, 1000))
CLEARER_FOR = dict(hut=0.2, met=0.2, sob=0.3, tin=0.4, pup=0.18, send=0.2)  # words that need more of it
END = 1.0  # where a whole word ends, in seconds
END_FOR = dict(six=0.92,  # later the voice adds a murmur: "six-uh"
               tub=0.86, hub=0.78, kit=0.92,  # their last puff was heard as "tub it", "hubby" and "kits"
               mask=1.08, fast=1.06, last=1.08, smog=1.04)  # these take a little longer
START_FOR = dict(hop=0.425, he=LEAD, hen=LEAD, le=0.435, leg=0.435,
                 hid=0.425, hog=0.425, hum=0.47, la=0.455, lap=0.455, led=0.435, lo=0.435, lot=0.435, lump=0.44, grin=0.44, twig=0.44,
                 gla=0.44, gra=0.46, gri=0.46, gru=0.46, cla=0.46, clu=0.46, plu=0.46, lu=0.435, las=0.455, mil=0.44, hun=0.425, grub=0.46, last=0.455, six=0.53)  # where first_sound() below gets it wrong
SPEED_FOR = dict(six=0.82, pen=0.85, bit=0.85, cub=0.85, hum=0.95, hun=0.95, pup=0.94, kit=0.82, plop=0.85,
                 y=0.9)  # slower, the voice says "uh" before it
MORE_BREATH = {word: (0.09, 1.8) for word in "hop hog hum".split()}  # their first sound was too faint: how long to breathe first, in seconds, and how loudly
KEEP_HUM = ("pal", "peg", "tot")  # skip_hum() below made these less clear
F_FOR = "fa fas fast fat fe fed fig fis fist fit fu fun".split()  # the voice hums before their "f", so they get a clean one
BEST_P = "top"  # every word ending in "p" gets the "p" of this one, so that they all match


# How each letter sound is made: a word spoken slowly, and the part of it to use (in seconds).
#   hold    stretch a steady moment of the voice
#   breath  hiss shaped like the real one, so it can last longer
#   cut     take the burst as it is, stopping before any vowel starts (no added "uh")
# Then: length, fade in, fade out, loudness.
LETTERS = dict(
    a=("hold", "bˈæd", 0.90, 0.98, 0.45, 0.02, 0.14, 0.85),
    i=("hold", "ˈɪ", 0.735, 0.775, 0.45, 0.02, 0.14, 0.85),  # early on, before it drifts towards "e"
    o=("hold", "pˈɑt", 0.78, 0.83, 0.45, 0.02, 0.14, 0.85),
    l=("hold", "lllˈɪp", 0.76, 0.85, 0.45, 0.04, 0.12, 0.85),
    w=("hold", "wwwˈɪɡ", 0.63, 0.69, 0.35, 0.04, 0.12, 0.85),
    z=("hold", "zzzˈɪp", 0.90, 0.97, 0.45, 0.04, 0.12, 0.7),
    f=("breath", "fffˈæn", 0.92, 0.99, 0.40, 0.05, 0.14, 0.45),
    m=("hold", "mmmˈæp", 0.69, 0.87, 0.45, 0.04, 0.12, 0.85),
    n=("hold", "nnnˈæp", 0.66, 0.80, 0.45, 0.04, 0.12, 0.85),
    s=("breath", "sssˈæt", 0.82, 0.90, 0.40, 0.05, 0.14, 0.45),
    v=("hold", "vvvˈæn", 0.73, 0.83, 0.45, 0.04, 0.12, 0.8),
    j=("cut", "ɐ ʤˈæm", 0.83, 0.935, None, 0.003, 0.05, 0.7),
    p=("cut", "ɐ pˈæt", 0.77, 0.90, None, 0.002, 0.07, 0.75),
    k=("cut", "ɐ kˈæt", 0.77, 0.90, None, 0.002, 0.07, 0.75),
    y=("cut", "jˈʌ", 0.41, 0.62, None, 0.02, 0.07, 0.85),  # a glide: held still it turns into "ee", so it keeps a hint of "uh"
)
SLOW = 0.65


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


def first_sound(x, name):
    """Where to start. Kokoro often hums for a moment before a breathy sound, which would turn "sa" into "uh-sa"."""
    if name in START_FOR:
        return START_FOR[name]
    if name[0] not in BREATHY:
        return LEAD
    step = int(0.01 * RATE)
    frames = [x[int(LEAD * RATE) + i * step:][:step] for i in range(1, 11)]
    hiss = [(p * np.fft.rfftfreq(step, 1 / RATE)).sum() / p.sum() > 2000
            for p in (np.abs(np.fft.rfft(f * np.hanning(step))) ** 2 for f in frames)]
    at = next((i for i in range(len(hiss) - 1) if hiss[i] and hiss[i + 1]), None)
    if at is None:  # a soft "h": start at its quietest moment
        at = 2 + int(np.argmin([(f ** 2).mean() for f in frames[2:8]]))
    return LEAD + (at + 1) * 0.01


def skip_hum(x, start):
    """Skips a short hum that is over before a "c", "k", "p", "s" or "t" starts."""
    step, size = int(0.01 * RATE), int(0.02 * RATE)
    tones = np.fft.rfftfreq(size, 1 / RATE)
    frames = [np.abs(np.fft.rfft(x[start + i * step:][:size] * np.hanning(size))) ** 2 for i in range(45)]
    loud = 10 * np.log10(max(f.sum() for f in frames))
    whole = [10 * np.log10(f.sum() + 1e-12) - loud for f in frames]
    low = [10 * np.log10(f[(tones > 80) & (tones < 600)].sum() + 1e-12) - loud for f in frames]
    vowel = next(i for i, level in enumerate(whole) if level >= -4)
    quiet = next((i for i in range(min(9, vowel - 1)) if low[i] < -24), 0)
    return start + quiet * step


def fade(x, start, end):
    x, a, b = x.copy(), int(start * RATE), int(end * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def take_apart(x):
    """The voice as pitch, tone colour and breathiness, which can each be changed."""
    import pyworld

    x = x.copy(order="C")
    f0, t = pyworld.harvest(x, RATE, f0_floor=90, f0_ceil=400)
    return f0, pyworld.cheaptrick(x, f0, t, RATE), pyworld.d4c(x, f0, t, RATE)


def put_together(f0, spectrum, breath):
    import pyworld

    return pyworld.synthesize(f0, spectrum.copy(order="C"), breath.copy(order="C"), RATE)


def clear_vowel(x, amount, below):
    f0, spectrum, breath = take_apart(x)
    tones = np.linspace(0, RATE / 2, spectrum.shape[1])
    shifted = tones * (1 + amount * np.clip((below + 800 - tones) / 800, 0, 1))
    voiced = np.convolve((f0 > 0).astype(float), np.ones(5) / 5, "same")
    spectrum = np.array([np.exp((1 - v) * np.log(s) + v * np.interp(shifted, tones, np.log(s)))
                         for s, v in zip(spectrum, voiced)])
    y = put_together(f0, spectrum, breath)[:len(x)]
    return y * np.sqrt((x ** 2).sum() / (y ** 2).sum())


def add_breath(x, at, length, loud):
    """Replaces everything before a moment with breath shaped like the sound that follows."""
    f0, spectrum, breath = take_apart(x)
    i, frames = int(at / 0.005), int(length / 0.005)
    puff = np.repeat(spectrum[i:i + 1], frames, 0) * (loud * np.linspace(0.3, 1, frames)[:, None]) ** 2
    return put_together(np.concatenate([np.zeros(frames), f0[i:]]),
                        np.concatenate([puff, spectrum[i:]]),
                        np.concatenate([np.full((frames, breath.shape[1]), 1 - 1e-6), breath[i:]]))


def clean_f(kokoro, x):
    """Replaces everything before the vowel with a plain "f"."""
    level = levels(x)
    vowel = int(np.argmax(level[45:70] >= level.max() - 3)) + 45  # it always starts suddenly, about half a second in
    x = x[int((vowel - 1) * 0.01 * RATE):]
    slow, _ = kokoro.create(LETTERS["f"][1] + ".", voice=VOICE, speed=SLOW, is_phonemes=True, trim=False)
    hiss, blend = breath(slow.astype(float), 0.92, 0.99, 0.13), int(0.015 * RATE)
    hiss *= 10 ** ((level.max() - 15) / 20) / np.sqrt(np.mean(hiss ** 2))
    hiss[:int(0.04 * RATE)] *= np.linspace(0, 1, int(0.04 * RATE))
    ramp = np.linspace(0, 1, blend)
    return np.concatenate([hiss[:-blend], hiss[-blend:] * (1 - ramp) + x[:blend] * ramp, x[blend:]]), (vowel - 1) * 0.01 - 0.13 + 0.015


def levels(x):
    """Loudness every 10 ms, in decibels."""
    step = int(0.01 * RATE)
    return np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + step] ** 2)) + 1e-6) for i in range(0, len(x) - step, step)])


def lips_close(x):
    """Where the vowel has died away before a last "p"."""
    level = levels(x)
    vowel = int(np.argmax(level))
    return (vowel + int(np.argmax(level[vowel:] < level.max() - 31))) * int(0.01 * RATE)


def borrow_end(x, other):
    """Gives a word the ending of another, from where the lips close."""
    x, other, blend = x / abs(x).max(), other / abs(other).max(), int(0.01 * RATE)
    a, b, ramp = lips_close(x), lips_close(other), np.linspace(0, 1, blend)
    joint = x[a:a + blend] * (1 - ramp) + other[b:b + blend] * ramp
    return np.concatenate([x[:a], joint, other[b + blend:]])


def hold(x, start, end, length):
    f0, spectrum, breath = take_apart(x)
    frames = int(length / 0.005)
    at = np.linspace(start / 0.005, end / 0.005, frames)
    i = np.floor(at).astype(int)
    w = (at - i)[:, None]
    s = np.exp((1 - w) * np.log(spectrum[i]) + w * np.log(spectrum[i + 1]))
    b = (1 - w) * breath[i] + w * breath[i + 1]
    s = s / s.sum(1, keepdims=True) * np.median(s.sum(1))
    return put_together(np.linspace(215, 175, frames), s, b)


def breath(x, start, end, length):
    x, size = x[int(start * RATE):int(end * RATE)], 512
    pieces = [np.abs(np.fft.rfft(x[k:k + size] * np.hanning(size))) ** 2 for k in range(0, len(x) - size, 128)]
    shape, n = np.sqrt(np.mean(pieces, 0)), int(length * RATE)
    hiss = np.fft.rfft(np.random.default_rng(1).standard_normal(n))
    return np.fft.irfft(hiss * np.interp(np.fft.rfftfreq(n), np.fft.rfftfreq(size), shape), n)


def blend(name):
    """Two consonants that start a word, such as "fl": the two letter sounds, run together, with no vowel."""
    def sound(letter):
        file = os.path.join(OUT, "letters", CONSONANTS.get(letter, letter).replace("ɡ", "g").replace("ɹ", "r") + ".mp3")
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"],
                             capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).astype(float)
        heard = np.flatnonzero(abs(x) > 0.02 * abs(x).max())
        return x[heard[0]:heard[-1]]

    first, second = sound(name[0]), sound(name[1])
    join = int(0.03 * RATE)
    first = first[:int((0.24 if name[0] in "sf" else 0.09) * RATE)]
    ramp = np.linspace(0, 1, join)
    x = np.concatenate([first[:-join], first[-join:] * (1 - ramp) + second[:join] * ramp, second[join:]])
    return fade(x[:int(0.55 * RATE)], 0.004, 0.09 if name[1] in "lrmnw" else 0.02)


def letter(kokoro, name):
    how, spoken, start, end, length, fade_in, fade_out, loud = LETTERS[name]
    x, _ = kokoro.create(spoken + ".", voice=VOICE, speed=SPEED_FOR.get(name, SLOW), is_phonemes=True, trim=False)
    x = x.astype(float)
    if how == "hold":
        x = hold(x, start, end, length)
    elif how == "breath":
        x = breath(x, start, end, length)
    else:
        x = x[int(start * RATE):int(end * RATE)]
    return fade(x, fade_in, fade_out), loud


def spoken(kokoro, kind, name):
    """A whole word, or its start for a stop."""
    x, _ = kokoro.create(phonemes(name) + ".", voice=VOICE, speed=SPEED_FOR.get(name, SPEED), is_phonemes=True, trim=False)
    x = x.astype(float)
    start = int(first_sound(x, name) * RATE)
    if name[0] in "ckpst" and name not in START_FOR and name not in KEEP_HUM:
        start = skip_hum(x, start)
    for vowel in CLEARER:
        if vowel in name:
            amount, below = CLEARER[vowel]
            x = clear_vowel(x, CLEARER_FOR.get(name, amount), below)
    if name in F_FOR:
        x, cut = clean_f(kokoro, x)
        x, start = np.concatenate([np.zeros(int(cut * RATE)), x]), int(cut * RATE)
    if kind == "stops":
        usual = 0.33 if len(name) == 3 and name[1] in "lrmnw" else VOWEL
        end = start + loud_start(x[start:]) + int(VOWEL_FOR.get(name, usual) * RATE)
        return fade(x[start:end], 0.004, 0.09)
    end = END_FOR.get(name, END)
    if name in MORE_BREATH:
        at, (length, loudness) = start / RATE + 0.02, MORE_BREATH[name]
        x, start, end = add_breath(x, at, length, loudness), 0, end - at + length
    return fade(x[start:int(end * RATE)], 0.004, 0.06)


def number(kokoro, name):
    x, _ = kokoro.create(NUMBERS[name] + ".", voice=VOICE, speed=SPEED_FOR.get(name, SPEED), is_phonemes=True, trim=False)
    x = x.astype(float)
    start = int(first_sound(x, name) * RATE)
    if name[0] in "st":
        start = skip_hum(x, start)
    if name == "six":  # heard as "sex" otherwise
        x = clear_vowel(x, *CLEARER["i"])
    if name[0] == "f":
        x, _ = clean_f(kokoro, x)
        start = 0
    level = levels(x)
    end = END_FOR.get(name, (int(np.flatnonzero(level > level.max() - 45)[-1]) + 3) * 0.01)
    return fade(x[start:int(end * RATE)], 0.004, 0.06)


def make(kokoro, kind, name):
    loud = 0.85
    if kind == "letters":
        x, loud = letter(kokoro, name)
    elif kind == "numbers":
        x = number(kokoro, name)
    elif kind == "voice":
        x, _ = kokoro.create(LINES[name], voice=VOICE, speed=SPEED_FOR.get(name, SPEED), lang="en-us")
        loud = LOUD_FOR.get(name, loud)
        x = fade(x.astype(float), 0.004, 0.06)
    else:
        whole = name[-1] not in VOWELS  # "mil" in "milk" is said like a word
        x = blend(name) if len(name) == 2 and whole else spoken(kokoro, "words" if whole else kind, name)
        if kind == "words" and name.endswith("p") and name != BEST_P:
            x = borrow_end(x, spoken(kokoro, kind, BEST_P))
    peak, seconds = abs(x).max(), len(x) / RATE
    if peak < 0.05:
        sys.exit(f"{kind}/{name} is silent")
    if kind != "voice" and seconds > 1.2:
        sys.exit(f"{kind}/{name} is too long: {seconds:.2f} s")
    x = np.concatenate([np.zeros(int(0.03 * RATE)), x / peak * loud, np.zeros(int(0.08 * RATE))])
    wav, mp3 = os.path.join(WORK, f"{kind}-{name}.wav"), os.path.join(OUT, kind, f"{name}.mp3")
    os.makedirs(os.path.dirname(mp3), exist_ok=True)
    sf.write(wav, x, RATE)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-b:a", "96k", "-ar", "44100", mp3], check=True)
    print(f"{kind}/{name}.mp3  {seconds:.2f} s")


if __name__ == "__main__":
    kind, names = sys.argv[1], sys.argv[2:]
    if kind not in ("letters", "stops", "words", "voice", "numbers"):
        sys.exit("Say what to make: letters, stops, words, voice or numbers")
    kokoro = Kokoro(os.path.join(WORK, "kokoro-v1.0.onnx"), os.path.join(WORK, "voices-v1.0.bin"))
    for name in names or (LINES if kind == "voice" else NUMBERS if kind == "numbers" else sys.exit(f"Say which {kind} to make")):
        make(kokoro, kind, name)
