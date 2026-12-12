"""kru "cinematic" look on top of the beat-locked plan (montage.py).

Modelled on the team's reference edit (a fan travel edit) and on viral festival
short-form: the cut points stay on the beat grid; what changes is how each cut lands.
  * opening title: the event name, letter-spaced, plus a typewriter subtitle with one
    highlighted keyword (karaoke look), over the hook
  * "preview shards": tiny frames of the other clips flash in while the title is up
  * white flash on the strong cuts (downbeats), punch-in zoom that settles in ~0.3 s
  * micro-burst: one fast slot becomes 3 quick cuts from 3 phones (same moment)
  * slow motion (2x, frame-blended) on the long "hold" shot
  * light grade: a bit more contrast + saturation, soft vignette
All local ffmpeg filters; still only the track as audio; the "AI edit" label stays on.
"""
from __future__ import annotations

import os
import random
import tempfile
from dataclasses import replace

from PIL import ImageFont

import montage as m

W, H, FPS = m.W, m.H, m.FPS
LIME, WHITE = "0xB8FF00", "0xFFFFFF"


def _esc(path: str) -> str:
    return path.replace("\\", "/").replace(":", r"\:")


def stylize(plan: list, clips_by_key: dict, cells: dict, tau: list, u: float, seed: int = 7) -> list[dict]:
    """Turn plan shots into styled shots: flags + micro-bursts. Durations stay identical."""
    rnd = random.Random(seed)
    out = []
    hold_i = max(range(len(plan)), key=lambda i: plan[i].dur) if plan else -1
    for i, s in enumerate(plan):
        downbeat = abs((tau[s.slot] / u) - round(tau[s.slot] / u)) < 1e-3 if s.slot < len(tau) else False
        st = {"shot": s, "zoom": i > 0 and (downbeat or i % 2 == 0), "flash": i > 0 and downbeat,
              "slow": i == hold_i and s.dur >= 1.5 * u, "burst": None}
        # micro-burst on short slots in the second half (the "fast section"), if 2 other clips cover it
        if 0 < i < len(plan) - 1 and s.dur <= 0.55 * u + 0.05 and i >= len(plan) // 2:
            others = [k for (k, j), c in cells.items() if j == s.slot and k != s.key and not c.rejected]
            if len(others) >= 2:
                st["burst"] = [s.key] + rnd.sample(others, 2)
        out.append(st)
    return out


def _seg_filter(i: int, s, zoom: bool, flash: bool, slow: bool) -> str:
    base = (f"[{i}:v]split[bg{i}][fg{i}];[bg{i}]scale=270:480,boxblur=10,scale={W}:{H}[b{i}];"
            f"[fg{i}]scale={W}:-2[f{i}];[b{i}][f{i}]overlay=(W-w)/2:(H-h)/2" if s.landscape else
            f"[{i}:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}")
    chain = [base, "setsar=1"]
    if slow:   # source covers dur/2: stretch 2x and blend frames for a smooth slow-mo
        chain += ["setpts=2.0*PTS", f"framerate=fps={FPS}"]
    chain += [f"fps={FPS}"]
    if zoom:   # punch-in: 1.10x that settles to 1.0x in ~0.3 s
        chain += [f"zoompan=z='1+0.10*exp(-on/5)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}"]
    chain += ["eq=contrast=1.06:saturation=1.18", "vignette=angle=PI/5"]
    if flash:
        chain += ["fade=t=in:st=0:d=0.22:color=white"]
    chain += [f"format=yuv420p,trim=duration={s.dur:.4f},setpts=PTS-STARTPTS"]
    return ",".join(chain) + f"[v{i}]"


def _typewriter(tmp: str, text: str, keyword: str, t0: float, t1: float, y: int, size: int) -> list[str]:
    """Drawtext steps: the line types itself in between t0 and t1; `keyword` turns lime."""
    font = ImageFont.truetype(str(m.FONT), size)
    total_w = font.getlength(text)
    x0 = (W - total_w) / 2
    k = text.lower().find(keyword.lower()) if keyword else -1
    n = len(text)
    steps = []
    fnt = _esc(str(m.FONT))
    for c in range(1, n + 1):
        ts = t0 + (t1 - t0) * (c - 1) / n
        te = t0 + (t1 - t0) * c / n if c < n else 99
        en = f"between(t,{ts:.3f},{te:.3f})" if c < n else f"gte(t,{ts:.3f})"
        pre = text[:c]
        plain = pre if k < 0 or c <= k else text[:k]
        if plain:
            p = os.path.join(tmp, f"tw{y}_{c}a.txt")
            open(p, "w", encoding="utf-8").write(plain)
            steps.append(f"drawtext=fontfile='{fnt}':textfile='{_esc(p)}':fontsize={size}:fontcolor={WHITE}:"
                         f"shadowcolor=black@0.6:shadowx=2:shadowy=2:x={x0:.1f}:y={y}:enable='{en}'")
        if k >= 0 and c > k:
            hl = pre[k: k + len(keyword)]
            rest = pre[k + len(keyword):]
            p = os.path.join(tmp, f"tw{y}_{c}b.txt")
            open(p, "w", encoding="utf-8").write(hl)
            steps.append(f"drawtext=fontfile='{fnt}':textfile='{_esc(p)}':fontsize={size}:fontcolor={LIME}:"
                         f"shadowcolor=black@0.6:shadowx=2:shadowy=2:x={x0 + font.getlength(text[:k]):.1f}:y={y}:enable='{en}'")
            if rest:
                p = os.path.join(tmp, f"tw{y}_{c}c.txt")
                open(p, "w", encoding="utf-8").write(rest)
                steps.append(f"drawtext=fontfile='{fnt}':textfile='{_esc(p)}':fontsize={size}:fontcolor={WHITE}:"
                             f"shadowcolor=black@0.6:shadowx=2:shadowy=2:"
                             f"x={x0 + font.getlength(text[:k + len(keyword)]):.1f}:y={y}:enable='{en}'")
    return steps


