"""Flash-rate check for a rendered kru montage (photosensitivity, WCAG 2.3.1: at most 3 flashes per second).

Usage: python3 flashcheck.py out.mp4 [start end]
Prints the worst 1 s window and exits 1 when it has more than 3 flashes.
"""
import re
import subprocess
import sys

# shortcut: average-luma proxy, not a full WCAG 2.3.1 / Harding analysis (no relative luminance, no area test);
# run a real checker (PEAT, Harding) before anything is broadcast.
AMP = 20.0       # Y levels (0-255) one change must swing to count
MAX_SWINGS = 6   # per 1 s window: a flash is a pair of opposing changes, so 6 changes = 3 flashes


def yavg(path, ss=None, to=None):
    cmd = ["ffmpeg", "-hide_banner"] + (["-ss", str(ss)] if ss else []) + ["-i", path]
    if to:
        cmd += ["-t", str(float(to) - float(ss or 0))]
    cmd += ["-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"]
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    t = [float(x) for x in re.findall(r"pts_time:([\d.]+)", out)]
    y = [float(x) for x in re.findall(r"YAVG=([\d.]+)", out)]
    if not y:
        sys.exit(f"no frames read from {path}")
    return list(zip(t, y))


def swings(ty, amp=AMP):
    """Times of luma changes of >= amp since the last extreme (zigzag); a flash is two of them."""
    out, d = [], 0
    hi = lo = ext = ty[0][1]
    for t, y in ty[1:]:
        if d == 0:
            hi, lo = max(hi, y), min(lo, y)
            if hi - y >= amp:
                d, ext = -1, y
                out.append(t)
            elif y - lo >= amp:
                d, ext = 1, y
                out.append(t)
        elif d == 1:
            if y > ext:
                ext = y
            elif ext - y >= amp:
                d, ext = -1, y
                out.append(t)
        else:
            if y < ext:
                ext = y
            elif y - ext >= amp:
                d, ext = 1, y
                out.append(t)
    return out


def worst(ty, win=1.0):
    s = swings(ty)
    best = (0, None)
    for i, t0 in enumerate(s):
        best = max(best, (sum(1 for t in s[i:] if t < t0 + win), t0))
    return best


assert len(swings([(i / 30, v) for i, v in enumerate([40, 200, 40, 200, 40])])) == 4  # self-check: 2 flashes

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    n, t0 = worst(yavg(*sys.argv[1:4]))
    print(f"worst 1 s window: {n} changes ({n / 2:.1f} flashes) from {t0} s ->", "FAIL" if n > MAX_SWINGS else "ok")
    sys.exit(1 if n > MAX_SWINGS else 0)
