#!/usr/bin/env python3
"""Offline, once per track: loudness-normalise the track and precompute its beat grid.

    python3 scripts/ai/prepare_track.py --src song.mp3 --out track.mp3 --beats lib/ai/track-beats.json

1. loudnorm in two passes (I=-14 LUFS, TP=-1 dBTP, LRA=11), 48 kHz -> track.mp3
   (upload it as drop-assets/track.mp3).
2. beats + downbeats -> JSON { bpm, beats[], downbeats[], start_downbeat } next to the code,
   so the worker needs no ML at run time.
   Uses Beat This! (MIT, CPU) when it is installed (`pip install beat_this`); otherwise a
   built-in onset/tempo tracker (numpy) whose grid you should check with --click.
   start_downbeat = the downbeat with the strongest accent where a full 15 s window still fits.
   sha256 = of the normalised track: the worker only cuts a track on the grid made from it.
3. --click writes track_click.mp3 with a click on every beat (accent on downbeats) to check.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import numpy as np

SR = 22050


def loudnorm(src: str, out: str) -> dict:
    p1 = subprocess.run(["ffmpeg", "-hide_banner", "-i", src, "-af",
                         "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    m = json.loads(re.findall(r"\{[^{}]*\}", p1, re.S)[-1])
    af = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-af", af, "-ar", "48000", "-ac", "2",
                    "-c:a", "libmp3lame", "-b:a", "256k", out], check=True)
    return m


def mono(path: str) -> np.ndarray:
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True).stdout
    return np.frombuffer(pcm, np.float32)


def beats_builtin(path: str) -> tuple[float, list[float], list[float]]:
    """Spectral-flux onsets -> tempo by autocorrelation (90-180 BPM, prefer 110-135)
    -> beat phase -> downbeat phase (every 4th beat with the most low-end energy)."""
    y = mono(path)
    hop, n_fft = 512, 2048
    n = (len(y) - n_fft) // hop
    win = np.hanning(n_fft).astype(np.float32)
    frames = np.lib.stride_tricks.as_strided(y, (n, n_fft), (y.strides[0] * hop, y.strides[0]))
    S = np.abs(np.fft.rfft(frames * win, axis=1))
    logS = np.log1p(S * 100)
    flux = np.maximum(0, np.diff(logS, axis=0, prepend=logS[:1])).sum(axis=1)
    flux -= np.convolve(flux, np.ones(16) / 16, mode="same")
    flux = np.maximum(flux, 0)
    fps = SR / hop
    ac = np.correlate(flux, flux, mode="full")[n - 1:]
    lags = np.arange(len(ac))
    bpm_of = lambda L: 60 * fps / L
    lo, hi = int(60 * fps / 180), int(60 * fps / 90)
    cand = lags[lo:hi]
    weight = np.exp(-0.5 * ((np.log2(bpm_of(cand) / 122)) / 0.5) ** 2)      # gentle prior around 122 BPM
    L = int(cand[np.argmax(ac[lo:hi] * weight)])
    # refine the period to sub-frame precision with a parabola on the autocorrelation peak
    a, b, c = ac[L - 1], ac[L], ac[L + 1]
    Lf = L + 0.5 * (a - c) / (a - 2 * b + c + 1e-9)
    period = Lf / fps
    # phase: offset that collects the most flux on the grid
    t = np.arange(n) / fps
    best, phase = -1, 0.0
    for p in np.linspace(0, period, 64, endpoint=False):
        idx = np.round((np.arange(p, t[-1], period)) * fps).astype(int)
        s = flux[idx[idx < n]].sum()
        if s > best:
            best, phase = s, p
    beats = list(np.arange(phase, len(y) / SR - 0.05, period))
    # downbeat: which of the 4 beat positions carries the most low-frequency (kick/bass) energy
    low = S[:, : int(150 * n_fft / SR)].sum(axis=1)
    idx = np.clip(np.round(np.array(beats) * fps).astype(int), 0, n - 1)
    strength = [low[idx[k::4]].mean() if len(idx[k::4]) else 0 for k in range(4)]
    k0 = int(np.argmax(strength))
    downbeats = beats[k0::4]
    return round(float(60 / period), 2), [round(float(x), 4) for x in beats], [round(float(x), 4) for x in downbeats]


def beats_beat_this(path: str):
    from beat_this.inference import File2Beats  # type: ignore
    f2b = File2Beats(checkpoint_path="final0", device="cpu", dbn=False)
    beats, downbeats = f2b(path)
    beats, downbeats = [float(x) for x in beats], [float(x) for x in downbeats]
    bpm = 60 / float(np.median(np.diff(beats)))
    return round(bpm, 2), beats, downbeats


def strongest_downbeat(path: str, downbeats: list[float], need: float = 15.0) -> int:
    y = mono(path)
    dur = len(y) / SR
    best, k = -1.0, 0
    for i, d in enumerate(downbeats):
        if d < 0.5:                      # no 'before' to compare with (track or clip starts here)
            continue
        if d + need > dur:
            break
        a = y[int(d * SR): int((d + 0.15) * SR)]
        pre = y[max(0, int((d - 0.5) * SR)): int(d * SR)]
        # accent = loud hit right on the downbeat, followed by a loud bar (the chorus), over what came before
        bar = y[int(d * SR): int((d + need) * SR)]
        s = float(np.sqrt((a ** 2).mean() + 1e-12) / (np.sqrt((pre ** 2).mean() + 1e-12)) *
                  np.sqrt((bar ** 2).mean() + 1e-12))
        if s > best:
            best, k = s, i
    return k


def click_track(path: str, beats: list[float], downbeats: list[float], out: str) -> None:
    y = mono(path).copy()
    dset = {round(x, 3) for x in downbeats}
    for b in beats:
        i = int(b * SR)
        f = 1760 if round(b, 3) in dset else 880
        tone = 0.6 * np.sin(2 * np.pi * f * np.arange(int(0.03 * SR)) / SR) * np.exp(-np.arange(int(0.03 * SR)) / (0.008 * SR))
        y[i: i + len(tone)] += tone[: len(y) - i].astype(np.float32)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-b:a", "192k", out], input=np.clip(y, -1, 1).astype(np.float32).tobytes(), check=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True, help="normalised track (upload as drop-assets/track.mp3)")
    ap.add_argument("--beats", required=True, help="JSON output, e.g. lib/ai/track-beats.json")
    ap.add_argument("--click", action="store_true")
    a = ap.parse_args()
    m = loudnorm(a.src, a.out)
    print(f"loudnorm: input {m['input_i']} LUFS / {m['input_tp']} dBTP -> -14 LUFS / -1 dBTP")
    try:
        bpm, beats, downbeats = beats_beat_this(a.out)
        method = "beat_this"
    except Exception as e:  # not installed / no checkpoint: built-in tracker
        print(f"Beat This! unavailable ({type(e).__name__}); using the built-in tracker")
        bpm, beats, downbeats = beats_builtin(a.out)
        method = "builtin"
    k = strongest_downbeat(a.out, downbeats)
    data = {"bpm": bpm, "beats": beats, "downbeats": downbeats, "start_downbeat": k,
            "method": method, "source": Path(a.src).name,
            "sha256": hashlib.sha256(Path(a.out).read_bytes()).hexdigest()}   # the worker checks the pair
    Path(a.beats).parent.mkdir(parents=True, exist_ok=True)
    Path(a.beats).write_text(json.dumps(data))
    print(f"{method}: {bpm} BPM, {len(beats)} beats, {len(downbeats)} downbeats, "
          f"start_downbeat #{k} at {downbeats[k]:.2f} s -> {a.beats}")
    if a.click:
        cp = str(Path(a.out).with_name(Path(a.out).stem + "_click.mp3"))
        click_track(a.out, beats, downbeats, cp)
        print(f"click track: {cp}")


if __name__ == "__main__":
    main()
