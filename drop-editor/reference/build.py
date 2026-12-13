"""Reference builder for the test DROP edits in GHID-EDITARE.md §8 (3·2·1 DROP, D4, D7, Kinetic E4-E8).

Cuts two concert videos on the song's beat grid with the effects from the guide. The footage is private
and never enters the repo: put it in $KRU_EDIT_DIR/src/long.mp4 and short.mp4 (default ~/kru-drop-edits).
Renders go to $KRU_EDIT_DIR/out, outside the repo.

    python3 build.py [--hq] [name ...]   ->  out/<name>.mp4 + out/<name>.json (the EDL)
    python3 check.py out/<name>          ->  flash limit, kick offsets, loudness, duration

--hq: final-quality export (CRF 10/12, preset slow, AAC 320k) instead of the quick preview."""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.environ.get("KRU_EDIT_DIR", os.path.expanduser("~/kru-drop-edits"))   # footage and renders, never in git
SRC = {"L": f"{D}/src/long.mp4", "S": f"{D}/src/short.mp4"}
HQ = "--hq" in sys.argv
END = {"L": 86.5, "S": 26.4}
MUSIC = f"{HERE}/../music/"
TXT = f"{HERE}/words"   # made with words/text.swift
FPS = 30
LEAD = 0.0167            # cuts land half a frame before the beat (guide §3: median -16 ms)
GRADE = "eq=contrast=1.06:saturation=1.18"
BW = "hue=s=0,eq=contrast=1.12"
VIG = "vignette=PI/5"
MIRROR = "crop=iw/2:ih:0:0,split[l][r];[r]hflip[rf];[l][rf]hstack"
KALEIDO = ("crop=540:960:270:480,split=4[a][b][c][d];[b]hflip[b2];[c]vflip[c2];[d]hflip,vflip[d2];"
           "[a][b2]hstack[t];[c2][d2]hstack[u];[t][u]vstack")


def fx_str(name, n):
    """Effect recipes from kru-drop-editor.md; n = shot length in frames."""
    if name.startswith("band"):         # dark band so snow type reads on the white stage screen; bandNNN = height
        return f"drawbox=x=0:y=(ih-{name[4:] or 300})/2:w=iw:h={name[4:] or 300}:color=0x0E0E0E@0.6:t=fill"
    if name.startswith("flash"):        # flash_cut: posterized peak on frame 0, then 2-3 frames of decay
        a = int(name[5:]) / 100
        q = "'bitand(val,224)'"
        return (f"lutrgb=r={q}:g={q}:b={q}:enable='eq(n,0)',"
                f"eq=brightness='{a}*exp(-n*0.8)':saturation='1+0.8*exp(-n*0.8)':eval=frame")
    return {
        "punch": "scale=w='2*trunc(1080*(1+0.14*exp(-n*0.22))/2)':h=-2:eval=frame,crop=1080:1920",
        "whiteout": f"curves=all='0/0 0.55/0.05 0.7/1 1/1':enable='between(n,{n - 3},{n - 2})'",   # 2 frames: a strobe here broke the 3 flashes/s limit
        "whitein": "fade=t=in:st=0:d=0.07:color=white",
        "neg": "negate",
        "mirror": MIRROR,
        "kaleido": KALEIDO,
        "bright": "eq=brightness=0.4:saturation=0.3",
        "leak": "colorbalance=rh=0.45:gh=0.15:bh=-0.25:enable='lt(n,5)',eq=brightness='0.45*exp(-n*0.25)':eval=frame",
        "zblur": "zoompan=z='1+0.08*on':d=1:s=1080x1920:fps=30,tmix=frames=3",
        "twos": "fps=15,fps=30",
        "rgb": ("format=gbrp,rgbashift=rh=-24:bh=24:enable='lt(n,2)',"      # snare: RGB split that decays
                "rgbashift=rh=-10:bh=10:enable='between(n,2,4)',format=yuv420p"),
        "dim": "eq=brightness=-0.16",
        "pop3": "hue=s='lt(n,3)'",          # colour pop: 3 colour frames inside a black-and-white shot
        "hueramp": f"hue=s='min(1,n/{max(n - 4, 1)})'",   # colour fades in over the shot
        "pixel": "scale=45:80,scale=1080:1920:flags=neighbor",
        "poster": "lutrgb=r='bitand(val,192)':g='bitand(val,192)':b='bitand(val,192)'",
    }[name]


def anchor(png):
    """Centre of the word's thickest stroke, as a fraction of its width and height: the zoom-through target."""
    p = f"{TXT}/{png}"
    W, H = map(int, subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", p],
                                   capture_output=True, text=True).stdout.strip().split(","))
    a = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-vf", "alphaextract", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                       capture_output=True).stdout
    on = [[a[y * W + x] > 128 for x in range(W)] for y in range(H)]

    def gaps(rows):                      # per pixel: distance to the nearest transparent pixel along its row
        out = []
        for r in rows:
            d, run_ = [0] * len(r), 0
            for i, v in enumerate(r):
                run_ = run_ + 1 if v else 0
                d[i] = run_
            run_ = 0
            for i in range(len(r) - 1, -1, -1):
                run_ = run_ + 1 if r[i] else 0
                d[i] = min(d[i], run_)
            out.append(d)
        return out
    h, v = gaps(on), gaps([list(c) for c in zip(*on)])
    _, x, y = max((min(h[y][x], v[x][y]), x, y) for y in range(H) for x in range(W))
    return x / W, y / H


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(" ".join(cmd)[-700:] + "\n" + r.stderr[-1500:])


