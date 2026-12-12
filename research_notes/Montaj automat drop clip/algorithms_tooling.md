# Algorithms and tooling for a beat-synced multi-camera auto-edit of concert phone clips (kru DROP clip)

Scope: 10–20 vertical phone clips (webm/mp4, 720p, ~2.5 Mbps, 15 s, roughly synced by server clock), one royalty-free mp3, output one 1080x1920 mp4 in ~60 s on CPU (laptop worker, or Vercel function with ffmpeg-static). No cloud vision on faces.

Method note: 22 tool calls. Several primary PDFs (MoViMash, the VISAPP 2022 paper) could only be partly text-extracted; the Shrestha 2010 full text, the Nokia/Tampere MUM 2014 remix paper (bot-blocked) and the librosa API pages (404 on the URLs tried) were **not** read. ffmpeg filter defaults below come from `ffmpeg -h filter=<name>` on a local ffmpeg 9.1 build (primary source, but defaults can differ in the ffmpeg-static build). A small render benchmark was run locally on synthetic clips (Apple M5).

## 1. Academic work on automatic concert UGC mashups: signals, shot rules, results

### Takeaway
The classic papers (Shrestha et al. 2010 "Virtual Director", MoViMash 2012) select per time slot the clip that maximizes a weighted sum of low-level video quality (blur, blockiness, contrast/illumination, shake) plus a diversity term against recent picks, with shot lengths constrained by statistics learned from professional edits. None of them needs a neural net; they map directly onto ffmpeg/OpenCV signals. Later learning-based work (2022, 2026) shows that even learned shot selection is only at about chance agreement with human editors, so a simple heuristic is a reasonable hackathon choice.

