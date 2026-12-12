#!/usr/bin/env python3
"""kru "Pass the Mic": the music stops and the fans sing.

Fan clips from one DROP + the track -> one vertical 15 s video for the artist:
  0-4 s    the track, clean, over stage / crowd shots
  4-12 s   the track stops; only the fans' own voices (from the cleanest clip),
           faces one by one on the shared timeline, then a grid
  12-15 s  the track comes back over crowd shots

    python3 scripts/ai/pass_the_mic.py --clips DIR --track track.mp3 --out pass_the_mic.mp4

How the sync works (all local, nothing is sent to a cloud model):
  * every clip and the track become a mono loudness-change envelope (100 Hz);
  * the first ~4 s of each clip (where the song still plays from the speakers) is
    cross-correlated with the whole track -> offset = track time at the clip's first frame,
    confidence = normalised correlation of the best match;
  * low confidence -> the clip is aligned against the best synced clip instead;
    if that fails too, offset 0 and a warning;
  * the moment the music stops is found in the cleanest clip, where the clip stops
    matching the track; the edit puts that moment exactly at 4 s, so the fan audio
    starts when the speakers go quiet (no echo of the track under the voices).
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kru_edit as ke  # noqa: E402  (shared clip analysis + shot rendering)

RATE = 100            # envelope samples per second (10 ms: under one video frame)
SR = 8000
HEAD = 4.0            # seconds of each clip expected to still contain the track
MIN_CONF = 0.30       # below this the track match is not trusted
SECTIONS = (4.0, 12.0, 15.0)


# --------------------------------------------------------------------------- audio
def mono(path: str) -> np.ndarray:
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR),
                          "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(pcm, dtype=np.float32)


def envelope(y: np.ndarray) -> np.ndarray:
    """Spectral-flux-like onset envelope: robust to phone mics, speakers and room echo."""
    hop = SR // RATE
    n = len(y) // hop
    if n < 2:
        return np.zeros(0)
    fr = y[: n * hop].reshape(n, hop) * np.hanning(hop)
    mag = np.log1p(np.abs(np.fft.rfft(fr, axis=1)) * 10)
    flux = np.maximum(0, np.diff(mag, axis=0, prepend=mag[:1])).sum(axis=1)
    flux -= np.convolve(flux, np.ones(25) / 25, mode="same")       # remove slow loudness drift
    flux[:13] = 0                                                    # edges of the drift filter are
    flux[-13:] = 0                                                   # biased: keep them out of matches
    return flux


def ncc_scan(needle: np.ndarray, hay: np.ndarray) -> np.ndarray:
    """Normalised cross-correlation of `needle` at every position of `hay` (values -1..1)."""
    m = len(needle)
    if m < RATE or len(hay) < m:
        return np.zeros(0)
    a = (needle - needle.mean()) / (needle.std() * m + 1e-9)
    raw = np.correlate(hay, a, mode="valid")
    cs = np.cumsum(np.concatenate([[0], hay]))
    cs2 = np.cumsum(np.concatenate([[0], hay * hay]))
    mean = (cs[m:] - cs[:-m]) / m
    std = np.sqrt(np.maximum((cs2[m:] - cs2[:-m]) / m - mean ** 2, 1e-12))
    return raw / std


@dataclass
class Synced:
    clip: "ke.Clip"
    env: np.ndarray
    offset: float = 0.0      # track_time = clip_time + offset
    conf: float = 0.0
    method: str = "track"    # track | clip | none
    stop: float | None = None  # track time where the music stops in this clip


def best_match(env: np.ndarray, ref: np.ndarray, win: float = HEAD, step: float = 2.0) -> tuple[float, float]:
    """Slide `win`-second windows of `env` over `ref`. Returns (offset, confidence) with
    ref_time = env_time + offset. The first window is tried first: in a real DROP all phones
    start together, but a clip that started earlier or later than the track still matches."""
    w, st_step = int(win * RATE), int(step * RATE)
    best = (0.0, 0.0)
    for st in range(0, max(1, len(env) - w + 1), st_step):
        scan = ncc_scan(env[st: st + w], ref)
        if len(scan):
            i = int(np.argmax(scan))
            if scan[i] > best[1] + (0.05 if st else 0):   # small bonus for the clip's first seconds
                best = ((i - st) / RATE, float(scan[i]))
    return best


def sync(clips: list, track_env: np.ndarray) -> list[Synced]:
    out = []
    for c in clips:
        s = Synced(c, envelope(mono(c.path)) if c.has_audio else np.zeros(0))
        if len(s.env):
            s.offset, s.conf = best_match(s.env, track_env)
        out.append(s)

    good = [s for s in out if s.conf >= MIN_CONF]
    ref = max(good, key=lambda s: s.conf) if good else None
    for s in out:
        if s.conf >= MIN_CONF:
            continue
        if ref is not None and len(s.env) > 2 * RATE and s is not ref:
            # align the whole clip against the best synced clip (crowd sound + singing)
            off, conf = best_match(s.env, ref.env)
            if conf >= MIN_CONF:
                s.offset, s.conf, s.method = ref.offset + off, conf, "clip"
                continue
        s.offset, s.method = 0.0, "none"
    return out


def music_stop(s: Synced, track_env: np.ndarray, win: float = 1.5) -> float | None:
    """Track time where this clip stops matching the track (the artist cut the music)."""
    w = int(win * RATE)
    o = int(round(s.offset * RATE))
    sims = []
    for i in range(max(0, -o), len(s.env) - w, RATE // 4):   # only where the track exists
        a = s.env[i: i + w]
        b = track_env[o + i: o + i + w]
        if len(b) < w:
            break
        sims.append((i, float(np.corrcoef(a, b)[0, 1]) if a.std() > 0 and b.std() > 0 else 0.0))
    if len(sims) < 4:
        return None
    vals = np.array([v for _, v in sims])
    hi = np.median(vals[: max(2, int(HEAD * 4))])           # how well the head matches
    coarse = None
    for (i, v), nxt in zip(sims, vals[1:]):
        if v < hi * 0.4 and nxt < hi * 0.4:               # two windows in a row lost the track
            coarse = i
            break
    if coarse is None:
        return None
    # refine inside that window with short windows: first short window that lost the track
    sw = int(0.5 * RATE)
    for j in range(max(0, -o, coarse - w // 2), coarse + w, RATE // 20):
        a = s.env[j: j + sw]
        b = track_env[o + j: o + j + sw]
        if len(a) < sw or len(b) < sw or a.std() == 0 or b.std() == 0:
            continue
        if float(np.corrcoef(a, b)[0, 1]) < hi * 0.3:
            # +0.1 s safety: better to start the voices a hair late than hear the speakers under them
            return s.offset + (j + sw * 0.5) / RATE + 0.05
    return s.offset + (coarse + w * 0.5) / RATE


# --------------------------------------------------------------------------- edit
def at(s: Synced, track_time: float) -> float:
    """Clip time that shows `track_time`, clamped inside the clip."""
    return float(min(max(0.0, track_time - s.offset), max(0.0, s.clip.duration - 0.05)))


def covers(s: Synced, t0: float, t1: float) -> bool:
    return t0 - s.offset >= -0.05 and t1 - s.offset <= s.clip.duration + 0.05


def main() -> None:
    ap = argparse.ArgumentParser(description="kru Pass the Mic edit")
    ap.add_argument("--clips", required=True)
    ap.add_argument("--track", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--artist", help="artist name on the chip; default: read from the DB with --drop")
    ap.add_argument("--drop", metavar="DROP_ID", help="read the artist of this drop from the DB")
    ap.add_argument("--title", default="Pass the Mic")
    ap.add_argument("--tier", choices=["free", "pro"], default="free")
    a = ap.parse_args()
    if a.artist is None:
        if not a.drop:
            sys.exit("give --drop DROP_ID (artist read from the DB) or --artist NAME")
        import drop_worker as dw
        a.artist = dw.drop_meta(dw.SB(*dw.load_env()), a.drop)["artist"] or ""

    files = sorted(str(p) for p in Path(a.clips).iterdir() if p.suffix.lower() in ke.VIDEO_EXT)
    clips = [c for c in (ke.analyze_clip(f) for f in files) if c.duration > 0.5]
    if len(clips) < 2:
        sys.exit("need at least 2 clips")
    ke.score_clips(clips)

    track_env = envelope(mono(a.track))
    synced = sync(clips, track_env)
    warn = []
    print(f"{'clip':44s} {'kind':5s} {'offset':>8s} {'conf':>5s}  method")
    for s in synced:
        flag = "  <- WARNING: not synced, offset 0" if s.method == "none" else ""
        if flag:
            warn.append(Path(s.clip.path).name)
        print(f"{Path(s.clip.path).name[:44]:44s} {s.clip.kind:5s} {s.offset:8.2f} {s.conf:5.2f}  {s.method}{flag}")

    ok = [s for s in synced if s.method != "none"] or synced
    # the voice: cleanest synced clip with sound (confidence, then quality)
    # a clip that matches the track perfectly IS the track (e.g. a test track cut from a clip):
    # it carries no fan voices, so it is never the voice
    voiced = [s for s in ok if s.clip.has_audio and s.conf < 0.97] or [s for s in ok if s.clip.has_audio]
    if not voiced:
        sys.exit("no clip with sound: cannot hear the fans")
    # selfie clips first (their mic is closest to the fans singing), then the cleanest match
    voice = max(voiced, key=lambda s: (s.clip.kind == "front", s.conf))
    stop = music_stop(voice, track_env)
    # the voice has to keep recording through the whole a cappella part: prefer clips that do
    if stop is not None:
        full = [s for s in voiced if covers(s, stop, stop + SECTIONS[1] - SECTIONS[0])]
        if full and voice not in full:
            better = max(full, key=lambda s: (s.clip.kind == "front", s.conf))
            st2 = music_stop(better, track_env)
            voice, stop = better, (st2 if st2 is not None else stop)
    if stop is None:
        stop = max(0.0, voice.offset) + HEAD
        print(f"music stop not found in the audio, using offset + {HEAD:.0f} s = {stop:.2f} s")
    else:
        print(f"music stops at track time {stop:.2f} s (found in {Path(voice.clip.path).name})")
    t4, t12, t15 = SECTIONS
    S = stop - t4                          # track time at output 0 s
    if S < 0:
        S = 0.0
    print(f"voice: {Path(voice.clip.path).name}  |  edit = track {S:.2f}-{S + t15:.2f} s")

    beat = ke.analyze_track(a.track, t15).beat
    backs = [s for s in ok if s.clip.kind == "back"] or ok
    fronts = sorted([s for s in ok if s.clip.kind == "front"] or ok, key=lambda s: -s.clip.score)
    if voice not in fronts:
        fronts = [voice] + fronts           # the face we hear goes first

    shots: list[ke.Shot] = []
    def add(kind, t0, t1, pool, zoom=False):
        cands = [s for s in pool if covers(s, S + t0, S + t1)] or pool
        if kind == "grid":
            g = (cands * 4)[:4]
            shots.append(ke.Shot("grid", t1 - t0, [(s.clip, at(s, S + t0)) for s in g]))
        else:
            s = cands[len(shots) % len(cands)]
            shots.append(ke.Shot("full", t1 - t0, [(s.clip, at(s, S + t0))], zoom=zoom))

    # 0-4 s: stage / crowd on the clean track, cut every 4 beats
    t = 0.0
    for d in ke.beats_to_shots(t4, beat, [4]):
        add("full", t, t + d, backs, zoom=len(shots) % 2 == 1); t += d
    # 4-12 s: faces one by one on the shared timeline, then a grid for the last ~2.5 s
    grid_len = min(2.5, (t12 - t4) / 3)
    faces = ke.beats_to_shots(t12 - t4 - grid_len, beat, [4])
    for i, d in enumerate(faces):
        pool = [fronts[i % len(fronts)]]
        add("full", t, t + d, pool); t += d
    add("grid", t, t12, fronts); t = t12
    # 12-15 s: crowd shots, track back
    for d in ke.beats_to_shots(t15 - t12, beat, [4]):
        add("full", t, t + d, backs, zoom=True); t += d

    tmp = tempfile.mkdtemp(prefix="kru_ptm_")
    try:
        segs = []
        for i, s in enumerate(shots):
            f = os.path.join(tmp, f"s{i:03d}.mp4")
            ke.render_shot(s, f, tmp)
            segs.append(f)
        audio = os.path.join(tmp, "mix.wav")
        fade = 0.06
        vs = at(voice, S + t4)
        # if the voice clip ends early, the track comes back early instead of a silent hole
        vlen = min(t12 - t4, voice.clip.duration - vs - 0.05)
        if vlen < t12 - t4 - 0.05:
            print(f"voice clip ends {t12 - t4 - vlen:.2f} s early: track returns at {t4 + vlen:.2f} s")
        tb = t4 + vlen                      # where the track comes back
        fc = (
            f"[0:a]atrim={S:.3f}:{S + t4:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,"
            f"afade=t=out:st={t4 - fade:.3f}:d={fade}[a1];"
            f"[1:a]atrim={vs:.3f}:{vs + vlen:.3f},asetpts=PTS-STARTPTS,"
            f"aformat=sample_rates=44100:channel_layouts=stereo,"
            f"loudnorm=I=-17:TP=-1.5:LRA=11,aresample=44100,atrim=0:{vlen:.3f},"
            f"afade=t=in:d={fade},afade=t=out:st={vlen - fade:.3f}:d={fade}[a2];"
            f"[0:a]atrim={S + tb:.3f}:{S + t15:.3f},asetpts=PTS-STARTPTS,"
            f"aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d={fade}[a3];"
            f"[a1][a2][a3]concat=n=3:v=0:a=1[out]"
        )
        ke.run(["ffmpeg", "-y", "-v", "error", "-i", a.track, "-i", voice.clip.path,
                "-filter_complex", fc, "-map", "[out]", "-ar", "44100", "-ac", "2", audio])
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        ke.finish(shots, segs, audio, 0.0, a.out, tmp,
                  [(a.title, 0, t15)], a.artist, "kru DROP", t15, a.tier)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"-> {a.out}  ({len(shots)} shots)")
    if warn:
        print("WARNING: not synced (offset 0): " + ", ".join(warn))


if __name__ == "__main__":
    main()