def base_chain(s, n):
    """Source clip -> 1080x1920@30 frames, plus freeze / stutter."""
    c = [f"fps={FPS}"]
    if s.get("ramp"):                    # velocity edit: [(frames, speed), ...]; speed < 1 is slow motion
        expr, src, out = "", 0.0, 0.0
        parts = s["ramp"]
        for i, (fr, sp) in enumerate(parts):
            seg = f"{out:.4f}+(T-{src:.4f})/{sp}"
            src += fr / FPS * sp
            out += fr / FPS
            expr += seg if i == len(parts) - 1 else f"if(lt(T,{src:.4f}),{seg},"
        expr += ")" * (len(parts) - 1)
        c = [f"setpts='({expr})/TB'",
             f"minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"]
    if s.get("rot"):                     # the selfie part was filmed with the phone turned
        c.append(f"transpose=2,scale=-2:1920,crop=1080:1920:x='(iw-1080)*{s.get('cx', 0.62)}':y=0")
    if s.get("freeze"):
        c.append(f"trim=end_frame=1,loop=loop={n}:size=1:start=0,setpts=N/{FPS}/TB")
    if s.get("stutter"):                 # loop one 16th note of the shot (5 frames at 90 BPM)
        k = s["stutter"]
        c.append(f"trim=end_frame={k},loop=loop={n // k + 1}:size={k}:start=0,setpts=N/{FPS}/TB")
    for key in ("zin", "zout"):          # push into (or pull out of) a point, e.g. a phone screen in the shot
        if key in s:
            cx, cy, zm = s[key]
            z = (f"1+{zm - 1}*pow(on/{n},2)" if key == "zin" else f"1+{zm - 1}*pow(1-on/{n},3)")
            c.append(f"zoompan=z='{z}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2))':"
                     f"y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom/2))':d=1:s=1080x1920:fps={FPS}")
    return c


def look(s):
    return BW if s.get("bw") else GRADE


