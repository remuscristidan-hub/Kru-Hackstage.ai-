"""kru clip sync: puts every fan clip of one DROP on one shared timeline, from the room sound.

Every phone starts filming at drops.starts_at on the server clock, but each one really starts a
little earlier or later (clock error, MediaRecorder start-up, a busy phone): typically 50-500 ms,
enough to show the same jump twice across a cut. Every phone in the room hears the same sound, so:
  * each clip -> mono loudness-change envelope at 100 Hz (10 ms, under one video frame);
  * every pair of clips is cross-correlated within +-MAX_LAG s (the server clock already brings
    them that close) -> lag d = o_j - o_i, with a confidence and a peak sharpness;
  * a weighted least-squares fit over all confident pairs gives one offset per clip; pairs that
    disagree with the fit by more than MAX_RESID are dropped and the fit is redone;
  * offsets are centred on their median, so shared time 0 stays ~ starts_at;
  * a clip with no audio or no confident pair keeps offset 0 (the server clock) and is reported.

offset o: the clip's first frame is at shared time o, so clip_time = shared_time - o
(the convention of montage.score_cells(offsets=...)).
Only the timing comes from the fans' audio: the edit plays the track alone. Nothing leaves the machine.
"""
from __future__ import annotations

import subprocess
from concurrent.futures import ThreadPoolExecutor

import numpy as np

RATE = 100            # envelope samples per second (10 ms)
SR = 8000
MAX_LAG = 1.5         # [D] s: phones that missed starts_at by more than 1 s are dropped by /drop itself
MIN_OVERLAP = 4.0     # s of shared sound needed for a pair
MIN_CONF = 0.25       # [D] normalised correlation of the best lag
MIN_SHARP = 1.15      # [D] best lag / best value farther than 50 ms from it
MAX_RESID = 0.05      # [D] s: a pair that disagrees with the fit by more is dropped


def mono(path: str, seconds: float = 17.0) -> np.ndarray:
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-t", f"{seconds:.1f}", "-i", path, "-vn", "-ac", "1",
                          "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(pcm[: len(pcm) // 4 * 4], dtype=np.float32)


def envelope(y: np.ndarray) -> np.ndarray:
    """Spectral-flux onset envelope: robust to phone mics, distance to the speakers and room echo."""
    hop = SR // RATE
    n = len(y) // hop
    if n < 2 * RATE or float(np.abs(y).max(initial=0)) < 1e-4:
        return np.zeros(0)
    fr = y[: n * hop].reshape(n, hop) * np.hanning(hop)
    mag = np.log1p(np.abs(np.fft.rfft(fr, axis=1)) * 10)
    flux = np.maximum(0, np.diff(mag, axis=0, prepend=mag[:1])).sum(axis=1)
    flux -= np.convolve(flux, np.ones(25) / 25, mode="same")      # slow loudness drift out
    flux[:13] = flux[-13:] = 0                                      # biased edges of the drift filter
    sd = flux.std()
    return (flux - flux.mean()) / sd if sd > 1e-9 else np.zeros(0)


def lag(a: np.ndarray, b: np.ndarray, max_lag: float = MAX_LAG) -> tuple[float, float, float]:
    """d (s) maximising corr(b(t), a(t + d)), i.e. d = o_b - o_a. Returns (d, conf, sharpness)."""
    L, m = int(max_lag * RATE), int(MIN_OVERLAP * RATE)
    ks, rs = [], []
    for k in range(-L, L + 1):
        t0, t1 = max(0, -k), min(len(b), len(a) - k)
        if t1 - t0 < m:
            continue
        x, y = b[t0:t1], a[t0 + k:t1 + k]
        x, y = x - x.mean(), y - y.mean()
        den = float(np.sqrt((x * x).sum() * (y * y).sum()))
        ks.append(k)
        rs.append(float((x * y).sum() / den) if den > 1e-12 else 0.0)
    if not rs:
        return 0.0, 0.0, 0.0
    r = np.array(rs)
    i = int(np.argmax(r))
    far = np.abs(np.array(ks) - ks[i]) > 5
    sharp = float(r[i] / max(1e-6, r[far].max())) if far.any() and r[far].max() > 0 else 9.0
    frac = 0.0
    if 0 < i < len(r) - 1:                                          # parabolic peak: sub-10 ms
        den = r[i - 1] - 2 * r[i] + r[i + 1]
        frac = 0.5 * (r[i - 1] - r[i + 1]) / den if den < 0 else 0.0
    return (ks[i] + frac) / RATE, float(r[i]), sharp


def solve(n: int, pairs: list[tuple[int, int, float, float]]) -> np.ndarray:
    """Weighted least squares for o_j - o_i = d; min-norm, so each connected group has mean 0."""
    A = np.zeros((len(pairs), n))
    y = np.zeros(len(pairs))
    for r, (i, j, d, w) in enumerate(pairs):
        s = np.sqrt(w)
        A[r, i], A[r, j], y[r] = -s, s, s * d
    return np.linalg.lstsq(A, y, rcond=None)[0]


def sync(clips: list[tuple[str, str]], log=print) -> tuple[dict, dict]:
    """clips: [(key, path)] -> (offsets {key: o}, report {key: {...}})."""
    keys = [k for k, _ in clips]
    with ThreadPoolExecutor(max_workers=8) as ex:
        envs = list(ex.map(lambda kp: envelope(mono(kp[1])), clips))
    n = len(clips)
    pairs, seen = [], {}
    for i in range(n):
        for j in range(i + 1, n):
            if len(envs[i]) and len(envs[j]):
                d, conf, sharp = lag(envs[i], envs[j])
                seen[(i, j)] = (round(d, 3), round(conf, 3), round(sharp, 2))
                if conf >= MIN_CONF and sharp >= MIN_SHARP:
                    pairs.append((i, j, d, conf))
    o = np.zeros(n)
    while pairs:                                                    # fit; drop the worst pair; refit
        o = solve(n, pairs)                                         # (music repeats every beat: a wrong
        resid = [abs(o[j] - o[i] - d) for i, j, d, _ in pairs]      # pair is often off by whole beats
        worst = int(np.argmax(resid))                               # and disagrees with the others)
        if resid[worst] <= MAX_RESID:
            break
        pairs.pop(worst)
    linked = {i for p in pairs for i in p[:2]}
    if linked:                                                      # largest group: median at starts_at
        groups, todo = [], set(linked)
        while todo:
            g, stack = set(), [todo.pop()]
            while stack:
                x = stack.pop()
                g.add(x)
                for i, j, _, _ in pairs:
                    for a, b in ((i, j), (j, i)):
                        if a == x and b in todo:
                            todo.discard(b)
                            stack.append(b)
            groups.append(g)
        for g in groups:
            idx = sorted(g)
            o[idx] -= np.median(o[idx])
    offsets, report = {}, {}
    for i, k in enumerate(keys):
        sound = i in linked
        offsets[k] = round(float(o[i]), 3) if sound else 0.0
        report[k] = {"offset": offsets[k], "by": "sound" if sound else ("clock" if len(envs[i]) else "clock, no audio"),
                     "pairs": sum(1 for p in pairs if i in p[:2])}
    log(f"  sync: {sum(1 for r in report.values() if r['by'] == 'sound')}/{n} clips by sound, "
        f"offsets {[report[k]['offset'] for k in keys]}")
    return offsets, {"clips": report, "pairs_tested": len(seen), "pairs_used": len(pairs)}