### Cited Findings
- Shrestha, de With, Weda, Barbieri, Aarts, "Automatic mashup generation from multiple-camera concert recordings", ACM MM 2010, pp. 541–550: a "Virtual Director" that combines the most desirable segments of several concert recordings into one stream, formalized as an optimization that maximizes the degree of fulfillment of requirements — [Tilburg Univ. record](https://research.tilburguniversity.edu/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/), [researchr](https://researchr.org/publication/ShresthaWWBA10)
- Its requirements are described by later work as cinematographic requirements "such as diversity or suitability of cut points from low-level features" — [Jiménez, Gómez, Llobera, VISAPP 2022](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- Shrestha's evaluation (per a search summary of the paper; full text not read): mashups rated for visual quality, content diversity and pleasantness by 40 subjects — [search summary of Tilburg record](https://research.tilburguniversity.edu/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/) (unverified, treat as secondary)
- Shrestha's thesis pipeline syncs recordings to a common timeline first; audio fingerprint and audio onset were found the most suitable sync methods — [TU/e record](https://research.tue.nl/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/) (via search summary)
- MoViMash (Saini, Gadde, Yan, Ooi, ACM MM 2012): online selection; "Shot transition and shot length distributions are learned from professionally edited videos"; adds view-quality assessment "to filter out shaky, occluded, and tilted videos"; first filters out clips with bad views at the current moment, then keeps a history of recent selections and favors clips with views dissimilar to recent picks — [MoViMash PDF](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- MoViMash favors video with low blurriness, low blockiness (good compression), good contrast and good illumination; it criticizes Shrestha for selecting mainly on video quality and computing diversity only against the last image of the previous selection (competitor's view) — [MoViMash PDF](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf) (via search summary; only page 1 extracted directly)
- MoViMash divides audience seats into six shooting locations and computes shot transition and shot length statistics from professional edits — [search summary citing MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- VISAPP 2022 (Jiménez et al.): splits editing into (1) sync via streaming tech, (2) choosing the cut position (they use PySceneDetect on professional edits to build training data), (3) choosing the next shot with an attention model on ImageNet/Places365 features. Best accuracy 0.388 (scaled dot-product attention, Places365 features), above random baselines (~0.10–0.25). Human study: 540 test examples, 32 AMT workers and 4 creative professionals; AMT workers preferred the model's frame over the professional ground truth in 47.4% of cases (46.67% with majority vote), professionals in 38.89% — [VISAPP 2022 PDF](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- VISAPP 2022 decouples shot duration from camera choice: "once the transition time is determined, the most suitable camera is selected" — [VISAPP 2022 PDF](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- "Multimodal Concert Video Editing: System Design and Exploratory Evaluation" (arXiv 2610.35816): beat-based cut timing, probabilistic camera selection with an interpretable scoring model over complete shot intervals, inputs include image sharpness across views; expert study on a four-camera concert gave "mixed assessments" and no numbers in the abstract — [arXiv abstract](https://arxiv.org/abs/2610.35816)
- Related: Arev et al. 2014 (sports/social cameras) maximize coverage of important content under cinematographic rules — [cited in VISAPP 2022](https://www.scitepress.org/Papers/2022/108476/108476.pdf); Ojala et al., "Automated Creation of Mobile Video Remixes", MUM 2014 — [Tampere repository](https://trepo.tuni.fi/bitstream/10024/128571/1/Automated_Creation_of_Mobile_Video_Remixes_OjalaEtAL_MUM_2014.pdf) (bot-blocked, not read)

### Inferences
- The recipe these papers share and that fits kru: (a) put all clips on one timeline, (b) fix cut times first (here: from the music beat grid, as in the 2026 paper), (c) for each slot pick the clip with the best quality score minus a penalty for repeating recent clips, (d) enforce min/max shot length. MoViMash's "filter bad views first, then rank" is a cheap two-stage rule: hard reject (too dark, too blurry, too shaky), then score.
- Because the VISAPP human study shows non-experts barely distinguish learned picks from professional picks, judges will not notice the difference between a heuristic and a learned selector; spend effort on sync and cut-on-beat instead.

### Gaps
- Exact Shrestha 2010 formulas, weights, shot-length bounds and user-test numbers: full text not accessed (ACM paywall; Tilburg page 403).
- MoViMash's learned shot-length distribution values (seconds) and its user study numbers: only page 1 of the PDF could be extracted.
- Ojala et al. MUM 2014 (Nokia/Tampere, likely beat-based mobile remixing) could not be read.

## 2. Beat / tempo / downbeat detection and choosing cut points

### Takeaway
The music track is known in advance, so beats and downbeats should be computed once offline and stored (JSON of times); runtime cost is then zero and any library is fine. Beat This! (CPU-capable, MIT, beats + downbeats) or madmom's DBN trackers are the accurate options; librosa's `beat_track` (beats only, no downbeats) is the lightest. Cut on beats, with shot length in whole beats/bars; downbeats (bar starts) make the strongest cut points.

### Cited Findings
- Beat This! (CPJKU, ISMIR 2024): predicts beats **and downbeats** without DBN post-processing; runs on CPU (`--gpu=-1`, falls back automatically); `pip install beat-this` (needs PyTorch ≥ 2.0); CLI `beat_this track.mp3 -o track.beats`; Python `File2Beats(checkpoint_path="final0", device="cpu", dbn=False)` returns `beats, downbeats`; code and weights MIT, but some training data has restrictive licenses; optional `--dbn` uses madmom — [beat_this README](https://github.com/CPJKU/beat_this)
- GlobalTap 2026 benchmark: madmom outperformed Beat This! on all five metrics against crowdsourced taps, but most of the gap disappears when other metrical levels/offbeat interpretations are accepted, i.e. the difference is mostly octave/phase choice — [GlobalTap arXiv 2611.11137](https://arxiv.org/pdf/2611.11137)
- madmom's default DBN minimum tempo is 55 BPM; 21% of SMC dataset tracks are below that and cannot be tracked at the correct tempo with defaults — [SMC failure-mode analysis, arXiv 2605.12287](https://arxiv.org/pdf/2605.12287)
- Failures on hard material are driven mainly by the activation function, not the DBN — [arXiv 2605.12287](https://arxiv.org/pdf/2605.12287)
- No direct published head-to-head of librosa vs madmom accuracy was found — [search, see arXiv 2605.12287 / 2611.11137 which omit librosa](https://arxiv.org/pdf/2605.12287)
- The 2026 concert-editing system uses beat-based cut timing — [arXiv 2610.35816](https://arxiv.org/abs/2610.35816)

### Inferences
- Precompute once, on the laptop, for the single demo track: `beat_this track.mp3 -o track.beats` (or madmom `DBNDownBeatTrackingProcessor`), then commit `track.beats.json = { bpm, beats:[s], downbeats:[s] }` next to the asset. This removes PyTorch/madmom from the runtime worker entirely, which matters for Vercel (250 MB bundle limit, see §6). Sanity check by ear: render a click track over the mp3 with ffmpeg and listen.
- librosa (unverified from docs, from general knowledge): `tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units='time')` implements Ellis 2007 dynamic-programming beat tracking and returns no downbeats; downbeats can be approximated by taking every 4th beat starting at the beat with the strongest low-frequency onset. Good enough for a 4/4 royalty-free EDM/pop track.
- Cut-point rule for a 15 s edit: at 120 BPM a beat is 0.5 s, a bar 2 s. Use shots of 2 or 4 beats (1–2 s) in the build, 1 bar default, cut only on downbeats for the "drop" moment, and allow 1-beat shots only for a short flurry. Snap every planned cut to the nearest beat time and round to a frame (1/30 s); rounding error ≤ 16.7 ms, below audible-visual sync tolerance.
- Onsets/energy peaks (e.g., `librosa.onset.onset_detect`) are useful only for an unknown track; with a known track, the beat grid is more stable than onsets.

### Gaps
- librosa API pages returned 404 on the URLs tried; exact `beat_track` defaults (hop_length, start_bpm, tightness) not verified here.
- No CPU timing numbers found for Beat This! or madmom; irrelevant if precomputed.
- Essentia and aubio were not researched (budget); both are known C/C++ options but nothing sourced here.

## 3. Syncing clips that should already be aligned

### Takeaway
Server-clock sync puts clips within tens to hundreds of ms; audio cross-correlation of the ambient concert sound between clips can refine this to about 10 ms (audio-offset-finder claims ~0.01 s), but only when the clips actually share a loud common sound (PA music). Search only a small window (±0.5 s), use a confidence score, and fall back to the server-clock offset when confidence is low.

### Cited Findings
- BBC audio-offset-finder: cross-correlates standardized MFCCs, robust to encoding/compression noise; resamples to 8000 Hz by default (`--sr`), search step `--resolution` default 128 samples (= 16 ms at 8 kHz); typical accuracy "within about 0.01s"; outputs a "standard score": >10 likely correct (unless repeated sections), <5 unlikely, check manually; score depends on analysed length; `--trim` limits search to first n seconds, recommended ≥ 2× max expected offset; CLI `audio-offset-finder --find-offset-of a.wav --within b.wav` → `Offset: 12.26 (seconds)  Standard score: 28.99`; needs FFmpeg — [audio-offset-finder README](https://github.com/bbc/audio-offset-finder)
- syncstart: extracts a segment with ffmpeg (default `--take` 20 s), optional z-score normalize (`-n`), denoise (`-d`), lowpass (`-l`, e.g. 300 Hz), computes offset by FFT cross-correlation (scipy fft/ifft); `-q` prints CSV (file to advance, seconds); Python `from syncstart import file_offset`; no numeric accuracy given — [syncstart README](https://github.com/rpuntaie/syncstart)
- Shrestha's thesis found audio fingerprinting and audio onsets most suitable for synchronizing concert recordings — [TU/e record](https://research.tue.nl/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/) (via search summary)
- VISAPP 2022 syncs via the streaming infrastructure rather than content analysis — [VISAPP 2022 PDF](https://www.scitepress.org/Papers/2022/108476/108476.pdf)

### Inferences
- Recipe (numpy only, no extra deps): extract mono 8 kHz PCM per clip with `ffmpeg -i clip -vn -ac 1 -ar 8000 -f s16le -`; band-pass 100–2000 Hz or use the onset-strength envelope (spectral flux) instead of raw samples (more robust to phone AGC and crowd noise); pick a reference clip (highest RMS / longest); for each other clip compute `xcorr = irfft(rfft(a)*conj(rfft(b)))` over the overlapping 10 s, restrict lags to ±500 ms (the expected drift), take the peak. Confidence = (peak − mean)/std of the correlation in the window (same idea as audio-offset-finder's standard score); accept if > ~8–10, else keep offset 0 (trust the server clock). Cost: microseconds per clip at 8 kHz × 10 s; total well under 1 s for 20 clips.
- Use the server's per-clip start time first: in kru, `drop_clips` rows plus the client-reported recording start relative to `starts_at` (if the frontend sends it) give the coarse offset; cross-correlation only refines it.
- Precision needed: at 30 fps one frame is 33 ms; ±1 frame error is invisible across a camera cut because the audio under the video is the replaced music track, not the clip audio. So even the fallback (server clock, ±100 ms) is acceptable for a beat-cut montage; refinement mainly matters if the clip's own audio is kept.
- Noisy-audio fallback: if all pairwise confidences are low (crowd noise, clipping), skip sync entirely; with cuts on music beats and the music track replacing clip audio, viewers cannot perceive 100–200 ms of desync between angles.

### Gaps
- No published precision figures for phone-to-phone concert sync with heavy crowd noise; audio-offset-finder's 0.01 s claim is from its README, not a benchmark on concert UGC.
- Effect of iOS/Android AGC and noise suppression on cross-correlation not researched.

## 4. Per-segment quality scoring computable locally

### Takeaway
Use cheap, face-free signals: brightness (mean luma) and its clipping, sharpness/blur, shake (inter-frame motion), and audio loudness. ffmpeg alone provides most of them in one pass (`signalstats`, `blurdetect`, `scdet`), at about 1.5 s per 15 s clip when sampled at 5 fps on a downscaled copy. Normalize each signal per drop (z-score or rank across clips at the same time slot) rather than with absolute thresholds, plus a few hard-reject thresholds.

### Cited Findings
- ffmpeg `blurdetect` options and defaults (ffmpeg 9.1): `high` 0.117647, `low` 0.0588235 (Canny-style thresholds, 0–1), `radius` 50, `block_pct` 80, `block_width`/`block_height` −1, `planes` 1; per-frame metadata `lavfi.blur` (higher = blurrier) — [local `ffmpeg -h filter=blurdetect`, ffmpeg 9.1](https://ffmpeg.org/ffmpeg-filters.html#blurdetect)
- ffmpeg `signalstats`: generates per-frame stats (e.g. `lavfi.signalstats.YAVG`, plus YMIN/YMAX, saturation etc.), optional `stat=tout+vrep+brng` analyses — [local `ffmpeg -h filter=signalstats`](https://ffmpeg.org/ffmpeg-filters.html#signalstats)
- ffmpeg `scdet`: scene-change score with `threshold` default 10 (0–100), `sc_pass` default false — [local `ffmpeg -h filter=scdet`](https://ffmpeg.org/ffmpeg-filters.html#scdet)
- Local measurement: `ffmpeg -i clip.mp4 -vf "fps=5,scale=360:-2,signalstats,blurdetect,metadata=print:file=m.txt" -f null -` on a 15 s 720x1280 clip took 1.54 s wall on an Apple M5; output lines like `lavfi.signalstats.YAVG=126.27`, `lavfi.blur=4.59` — local benchmark, this session (synthetic testsrc2 content)
- `vidstabdetect` is not compiled into the Homebrew ffmpeg 9.1 used here ("Unknown filter") — local check, this session
- auto-editor's `motion` edit method uses a total-motion threshold (e.g. `--edit motion:threshold=0.02`) and `audio` loudness thresholds (e.g. `audio:-19dB`) — [auto-editor README](https://github.com/WyattBlue/auto-editor)
- MoViMash rejects shaky, occluded and tilted views before ranking, and ranks by blur, blockiness, contrast, illumination — [MoViMash PDF](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)

### Inferences
- Per clip, per 0.2 s sample (5 fps), at 360 px wide:
  - `bright = YAVG/255`; penalty if < 0.12 (black frame/pocket) or > 0.9 (blown out). Concert footage is dark, so rank, don't hard-threshold near the middle.
  - `sharp = −lavfi.blur` (or in Python: variance of the Laplacian, `cv2.Laplacian(gray, cv2.CV_64F).var()`; a common rule of thumb is < ~100 = blurry at full res, but it scales with resolution and content, so z-score per drop instead).
  - `shake = mean |frame_t − frame_{t−1}|` on a 64x114 grayscale thumbnail (ffmpeg `tblend=all_mode=difference,signalstats` → YAVG of the difference), or OpenCV `calcOpticalFlowFarneback` mean magnitude on 160 px frames. High global motion = shaky phone or a whip pan.
  - `loud = RMS dB of the clip audio` in the slot (`astats` or numpy); a very low value can indicate a covered mic/pocket.
  - `stage_hint` (optional, face-free): fraction of bright saturated pixels (stage lights) — a crude "pointing at stage" signal.
- Score per (clip, slot): `S = 1.0·z(sharp) + 0.7·z(bright_ok) − 1.0·z(shake) + 0.3·z(loud)`; hard reject if brightness < 0.08, or shake z > 2.5, or the clip doesn't cover the slot. Weights are starting points to tune on the first rehearsal drop, not sourced values.
- Total analysis budget: ~1.5 s per clip single-process; 20 clips in parallel on a laptop (8–10 cores) ≈ 3–5 s; on a 1 vCPU Vercel function serially ≈ 30+ s, which is too much: there, sample at 2–3 fps and 240 px, or skip analysis and only check that the file decodes and its mean brightness.

### Gaps
- No sourced absolute thresholds for Laplacian variance or blurdetect values on dark concert phone footage; must be calibrated on real test clips.
- Whether the ffmpeg-static npm binary includes libvidstab (for `vidstabdetect`) was not verified.

## 5. Selection algorithm: greedy vs DP/Viterbi

### Takeaway
With cut times fixed by the beat grid, selection is a small sequence-labeling problem: T slots (≈ 8–15) × N clips (≤ 20). A Viterbi/DP over (slot, clip) with a switching reward/penalty and a "no immediate repeat / recently used" penalty is exact and runs in microseconds (O(T·N²) ≈ 6,000 ops). A greedy MoViMash-style pick with a history penalty is almost as good and simpler.

### Cited Findings
- Shrestha 2010 solves mashup composition as an optimization maximizing requirement fulfillment (global/offline) — [Tilburg record](https://research.tilburguniversity.edu/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/), [VISAPP 2022 description](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- MoViMash is online, history-based: filter bad views, then favor views dissimilar to recent selections; shot-length and transition distributions learned from professional edits — [MoViMash PDF](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- VISAPP 2022: shot duration decided first, then camera choice per transition — [VISAPP 2022 PDF](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- 2026 system: scoring model chooses views over complete shot intervals, cuts on beats — [arXiv 2610.35816](https://arxiv.org/abs/2610.35816)

### Inferences
- Plan (offline, everything in seconds on the output timeline):
  1. `slots`: from precomputed beats, build shot boundaries inside the 15 s window: default 1 bar (4 beats), shorter (2 beats) in the last third for energy, first shot 1–2 bars. Clamp each shot to [0.8 s, 3.0 s].
  2. `Q[t][c]` = mean quality score of clip c over slot t (−∞ if c doesn't fully cover slot t after its sync offset, or is hard-rejected).
  3. DP: `V[0][c] = Q[0][c]`; `V[t][c] = Q[t][c] + max_c' (V[t−1][c'] − λ·[c'==c] − μ·recent(c, c'))`; back-track. λ (same-clip penalty) ≈ 1.0 z-units makes consecutive repeats rare; to forbid them set λ = ∞. Add a usage term `−ν·count(c)` (approximate in greedy form) to spread credit across fans — useful product-wise since `used_in_edit` is shown to fans.
  4. Diversity constraint for kru: prefer covering as many distinct `profile_id`s / squads as possible: with T ≈ 10 slots and up to 20 clips, a greedy "best unused clip first, then best overall" already gives maximal coverage.
- Greedy pseudocode (sufficient for a hackathon):
  ```
  used = {}
  for t in slots:
      cands = [c for c in clips if covers(c, t) and not rejected(c, t) and c != prev]
      best = argmax_c Q[t][c] - 0.8*used.get(c, 0)
      plan.append((t, best)); used[best] += 1; prev = best
  ```
- Within a chosen clip, take the source segment at the same absolute time (true multicam, keeps time continuity) rather than the "best moment" from elsewhere; that's what makes the DROP feel simultaneous.

### Gaps
- No open-source implementation of a concert-specific Viterbi selector was found within budget; pseudocode above is derived, not copied.

## 6. ffmpeg implementation and render time

### Takeaway
One ffmpeg invocation can do everything: N trimmed inputs (`-ss`/`-t` per input), per-segment `fps=30,scale…crop` to 1080x1920 (blurred-background fill for landscape), the `concat` filter (not the concat demuxer, because inputs are mixed webm/mp4 with VFR), music via `atrim/afade/loudnorm`, libx264 `veryfast`/CRF ~21, `yuv420p`, `+faststart`. A 15 s, 10-shot render measured 9.8 s wall multithreaded and 15.2 s single-threaded on an Apple M5 (synthetic content). On a Vercel Hobby function (1 vCPU, 2 GB, 300 s max) expect a few times the single-thread figure — inside the budget but with less margin.

### Cited Findings
- `concat` filter options (ffmpeg 9.1): `n` (segments, default 2), `v` (video streams, default 1), `a` (audio streams, default 0), `unsafe` default false — [local `ffmpeg -h filter=concat`](https://ffmpeg.org/ffmpeg-filters.html#concat)
- `xfade`: two inputs (`main`, `xfade`), `transition` default `fade` with ~58 types (fade, wipeleft, slideleft, circlecrop, fadeblack, dissolve, pixelize, …), plus duration/offset options — [local `ffmpeg -h filter=xfade`](https://ffmpeg.org/ffmpeg-filters.html#xfade)
- `loudnorm` (EBU R128): defaults `I` −24 LUFS, `LRA` 7, `TP` −2 dBTP; supports two-pass via `measured_I/LRA/TP/thresh`, `offset`, `linear` default true, `print_format` json/summary — [local `ffmpeg -h filter=loudnorm`](https://ffmpeg.org/ffmpeg-filters.html#loudnorm)
- Local benchmark (this session, Apple M5, ffmpeg 9.1): 10 inputs (4 portrait H.264 mp4, 1 landscape VP8 webm, 720p, 2.5 Mbps, synthetic testsrc2 + sine), each 1.5 s via input `-ss/-t`; per-segment `fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,format=yuv420p`; landscape segments `split` → `boxblur=20:5` background + `scale=1080:-2` foreground + `overlay=(W-w)/2:(H-h)/2`; `concat=n=10:v=1:a=0`; music `atrim=0:15,afade=t=in:d=0.5,afade=t=out:st=14:d=1,loudnorm=I=-14:TP=-1.5:LRA=11`; `-c:v libx264 -preset veryfast -crf 21 -profile:v high -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -movflags +faststart`. Result: 1080x1920, 30 fps, 15.000 s. Time: **9.82 s wall** (21.5 s user) default threads; **15.2 s wall** with `-threads 1 -filter_complex_threads 1` — local benchmark, this session
- Vercel Functions (fluid compute): Hobby max duration 300 s (default and max), Pro/Enterprise 300 s default / 800 s max; memory Hobby 2 GB / 1 vCPU, Pro up to 4 GB / 2 vCPU; bundle 250 MB uncompressed (500 MB Python; "large functions" beta up to 5 GB); request body 4.5 MB; response body 4.5 MB unless streamed — [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
- Vercel recommends serving large files (video) from storage and returning a URL instead of proxying through the function — [Vercel Functions limits](https://vercel.com/docs/functions/limitations)

### Inferences
- Concat **filter** over concat **demuxer**: the demuxer requires identical codec parameters across files (stream copy); kru mixes VP8/VP9 webm and H.264 mp4 with variable frame rate, so re-encode through the filter graph. `fps=30` per segment normalizes VFR; `setsar=1` and identical `format` are required for concat.
- Trim accuracy: input-side `-ss` before `-i` with re-encode is frame-accurate in modern ffmpeg (decodes from the previous keyframe and discards). For webm with sparse keyframes it costs extra decode; alternatively use `trim=start=..:end=..,setpts=PTS-STARTPTS` in the graph on a single input per clip (decode each clip once, `split` it if used in several slots).
- Cut on the beat: segment k's output start = `beat_times[i_k] − beat_times[i_0]`; compute each segment's duration as the difference of frame-rounded output timestamps (round to 1/30 s cumulatively, not per segment, to avoid drift).
- Landscape clips: blurred-background fill keeps the whole stage; center crop of a 16:9 frame to 9:16 keeps only ~32% of width. Prefer fill for landscape, crop for portrait. A cheaper blur is `scale=270:480,boxblur=10,scale=1080:1920` (blur at low res).
- Transitions: hard cuts on the beat are the genre norm; `xfade` needs chained pairs with explicit offsets and identical size/fps, and shortens total duration by the fade length each time — skip it, or only fade to black at the end (`fade=t=out:st=14.5:d=0.5`).
- Platform loudness: Instagram/TikTok/YouTube normalize roughly around −14 LUFS (commonly cited; not sourced here). Since the music track is fixed, run loudnorm two-pass once offline on the mp3 and store a pre-normalized asset; at render time just `afade` (saves time and avoids single-pass loudnorm pumping).
- Labels: kru rules require an "AI edit" label on AI-generated content; a `drawtext` overlay is possible but needs a font file shipped with the worker (design tokens: Schibsted/Bricolage).
- Vercel: ffmpeg-static (~70–80 MB binary, unverified) fits the 250 MB bundle; 2 GB RAM is probably enough for a 1080x1920 graph with ~10 decoders (not measured). Clips must be downloaded from Supabase Storage to `/tmp` first (20 × ~5 MB). With 1 vCPU, expect roughly 20–45 s render (extrapolated from the 15.2 s single-thread M5 figure; Vercel vCPUs are likely slower per core) plus download/upload; fits 300 s but use `-preset ultrafast`/`superfast` and CRF ~23 as a safety margin. Laptop worker is faster and the safer choice for the demo.

### Gaps
- No public benchmark of ffmpeg-static on Vercel 1 vCPU was found; the 20–45 s figure is extrapolation.
- Peak RAM of the filter graph was not measured.
- Benchmark used synthetic content; real night-concert footage (noisier, darker) changes encode time somewhat.

## 7. Open-source projects to borrow from

### Takeaway
No found project does exactly "multicam concert + beat-synced auto-edit" off the shelf. Borrow pieces: Beat This!/madmom for the beat grid, audio-offset-finder/syncstart for sync, auto-editor's loudness/motion analysis idea, PySceneDetect for detecting cuts in footage, and plain ffmpeg filter graphs for render.

### Cited Findings
- auto-editor: CLI that auto-edits by audio loudness (default) or motion (`--edit motion:threshold=0.02`), combinable (`--edit "(or audio:0.03 motion:0.06)"`), exports to Premiere etc.; written in Nim; Unlicense; no beat-sync or multicam mentioned — [auto-editor README](https://github.com/WyattBlue/auto-editor)
- PySceneDetect is used by VISAPP 2022 to find cut positions in professionally edited concert videos — [VISAPP 2022 PDF](https://www.scitepress.org/Papers/2022/108476/108476.pdf)
- Beat This! (beats + downbeats, MIT, CPU) — [beat_this README](https://github.com/CPJKU/beat_this)
- audio-offset-finder (BBC) — [README](https://github.com/bbc/audio-offset-finder); syncstart — [README](https://github.com/rpuntaie/syncstart)

### Inferences
- Minimal runtime stack for the worker: Node + ffmpeg-static (+ ffprobe-static) for decode/analysis/render, and a few dozen lines of JS for the DP and for cross-correlation (or skip cross-correlation, see §3). Python (numpy/OpenCV/librosa) only on the laptop for the one-time beat precompute. This keeps the Vercel route viable and avoids a Python runtime.
- Project rule (Art. 5.2): code must be written at the event; these projects are references and CLI tools, not code to copy.

### Gaps
- moviepy beat-sync examples and specific "beat cut" scripts were not researched within the tool budget.
- Essentia, aubio and madmom's current maintenance/install status on Python 3.12+ not checked (madmom historically has install issues on new Python versions — unverified).
