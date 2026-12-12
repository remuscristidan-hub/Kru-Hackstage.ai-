"""kru drop clip: beat-locked, looping montage (pure local: ffmpeg + numpy).

One vertical clip of a whole number of beat units (~13-15 s), 6-9 shots cut only on the
track's precomputed beats, best shot first, ending on a bar line so the loop reads as one
more cut. Quality filters reject dark / blown / shaky moments, a robust per-drop score
(median + MAD) picks among the rest, and a greedy pass never repeats a clip back to back
(nor across the loop seam). No faces, no cloud models, no fan audio: only the track plays.

Formula and sources: vault research note "Tăiem drop clip-ul pe beat, în buclă".
Every weight/threshold below marked [D] is a starting value to calibrate on the first
rehearsal drop; [S] comes from a cited source.
"""
from __future__ import annotations

import json
import math
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
FONT = HERE / "assets" / "BricolageGrotesque-Bold.ttf"

W, H, FPS = 1080, 1920, 30
AW, AH, AFPS = 180, 320, 5            # analysis frames: gray, 180x320, 5 fps
TARGET_SHOT = 2.0                     # [S] ~2.2-2.4 s per shot in pro live edits (MoViMash) -> unit near 2 s
MAX_LEN = 15.0                        # filming length
DARK_Y = 0.08                         # [D] reject: mean luma below this
CLIPPED_MAX = 0.25                    # [S] blown pixels: score hits 0 at 25 % (MoViMash)
SHAKE_Z = 2.5                         # [D] reject: robust z(motion) above this
WEIGHTS = dict(sharp=1.0, Y=0.7, motion=-1.0, clipped=-0.5, stage=0.3)   # [D]
NU, RHO = 0.8, 0.5                    # [D] penalty per previous use / for being in the last 3
DHASH_MIN = 10                        # [D] min Hamming distance between cut frames (anti jump cut)
SAFE_X, SAFE_Y = 90, 280              # [D] label position: under the Instagram Story top bar (~250-270 px)
                                      # and the TikTok top tabs; far from the bottom bars and TikTok's right column


def run(cmd: list[str]) -> None:
    r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]} failed: {r.stderr[-1500:]}")


def packet_duration(path: str) -> float | None:
    """Duration from the last video packet's timestamp, for files whose header has none."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "packet=pts_time,duration_time", "-of", "csv=p=0", path], capture_output=True, text=True)
    best = None
    for line in r.stdout.splitlines():
        parts = [p for p in line.split(",") if p and p != "N/A"]
        try:
            end = sum(float(p) for p in parts[:2])
        except ValueError:
            continue
        best = end if best is None else max(best, end)
    return best


def probe(path: str) -> dict | None:
    """Duration + size of a clip, or None if it doesn't decode."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height:stream_side_data=rotation:format=duration", "-of", "json", path],
                       capture_output=True, text=True)
    try:
        j = json.loads(r.stdout)
        s = j["streams"][0]
    except (ValueError, KeyError, IndexError, TypeError):
        return None
    try:
        dur = float(j["format"]["duration"])
    except (ValueError, KeyError, TypeError):
        dur = packet_duration(path)       # MediaRecorder webm (Chrome) often has no duration in the header
    if dur is None:
        return None
    w, h = int(s.get("width", 0)), int(s.get("height", 0))
    rot = 0
    for sd in s.get("side_data_list", []) or []:
        rot = int(sd.get("rotation", 0) or 0)
    if abs(rot) in (90, 270):
        w, h = h, w
    if dur < 2.0 or not w or not h:
        return None
    return {"duration": dur, "w": w, "h": h}


# --------------------------------------------------------------------------- signals
@dataclass
class ClipSig:
    key: str                  # clip id (drop_clips.id) or file name
    path: str
    duration: float
    landscape: bool
    Y: np.ndarray = field(default=None, repr=False)
    clipped: np.ndarray = field(default=None, repr=False)
    sharp: np.ndarray = field(default=None, repr=False)
    motion: np.ndarray = field(default=None, repr=False)
    stage: np.ndarray = field(default=None, repr=False)
    dhash: np.ndarray = field(default=None, repr=False)   # uint64 per frame


