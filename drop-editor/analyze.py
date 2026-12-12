#!/usr/bin/env python3
"""Measure a reference edit with ffmpeg only (no numpy): cuts, flashes, saturation shifts,
audio onsets, tempo, beat grid, cut-to-beat alignment, loudness drops and silences.

    python3 drop-editor/analyze.py <video> <out.json>

Runs locally; nothing leaves the machine. Needs a video with a stereo audio track.
"""
import json
import re
import subprocess
import sys

SR = 22050
HOP = 441  # 20 ms


def ff_meta(args):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args, "-f", "null", "-"],
                         capture_output=True, text=True).stdout
    frames, cur = [], None
    for line in out.splitlines():
        m = re.match(r"frame:(\d+)\s+pts:\S+\s+pts_time:(\S+)", line)
        if m:
            cur = {"t": float(m.group(2))}
            frames.append(cur)
        elif cur is not None and "=" in line:
            k, v = line.split("=", 1)
            try:
                cur[k.strip()] = float(v)
            except ValueError:
                pass
    return frames


def video(path):
    fr = ff_meta(["-i", path, "-an", "-vf",
                  "scdet=threshold=0,signalstats,metadata=mode=print:file=-"])
    return [{"t": f["t"], "sc": f.get("lavfi.scd.score", 0.0), "y": f.get("lavfi.signalstats.YAVG", 0.0),
             "sat": f.get("lavfi.signalstats.SATAVG", 0.0)} for f in fr]


def audio_band(path, filt):
    chain = f"aresample={SR},pan=mono|c0=0.5*c0+0.5*c1,{filt + ',' if filt else ''}asetnsamples=n={HOP}:p=0," \
            "astats=metadata=1:reset=1,ametadata=mode=print:key=lavfi.astats.Overall.RMS_level:file=-"
    fr = ff_meta(["-i", path, "-vn", "-af", chain])
    return [(f["t"], f.get("lavfi.astats.Overall.RMS_level", -120.0)) for f in fr]


def spectral(path):
    chain = f"aresample={SR},pan=mono|c0=0.5*c0+0.5*c1,asetnsamples=n=1024:p=0," \
            "aspectralstats=win_size=1024:measure=centroid+flatness,ametadata=mode=print:file=-"
    fr = ff_meta(["-i", path, "-vn", "-af", chain])
    return [(f["t"], f.get("lavfi.aspectralstats.1.centroid", 0.0), f.get("lavfi.aspectralstats.1.flatness", 0.0))
            for f in fr]


def loudness(path):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn", "-af", "ebur128=peak=true",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    pts = [(float(m.group(1)), float(m.group(2))) for m in
           re.finditer(r"t:\s*([\d.]+)\s+TARGET:\S+\s+LUFS\s+M:\s*(-?[\d.]+)", err)]
    summ = err[err.rfind("Summary:"):]
    integ = re.search(r"I:\s+(-?[\d.]+) LUFS", summ)
    lra = re.search(r"LRA:\s+(-?[\d.]+) LU", summ)
    peak = re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ)
    return pts, (float(integ.group(1)) if integ else None), (float(lra.group(1)) if lra else None), \
        (float(peak.group(1)) if peak else None)


def lin(db):
    return 10 ** (db / 20) if db > -119 else 0.0


def onset_env(band):
    e = [lin(db) for _, db in band]
    return [max(0.0, e[i] - e[i - 1]) for i in range(1, len(e))] + [0.0]


# shortcut: plain autocorrelation chose the wrong tempo on 4 of the 8 reference clips (half or double
# time, or a syncopated bass figure); check the top tempo_candidates against the hi-hats before trusting bpm.
def tempo(env, rate=1 / (HOP / SR)):
    n = len(env)
    mean = sum(env) / n
    x = [v - mean for v in env]
    best = []
    for bpm10 in range(700, 1801, 2):  # 70.0 .. 180.0 BPM in 0.2 steps
        bpm = bpm10 / 10
        lag = 60 / bpm * rate
        l0 = int(lag)
        frac = lag - l0
        s = 0.0
        for i in range(n - l0 - 1):
            s += x[i] * ((1 - frac) * x[i + l0] + frac * x[i + l0 + 1])
        best.append((s / max(1, n - l0), bpm))
    best.sort(reverse=True)
    return best[:5]


