#!/usr/bin/env python3
"""kru auto-editor (spike).

Takes the fan clips of one DROP plus the artist's track and renders several
vertical 9:16 TikTok/Reels edits, each in a different UGC style.

    python3 kru_edit.py --clips DIR --track track.mp3 --out OUT_DIR \
        [--artist "MIRA K"] [--event "Sunwave 2027"] [--seconds 15]

What the "AI" part does, concretely (all local, no faces leave the machine):
  1. Clip analysis (OpenCV): face detection decides front camera (selfie,
     singing) vs back camera (crowd / stage POV); sharpness, motion and
     brightness give each clip a quality score, and the best moment inside
     the clip is picked.
  2. Music analysis (numpy): onset envelope -> tempo (BPM) and beat grid;
     the loudest window of the track is used as the chorus, snapped to a beat.
  3. Edit planning: every template cuts on the beat, orders clips by score,
     alternates POVs, and never shows the same moment twice in a row.
Rendering is plain ffmpeg (H.264 + AAC, 1080x1920, 30 fps).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field, asdict
from pathlib import Path

import cv2
import numpy as np

W, H, FPS = 1080, 1920, 30
HERE = Path(__file__).resolve().parent
FONT = str(HERE / "assets" / "BricolageGrotesque-Bold.ttf")
# kru palette N3a "Lime electric" (12 dec): black / pink / lime
WHITE, BLACK, PINK, LIME = "0xFFFFFF", "0x0B0B0B", "0xFF2E88", "0xB8FF00"
VIDEO_EXT = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}


# --------------------------------------------------------------------------- utils
def run(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        sys.stderr.write(res.stderr[-3000:])
        raise RuntimeError("ffmpeg failed: " + " ".join(cmd[:6]) + " ...")


def probe_duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True, text=True,
    ).stdout.strip()
    try:
        return float(out)
    except ValueError:
        return 0.0


def has_audio(path: str) -> bool:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return bool(out.strip())


def audio_env(path: str, rate: int = 100) -> np.ndarray:
    """Loudness-change envelope at `rate` Hz, used to line clips up by sound."""
    sr = 8000
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True).stdout
    y = np.frombuffer(pcm, dtype=np.float32)
    hop = sr // rate
    n = len(y) // hop
    if n < 10:
        return np.zeros(0)
    e = np.log(np.sqrt((y[: n * hop].reshape(n, hop) ** 2).mean(axis=1)) + 1e-5)
    d = np.maximum(0, np.diff(e, prepend=e[0]))
    return (d - d.mean()) / (d.std() + 1e-9)


def align_clips(clips: "list[Clip]", max_shift: float = 4.0, rate: int = 100) -> None:
    """Put every clip with sound on one shared timeline (cross-correlation of envelopes).

    In a real DROP all phones start at the same server time (starts_at), so offsets are
    already ~0 and this only fixes network/camera start latency. With unsynced test clips
    it finds the best common moment.
    """
    withsound = [c for c in clips if c.has_audio]
    if len(withsound) < 2:
        return
    ref = max(withsound, key=lambda c: c.duration)
    r = audio_env(ref.path, rate)
    k = int(max_shift * rate)
    for c in withsound:
        if c is ref:
            continue
        e = audio_env(c.path, rate)
        if len(e) < 2 * rate or len(r) < 2 * rate:
            continue
        best, lag = -1e9, 0
        for L in range(-k, k + 1):           # drop_time(c) = clip_time + L/rate
            a = r[max(0, L): max(0, L) + len(e)]
            b = e[max(0, -L): max(0, -L) + len(a)]
            m = min(len(a), len(b))
            if m < rate:
                continue
            v = float(np.dot(a[:m], b[:m]) / m)
            if v > best:
                best, lag = v, L
        c.offset = lag / rate


# --------------------------------------------------------------------------- clip analysis
_CASCADE = HERE / "assets" / "haarcascade_frontalface_default.xml"
if not _CASCADE.exists():
    _CASCADE = Path(getattr(cv2, "data", None).haarcascades if hasattr(cv2, "data") else "") / "haarcascade_frontalface_default.xml"
_face = cv2.CascadeClassifier(str(_CASCADE))
if _face.empty():
    sys.exit(f"face model not found: {_CASCADE}")


@dataclass
class Clip:
    path: str
    duration: float
    kind: str = "back"          # "front" (selfie/singing) or "back" (crowd/stage POV)
    face_ratio: float = 0.0     # biggest face area / frame area
    sharpness: float = 0.0
    motion: float = 0.0
    brightness: float = 0.0
    score: float = 0.0          # 0..1, written to drop_clips.ai_score
    best_t: float = 0.0         # best moment inside the clip (seconds)
    has_audio: bool = False
    offset: float = 0.0         # drop timeline: drop_time = clip_time + offset
    times: list = field(default_factory=list, repr=False)
    frame_q: list = field(default_factory=list, repr=False)


def analyze_clip(path: str, samples: int = 12) -> Clip:
    dur = probe_duration(path)
    clip = Clip(path=path, duration=dur, has_audio=has_audio(path))
    cap = cv2.VideoCapture(path)
    if not cap.isOpened() or dur <= 0:
        return clip
    prev = None
    faces, sharp, mot, bright = [], [], [], []
    for i in range(samples):
        t = dur * (i + 0.5) / samples
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, frame = cap.read()
        if not ok:
            continue
        small = cv2.resize(frame, (270, int(270 * frame.shape[0] / frame.shape[1])))
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        found = _face.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(24, 24))
        area = max((w * h for (_, _, w, h) in found), default=0) / float(gray.size)
        s = cv2.Laplacian(gray, cv2.CV_64F).var()
        m = float(np.mean(cv2.absdiff(gray, prev))) if prev is not None and prev.shape == gray.shape else 0.0
        b = float(np.mean(gray))
        faces.append(area); sharp.append(s); mot.append(m); bright.append(b)
        clip.times.append(t)
        dark = min(1.0, b / 70.0)  # near-black frames (phone in a dark crowd) are useless
        clip.frame_q.append((s / 500.0 + m / 20.0 + area * 5) * dark * dark)
        prev = gray
    cap.release()
    if not clip.times:
        return clip
    clip.face_ratio = float(np.percentile(faces, 75))
    clip.kind = "front" if clip.face_ratio > 0.035 else "back"
    clip.sharpness = float(np.median(sharp))
    clip.motion = float(np.mean(mot[1:])) if len(mot) > 1 else 0.0
    clip.brightness = float(np.mean(bright))
    clip.best_t = float(clip.times[int(np.argmax(clip.frame_q))])
    return clip


def score_clips(clips: list[Clip]) -> None:
    """Relative score inside one DROP: sharp + lively + well lit + a clear face wins."""
    if not clips:
        return
    def norm(vals):
        v = np.array(vals, dtype=float)
        lo, hi = v.min(), v.max()
        return (v - lo) / (hi - lo) if hi > lo else np.full_like(v, 0.5)
    sh = norm([math.log1p(c.sharpness) for c in clips])
    mo = norm([c.motion for c in clips])
    br = np.array([min(1.0, c.brightness / 70.0) * (1.0 - max(0.0, c.brightness - 170) / 85) for c in clips]).clip(0, 1)
    fa = norm([c.face_ratio for c in clips])
    for c, a, b, d, e in zip(clips, sh, mo, br, fa):
        c.score = round(float((0.35 * a + 0.25 * b + 0.15 * e + 0.25 * d) * (0.4 + 0.6 * d)), 3)


# --------------------------------------------------------------------------- music analysis
@dataclass
class Music:
    bpm: float
    beat: float          # seconds per beat
    first_beat: float
    chorus_start: float  # where the edit starts in the track
    duration: float


def analyze_track(path: str, seconds: float) -> Music:
    sr, hop = 22050, 512
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
        capture_output=True,
    ).stdout
    y = np.frombuffer(pcm, dtype=np.float32)
    dur = len(y) / sr
    n = len(y) // hop
    frames = y[: n * hop].reshape(n, hop)
    rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-12)
    # onset strength: positive change of log energy, smoothed
    loge = np.log(rms + 1e-6)
    onset = np.maximum(0, np.diff(loge, prepend=loge[0]))
    onset = np.convolve(onset, np.ones(3) / 3, mode="same")
    fps = sr / hop
    # tempo: autocorrelation peak between 80 and 160 BPM
    ac = np.correlate(onset - onset.mean(), onset - onset.mean(), mode="full")[n - 1:]
    lo, hi = int(fps * 60 / 160), int(fps * 60 / 80)
    lag = lo + int(np.argmax(ac[lo:hi])) if hi < len(ac) else int(fps * 0.5)
    beat = lag / fps
    # phase: offset that collects the most onset energy on the grid
    phases = [onset[p::lag].sum() for p in range(lag)]
    first = int(np.argmax(phases)) / fps
    # chorus: loudest window of `seconds`, snapped to the beat grid
    win = int(seconds * fps)
    if n > win:
        csum = np.cumsum(np.concatenate([[0], rms]))
        energy = csum[win:] - csum[:-win]
        start = int(np.argmax(energy)) / fps
    else:
        start = 0.0
    k = round((start - first) / beat)
    start = max(0.0, first + k * beat)
    if start + seconds > dur:
        start = max(0.0, first + math.floor((dur - seconds - first) / beat) * beat)
    return Music(bpm=round(60 / beat, 1), beat=beat, first_beat=first, chorus_start=start, duration=dur)


# --------------------------------------------------------------------------- planning
@dataclass
class Shot:
    kind: str            # "full" | "dual" | "grid"
    dur: float
    clips: list          # list[(Clip, start_seconds)]
    zoom: bool = False
    label: str = ""      # optional per-shot text (e.g. ANGLE 03/12)
    sound: bool = False  # use the clips' own audio (fans singing) instead of the track


class Picker:
    """Hands out clips best-first, cycling, moving the in-point on each reuse."""

    def __init__(self, clips: list[Clip]):
        self.clips = sorted(clips, key=lambda c: c.score, reverse=True)
        self.i = 0
        self.uses: dict[str, int] = {}
        self.last = None

    def next(self, dur: float) -> tuple[Clip, float] | None:
        if not self.clips:
            return None
        for _ in range(len(self.clips)):
            c = self.clips[self.i % len(self.clips)]
            self.i += 1
            if c.path != self.last or len(self.clips) == 1:
                break
        u = self.uses.get(c.path, 0)
        self.uses[c.path] = u + 1
        self.last = c.path
        span = max(0.0, c.duration - dur)
        start = c.best_t - dur / 2 if u == 0 else (c.best_t + u * dur * 1.3)
        start = (start % span) if span > 0 else 0.0
        return c, max(0.0, min(start, span))


def beats_to_shots(total: float, beat: float, pattern: list[int]) -> list[float]:
    """Cut list in seconds from a repeating pattern of beat counts, exact total."""
    out, t, i = [], 0.0, 0
    while t < total - 1e-3:
        d = min(pattern[i % len(pattern)] * beat, total - t)
        if total - (t + d) < beat * 0.75:     # don't leave a tiny last shot
            d = total - t
        out.append(d); t += d; i += 1
    return out


def plan(template: str, clips: list[Clip], music: Music, seconds: float) -> list[Shot]:
    fronts = Picker([c for c in clips if c.kind == "front"] or clips)
    backs = Picker([c for c in clips if c.kind == "back"] or clips)
    allp = Picker(clips)
    b = music.beat
    shots: list[Shot] = []

    if template == "crowd_cut":
        # 4-beat cuts, then 2-beat cuts in the second half (energy build), alternating POVs
        durs = beats_to_shots(seconds / 2, b, [4]) + beats_to_shots(seconds - seconds / 2, b, [2])
        for i, d in enumerate(durs):
            p = (backs if i % 2 == 0 else fronts).next(d)
            shots.append(Shot("full", d, [p], zoom=(i % 2 == 1)))

    elif template == "dual_cam":
        # BeReal-style: back camera full screen + front camera bubble, new pair every 4 beats
        for i, d in enumerate(beats_to_shots(seconds, b, [4])):
            shots.append(Shot("dual", d, [backs.next(d), fronts.next(d)]))

    elif template == "singalong_grid":
        # grid of singers -> each singer full screen on the beat -> grid again
        intro = min(8 * b, seconds * 0.3)
        outro = min(6 * b, seconds * 0.25)
        mid = seconds - intro - outro
        shots.append(Shot("grid", intro, [fronts.next(intro) for _ in range(4)]))
        for i, d in enumerate(beats_to_shots(mid, b, [2])):
            shots.append(Shot("full", d, [fronts.next(d)], zoom=(i % 2 == 0)))
        shots.append(Shot("grid", outro, [allp.next(outro) for _ in range(4)]))

    elif template == "angles":
        # "1 chorus, N angles": fast cuts across every clip, numbered
        durs = beats_to_shots(seconds, b, [2])
        n = len(durs)
        for i, d in enumerate(durs):
            shots.append(Shot("full", d, [allp.next(d)], zoom=(i % 3 == 2), label=f"ANGLE {i + 1:02d}/{n:02d}"))
    elif template == "crowd_takeover":
        # the artist stops the music and the crowd finishes the song:
        # part 1 = stage/crowd POV on the track, part 2 = fans singing with their OWN audio,
        # one after another on the shared timeline (a relay), ending on a choir grid.
        p1 = beats_to_shots(min(12 * b, seconds * 0.4), b, [4])
        for i, d in enumerate(p1):
            shots.append(Shot("full", d, [backs.next(d)], zoom=(i % 2 == 1)))
        singers = sorted([c for c in clips if c.has_audio], key=lambda c: (c.kind != "front", -c.score))
        rest = seconds - sum(p1)
        if not singers:                       # no sound anywhere: fall back to a silent-ish relay
            for i, d in enumerate(beats_to_shots(rest, b, [4])):
                shots.append(Shot("full", d, [fronts.next(d)]))
            return shots
        choir = min(4 * b, rest * 0.35) if len(singers) >= 2 else 0.0
        relay = beats_to_shots(rest - choir, b, [4])
        # pick the drop-time T0 where the most singers are recording through part 2
        def covered(T0):
            return sum(1 for c in singers if T0 - c.offset >= 0 and T0 + rest - c.offset <= c.duration)
        span = [c.offset + c.best_t for c in singers]
        cands = np.linspace(min(span) - 5, max(span) + 5, 60)
        T0 = float(max(cands, key=lambda t: (covered(t), -abs(t - np.median(span)))))
        T = T0
        for i, d in enumerate(relay):
            c = singers[i % len(singers)]
            shots.append(Shot("full", d, [(c, max(0.0, T - c.offset))], sound=True))
            T += d
        if choir:
            g = (singers * 4)[:4]
            shots.append(Shot("grid", choir, [(c, max(0.0, T - c.offset)) for c in g], sound=True))
    else:
        raise ValueError(template)
    return shots


# --------------------------------------------------------------------------- rendering
BASE = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1"
ZOOM = f"scale={int(W * 1.12)}:{int(H * 1.12)}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1"
ENC = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS)]


def bubble_mask(path: str, w: int, h: int, r: int) -> None:
    img = np.zeros((h, w), np.uint8)
    cv2.rectangle(img, (r, 0), (w - r, h), 255, -1)
    cv2.rectangle(img, (0, r), (w, h - r), 255, -1)
    for cx, cy in [(r, r), (w - r, r), (r, h - r), (w - r, h - r)]:
        cv2.circle(img, (cx, cy), r, 255, -1, lineType=cv2.LINE_AA)
    cv2.imwrite(path, img)


def render_shot(shot: Shot, out: str, tmp: str) -> None:
    d = f"{shot.dur:.3f}"
    if shot.kind == "full":
        c, s = shot.clips[0]
        run(["ffmpeg", "-y", "-v", "error", "-stream_loop", "-1", "-ss", f"{s:.3f}", "-i", c.path,
             "-t", d, "-vf", ZOOM if shot.zoom else BASE, *ENC, out])
    elif shot.kind == "dual":
        (bc, bs), (fc, fs) = shot.clips
        bw, bh, x, y, border = 340, 604, 48, 1060, 8
        mask = os.path.join(tmp, "mask.png")
        frame = os.path.join(tmp, "frame.png")
        if not os.path.exists(mask):
            bubble_mask(mask, bw, bh, 36)
            bubble_mask(frame, bw + 2 * border, bh + 2 * border, 36 + border)
        fg = (f"[0:v]{BASE}[bg];"
              f"[1:v]scale={bw}:{bh}:force_original_aspect_ratio=increase,crop={bw}:{bh},fps={FPS},setsar=1,format=rgba[f];"
              f"[2:v]format=gray[m];[f][m]alphamerge[fa];"
              f"color=c={LIME}:s={bw + 2 * border}x{bh + 2 * border},format=rgba[wc];[3:v]format=gray[fm];[wc][fm]alphamerge[ring];"
              f"[bg][ring]overlay={x - border}:{y - border}[b1];[b1][fa]overlay={x}:{y}:format=auto,format=yuv420p")
        run(["ffmpeg", "-y", "-v", "error",
             "-stream_loop", "-1", "-ss", f"{bs:.3f}", "-i", bc.path,
             "-stream_loop", "-1", "-ss", f"{fs:.3f}", "-i", fc.path,
             "-loop", "1", "-i", mask, "-loop", "1", "-i", frame,
             "-t", d, "-filter_complex", fg, *ENC, out])
    elif shot.kind == "grid":
        ins, parts = [], []
        for i, (c, s) in enumerate(shot.clips):
            ins += ["-stream_loop", "-1", "-ss", f"{s:.3f}", "-i", c.path]
            parts.append(f"[{i}:v]scale={W // 2 - 6}:{H // 2 - 6}:force_original_aspect_ratio=increase,"
                         f"crop={W // 2 - 6}:{H // 2 - 6},fps={FPS},setsar=1,pad={W // 2}:{H // 2}:3:3:color={BLACK}[g{i}]")
        fg = ";".join(parts) + ";[g0][g1][g2][g3]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,format=yuv420p"
        run(["ffmpeg", "-y", "-v", "error", *ins, "-t", d, "-filter_complex", fg, *ENC, out])


def text_file(tmp: str, name: str, text: str) -> str:
    p = os.path.join(tmp, name)
    Path(p).write_text(text, encoding="utf-8")
    return p.replace("\\", "/").replace(":", r"\:")


def build_takeover_audio(shots: list[Shot], music: Music, track: str, tmp: str, seconds: float) -> str:
    """Track until the music stops, then the fans' own voices (relay + choir), with a faint
    low-passed bed of the track so the a cappella part never drops to dead silence."""
    p1 = sum(s.dur for s in shots if not s.sound)
    ins, parts, labels = ["-ss", f"{music.chorus_start:.3f}", "-t", f"{seconds:.3f}", "-i", track], [], []
    parts.append(f"[0:a]atrim=0:{p1:.3f},asetpts=PTS-STARTPTS,afade=t=out:st={max(0, p1 - 0.35):.3f}:d=0.35[a1]")
    n = 1
    for j, s in enumerate(x for x in shots if x.sound):
        srcs = []
        for c, st in s.clips:
            ins += ["-ss", f"{st:.3f}", "-t", f"{s.dur:.3f}", "-i", c.path]
            srcs.append(f"[{n}:a]")
            n += 1
        mix = f"{''.join(srcs)}amix=inputs={len(srcs)}:normalize=0," if len(srcs) > 1 else f"{srcs[0]}"
        if len(srcs) == 1:
            mix += "anull,"
        parts.append(f"{mix}aformat=sample_rates=44100:channel_layouts=stereo,apad=whole_dur={s.dur:.3f},"
                     f"atrim=0:{s.dur:.3f},afade=t=in:d=0.04,afade=t=out:st={max(0, s.dur - 0.06):.3f}:d=0.06[v{j}]")
        labels.append(f"[v{j}]")
    p2 = seconds - p1
    parts.append(f"{''.join(labels)}concat=n={len(labels)}:v=0:a=1,dynaudnorm=f=150:g=15[voc]")
    parts.append(f"[0:a]atrim={p1:.3f}:{seconds:.3f},asetpts=PTS-STARTPTS,lowpass=f=450,volume=0.07[bed]")
    parts.append(f"[voc][bed]amix=inputs=2:normalize=0:duration=first,atrim=0:{p2:.3f}[a2]")
    parts.append("[a1][a2]concat=n=2:v=0:a=1[out]")
    out = os.path.join(tmp, "takeover.wav")
    run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(parts), "-map", "[out]",
         "-ar", "44100", "-ac", "2", out])
    return out


def finish(shots: list[Shot], seg_files: list[str], audio: str, audio_ss: float, out: str, tmp: str,
           captions: list, artist: str, event: str, seconds: float, tier: str) -> None:
    lst = os.path.join(tmp, "list.txt")
    Path(lst).write_text("".join(f"file '{f}'\n" for f in seg_files))
    font = FONT.replace(":", r"\:")
    who = text_file(tmp, "who.txt", f"{artist}  ·  {event}")
    # free plan: kru watermark + AI label; pro plan: watermark removed, the AI label stays (Art. 9.2)
    ai = text_file(tmp, "ai.txt", "made with kru  ·  AI edit" if tier == "free" else "AI edit")
    vf = [
        # artist + event chip
        f"drawtext=fontfile='{font}':textfile='{who}':fontsize=36:fontcolor={BLACK}:box=1:boxcolor={LIME}:"
        f"boxborderw=16:x=(w-text_w)/2:y=170",
        # watermark / AI label
        f"drawtext=fontfile='{font}':textfile='{ai}':fontsize=32:fontcolor={WHITE}:box=1:boxcolor={BLACK}@0.65:"
        f"boxborderw=14:x=w-text_w-48:y=h-200",
    ]
    for i, (text, t0, t1) in enumerate(captions):
        cap = text_file(tmp, f"cap{i}.txt", text)
        vf.append(f"drawtext=fontfile='{font}':textfile='{cap}':fontsize=64:fontcolor={WHITE}:box=1:"
                  f"boxcolor={BLACK}@0.82:boxborderw=26:x=(w-text_w)/2:y=300:line_spacing=10:"
                  f"enable='between(t,{t0:.3f},{t1:.3f})'")
    t = 0.0
    for i, s in enumerate(shots):
        if s.label:
            lab = text_file(tmp, f"lab{i}.txt", s.label)
            vf.append(f"drawtext=fontfile='{font}':textfile='{lab}':fontsize=40:fontcolor={BLACK}:box=1:"
                      f"boxcolor={PINK}:boxborderw=14:x=48:y=h-200:enable='between(t,{t:.3f},{t + s.dur:.3f})'")
        t += s.dur
    vf.append(f"fade=t=in:st=0:d=0.25,fade=t=out:st={seconds - 0.4:.2f}:d=0.4")
    af = f"afade=t=in:st=0:d=0.3,afade=t=out:st={seconds - 0.8:.2f}:d=0.8"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
         "-ss", f"{audio_ss:.3f}", "-i", audio,
         "-map", "0:v", "-map", "1:a", "-t", f"{seconds:.3f}",
         "-vf", ",".join(vf), "-af", af,
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS),
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out])


CAPTIONS = {
    "crowd_cut": ["POV: the whole crowd\nfilmed the same chorus"],
    "dual_cam": ["me vs the stage\nwhen the drop hit"],
    "singalong_grid": ["everyone knew\nevery word"],
    "angles": ["1 chorus.\n{n} phones. 1 video."],
    "crowd_takeover": ["when {artist} stopped\nthe music...", "...the crowd\nfinished the song"],
}
TEMPLATES = list(CAPTIONS)


def render(template: str, clips: list[Clip], music: Music, track: str, out_dir: str,
           artist: str, event: str, seconds: float, tier: str) -> dict:
    shots = plan(template, clips, music, seconds)
    tmp = tempfile.mkdtemp(prefix=f"kru_{template}_")
    try:
        segs = []
        for i, s in enumerate(shots):
            f = os.path.join(tmp, f"s{i:03d}.mp4")
            render_shot(s, f, tmp)
            segs.append(f)
        texts = [c.format(n=len({c.path for c in clips}), artist=artist) for c in CAPTIONS[template]]
        if any(s.sound for s in shots):
            audio, ss = build_takeover_audio(shots, music, track, tmp, seconds), 0.0
            p1 = sum(s.dur for s in shots if not s.sound)
            captions = [(texts[0], 0, p1), (texts[1], p1, seconds)]
        else:
            audio, ss = track, music.chorus_start
            captions = [(texts[0], 0, seconds)]
        out = os.path.join(out_dir, f"{template}.mp4")
        finish(shots, segs, audio, ss, out, tmp, captions, artist, event, seconds, tier)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return {"template": template, "file": out, "caption": " ".join(t.replace("\n", " ") for t in texts),
            "shots": len(shots), "clips_used": len({c.path for s in shots for c, _ in s.clips}),
            "tier": tier}


def main() -> None:
    ap = argparse.ArgumentParser(description="kru auto-editor: fan clips + track -> vertical UGC edits")
    ap.add_argument("--clips", required=True)
    ap.add_argument("--track", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--artist", default="MIRA K")
    ap.add_argument("--event", default="Sunwave 2027")
    ap.add_argument("--seconds", type=float, default=15.0)
    ap.add_argument("--templates", default=",".join(TEMPLATES))
    ap.add_argument("--tier", choices=["free", "pro"], default="free")
    a = ap.parse_args()

    os.makedirs(a.out, exist_ok=True)
    files = sorted(str(p) for p in Path(a.clips).iterdir() if p.suffix.lower() in VIDEO_EXT)
    if not files:
        sys.exit("no clips found")
    clips = [analyze_clip(f) for f in files]
    clips = [c for c in clips if c.duration > 0.5]
    score_clips(clips)
    align_clips(clips)
    music = analyze_track(a.track, a.seconds)
    print(f"track: {music.bpm} BPM, edit starts at {music.chorus_start:.2f}s")
    for c in sorted(clips, key=lambda c: -c.score):
        print(f"  {c.score:.2f}  {c.kind:5s}  face={c.face_ratio:.3f}  sound={'y' if c.has_audio else 'n'}"
              f"  offset={c.offset:+.2f}s  {Path(c.path).name}")

    results = [render(t, clips, music, a.track, a.out, a.artist, a.event, a.seconds, a.tier)
               for t in a.templates.split(",")]
    manifest = {
        "music": asdict(music),
        "clips": [{k: v for k, v in asdict(c).items() if k not in ("times", "frame_q")} for c in clips],
        "edits": results,
    }
    Path(a.out, "manifest.json").write_text(json.dumps(manifest, indent=2))
    for r in results:
        print(f"-> {r['file']}  ({r['shots']} shots, {r['clips_used']} clips)")


if __name__ == "__main__":
    main()