def _bins(n: int, k: int) -> np.ndarray:
    return np.linspace(0, n, k + 1).astype(int)[:-1]


def dhash64(f: np.ndarray) -> int:
    """64-bit difference hash: 9x8 block means, compare horizontally."""
    a = np.add.reduceat(np.add.reduceat(f.astype(np.float32), _bins(f.shape[0], 8), axis=0),
                        _bins(f.shape[1], 9), axis=1)
    bits = (a[:, 1:] > a[:, :-1]).flatten()
    return int(np.packbits(bits).view(">u8")[0])


def signals(key: str, path: str, info: dict) -> ClipSig:
    """One decode per clip: gray 180x320 @ 5 fps through a pipe."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-t", f"{MAX_LEN + 1:.0f}", "-i", path, "-an",
                          "-vf", f"fps={AFPS},scale={AW}:{AH}:force_original_aspect_ratio=increase,crop={AW}:{AH}",
                          "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"], capture_output=True).stdout
    n = len(raw) // (AW * AH)
    fr = np.frombuffer(raw[: n * AW * AH], np.uint8).reshape(n, AH, AW)
    c = ClipSig(key, path, info["duration"], info["w"] > info["h"])
    if n == 0:
        z = np.zeros(0)
        c.Y = c.clipped = c.sharp = c.motion = c.stage = z
        c.dhash = np.zeros(0, np.uint64)
        return c
    f32 = fr.astype(np.float32)
    c.Y = f32.mean(axis=(1, 2)) / 255
    c.clipped = (fr >= 250).mean(axis=(1, 2))
    lap = (-4 * f32[:, 1:-1, 1:-1] + f32[:, :-2, 1:-1] + f32[:, 2:, 1:-1] + f32[:, 1:-1, :-2] + f32[:, 1:-1, 2:])
    c.sharp = lap.var(axis=(1, 2))
    mot = np.abs(np.diff(f32, axis=0)).mean(axis=(1, 2)) / 255
    c.motion = np.concatenate([[mot[0] if len(mot) else 0.0], mot])
    c.stage = (fr[:, : AH * 2 // 3] > 200).mean(axis=(1, 2))
    c.dhash = np.array([dhash64(x) for x in fr], np.uint64)
    return c


def hamming(a: int, b: int) -> int:
    return bin(int(a) ^ int(b)).count("1")


# --------------------------------------------------------------------------- beat grid + slots
def load_beats(path: str) -> dict:
    b = json.loads(Path(path).read_text())
    b["beats"] = [float(x) for x in b["beats"]]
    b["downbeats"] = [float(x) for x in b["downbeats"]]
    return b


def plan_slots(beats: dict, clip_durs: list[float]) -> tuple[float, float, list[float], float]:
    """-> (unit u, length D, boundaries tau in output seconds, m0 = track time of output 0)."""
    bpm = float(beats["bpm"])
    bar = 240.0 / bpm
    u = min((bar / 2, bar, 2 * bar), key=lambda x: abs(x - TARGET_SHOT))
    C = float(np.percentile(clip_durs, 75)) if clip_durs else MAX_LEN
    k = max(1, int(math.floor(min(MAX_LEN, C) / u + 1e-6)))
    D = k * u
    m0 = beats["downbeats"][int(beats.get("start_downbeat", 0))]
    if k >= 5:
        tpl = [.5, .5] + [1] * (k - 5) + [.5, .5] + [2] + [1]
    else:
        tpl = [.5, .5] + [1] * (k - 1)
    raw = np.concatenate([[0], np.cumsum(tpl)]) * u
    bt = np.array(beats["beats"]) - m0
    tau = []
    for x in raw:
        nb = bt[np.argmin(np.abs(bt - x))] if len(bt) else x
        if x == 0 or x >= D - 1e-6:      # keep the ends exact: start on m0, end on the bar line
            nb = x
        tau.append(round(30 * nb) / 30)
    D = round(30 * D) / 30                # whole frames: the render and the grid agree exactly
    tau = sorted(set(t for t in tau if 0 <= t < D - 1e-6)) + [D]
    return u, D, tau, m0


# --------------------------------------------------------------------------- scoring + selection
@dataclass
class Cell:
    c: ClipSig
    j: int
    t0: float
    t1: float
    Y: float
    clipped: float
    sharp: float
    motion: float
    stage: float
    hash_start: int
    hash_end: int
    rejected: bool = False
    Q: float = 0.0


def robust_z(v: np.ndarray) -> np.ndarray:
    med = np.median(v)
    mad = np.median(np.abs(v - med))
    return (v - med) / (1.4826 * mad + 1e-6)


def score_cells(clips: list[ClipSig], tau: list[float], offsets: dict | None = None) -> dict:
    """cells[(key, j)] for every clip that covers slot j (same absolute moment in every clip)."""
    offsets = offsets or {}
    cells = {}
    for c in clips:
        o = offsets.get(c.key, 0.0)          # server clock: all phones start at starts_at -> 0
        for j in range(len(tau) - 1):
            t0, t1 = tau[j] - o, tau[j + 1] - o
            if t0 < -0.02 or t1 > c.duration + 0.02 or len(c.Y) == 0:
                continue
            i0 = max(0, int(math.floor(t0 * AFPS)))
            i1 = min(len(c.Y), max(i0 + 1, int(math.ceil(t1 * AFPS))))
            sl = slice(i0, i1)
            cells[(c.key, j)] = Cell(c, j, max(0.0, t0), t1,
                                     float(c.Y[sl].mean()), float(c.clipped[sl].mean()),
                                     float(c.sharp[sl].mean()), float(c.motion[sl].mean()),
                                     float(c.stage[sl].mean()), int(c.dhash[i0]), int(c.dhash[i1 - 1]))
    if not cells:
        return cells
    vals = list(cells.values())
    z = {k: robust_z(np.array([getattr(x, k) for x in vals])) for k in ("sharp", "Y", "motion", "clipped", "stage")}
    for i, x in enumerate(vals):
        x.rejected = x.Y < DARK_Y or x.clipped > CLIPPED_MAX or z["motion"][i] > SHAKE_Z
        x.Q = sum(WEIGHTS[k] * z[k][i] for k in WEIGHTS)
        x.zstage = z["stage"][i]
    return cells


@dataclass
class Shot:
    key: str
    path: str
    t0: float          # source start (clip time)
    dur: float
    landscape: bool
    slot: int


def select(clips: list[ClipSig], tau: list[float], cells: dict, offsets: dict | None = None) -> list[Shot]:
    n = len(tau) - 1
    keys = [c.key for c in clips]
    usable = [k for k in keys
              if sum(1 for j in range(n) if (k, j) in cells and not cells[(k, j)].rejected) >= 0.5 * n]
    if not usable:
        usable = [k for k in keys if any((k, j) in cells for j in range(n))]
    if not usable:
        raise RuntimeError("no usable clip")
    if len(usable) == 1:                      # one clip: one shot for the whole length
        k = usable[0]
        c = next(x for x in clips if x.key == k)
        return [Shot(k, c.path, 0.0, tau[-1], c.landscape, 0)]
    quality_first = len(usable) < 3           # [S/D] MoViMash: quality beats diversity when few are good
    nu = 0.0 if quality_first else NU
    if quality_first and n >= 2:              # merge slot pairs -> 2u shots
        tau = tau[::2] + ([tau[-1]] if (len(tau) - 1) % 2 else [])
        tau = sorted(set(tau))
        n = len(tau) - 1
        cells = score_cells(clips, tau, offsets)   # same shared timeline as the first pass

    ys = np.array([x.Y for x in cells.values()])
    sig_y = float(ys.std()) or 1.0
    plan: list[Shot] = []
    uses: dict[str, int] = {}
    prev = None
    hook_key, hook_y = None, 0.0
    for j in range(n):
        last = j == n - 1
        for relax in (False, True):
            cand = []
            for k in usable:
                x = cells.get((k, j))
                if x is None or (x.rejected and not relax) or k == prev:
                    continue
                if prev is not None and (prev, j - 1) in cells and \
                        hamming(x.hash_start, cells[(prev, j - 1)].hash_end) < DHASH_MIN:
                    continue
                if last and k == hook_key and len(usable) > 2:
                    continue
                Jv = x.Q - nu * uses.get(k, 0) - RHO * (k in [s.key for s in plan[-3:]])
                if j == 0:
                    Jv += 0.5 * x.zstage
                if last and hook_key is not None:
                    Jv -= 0.5 * abs(x.Y - hook_y) / sig_y
                cand.append((Jv, k, x))
            if cand:
                break
        if not cand:                          # nobody fits: hold the previous shot longer
            if plan:
                plan[-1].dur += tau[j + 1] - tau[j]
                continue
            raise RuntimeError("no clip for the first slot")
        _, k, x = max(cand, key=lambda t: t[0])
        plan.append(Shot(k, x.c.path, x.t0, tau[j + 1] - tau[j], x.c.landscape, j))
        uses[k] = uses.get(k, 0) + 1
        prev = k
        if j == 0:
            hook_key, hook_y = k, x.Y
    return plan


# --------------------------------------------------------------------------- render
def label_png(path: str, text: str) -> None:
    """Mock of the "AI edit" chip until Design+Pitch ships ai-edit.png: black chip, white text."""
    from PIL import Image, ImageDraw, ImageFont
    font = ImageFont.truetype(str(FONT), 34)
    pad_x, pad_y = 22, 12
    box = font.getbbox(text)
    w, h = box[2] - box[0] + 2 * pad_x, box[3] - box[1] + 2 * pad_y
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=h // 2, fill=(11, 11, 11, 200))
    d.text((pad_x - box[0], pad_y - box[1]), text, font=font, fill=(255, 255, 255, 255))
    img.save(path)


def render(plan: list[Shot], track: str, m0: float, D: float, out: str, label: str,
           preset: str = "veryfast", crf: int = 21, post: str = "") -> None:
    """post: extra video filters after the cuts (e.g. deflicker when the flash check fails)."""
    with tempfile.TemporaryDirectory(prefix="kru_drop_") as tmp:
        png = os.path.join(tmp, "label.png")
        label_png(png, label)
        ins, fg = [], []
        for i, s in enumerate(plan):
            ins += ["-ss", f"{s.t0:.3f}", "-t", f"{s.dur + 0.1:.3f}", "-i", s.path]
            # iPhone (Safari) records full-range yuvj420p: every shot goes to limited (tv) range,
            # so mixed phones match and the file is plain yuv420p for TikTok / Instagram
            tail = (f"fps={FPS},setsar=1,scale=out_range=tv,format=yuv420p,"
                    f"trim=duration={s.dur:.4f},setpts=PTS-STARTPTS[v{i}]")
            if s.landscape:   # blurred fill behind a centred landscape frame
                fg.append(f"[{i}:v]split[bg{i}][fg{i}];[bg{i}]scale=270:480,boxblur=10,scale={W}:{H}[b{i}];"
                          f"[fg{i}]scale={W}:-2[f{i}];[b{i}][f{i}]overlay=(W-w)/2:(H-h)/2,{tail}")
            else:
                fg.append(f"[{i}:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},{tail}")
        K = len(plan)
        ins += ["-ss", f"{m0:.3f}", "-t", f"{D:.3f}", "-i", track, "-loop", "1", "-t", f"{D:.3f}", "-i", png]
        fg.append("".join(f"[v{i}]" for i in range(K)) + f"concat=n={K}:v=1:a=0" + (f",{post}" if post else "") + "[vc]")
        fg.append(f"[vc][{K + 1}:v]overlay={SAFE_X}:{SAFE_Y},format=yuv420p[vout]")
        fg.append(f"[{K}:a]asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={D - 0.01:.3f}:d=0.01[aout]")
        run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fg),
             "-map", "[vout]", "-map", "[aout]", "-t", f"{D:.3f}",
             "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-maxrate", "10M", "-bufsize", "16M",
             "-profile:v", "high", "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", str(FPS), "-bf", "2", "-g", "60",
             "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
             "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", out])


def verify(out: str, D: float) -> dict:
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                                   "stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,color_range,"
                                   "sample_aspect_ratio,sample_rate,channels:stream_side_data=rotation:format=duration,size",
                                   "-of", "json", out], capture_output=True, text=True).stdout)
    v = next(s for s in j["streams"] if s["codec_name"] == "h264")
    a = next(s for s in j["streams"] if s["codec_name"] == "aac")
    dur = float(j["format"]["duration"])
    with open(out, "rb") as fh:
        head = fh.read(4096)
    # TikTok, Instagram Story and Reels take the same file: 1080x1920 (9:16, square pixels, no rotation flag),
    # MP4 with moov first, H.264 yuv420p limited range, 30 fps, AAC 48 kHz stereo, 3-60 s (<= 15 s: one
    # Story card even on the old limit), and under the 50 MB of the drop-edits bucket
    rot = any(int(sd.get("rotation", 0) or 0) for sd in v.get("side_data_list", []) or [])
    ok = (v["width"], v["height"]) == (W, H) and v.get("sample_aspect_ratio", "1:1") in ("1:1", "N/A") \
        and not rot and v["r_frame_rate"] == "30/1" and v["pix_fmt"] == "yuv420p" \
        and v.get("color_range", "tv") in ("tv", "unknown") \
        and a["sample_rate"] == "48000" and a["channels"] == 2 and abs(dur - D) <= 1 / FPS + 0.03 \
        and 3.0 <= dur <= 60.0 and head.find(b"moov") != -1 and int(j["format"]["size"]) < 50 * 1024 * 1024
    return {"ok": ok, "duration": round(dur, 3), "size_mb": round(int(j["format"]["size"]) / 2 ** 20, 2),
            "profile": v.get("profile"), "fps": v["r_frame_rate"],
            "formats": ["tiktok", "instagram_story", "instagram_reels"] if ok else []}


# --------------------------------------------------------------------------- one call
def make_drop_clip(clips: list[tuple[str, str]], track: str, beats_path: str, out: str,
                   label: str = "made with kru · AI edit", offsets: dict | None = None,
                   preset: str = "veryfast", crf: int = 21, log=print, style: str = "plain",
                   title: str = "", subtitle: str = "", keyword: str = "", post: str = "") -> dict:
    """clips: [(key, path)]. offsets: {key: o} from clipsync (clip's first frame at shared time o;
    missing = 0, the server clock). Returns plan + checks; raises if nothing usable."""
    import time
    t = time.time()
    infos = [(k, p, probe(p)) for k, p in clips]
    bad = [k for k, _, i in infos if i is None]
    good = [(k, p, i) for k, p, i in infos if i is not None]
    if not good:
        raise RuntimeError("no clip decodes")
    with ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 2)) as ex:
        sigs = list(ex.map(lambda a: signals(*a), good))
    t_sig = time.time() - t
    beats = load_beats(beats_path)
    u, D, tau, m0 = plan_slots(beats, [s.duration for s in sigs])
    cells = score_cells(sigs, tau, offsets)
    plan = select(sigs, tau, cells, offsets)
    t_plan = time.time() - t - t_sig
    if style == "cinematic":
        import styles
        by_key = {c.key: c for c in sigs}
        styled = styles.stylize(plan, by_key, cells, tau, u)
        styles.render_cinematic(styled, by_key, track, m0, D, out, label, title, subtitle, keyword,
                                60.0 / float(beats["bpm"]), preset, crf)
        plan_keys = {k for st in styled for k in (st["burst"] or [st["shot"].key])}
    else:
        render(plan, track, m0, D, out, label, preset, crf, post)
        plan_keys = {s.key for s in plan}
    t_render = time.time() - t - t_sig - t_plan
    chk = verify(out, D)
    rejected = sorted({k for (k, _), c in cells.items() if c.rejected})
    res = {"length": round(D, 3), "unit": round(u, 3), "m0": round(m0, 3), "bpm": beats["bpm"],
           "cuts": [round(x, 3) for x in tau], "shots": [(s.key, round(s.t0, 2), round(s.dur, 3)) for s in plan],
           "used": sorted(plan_keys), "style": style, "offsets": {k: (offsets or {}).get(k, 0.0) for k in plan_keys}, "skipped_bad_file": bad,
           "rejected_somewhere": rejected, "check": chk,
           "seconds": {"signals": round(t_sig, 2), "plan": round(t_plan, 2), "render": round(t_render, 2)}}
    log(json.dumps(res, indent=1))
    return res
