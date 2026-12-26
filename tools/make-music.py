# make-music: the trailer's music, made from nothing here (no samples, no rights to clear): marching snare and bass
# drum, low strings and a slow horn tune in D minor. Saved as store/videos/trailer-music.wav.
#   python tools/make-music.py      (needs numpy)
import wave
from pathlib import Path

import numpy as np

RATE = 44100
SECONDS = 42
BEAT = 60 / 96                     # 96 beats a minute, a marching pace
OUT = Path(__file__).resolve().parent.parent / "store" / "videos" / "trailer-music.wav"
random = np.random.default_rng(1944)
mix = np.zeros((int(SECONDS * RATE), 2))


def pitch(note):
    """A note's frequency (69 is the A above middle C)."""
    return 440 * 2 ** ((note - 69) / 12)


def add(sound, at, loud, side=0.0):
    """Adds a sound to the mix from `at` seconds; side: -1 left to 1 right."""
    start = int(at * RATE)
    if start >= len(mix):
        return
    sound = sound[: len(mix) - start]
    mix[start:start + len(sound), 0] += sound * loud * (1 - side) / 2
    mix[start:start + len(sound), 1] += sound * loud * (1 + side) / 2


def softened(sound, width):
    """Takes the edge off a sound: each sample the average of its neighbours."""
    return np.convolve(sound, np.ones(width) / width, mode="same")


def snare(length=0.16):
    t = np.arange(int(length * RATE)) / RATE
    rattle = random.uniform(-1, 1, len(t))
    rattle = rattle - softened(rattle, 9)
    return rattle * np.exp(-t * 28) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 40)


def bass_drum():
    t = np.arange(int(0.7 * RATE)) / RATE
    fall = 48 + 45 * np.exp(-t * 22)
    return np.sin(2 * np.pi * np.cumsum(fall) / RATE) * np.exp(-t * 6)


def held(note, seconds, brightness, swell):
    """A string or horn: a stack of overtones, two players a little out of tune, swelling in and dying away."""
    t = np.arange(int(seconds * RATE)) / RATE
    sound = np.zeros(len(t))
    for cents in (-5, 4):
        base = pitch(note) * 2 ** (cents / 1200)
        for overtone in range(1, 9):
            wobble = 0.004 * np.sin(2 * np.pi * 4.8 * t)
            sound += np.sin(2 * np.pi * base * overtone * t + overtone * wobble * 8) / overtone ** brightness
    rise = np.clip(t / swell, 0, 1)
    fall = np.clip((seconds - t) / 0.35, 0, 1)
    return sound * rise * fall / 3


# Four bars round and round: D minor, B flat, G minor, A (low strings)
CHORDS = [(38, 45, 50, 53), (34, 46, 50, 53), (31, 43, 50, 58), (33, 45, 49, 52)]
# The horns' tune over each bar: (note, beats)
TUNE = [[(62, 2), (65, 1), (64, 1)], [(65, 3), (62, 1)], [(67, 2), (65, 1), (62, 1)], [(64, 3), (57, 1)]]
# The snare's march, in quarter beats: how loud each stroke is
MARCH = [1, 0, 0.3, 0.3, 0.8, 0, 0.3, 0.3, 1, 0.25, 0.4, 0.25, 0.9, 0.5, 0.6, 0.7]

bar_length = 4 * BEAT
bars = int(np.ceil(SECONDS / bar_length))
for bar in range(bars):
    start = bar * bar_length
    # The strings from the first bar
    for i, note in enumerate(CHORDS[bar % 4]):
        add(held(note, bar_length + 0.3, 1.5, 0.5), start, 0.17, (i - 1.5) * 0.4)
    # Drums from the second
    if bar >= 1:
        for step, loud in enumerate(MARCH):
            if loud:
                add(snare(), start + step * BEAT / 4, 0.16 * loud, 0.15)
        for beat in (0, 2):
            add(bass_drum(), start + beat * BEAT, 0.6)
    # Horns from the fifth
    if bar >= 4:
        at = start
        for note, beats in TUNE[bar % 4]:
            add(held(note, beats * BEAT + 0.15, 1.2, 0.12), at, 0.14, -0.2)
            add(held(note - 12, beats * BEAT + 0.15, 1.3, 0.12), at, 0.12, 0.2)
            at += beats * BEAT

mix /= np.abs(mix).max() / 0.8
with wave.open(str(OUT), "wb") as out:
    out.setnchannels(2)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes((mix * 32767).astype("<i2").tobytes())
print("Saved", OUT)