def render_cinematic(styled: list[dict], clips_by_key: dict, track: str, m0: float, D: float, out: str,
                     label: str, title: str, subtitle: str, keyword: str, beat: float,
                     preset: str = "veryfast", crf: int = 21) -> None:
    with tempfile.TemporaryDirectory(prefix="kru_cine_") as tmp:
        png = os.path.join(tmp, "label.png")
        m.label_png(png, label)
        ins, fg, segs = [], [], []
        # expand bursts into sub-shots (same moment, 3 phones)
        for st in styled:
            s = st["shot"]
            if st["burst"]:
                d3 = round(s.dur / 3 * FPS) / FPS
                durs = [d3, d3, s.dur - 2 * d3]
                t = s.t0
                for k, d in zip(st["burst"], durs):
                    c = clips_by_key[k]
                    segs.append((replace(s, key=k, path=c.path, landscape=c.landscape, t0=t, dur=d),
                                 False, False, False))
                    t += d
            else:
                segs.append((s, st["zoom"], st["flash"], st["slow"]))
        for i, (s, zoom, flash, slow) in enumerate(segs):
            src_d = s.dur / 2 if slow else s.dur
            ins += ["-ss", f"{s.t0:.3f}", "-t", f"{src_d + 0.15:.3f}", "-i", s.path]
            fg.append(_seg_filter(i, s, zoom, flash, slow))
        K = len(segs)
        # preview shards: tiny frames of other clips flash in while the title is up
        rnd = random.Random(3)
        shard_inputs = []
        others = [c for c in clips_by_key.values() if c.path != segs[0][0].path][:4]
        for j, c in enumerate(others):
            ins += ["-ss", f"{min(2.0, max(0.0, c.duration - 3)):.3f}", "-t", "3", "-i", c.path]
            shard_inputs.append(K + j)
        ins += ["-ss", f"{m0:.3f}", "-t", f"{D:.3f}", "-i", track, "-loop", "1", "-t", f"{D:.3f}", "-i", png]
        a_idx, l_idx = K + len(shard_inputs), K + len(shard_inputs) + 1
        fg.append("".join(f"[v{i}]" for i in range(K)) + f"concat=n={K}:v=1:a=0[vc0]")
        last = "vc0"
        title_end = min(D * 0.45, 8 * beat)
        for j, idx in enumerate(shard_inputs):
            w = rnd.choice([150, 190, 230])
            h = int(w * 16 / 9) if rnd.random() < 0.5 else int(w * 0.75)
            x, y = rnd.randint(60, W - w - 60), rnd.choice([rnd.randint(120, 520), rnd.randint(1150, 1500)])
            t_on = 0.25 + j * (title_end - 0.5) / max(1, len(shard_inputs))
            fg.append(f"[{idx}:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,"
                      f"setpts=PTS-STARTPTS+{t_on:.3f}/TB[s{j}]")
            fg.append(f"[{last}][s{j}]overlay={x}:{y}:enable='between(t,{t_on:.3f},{t_on + 0.2:.3f})':eof_action=pass[vs{j}]")
            last = f"vs{j}"
        # title + typewriter subtitle over the hook
        texts = []
        if title:
            spaced = " ".join(title.upper())
            tp = os.path.join(tmp, "title.txt")
            open(tp, "w", encoding="utf-8").write(spaced)
            texts.append(f"drawtext=fontfile='{_esc(str(m.FONT))}':textfile='{_esc(tp)}':fontsize=88:fontcolor={WHITE}:"
                         f"shadowcolor=black@0.5:shadowx=3:shadowy=3:x=(w-text_w)/2:y=820:"
                         f"alpha='if(lt(t,0.25),t/0.25,if(lt(t,{title_end - 0.3:.3f}),1,max(0,({title_end:.3f}-t)/0.3)))':"
                         f"enable='lt(t,{title_end:.3f})'")
        if subtitle:
            for t in _typewriter(tmp, subtitle, keyword, 0.35, title_end * 0.75, 960, 40):
                # the last step stays on until the title fades out
                texts.append(t.replace("enable='gte(t,", f"enable='lt(t,{title_end:.3f})*gte(t,"))
        if texts:
            fg.append(f"[{last}]" + ",".join(texts) + "[vt]")
            last = "vt"
        fg.append(f"[{last}][{l_idx}:v]overlay={m.SAFE_X}:{m.SAFE_Y},format=yuv420p[vout]")
        fg.append(f"[{a_idx}:a]asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={D - 0.01:.3f}:d=0.01[aout]")
        m.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fg),
               "-map", "[vout]", "-map", "[aout]", "-t", f"{D:.3f}",
               "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-maxrate", "10M", "-bufsize", "16M",
               "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", str(FPS), "-bf", "2", "-g", "60",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", out])