def segment(path, n, s):
    enc = ["-an", "-frames:v", str(n), "-c:v", "libx264", "-crf", "10" if HQ else "14", "-preset", "slow" if HQ else "veryfast",
           "-pix_fmt", "yuv420p", "-r", str(FPS), path]
    tail = f"tpad=stop_mode=clone:stop={n},trim=end_frame={n},setpts=N/{FPS}/TB,format=yuv420p"
    if "color" in s:
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c={s['color']}:s=1080x1920:r={FPS}",
             "-vf", tail, *enc])
        return
    if "card" in s:                      # wordmark pop: squash 3 frames, overshoot 2, settle (guide §4.6)
        sc = "if(lt(n,3),0.55+0.15*n,if(lt(n,5),1.12-0.04*(n-3),1))"
        g = (f"[1:v]format=rgba,scale=w='2*trunc(434*{sc}/2)':h=-2:eval=frame[c];"
             f"[0:v][c]overlay=(W-w)/2:(H-h)/2:shortest=1,{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x0E0E0E:s=1080x1920:r={FPS}",
             "-loop", "1", "-i", f"{TXT}/{s['card']}", "-filter_complex", g, "-map", "[v]", *enc])
        return
    panes = s.get("two") or s.get("grid")
    if panes:                            # split screen: 2 or 3 shots stacked, or 4 in a 2x2 grid
        k = len(panes)
        pw, ph = (540, 960) if k == 4 else (1080, 1920 // k)
        ins, g = [], []
        for i, (src, t, rot) in enumerate(panes):
            ins += ["-ss", f"{t:.3f}", "-t", f"{n / FPS + 0.3:.3f}", "-i", SRC[src]]
            c = base_chain({"rot": rot, "cx": 0.62}, n)
            g.append(f"[{i}:v]{','.join(c)},scale={pw}:{ph}:force_original_aspect_ratio=increase,crop={pw}:{ph}[p{i}]")
        stack = ("[p0][p1]hstack[r0];[p2][p3]hstack[r1];[r0][r1]vstack" if k == 4
                 else "".join(f"[p{i}]" for i in range(k)) + f"vstack=inputs={k}")
        g.append(f"{stack},{look(s)},{VIG},{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(g), "-map", "[v]", *enc])
        return
    t = s["t"]
    assert t < END[s["s"]], s
    shake = []
    if "shake" in s:                     # kick: the frame jolts and settles; trigs = frames of the kicks in the shot
        amp, trigs = s["shake"]
        n0 = "0"
        for k in sorted(trigs)[1:]:
            n0 = f"if(gte(n,{k}),{k},{n0})"
        dd = f"(n-{n0})"
        shake = [f"crop=972:1728:x='54+{amp}*exp(-{dd}*0.35)*sin({dd}*2.4)':y='96+{amp * 0.7:.0f}*exp(-{dd}*0.35)*cos({dd}*1.9)',"
                 f"scale=1080:1920"]
    c = base_chain(s, n) + [look(s)] + [fx_str(f, n) for f in s.get("fx", [])] + shake + [VIG, tail]
    src = sum(fr / FPS * sp for fr, sp in s["ramp"]) if s.get("ramp") else n / FPS
    ins = ["-ss", f"{t:.3f}", "-t", f"{src + 0.3:.3f}", "-i", SRC[s["s"]]]
    if "photo" in s:                     # the shot as a printed photo on a blurred, darker copy of itself (Memories)
        r = s["photo"]
        sc = "if(lt(n,3),1.22-0.08*n,if(lt(n,5),0.97+0.015*(n-3),1))"   # dropped onto the pile: shrink, settle
        body = ",".join(base_chain(s, n) + [look(s)] + [fx_str(f, n) for f in s.get("fx", [])])
        g = (f"[0:v]{body},split[a][b];[a]boxblur=24:2,eq=brightness=-0.28:saturation=0.7[bg];"
             f"[b]scale=760:-2,pad=iw+48:ih+170:24:24:color=0xFDFDFF,format=rgba,"
             f"rotate={r}*PI/180:c=none:ow=rotw({r}*PI/180):oh=roth({r}*PI/180),"
             f"scale=w='2*trunc(iw*{sc}/2)':h=-2:eval=frame[ph];"
             f"[bg][ph]overlay=(W-w)/2:(H-h)/2-30,{VIG},{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", g, "-map", "[v]", *enc])
        return
    overs = list(s.get("overs", []))    # (png, width, rotation, dy, pop): extra words, e.g. a stack of lines
    over = s.get("over") or ((s["sticker"], 640, -5) if "sticker" in s else None)
    if over:
        overs.insert(0, (*over, 0, s.get("pop")))
    if overs:                            # DROP chip, a countdown digit or a word, coloured on a black-and-white shot
        g, ins2 = [f"[0:v]{','.join(c)}[m0]"], []
        for i, (png, w, rot, dy, pop) in enumerate(overs):
            x, y, sc = "(W-w)/2", f"(H-h)/2+{dy}", ""
            if pop:
                # pop: squash 3 frames, overshoot 2, settle (the wordmark card's timing), so it lands on the kick
                settle = "1+0.004*(n-5)" if pop in (2, "zoom") else "1"   # 2: keeps growing slowly (kinetic type)
                if pop == "zoom":        # last 7 frames: the word rushes at the camera, centred on its thickest stroke
                    z0 = n - 7
                    settle = f"if(lt(n,{z0}),{settle},{1 + 0.004 * (z0 - 5):.3f}*pow(1.5,min(n-{z0 - 1},7)))"   # capped: the looped PNG runs past the shot
                    ax, ay = anchor(png)
                    k = f"clip((n-{z0})/3,0,1)"
                    x, y = f"W/2-w*(0.5+{ax - 0.5:.3f}*{k})", f"H/2+{dy}-h*(0.5+{ay - 0.5:.3f}*{k})"
                f_ = f"if(lt(n,3),0.55+0.15*n,if(lt(n,5),1.12-0.04*(n-3),{settle}))"
                sc = f",scale=w='2*trunc(iw*{f_}/2)':h='2*trunc(ih*{f_}/2)':eval=frame"
            g.append(f"[{i + 1}:v]format=rgba,scale={w}:-1,rotate={rot}*PI/180:c=none:ow=rotw({rot}*PI/180):oh=roth({rot}*PI/180){sc}[o{i}]")
            g.append(f"[m{i}][o{i}]overlay=x='{x}':y='{y}':shortest=1[m{i + 1}]")
            ins2 += ["-framerate", str(FPS), "-loop", "1", "-i", f"{TXT}/{png}"]   # same frame count as the shot
        # zoom-through ends with the word's colour filling the screen for 2 frames, straight into the drop
        fill = (f",drawbox=x=0:y=0:w=iw:h=ih:color=0xF42902:t=fill:enable='gte(n,{n - 2})'"
                if any(o[4] == "zoom" for o in overs) else "")
        g.append(f"[m{len(overs)}]format=yuv420p{fill}[v]")
        run(["ffmpeg", "-v", "error", "-y", *ins, *ins2, "-filter_complex", ";".join(g), "-map", "[v]", *enc])
    else:
        run(["ffmpeg", "-v", "error", "-y", *ins, "-vf", ",".join(c), *enc])


def build(name, song, bpm, start, items):
    fpb = 60 / bpm * FPS
    name += "-hq" if HQ else ""
    work = f"{D}/work/{name}"
    os.makedirs(work, exist_ok=True)
    os.makedirs(f"{D}/out", exist_ok=True)
    pos, paths, edl = 0.0, [], []
    for i, (beats, s) in enumerate(items):
        a, b = round(pos * fpb), round((pos + beats) * fpb)
        p = f"{work}/{i:02d}.mp4"
        segment(p, b - a, s)
        paths.append(p)
        edl.append({"i": i, "t_out": round(a / FPS, 3), "frames": b - a, "beat": round(pos, 3), **s})
        pos += beats
    total = round(pos * fpb) / FPS
    lst = f"{work}/list.txt"
    open(lst, "w").write("".join(f"file '{p}'\n" for p in paths))
    out = f"{D}/out/{name}.mp4"
    a_chain = (f"afade=t=in:st=0:d=0.02,afade=t=out:st={total - 0.08:.3f}:d=0.08,"
               "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
         "-ss", f"{start - LEAD:.3f}", "-t", f"{total + 0.5:.3f}", "-i", MUSIC + song + ".mp3",
         "-i", f"{TXT}/label.png",
         "-filter_complex", f"[0:v][2:v]overlay=90:280,format=yuv420p[v];[1:a]{a_chain}[a]",
         "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}", "-c:v", "libx264",
         *(["-crf", "12", "-preset", "slow"] if HQ else ["-crf", "18", "-maxrate", "10M", "-bufsize", "20M", "-preset", "medium"]),
         "-c:a", "aac", "-b:a", "320k" if HQ else "192k",
         "-ar", "48000", "-movflags", "+faststart", out])
    json.dump({"song": song, "bpm": bpm, "start": start, "shots": edl}, open(f"{D}/out/{name}.json", "w"), indent=1)
    print(f"{name}: {len(items)} shots, {total:.2f} s")