def beat_phase(env, bpm, rate=1 / (HOP / SR)):
    period = 60 / bpm * rate
    best = (-1, 0)
    for k in range(int(period * 10)):
        off = k / 10
        s, i = 0.0, off
        while i < len(env) - 1:
            j = int(round(i))
            s += max(env[max(0, j - 1):j + 2])
            i += period
        best = max(best, (s, off))
    off = best[1]
    beats, i = [], off
    while i < len(env):
        beats.append(round(i / rate, 3))
        i += period
    return beats


def main():
    path, out = sys.argv[1], sys.argv[2]
    v = video(path)
    dur = v[-1]["t"] if v else 0
    # cuts: scene score spikes (threshold relative to the clip's own distribution)
    # shortcut: misses soft cuts on dark camcorder footage (found 1 of 15 on one reference); count frames there.
    scores = sorted(f["sc"] for f in v)
    med = scores[len(scores) // 2] if scores else 0
    cut_thr = max(12.0, med * 6)
    cuts = []
    for f in v:
        if f["sc"] >= cut_thr and (not cuts or f["t"] - cuts[-1]["t"] > 0.08):
            cuts.append({"t": round(f["t"], 3), "score": round(f["sc"], 1)})
    # flashes: luma jumps up >= 40 vs. 2 frames before, to a bright frame
    flashes, darks = [], []
    for i in range(2, len(v)):
        if v[i]["y"] - v[i - 2]["y"] >= 40 and v[i]["y"] >= 150:
            if not flashes or v[i]["t"] - flashes[-1] > 0.3:
                flashes.append(round(v[i]["t"], 3))
        if v[i]["y"] <= 20:
            if darks and v[i]["t"] - darks[-1][1] <= 0.1:
                darks[-1][1] = round(v[i]["t"], 3)
            else:
                darks.append([round(v[i]["t"], 3), round(v[i]["t"], 3)])
    gray_spans = []
    for f in v:
        if f["sat"] < 4:
            t = round(f["t"], 2)
            if gray_spans and t - gray_spans[-1][1] < 0.15:
                gray_spans[-1][1] = t
            else:
                gray_spans.append([t, t])

    full = audio_band(path, "")
    low = audio_band(path, "lowpass=f=150")
    env = [a + b for a, b in zip(onset_env(low), onset_env(full))]
    tempos = tempo(env)
    bpm = tempos[0][1]
    beats = beat_phase(env, bpm)
    period = 60 / bpm

    def dist(t):
        k = round((t - beats[0]) / period)
        return t - (beats[0] + k * period)

    align = []
    for c in cuts:
        d = dist(c["t"])
        align.append({"t": c["t"], "off_ms": round(d * 1000), "on_beat": abs(d) < 0.07,
                      "on_half": abs(abs(d) - period / 2) < 0.07})
    # onset peaks: local maxima of the onset envelope above 30% of its 95th percentile
    rate = SR / HOP
    srt = sorted(env)
    p95 = srt[int(len(srt) * 0.95)] if srt else 0
    peaks = [(i / rate, env[i] / p95 if p95 else 0) for i in range(1, len(env) - 1)
             if env[i] >= env[i - 1] and env[i] > env[i + 1] and env[i] > 0.3 * p95]
    onset_align = []
    for c in cuts:
        near = [(abs(c["t"] - t), c["t"] - t, st) for t, st in peaks if abs(c["t"] - t) <= 0.15]
        onset_align.append(round(min(near)[1] * 1000) if near else None)
    # editor grid: the period and phase that put the most cuts within 45 ms of a grid line
    grid = (0, 0, 0)
    ct = [c["t"] for c in cuts]
    if len(ct) >= 4:
        for pk in range(200, 1300, 2):
            P = pk / 1000
            for ph in range(0, int(P * 100)):
                o = ph / 100
                hit = sum(1 for t in ct if abs(((t - o + P / 2) % P) - P / 2) < 0.045)
                if hit > grid[0] or (hit == grid[0] and P > grid[1]):
                    grid = (hit, P, o)
    shots = [round(b - a, 3) for a, b in zip([0.0] + [c["t"] for c in cuts], [c["t"] for c in cuts] + [dur])]
    shots_beats = [round(s / period, 2) for s in shots]

    lpts, integ, lra, peak = loudness(path)
    drops, sil = [], []
    for i in range(5, len(lpts)):
        if lpts[i][1] - lpts[i - 5][1] >= 6 and lpts[i][1] > -30:
            if not drops or lpts[i][0] - drops[-1] > 1:
                drops.append(round(lpts[i][0], 2))
        if lpts[i][1] < -40:
            if sil and lpts[i][0] - sil[-1][1] <= 0.15:
                sil[-1][1] = lpts[i][0]
            else:
                sil.append([lpts[i][0], lpts[i][0]])

    spec = spectral(path)
    risers, i = [], 0
    cen = [(t, c) for t, c, _ in spec]
    while i < len(cen) - 1:
        j = i
        while j + 1 < len(cen) and cen[j + 1][1] >= cen[j][1] * 0.97:
            j += 1
        if cen[j][0] - cen[i][0] >= 1.0 and cen[j][1] > cen[i][1] * 1.8:
            risers.append([round(cen[i][0], 2), round(cen[j][0], 2), round(cen[i][1]), round(cen[j][1])])
        i = j + 1
    flat = [f for _, _, f in spec]
    fmed = sorted(flat)[len(flat) // 2] if flat else 0
    noise_bursts = []
    for t, _, f in spec:
        if f > max(0.25, fmed * 3):
            t = round(t, 2)
            if noise_bursts and t - noise_bursts[-1][1] <= 0.15:
                noise_bursts[-1][1] = t
            else:
                noise_bursts.append([t, t])

    res = {
        "file": path.rsplit("/", 1)[-1], "duration": round(dur, 2),
        "cut_threshold": round(cut_thr, 1), "cuts": cuts, "n_cuts": len(cuts),
        "cuts_per_sec": round(len(cuts) / dur, 2) if dur else 0,
        "shot_lengths_s": shots, "shot_lengths_beats": shots_beats,
        "flashes": flashes, "dark_frames": darks, "gray_spans": gray_spans,
        "tempo_candidates": [[round(s, 6), b] for s, b in tempos], "bpm": bpm,
        "beat_period_s": round(period, 3), "first_beat": beats[0] if beats else None,
        "cut_alignment": align, "cut_to_onset_ms": onset_align,
        "share_cuts_on_onset": round(sum(1 for x in onset_align if x is not None and abs(x) <= 60) / len(onset_align), 2) if onset_align else None,
        "editor_grid": {"hits": grid[0], "period_s": grid[1], "phase_s": grid[2],
                        "as_bpm": round(60 / grid[1], 1) if grid[1] else None},
        "onset_peaks": [[round(t, 3), round(st, 2)] for t, st in peaks],
        "share_on_beat": round(sum(a["on_beat"] for a in align) / len(align), 2) if align else None,
        "share_on_half": round(sum(a["on_half"] and not a["on_beat"] for a in align) / len(align), 2) if align else None,
        "loudness": {"integrated_lufs": integ, "lra": lra, "true_peak": peak,
                     "momentary_10hz": [[round(t, 1), m] for t, m in lpts[::2]]},
        "loudness_jumps": drops, "silences": [s for s in sil if s[1] - s[0] >= 0.1],
        "risers": risers, "noise_bursts": noise_bursts,
        "luma_per_frame": [[round(f["t"], 2), round(f["y"])] for f in v],
    }
    with open(out, "w") as fh:
        json.dump(res, fh, indent=1)
    print(json.dumps({k: res[k] for k in ("file", "duration", "n_cuts", "cuts_per_sec", "bpm", "tempo_candidates",
                                          "share_on_beat", "share_on_half", "flashes", "gray_spans", "loudness_jumps",
                                          "silences", "risers")}, ensure_ascii=False))
    print("loudness", integ, lra, peak)
    print("cuts", [c["t"] for c in cuts])
    print("shots_beats", shots_beats)
    print("align_ms", [a["off_ms"] for a in align])
    print("cut_to_onset_ms", onset_align, "share", res["share_cuts_on_onset"])
    print("editor_grid", res["editor_grid"], "of", len(cuts), "cuts")


if __name__ == "__main__":
    assert tempo([1.0 if i % 25 == 0 else 0.0 for i in range(500)])[0][1] == 120.0  # self-check: 0.5 s pulses
    main()