def plans():
    F = 1 / 20            # one frame in beats at 90 BPM (a beat is 20 frames)
    L = lambda t, **k: {"s": "L", "t": t, **k}
    S = lambda t, **k: {"s": "S", "t": t, **k}
    W, K = {"color": "white"}, {"color": "black"}
    burst = lambda shots, lens: [(n * F, sh) for sh, n in zip(shots, lens)]
    frz = lambda sh: {**sh, "freeze": 1}

    # 1. Everyone films: the same night seen through the phones held up in the room (kru's idea).
    phones = [
        (2, S(1.0, bw=1)), (1, L(3.3, bw=1)), (17 * F, L(4.0, bw=1, stutter=5)), (2 * F, W), (1 * F, K),
        (1, L(11.7, fx=["flash75", "punch"])),                                   # DROP: the light flips on it
        *burst([L(4.6), S(3.0), L(66.6), L(15.0), S(14.5), L(1.0), L(24.6)], [3, 3, 3, 3, 3, 3, 2]),
        (1, L(12.333)), (1, S(13.333)),                                          # snare: the room lights up
        (1, L(13.6)), (1, L(16.3)), (1, S(9.0)), (1, L(17.5, fx=["whiteout"])),  # silent gap in the song
        *burst([frz(L(66.8)), frz(S(2.0)), frz(L(15.3)), frz(L(4.9)), K, frz(S(18.0)), frz(L(1.7))],
               [1, 1, 2, 3, 1, 4, 8]),                                           # freeze burst on the phrase start
        (1, L(22.067)), (1, L(65.5)), (12 * F, L(23.7)), (8 * F, {"two": [("S", 4.0, 0), ("L", 15.6, 0)]}),
        (F, S(5.0, fx=["mirror"])), (F, L(15.3, fx=["kaleido"])), (F, L(4.6)),
        (57 * F, S(19.0)), (1, {"card": "wordmark.png"}),
    ]
    # 2. Us, there: our selfie in the dark before the drop, the stage on the drop, us again at the end.
    us = [
        (3, L(44.2, rot=1, bw=1)), (17 * F, L(36.0, bw=1)), (2 * F, L(36.567, bw=1, fx=["zblur"])), (F, W),
        (1, L(33.0, fx=["flash75", "punch"])), (1, L(69.0)), (1, L(50.2, rot=1)), (1, L(22.067)),
        (1, L(75.6, fx=["flash50"])), (1, L(53.0, rot=1)), (1, L(83.0)), (1, L(72.233)),   # real flashes on beats 3-4
        (2, L(56.0, rot=1)), (32 * F, L(80.15)), (8 * F, {"two": [("L", 48.0, 1), ("L", 33.3, 0)]}),
        (24 * F, L(84.667)), (48 * F, L(57.0, rot=1, fx=["leak"])), (8 * F, K),   # black on the song's silent gap
    ]
    # 3. Lights on the beat: every cut lands on a frame where the club lights change.
    lights = [
        (1, L(11.067)), (1, S(13.333)), (1, L(12.333)), (1, L(1.667)),
        (1, L(13.6)), (1, L(65.5)), (1, L(14.267)), (1, S(6.433)),
        (1, L(15.6)), (1, L(3.5)), (1, L(16.3)), (1, L(77.4)),
        (1, L(16.9, bw=1)), (1, L(4.867, bw=1)), (1, L(17.5, bw=1, fx=["pop3"])), (1, L(7.5, bw=1)),
        (1, L(22.067, fx=["flash50"])), (1, L(23.7)), (1, L(25.267, fx=["twos"])), (1, L(25.9)),
    ]
    # 4. The drop: DROP chip on black-and-white, the room's own white flash on the downbeat, then the reference toolkit.
    drop = [
        (2, L(70.5, bw=1, sticker="drop.png")), (1, L(36.0, bw=1, sticker="drop.png")),
        (17 * F, L(33.3, bw=1, stutter=5)), (3 * F, K),
        (1, L(83.0, fx=["punch"])),                                              # real white flash = the drop
        *burst([L(75.0, fx=["neg"]), L(79.0, fx=["mirror"]), L(66.6, fx=["kaleido"]),
                L(76.5), L(13.6), S(7.0), L(80.5), L(25.267), L(64.0)], [1, 1, 1, 3, 3, 3, 3, 3, 2]),
        (1, L(77.4)), (1, L(84.667)),
        (1, L(73.0)), (1, S(13.333)), (1, L(75.5)), (F, L(66.6, fx=["bright"])), (19 * F, L(68.9)),
        *burst([frz(L(75.0)), frz(L(77.0)), frz(L(60.3)), frz(L(81.0)), frz(L(69.5)), frz(L(84.0)), frz(L(85.5))],
               [1, 1, 2, 3, 1, 4, 8]),
        (1, L(22.7)), (32 * F, L(80.2)), (8 * F, {"two": [("L", 33.0, 0), ("L", 76.0, 0)]}),
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (57 * F, L(73.6)), (1, {"card": "wordmark.png"}),
    ]
    # A2. Into the phone: the build pushes into the phone screen in front of us; the drop cuts to the stage it films.
    into_phone = [
        (2, S(0.5, bw=1)), (1, L(3.3, bw=1)), (19 * F, S(1.17, zin=(0.43, 0.79, 3.4), fx=["hueramp"])), (F, W),
        (1, L(11.7, fx=["flash75", "punch"])),
        *burst([L(5.2), S(8.0), L(67.2), L(12.0), S(16.0), L(2.5), L(26.0)], [3, 3, 3, 3, 3, 3, 2]),
        (1, L(14.267)), (1, S(13.333)),
        (1, L(15.6)), (1, L(16.9)), (1, S(11.0)), (1, L(17.5, fx=["whiteout"])),
        *burst([frz(L(67.5)), frz(S(3.5)), frz(L(66.8)), frz(S(16.5)), frz(L(15.3)), frz(S(18.0)), frz(S(2.0))],
               [1, 1, 2, 3, 1, 4, 8]),
        (1, L(25.267)), (1, L(69.0)), (12 * F, L(24.467)), (8 * F, {"two": [("S", 9.0, 0), ("L", 13.0, 0)]}),
        (F, S(6.0, fx=["mirror"])), (F, L(14.9, fx=["kaleido"])), (F, L(5.0)),
        (57 * F, S(19.0, zout=(0.35, 0.84, 3.2))), (1, {"card": "wordmark.png"}),   # back out of a phone
    ]
    # A3. The grid: one phone, then 2, 3 and 4 on screen as the song builds; the room fills with phones.
    grid = [
        (2, L(0.3, bw=1)), (1, S(2.4, bw=1)), (1, L(3.5, bw=1, stutter=5, fx=["whiteout"])),   # silent gap
        (1, L(22.7, fx=["flash75", "punch"])), (1, L(66.6)), (1, S(14.0)), (1, L(23.7)),
        (1, {"two": [("S", 3.0, 0), ("L", 15.0, 0)]}), (1, L(24.467)), (1, S(17.733)),
        (1, {"two": [("L", 66.8, 0), ("S", 9.0, 0)]}),
        (1, {"grid": [("S", 2.0, 0), ("L", 15.6, 0), ("L", 67.0, 0)]}), (1, L(25.9)),
        (1, {"grid": [("L", 4.6, 0), ("S", 19.5, 0), ("L", 13.3, 0)]}), (1, L(27.1)),
        (2, {"grid": [("S", 1.0, 0), ("L", 15.3, 0), ("L", 66.5, 0), ("S", 18.5, 0)]}), (1, S(19.0)),
        (1, {"card": "wordmark.png"}),
    ]
    # D2. 3-2-1 DROP: the app's countdown on the beats before the drop, then D with A's phones in the bursts.
    countdown = [
        (1, L(36.0, bw=1, over=("n3.png", 330, -4))), (1, L(33.3, bw=1, over=("n2.png", 330, 3))),
        (1, L(70.5, bw=1, over=("n1.png", 330, -5))), (17 * F, L(33.9, bw=1, stutter=5, sticker="drop.png")), (3 * F, K),
        (1, L(84.667, fx=["punch"])),                                            # the room's own white flash
        *burst([L(75.0, fx=["neg"]), L(79.0, fx=["mirror"]), L(66.6, fx=["kaleido"]),
                L(4.6), S(2.0), L(67.4), L(15.0), S(14.5), L(1.0)], [1, 1, 1, 3, 3, 3, 3, 3, 2]),
        (1, L(77.4)), (1, L(76.0)),
        (1, L(69.0)), (1, S(13.333)), (1, L(75.6)), (F, L(66.6, fx=["bright"])), (19 * F, L(60.3)),
        *burst([frz(L(75.0)), frz(S(2.0)), frz(L(62.0)), frz(L(81.0)), frz(L(15.3)), frz(L(84.0)), frz(S(18.0))],
               [1, 1, 2, 3, 1, 4, 8]),
        (1, L(22.7)), (32 * F, L(80.15)), (8 * F, {"two": [("L", 33.0, 0), ("S", 4.0, 0)]}),   # the artist / a phone filming
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (57 * F, L(73.6)), (1, {"card": "wordmark.png"}),
    ]
    # D3. Whips: the camera's own whip pans on the bar lines, black blinks, one glitch per bar, black on the silence.
    whips = [
        (2, L(37.0, bw=1, sticker="drop.png")), (1, L(39.0, bw=1, stutter=5)), (1, L(40.0, bw=1, fx=["whiteout"])),
        (1, L(84.667, fx=["punch"])),                                            # real white flash on the drop
        *burst([L(75.0), L(79.3), L(81.0), L(85.3), L(72.6), L(70.0), L(74.0)], [3, 3, 3, 3, 3, 3, 2]),
        (1, L(24.467)), (17 * F, L(75.6)), (3 * F, L(59.93)),                    # whip into the next bar
        (18 * F, L(60.4)), (2 * F, K), (1, L(72.233)), (1, L(76.0)), (17 * F, L(80.15)), (3 * F, L(80.72, fx=["pixel"])),
        (1, L(25.267, fx=["flash50"])), (18 * F, L(62.5)), (2 * F, K), (1, L(77.4)), (17 * F, L(64.0)), (3 * F, L(86.23)),
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (45 * F, L(69.0, fx=["leak"])), (24 * F, {"card": "wordmark.png"}), (8 * F, K),   # black on the song's silent gap
    ]
    chip = lambda d, rot: ("n%d.png" % d, 330, rot)
    rafala_d2 = [*burst([L(75.0, fx=["neg"]), L(79.0, fx=["mirror"]), L(66.6, fx=["kaleido"]),
                         L(4.6), S(2.0), L(67.4), L(15.0), S(14.5), L(1.0)], [1, 1, 1, 3, 3, 3, 3, 3, 2])]
    frz_d2 = [*burst([frz(L(75.0)), frz(S(2.0)), frz(L(62.0)), frz(L(81.0)), frz(L(15.3)), frz(L(84.0)), frz(S(18.0))],
                     [1, 1, 2, 3, 1, 4, 8])]
    frz_phones = [*burst([frz(L(67.5)), frz(S(3.5)), frz(L(66.8)), frz(S(16.5)), frz(L(15.3)), frz(S(18.0)), frz(S(2.0))],
                         [1, 1, 2, 3, 1, 4, 8])]
    # D4. D2 + D3: the countdown chips pop on the kick, then D2's drop with D3's whips, black blinks and one glitch per bar.
    d4 = [
        (1, L(36.0, bw=1, over=chip(3, -4), pop=1)), (1, L(33.3, bw=1, over=chip(2, 3), pop=1)),
        (1, L(70.5, bw=1, over=chip(1, -5), pop=1)), (17 * F, L(33.9, bw=1, stutter=5, sticker="drop.png", pop=1)), (3 * F, K),
        (1, L(84.667, fx=["punch"])),                                            # the room's own white flash
        *rafala_d2,
        (1, L(77.4)), (17 * F, L(76.0)), (3 * F, L(59.93)),                      # the camera's real whip into bar 3
        (18 * F, L(60.4)), (2 * F, K), (1, L(72.233)),                           # dark blink, then a real burst of light
        (17 * F, L(69.0)), (3 * F, L(80.72, fx=["pixel"])), (F, L(66.6, fx=["bright"])), (19 * F, L(80.15)),
        *frz_d2, (1, L(22.7)), (17 * F, L(64.0)), (3 * F, L(86.23)),             # the last real whip into the split
        (12 * F, L(75.6)), (8 * F, {"two": [("L", 33.0, 0), ("S", 4.0, 0)]}),
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (57 * F, L(73.6)), (1, {"card": "wordmark.png"}),
    ]
    # D5. The countdown on the song's breakdown (bar 32), the drop at 88 s, black on the silent gap at the end (D3's section).
    d5 = [
        (1, L(37.0, bw=1, over=chip(3, -4), pop=1)), (1, L(39.0, bw=1, over=chip(2, 3), pop=1)),
        (1, L(40.4, bw=1, over=chip(1, -5), pop=1)), (17 * F, L(33.9, bw=1, stutter=5, sticker="drop.png", pop=1)), (3 * F, K),
        (1, L(84.667, fx=["punch"])),                                            # one real flash on the drop (L72.233 flickers)
        *burst([L(75.0, fx=["neg"]), L(79.3, fx=["mirror"]), L(66.8, fx=["kaleido"]),
                L(81.0), L(85.3), S(8.0), L(70.0), L(74.0), L(67.2)], [1, 1, 1, 3, 3, 3, 3, 3, 2]),
        (1, L(24.467)), (17 * F, L(75.6)), (3 * F, L(59.93)),
        (18 * F, L(60.4)), (2 * F, K), (1, L(72.233)),                           # real burst of light after a dark blink
        (17 * F, L(80.15)), (3 * F, L(80.72, fx=["pixel"])), (1, L(76.0)),
        *frz_d2, (1, L(22.7)), (18 * F, L(62.5)), (2 * F, K),
        (12 * F, L(64.0)), (8 * F, {"two": [("L", 33.0, 0), ("S", 4.0, 0)]}),
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (45 * F, L(69.0, fx=["leak"])), (24 * F, {"card": "wordmark.png"}), (8 * F, K),   # black on the silent gap
    ]
    # D6. The countdown on the phones: the last beat pushes into a phone screen, the drop is what that phone films.
    d6 = [
        (1, S(0.5, bw=1, over=chip(3, -4), pop=1)), (1, L(3.3, bw=1, over=chip(2, 3), pop=1)),
        (1, S(9.0, bw=1, over=chip(1, -5), pop=1)),
        (17 * F, S(1.17, bw=1, zin=(0.43, 0.79, 3.4), sticker="drop.png", pop=1)), (3 * F, K),
        (1, L(84.667, fx=["punch"])),
        *burst([L(75.0, fx=["neg"]), S(6.0, fx=["mirror"]), L(14.9, fx=["kaleido"]),
                S(8.0), L(67.2), L(12.0), S(16.0), L(2.5), L(26.0)], [1, 1, 1, 3, 3, 3, 3, 3, 2]),
        (1, L(77.4)), (17 * F, S(11.5)), (3 * F, L(59.93)),
        (18 * F, L(60.4)), (2 * F, K), (1, S(13.333)),                           # the phone's own white burst
        (17 * F, S(18.5)), (3 * F, S(19.0, fx=["pixel"])), (F, L(66.6, fx=["bright"])), (19 * F, L(80.15)),
        *frz_phones, (1, L(69.0)), (17 * F, L(75.6)), (3 * F, L(86.23)),
        (12 * F, L(76.0)), (8 * F, {"two": [("S", 9.0, 0), ("L", 33.0, 0)]}),
        (F, L(84.0, fx=["mirror"])), (F, L(75.5, fx=["kaleido"])), (F, S(21.0)),
        (57 * F, S(19.0, zout=(0.35, 0.84, 3.2))), (1, {"card": "wordmark.png"}),   # back out of a phone
    ]
    # D7. The countdown speeds up like a build: "3" 2 beats, "2" 1 beat, "1" half a beat, DROP a quarter, then the drop.
    d7 = [
        (2, L(0.3, bw=1, over=chip(3, -4), pop=1)), (1, S(2.4, bw=1, over=chip(2, 3), pop=1)),
        # "1" and DROP share one 5-frame loop (10 = 2 loops), so the stutter runs on; no black before the flash
        (10 * F, L(3.5, bw=1, stutter=5, over=chip(1, -5), pop=1)), (10 * F, L(3.5, bw=1, stutter=5, sticker="drop.png", pop=1)),
        (1, L(11.7, fx=["flash75", "punch"])),                                   # the light flips yellow on the drop
        *burst([L(4.6, fx=["neg"]), S(5.0, fx=["mirror"]), L(15.3, fx=["kaleido"]),
                S(3.0), L(66.6), L(15.0), S(14.5), L(1.0), L(24.6)], [1, 1, 1, 3, 3, 3, 3, 3, 2]),
        (1, L(12.333)), (17 * F, L(13.6)), (3 * F, L(59.93)),
        (18 * F, L(60.4)), (2 * F, K), (1, L(72.233)),
        (17 * F, L(69.0)), (3 * F, L(15.6, fx=["pixel"])), (1, L(75.6)),
        *frz_phones, (1, L(23.7)), (17 * F, L(19.7)), (3 * F, L(86.23)),
        (12 * F, L(20.3)), (8 * F, {"two": [("S", 4.0, 0), ("L", 15.6, 0)]}),
        (F, S(5.0, fx=["mirror"])), (F, L(15.3, fx=["kaleido"])), (F, L(4.6)),
        (57 * F, S(19.0)), (1, {"card": "wordmark.png"}),                        # hold on a phone screen
    ]
    R1 = [(10, 0.4), (10, 2.6)]          # one beat: slow on the hit, then rush to the next beat
    # E1. Velocity: time stretches on the drop. The build speeds up into it; every shot hits its beat in slow motion.
    velocity = [
        (77 * F, L(33.0, bw=1, ramp=[(20, 1.0), (20, 1.6), (20, 2.4), (17, 3.2)])), (3 * F, K),
        (1, L(84.667, fx=["punch"], ramp=[(14, 0.35), (6, 2.5)])),               # the real flash, slowed
        (1, L(75.6, ramp=R1)), (1, S(11.1, ramp=R1)), (1, L(60.1, ramp=R1)),
        (1, L(36.0, ramp=[(12, 0.35), (8, 3.0)])), (1, L(72.233, ramp=[(14, 0.4), (6, 2.0)])),
        (1, S(18.3, ramp=R1)), (1, L(69.0, ramp=R1)),
        (2, L(39.0, ramp=[(30, 0.3), (10, 3.0)])), (1, S(8.0, ramp=R1)), (1, S(20.9, ramp=R1)),
        (48 * F, L(40.1, ramp=[(48, 0.3)])), (24 * F, {"card": "wordmark.png"}), (8 * F, K),   # black on the silent gap
    ]
    # E2. Shake: the bass you feel. Every kick jolts the frame (beats 1, 3 and the "and" of 3), every snare splits RGB.
    # The build is black and white and the jolts grow beat by beat.
    kick = lambda amp, *trigs: (amp, list(trigs) or [0])
    shake = [
        (1, L(36.0, bw=1, shake=kick(10))), (1, L(33.3, bw=1, shake=kick(20))), (1, L(70.5, bw=1, shake=kick(30))),
        (17 * F, L(33.9, bw=1, stutter=5, shake=kick(36, 0, 5, 10, 15))), (3 * F, K),
        (1, L(84.667, fx=["punch"], shake=kick(60, 0))),
        (1, S(11.5, fx=["rgb"])), (1, L(77.4, shake=kick(40, 0, 10))), (1, L(76.0, fx=["rgb"])),
        (1, L(37.3, fx=["punch"], shake=kick(50, 0))), (1, L(72.233, fx=["rgb"])),
        (1, L(69.0, shake=kick(40, 0, 10))), (1, S(18.5, fx=["rgb"])),
        (1, L(39.0, shake=kick(50, 0))), (1, L(60.4, fx=["rgb"])),
        (1, L(80.15, shake=kick(40, 0, 10))), (1, S(8.0, fx=["rgb"])),
        (3, L(73.6, shake=kick(45, 0, 40, 50))), (1, {"card": "wordmark.png"}),
    ]
    # E3. Memories: the night as printed photos dropped onto a pile, one per beat. On the drop the photo comes alive
    # full screen; in bar 3 the photos move; bar 4 is a fast photo dump; it ends as a photo again (kru Memories).
    ph = lambda sh, r: {**sh, "photo": r}
    memory = [
        (1, ph(frz(L(66.8)), -6)), (1, ph(frz(S(3.5)), 4)), (1, ph(frz(L(15.3)), -3)), (17 * F, ph(frz(S(16.5)), 5)), (3 * F, K),
        (1, L(84.667, fx=["punch"])),                                            # the photo comes alive
        (1, L(77.4)), (1, S(11.5)), (1, L(76.0)),
        (1, ph(L(37.3), -4)), (1, ph(L(72.233), 5)), (1, ph(S(18.5), -5)), (1, ph(L(69.0), 3)),
        *[(10 * F, ph(frz(sh), r)) for sh, r in [(L(75.0), -7), (S(2.0), 6), (L(62.0), -3), (L(81.0), 5),
                                                  (L(60.3), -6), (L(84.0), 4), (S(18.0), -4), (L(64.0), 7)]],
        (1, L(80.15)), (2, ph(L(73.6), -3)), (1, {"card": "wordmark.png"}),
    ]
    # E4. Kinetic type: "ONE MOMENT. EVERY ANGLE." word by word on the build, then every angle on the drop.
    wd = lambda i, w: (f"w{i}.png", w, 0)
    kinetic = [
        (1, L(13.0, bw=1, fx=["band"], over=wd(1, 404), pop=2)), (1, S(2.4, bw=1, fx=["band"], over=wd(2, 820), pop=2)),
        (1, S(9.0, bw=1, fx=["band"], over=wd(3, 579), pop=2)),
        (17 * F, L(3.5, bw=1, stutter=5, fx=["band"], over=wd(4, 634), pop=2)), (3 * F, K),
        (1, L(11.7, fx=["flash75", "punch"])),                                   # the light flips yellow on the drop
        *burst([L(4.6), S(3.0), L(66.6), L(15.0), S(14.5), L(1.0), L(24.6)], [3, 3, 3, 3, 3, 3, 2]),   # every angle
        (1, L(12.333)), (1, S(13.333)),
        (1, {"grid": [("S", 1.0, 0), ("L", 15.3, 0), ("L", 66.5, 0), ("S", 18.5, 0)]}), (1, L(13.6)),
        (1, {"grid": [("L", 4.6, 0), ("S", 19.5, 0), ("L", 13.3, 0)]}), (1, L(17.5, fx=["whiteout"])),   # silent gap
        *frz_phones, (1, L(23.7)), (1, L(20.3)), (12 * F, L(19.7)), (8 * F, {"two": [("S", 4.0, 0), ("L", 15.6, 0)]}),
        (F, S(5.0, fx=["mirror"])), (F, L(15.3, fx=["kaleido"])), (F, L(4.6)),
        (57 * F, S(19.0)), (1, {"card": "wordmark.png"}),
    ]
    # E5-E8: developed from E4 (kinetic). The words are always kru's own line, never lyrics.
    W1, W2, W3, W4 = ("w1.png", 404), ("w2.png", 820), ("w3.png", 579), ("w4.png", 634)
    stack = [(*W1, 0, -225), (*W2, 0, -75), (*W3, 0, 75), (*W4, 0, 225)]          # 4 lines, 150 px apart
    lines = lambda k, pop: [(*o, pop if i == k - 1 else 0) for i, o in enumerate(stack[:k])]
    # E5. Stack: the line builds up word by word and stays; it comes back whole over the last phone screen.
    e5 = [
        (1, L(13.0, bw=1, fx=["band640"], overs=lines(1, 2))), (1, S(2.4, bw=1, fx=["band640"], overs=lines(2, 2))),
        (1, S(9.0, bw=1, fx=["band640"], overs=lines(3, 2))),
        (17 * F, L(3.5, bw=1, stutter=5, fx=["band640"], overs=lines(4, 2))), (3 * F, K),
        *kinetic[5:33],
        (57 * F, S(19.0, fx=["band640"], overs=[(*o, 1) for o in stack])), (1, {"card": "wordmark.png"}),
    ]
    # E6. Zoom-through: the last word rushes at the camera into its own stroke, the screen turns red, and D4's drop hits.
    e6 = [*kinetic[:3], (1, L(3.5, bw=1, stutter=5, fx=["band"], over=(*W4, 0), pop="zoom")), *d4[5:]]
    # E7. Accelerating words: D7's timing (2 beats, 1, a half, a half), then D7's drop on the light turning yellow.
    e7 = [
        (2, L(13.0, bw=1, fx=["band"], over=(*W1, 0), pop=2)), (1, S(2.4, bw=1, fx=["band"], over=(*W2, 0), pop=2)),
        (10 * F, L(3.5, bw=1, stutter=5, fx=["band"], over=(*W3, 0), pop=2)),     # one 5-frame loop runs under both words
        (10 * F, L(3.5, bw=1, stutter=5, fx=["band"], over=(*W4, 0), pop=2)),
        *d7[4:],
    ]
    # E8. The line goes on after the drop: "FILMED BY" on bar 3, "THE CROWD." locked on bar 4 while the photos cut under it.
    crowd = ("w6.png", 800, 0)
    e8 = [
        *kinetic[:15],
        (1, L(13.6, fx=["band"], over=("w5.png", 800, 0), pop=2)), (1, kinetic[15][1]),   # bar 3: the words, then the grid
        *kinetic[17:19],
        *[(b, {**sh, "fx": sh.get("fx", []) + ["band"], "over": crowd}) for b, sh in kinetic[19:26]],
        *kinetic[26:],
    ]
    return {
        "E5-stiva": ("noua-unspe-regina", 90.0, 0.038, e5),
        "E6-zoom": ("noua-unspe-regina", 90.0, 106.704, e6),
        "E7-accelerat": ("noua-unspe-regina", 90.0, 0.038, e7),
        "E8-poveste": ("noua-unspe-regina", 90.0, 53.371, e8),
        "E1-velocity": ("noua-unspe-regina", 90.0, 85.371, velocity),
        "E2-shake": ("noua-unspe-regina", 90.0, 106.704, shake),
        "E3-amintire": ("noua-unspe-regina", 90.0, 53.371, memory),
        "E4-kinetic": ("noua-unspe-regina", 90.0, 0.038, kinetic),
        "D4-321-whip": ("noua-unspe-regina", 90.0, 106.704, d4),
        "D5-321-breakdown": ("noua-unspe-regina", 90.0, 85.371, d5),
        "D6-321-in-telefon": ("noua-unspe-regina", 90.0, 53.371, d6),
        "D7-321-accelerat": ("noua-unspe-regina", 90.0, 0.038, d7),
        "A2-in-telefon": ("noua-unspe-regina", 90.0, 0.038, into_phone),
        "A3-grila": ("noua-unspe-regina", 90.0, 53.371, grid),
        "D2-3-2-1-drop": ("noua-unspe-regina", 90.0, 106.704, countdown),
        "D3-whip": ("noua-unspe-regina", 90.0, 85.371, whips),
        "A-toata-sala-filmeaza": ("noua-unspe-regina", 90.0, 0.038, phones),
        "B-noi-acolo": ("noua-unspe-regina", 90.0, 85.371, us),
        "C-luminile-pe-beat": ("noua-unspe-zodiac", 89.9, 8.433, lights),   # downbeat kicks sit 38 ms after the 8.395 grid
        "D-drop": ("noua-unspe-regina", 90.0, 106.704, drop),
    }


if __name__ == "__main__":
    P = plans()
    for name in ([a for a in sys.argv[1:] if a != "--hq"] or P):
        build(name, *P[name])
