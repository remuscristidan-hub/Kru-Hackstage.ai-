# Editing craft for short vertical multi-angle fan concert videos (rules for an automatic editor)

Scope: 10–20 phones film the same 15 s moment in sync, vertical, 720p. An automatic editor cuts them into one 9:16 video over a music track, for TikTok, Reels and Shorts. Every claim below has an inline source. Where the source is a vendor blog or a search-result summary rather than a primary page, it says so. Older (pre-2023) or anecdotal claims are marked **[older]** or **[anecdotal]**.

Signal legend for the algorithm: **[simple]** means the rule needs only cheap local signals (audio beat/onset, frame brightness, sharpness, motion, edge density, SSIM between frames, clip metadata). **[semantic]** means it needs scene understanding (what is in the frame: stage vs crowd, a face, a reaction). The project rule is no real faces or voices sent to cloud AI, so **[semantic]** rules must either run locally or be dropped.

---

## 1. Ideal total length (15 s vs 20–30 s): completion, rewatch and loop evidence

### Takeaway
The data on very short TikToks is weak but points one way. 0–10 s videos get the highest completion rate and the highest reach per follower, and completion falls roughly linearly as length grows. Engagement (likes and comments) peaks at 30–90 s. A 10–15 s cut of a single moment suits completion and looping. There is no reliable evidence that stretching this content to 20–30 s helps. On Shorts, every replay now counts as a view, which rewards short, loopable clips in the public view count.

### Cited Findings
- Fanpage Karma, 32,000 TikToks from one month (publication date not shown on the page): 0–10 s videos "achieve the highest completion rate by far" and the highest average reach per follower. Completion "decreases linearly as the video length increases". 30–90 s videos get "the highest interaction rates", about 2× very short or very long ones. 72% of TikToks are under 60 s, and 10–30 s is the most-posted bucket. The page gives no numbers per bucket; those are only in charts. — [Fanpage Karma](https://www.fanpagekarma.com/insights/optimal-tiktok-video-length/)
- A vendor analysis (Opus Pro, updated Nov 2025) puts the completion "sweet spot" at about 21–34 s and the most total watch time at 31–60 s. It's a vendor source and the method isn't public. This contradicts Fanpage Karma's finding that 0–10 s is best for completion. — [Opus Pro (via search summary)](https://www.opus.pro/blog/tiktok-length-format-retention-data)
- Often-quoted figures like "89% completion for 7 s clips" come from TT Calculator. Its own methodology note calls them "representative benchmark estimates", not study output, so treat them as unverified. — [TT Calculator (via search summary)](https://ttcalculator.net/data/engagement/completion-rate-by-video-length/)
- YouTube Shorts: since 31 Mar 2025, a view counts "the number of times that a Short starts to play or replay, with no minimum watch time". Monetization and YPP eligibility still use "engaged views". — [YouTube Help](https://support.google.com/youtube/answer/10059070?hl=en); [9to5Google](https://9to5google.com/2025/03/26/youtube-shorts-views-metric/)
- CapCut's 2026 guide says platforms have not stated that loop count alone raises recommendation weight. It suggests reading replays together with retention. — [CapCut (via search summary)](https://www.capcut.com/create/short-form-video-loop-count)
- TikTok's official ads best-practices page doesn't give a recommended length. — [TikTok Ads Help](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)

### Inferences
- Target a 15 s output, which equals the source footage. The 10–15 s band sits in the highest-completion, highest-reach bucket on the best available (weak) data. Going to 20–30 s would mean repeating the same 15 s moment or adding slow motion, which adds no new content.
- With a 15 s output, completion and loop replays are the main levers. Use loopability (section 6) as a design goal in place of length.
- If a longer version is ever wanted, for example for the artist's own account, 30 s only makes sense with two different drop moments. That's out of scope for one DROP.

### Gaps
- I found no official TikTok, Meta or YouTube number for completion rate by length. All length data comes from vendors.
- I found no data specific to music or concert content on length.

---

## 2. The hook: the first 0.5–2 s

### Takeaway
Official platform guidance puts the core proposition in the first 2–3 s. For ads, TikTok says impact is concentrated in the first 6 s. Applied to a concert clip, frame 1 should already show the payoff: the strongest, brightest, most energetic shot, ideally on or right before a musical accent. A slow build is the wrong opening.

### Cited Findings
- TikTok: "Introduce your content proposition in the first 3 seconds for better recall and awareness"; "Prioritize your hook in the first 6 seconds". — [TikTok Ads Help: Creative best practices](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)
- TikTok Creative Codes: most ad-recall impact happens within the first 6 s. TikTok Creative Center material says studies point to the first 2 s as especially important for recall. — [TikTok Creative Codes PDF (via search summary)](https://ads.tiktok.com/business/library/Creative_Codes_ENG.pdf)
- Meta (secondary sources): showing brand and main message within the first 5 s makes a video 1.7× more likely to rank in the top 20% for purchase intent. Reels creative that is 9:16, sound-on and in the safe zone, with at least one extra element such as an "early hook", drove 68% of delivery, more than 2× non-performant Reels. — [Adobe blog on Meta Reels practices](https://blog.adobe.com/en/publish/2024/11/04/unlock-potential-reels-best-practices-for-creative-success-using-adobe-creative-cloud); [Search Engine Land](https://searchengineland.com/meta-ads-vertical-video-formats-452902)
- Vendor claim, unverified **[anecdotal]**: "outcome-first" openings performed best in one vendor's dataset, and the algorithm's first decision comes at about 1.5 s. — [Opus Pro (via search summary)](https://www.opus.pro/blog/viral-tiktoks-first-3-seconds-2026)

### Inferences
- **Rule H1 [simple]:** shot 1 is the highest-scoring clip overall (sharpness × brightness × stability × motion energy), not the first clip in time order.
- **Rule H2 [simple]:** the first cut should land at or before about 1.0–1.5 s, on a beat. Showing that this is a multi-angle edit early is the format's distinctive feature. This is an inference from the 1–3 s hook guidance plus the ~2 s shot lengths in section 3.
- **Rule H3 [simple]:** if the music track has a drop or strong accent, align the start of the output so that an accent falls within the first ~0.5 s. A fade-in from silence or black wastes the hook window.
- **Rule H4 [semantic, optional]:** prefer a stage-facing shot with visible lights or performer for shot 1. A dense crowd shot works only if it's bright and moving. Without semantic signals, use "high brightness variance + high motion" as a proxy.

### Gaps
- I found no primary source on how pro editors open festival aftermovies. A search for aftermovie editor interviews returned only narrative and documentary editing material.

---

## 3. Cut rhythm: beats vs downbeats/bars, shot lengths, pacing curve, holding shots

### Takeaway
Live-performance editing measured from professional TV edits gives an average shot length of **~2.2–2.4 s for dance/high-energy** material and **~3.5 s for solo singing**. Sports "sub-camera" shots run 1.5–8 s. Music videos are usually beat-synchronized and often average about 2 s per shot. A workable default is to cut on beats and mostly on bar or half-bar boundaries, with occasional 2-beat or 2-bar shots for variety. Hold longer on the best-quality shot or a peak moment.

### Cited Findings
- MoViMash (ACM MM 2012) **[older]** measured five professionally edited, TV-aired live-performance videos (210–300 s each). Dance videos averaged "around 2.3 seconds" per shot, with all five between 2.2 and 2.4 s. Solo singing averaged "around 3.5 seconds". The authors conclude that shot length depends on performance type and is consistent within a type. — [Saini et al., MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- MoViMash's learned shot-length distribution (emission matrix, units 1–7; the extracted text doesn't state the unit) shows center-near shots running longest (mass at 4–6) and side or far shots short (mass at 1–3, never 7). In their words: "center videos are generally selected for longer duration while the left and right videos for relatively smaller duration". — [MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- MoViMash shot-length formula: L = (1−ς)·L_expected + ς·L_bonus·(score_best − score_second), with L_bonus = 25 and ς = 0.1 working well. "A higher quality video is generally selected for longer time." — [MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Broadcast sports (Wang et al. 2008, cited in MoViMash) **[older]**: main-camera shots run 4–24 s, sub-camera shots 1.5–8 s. — [MoViMash §2](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Concert multicam auto-editor (Schiweck et al., arXiv Oct 2026, single-concert pilot, 3 expert raters). Tempo-based target shot lengths: 10–15 s below 90 BPM, 6–10 s at 90–130 BPM, 3–6 s above 130 BPM. Cuts fall on every 4th tracked beat, assuming 4/4. The authors admit this doesn't detect true downbeats or phrasing. Their automatic edits averaged 7.09 s per shot against 12.99 s for the human reference. These numbers are for full-length concert video, not short-form. — [Schiweck et al., arXiv:2610.35816](https://arxiv.org/abs/2610.35816)
- Music videos: in one dataset, shot changes sync with the beat in about two thirds of clips (329 music videos). Genre affects pace, with shorter shots for reggaeton than for country. — [arXiv:2108.00970 (via search summary)](https://arxiv.org/abs/2108.00970)
- A case study of one 2016 pop music video found an average shot of about 2 s, with close shots most common. **[single-video]** — [Doxa Comunicación (via search summary)](https://doaj.org/article/81ae4b0f49464cc59acb7565f5d65055)
- Sound On Sound rule of thumb **[anecdotal]**: in 4/4 music, mostly beat-aligned cuts, with occasional 2-beat or 2-bar shots to avoid monotony. Break the pattern when a section is frantic or interest is fading. Cutting off the beat shifts attention between sound and image. A slower example holds about 3.5 bars. — [Sound On Sound (via search summary)](https://www.soundonsound.com/node/4905278)
- Live concert directing: cut camera changes on the beat. **[anecdotal]** — [PremiumBeat (via search summary)](https://www.premiumbeat.com/blog/wp-json/wp/v2/posts/111676)
- Creative Cow editor **[anecdotal]**: don't impose music-video tempo on concert footage. Let the material and the music set the pace. — [Creative Cow (via search summary)](https://creativecow.net/forums/thread/music-editing-2/)
- Murch's Rule of Six ranks what a cut must satisfy: Emotion 51%, Story 23%, Rhythm 10%, Eye-trace 7%, 2D plane 5%, 3D space 4%. Never sacrifice a higher item for a lower one. The percentages are admittedly arbitrary. Commentators note eye-trace may matter more in fast online video. — [StudioBinder](https://www.studiobinder.com/blog/walter-murch-rule-of-six/); [No Film School](https://nofilmschool.com/2016/11/6-rules-good-cutting-according-oscar-winning-editor-walter-murch)

### Inferences (converted to numbers for a 15 s output)
At 120 BPM, 1 beat = 0.5 s and 1 bar (4/4) = 2 s, so 15 s ≈ 7.5 bars. At 128 BPM (typical EDM/pop), 1 bar = 1.875 s, so 15 s = 8 bars.
- **Rule R1 [simple]:** detect beats and downbeats on the final music track, not the noisy phone audio. Every cut lands on a beat (±1 frame at 30 fps ≈ 33 ms).
- **Rule R2 [simple]:** the default shot length is 1 bar (≈1.9–2.0 s at 120–128 BPM). This matches the measured 2.2–2.4 s ASL for high-energy live performance. Allowed shot lengths: {2 beats, 1 bar, 2 bars}. Weight them roughly 20% / 60% / 20%; these weights are my inference, untested.
- **Rule R3 [simple]:** 15 s at about 2 s per shot gives **6–9 shots**. Fewer than 5 feels like a single-phone video. More than ~12 (average under 1.25 s) risks becoming the "music-video tempo on concert footage" that editors warn about.
- **Rule R4 [simple], pacing curve:** hook shot (1 bar) → build (1–2 bar shots) → around the musical peak/drop, cut faster (2-beat shots for 1–2 bars) → **hold the single best shot for 2 bars after the peak** → final shot sets up the loop (section 6). This follows the "break the pattern when frantic" and "longer holds on higher quality" rules above.
- **Rule R5 [simple]:** extend a shot (up to 2 bars) when its quality score clearly beats the runner-up. This is MoViMash's bonus-length idea. Shorten it to 2 beats when the best remaining option is mediocre.
- **Rule R6 [simple]:** prefer cutting on downbeats (beat 1) or beat 3. Cut on off-beats only inside a "fast" section.

### Gaps
- I couldn't retrieve Karen Pearlman's *Cutting Rhythms* or Murch's text directly for rhythm specifics beyond the Rule of Six.
- I found no measured ASL for TikTok/Reels concert edits specifically.
- The unit of MoViMash's emission matrix (1–7) isn't stated in the extracted text. Seconds is plausible but unconfirmed.

---

## 4. Angle selection in multicam concert editing

### Takeaway
The best evidence comes from automated concert-mashup research. **Never repeat the same camera or angle class back-to-back.** Score the next shot by quality plus diversity against recent history. Use center/near as the "home" shot, cut away to side and far shots briefly, then return. Avoid near-identical framings, which create jump cuts. When only 2–3 clips are good, quality beats diversity.

### Cited Findings
- MoViMash's transition matrix, learned from professional TV edits, has 0 on the diagonal: no transition from one class to the same class among Center/Right/Left × Near/Far. Strong returns to the center-near hub: CF→CN 0.6, RN→CN 0.5, LN→CN 0.4. From CN the most likely next class is CF (0.4). — [MoViMash eq. 7](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- MoViMash diversity: store the history of recent selections (a snapshot plus how long each was on screen). Penalize candidates whose current frame is similar to recent ones, using SSIM. Final score = equal weights of quality, diversity and (1 − shakiness). "User interest decreases with time over which the user watches same or similar content." — [MoViMash §3.6–3.7](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- When quality is skewed (only 2–3 good clips), users preferred the quality-only mashup over the diversity-seeking one. The authors say to weight quality above smooth transitions in that case. Diversity works best when many clips are of similar quality. — [MoViMash §4.3](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- In MoViMash's study (17 users, 3 night-time performances, 5–12 phones each), the human-edited version scored lowest. The editor said their techniques "assume availability of high quality videos" and struggled with shaky, varied phone footage. Users valued "complete coverage (from many angles), smooth shot transitions, less occlusion, and balanced camera selection". **[older, small study]** — [MoViMash §4.3](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- MoViMash notes that semantic moments ("celebrity appearance, funny behavior by crowd, interesting gestures and expressions by audiences") are hard to detect automatically. — [MoViMash §4.3.2](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Shrestha et al. 2010 derived mashup requirements from focus groups, interviews with professional editors and film-grammar literature, then optimized for them. MoViMash criticizes it for comparing only the last frame of one shot with the first frame of the next, with no selection history. **[older]** — [Shrestha et al. (Tilburg record)](https://research.tilburguniversity.edu/en/publications/automatic-mashup-generation-from-multiple-camera-concert-recordin/); [MoViMash §2](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Schiweck et al. 2026: the selection excludes the previous camera (no immediate repeat). Experts criticized unmotivated audience shots but praised motivated audience reactions, for example after a peak. The authors don't support a blanket ban on audience views. Score-driven selection showed no overall advantage over random selection in their single recording. — [arXiv:2610.35816](https://arxiv.org/abs/2610.35816)
- 30-degree rule: between successive shots of the same subject at the same shot size, the camera should move at least 30° around the subject, otherwise the cut reads as a jump. A related idea: a focal-length change under about 20 mm at the same angle reads the same way. Some schools also require a change in shot size. — [Wikipedia: 30-degree rule](https://en.wikipedia.org/wiki/30-degree_rule); [Wikipedia: Jump cut](https://en.wikipedia.org/wiki/Jump_cut)
- Classic concert practice **[anecdotal]**: after a solo, cut to audience clapping or cheering. Use a face shot to cover a transition. — [Sound On Sound: Faking a multi-camera shoot](https://www.soundonsound.com/techniques/faking-multi-camera-shoot)

### Inferences
- **Rule A1 [simple]:** never use the same clip twice in a row. Prefer not to reuse a clip within the last 3 shots. With 6–9 shots and 10–20 clips this is almost always possible.
- **Rule A2 [simple], anti jump cut:** reject a candidate if SSIM or a perceptual-hash similarity to the outgoing frame is above a threshold. This is the automatic stand-in for the 30-degree rule, since we can't measure the angle. The threshold needs tuning; no source gives a number for SSIM.
- **Rule A3 [simple], wide/close alternation proxy:** estimate "near vs far" from the stage's apparent size, i.e. the size of the brightest region or edge-dense region. Alternate classes in the MoViMash pattern: a hub of the best near/center shot, short cutaways to far or side shots, then back. Without semantic labels, a crude left/center/right proxy is the horizontal position of the brightest blob (the stage lights).
- **Rule A4 [simple]:** the diversity term is the sum over history of similarity × on-screen time (MoViMash eq. 16). Final score = quality + diversity + stability with equal weights. If fewer than ~3 clips pass the quality filter, raise the quality weight and allow repeats with at least 1 shot in between.
- **Rule A5 [semantic], crowd/reaction shots:** use a crowd or reaction shot only right after a musical peak (motivated). Never use one as the hook, and never more than 1–2 per 15 s; the count is an inference. Telling crowd from stage needs scene classification. A local proxy: the "crowd" clip has low stage-light brightness and high mid-frame motion. Faces must not go to cloud AI.

### Gaps
- I found no published numeric threshold for "too similar" framings between two phone clips.
- I found no 2023–2026 professional source specific to vertical multi-phone concert edits. The core academic evidence is from 2010–2012 (MoViMash, Shrestha) plus one 2026 pilot.

---

## 5. Transitions: hard cuts vs effects

### Takeaway
Hard cuts on the beat are the default and the safest choice. Zoom-punch, whip and speed-ramp transitions are common on TikTok. Sources agree they only work when locked to a musical accent. Generic 3D transitions and slow cross-dissolves read as amateur or "time passing", so avoid them. No neutral 2024–2026 source ranks which effects are currently "cheap".

### Cited Findings
- TikTok's official guidance only says to "use transitions, stickers, and graphics" to retain engagement, without specifics. — [TikTok Ads Help](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)
- Hard cuts suit short-form clips where clarity and speed matter most. **[vendor]** — [CapCut](https://www.capcut.com/create/video-transitions-crossfade-hard-cut-jump-cut)
- Skip standard fades unless suggesting a passage of time; use hard cuts. Cheap 3D transitions "prove that you are still an amateur". **[vendor/anecdotal]** — [Promo.com](https://promo.com/blog/cool-video-edits-under-5-minutes)
- Zoom transitions are ubiquitous on TikTok. They are most engaging when paired with speed ramps or musical beats. **[vendor]** — [Descript](https://descript.com/blog/article/youtube-transitions-that-will-level-up-your-video); [Pippit](https://www.pippit.ai/resource/cinematic-transition)
- Speed ramps add momentum. Shooting at 60 fps or higher leaves room for slow motion. — [Nikon](https://www.nikon.co.uk/en_GB/learn-and-explore/magazine/tips-and-tricks/cut-to-the-chase-10-tricks-to-add-pace-and-energy-to-your-edits)
- Concert practice **[anecdotal]**: an occasional crossfade from a close-up back to a wide shot is acceptable for variety. — [Sound On Sound](https://www.soundonsound.com/techniques/faking-multi-camera-shoot)

### Inferences
- **Rule T1 [simple]:** about 90% or more of cuts should be hard cuts on a beat.
- **Rule T2 [simple]:** at most 1–2 accent effects per 15 s, and only on the strongest musical accent (the drop). Options: a 2–4 frame zoom punch-in (scale 100%→110–115% with ease-out) or a 1–2 frame white flash. These counts and values are design inferences, not sourced numbers.
- **Rule T3:** no speed ramps or slow motion. The phones record at standard frame rates (the 720p capture doesn't guarantee 60 fps), and slow motion breaks multi-angle sync with the music.
- **Rule T4:** no dissolves, 3D cubes, page turns or spin transitions.

### Gaps
- I found no neutral data (A/B or retention) comparing transition types on TikTok or Reels from 2024–2026. All sources are tool vendors.

---

## 6. Ending and looping

### Takeaway
On Shorts every replay is a view, and short clips complete more often. A seamless loop, where the last frame flows back into the first, raises replays. No platform says loops directly boost distribution. I found no primary craft source with loop numbers, so the technique rules below are inferences.

### Cited Findings
- Shorts views count each start or replay with no minimum watch time (since 31 Mar 2025). — [YouTube Help](https://support.google.com/youtube/answer/10059070?hl=en)
- No platform statement says loop count alone raises recommendation weight. Read replays alongside retention. — [CapCut (via search summary)](https://www.capcut.com/create/short-form-video-loop-count)
- 0–10 s TikToks have the highest completion, and completion is the precondition for a loop. — [Fanpage Karma](https://www.fanpagekarma.com/insights/optimal-tiktok-video-length/)

### Inferences
- **Rule L1 [simple]:** don't end on a fade-out, black or an end card. End on a hard cut that lands where the music loops. Cut the music so its end joins its start on a bar boundary: 15 s ≈ 8 bars at 128 BPM.
- **Rule L2 [simple]:** the last shot should be similar to the first, in brightness, color and motion direction, or be the same clip at a different moment. That makes the wrap-around cut feel like just another beat cut. Or use the opposite: the last shot is a wide shot and the first is the punchy best shot, so the loop restarts on the hook.
- **Rule L3 [simple]:** keep the audio level constant over the final 0.5 s (no fade) so the restart isn't audible.
- **Rule L4:** the "AI edit" label and any caption must not differ between the first and last frame. Persistent overlays help hide the seam.

### Gaps
- I found no primary source (platform or professional editor) giving quantitative loop-design rules or measured loop uplift.

---

## 7. Handling bad footage: shaky, dark, blurry, obstructed, very short

### Takeaway
Filter out unusable segments first, then rank. MoViMash uses concrete thresholds: occlusion > 0.2, tilt score ≥ 0.4, shake normalized over a 100-frame window, and a "burned pixels" penalty that hits zero at 25% clipped pixels. It re-checks the live shot every second and cuts away when it degrades. Shaky or occluded footage annoys viewers more than lower image quality does.

### Cited Findings
- MoViMash pipeline: (1) **filter** unusable videos by occlusion, shakiness and tilt against fixed thresholds; (2) classify angle and distance; (3) predict the next class; (4) rank by quality + diversity + stability; (5) choose shot length. — [MoViMash §3.2](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- **Occlusion [simple]:** edge-density map, b×b patches, low-edge connected components = occluder (heads, phones). Score S_o = 1 − e^(−f), where f is the occluded patch fraction. With 20×15-pixel patches, "videos with occlusion score more than 0.2 are very bad" and are filtered. — [MoViMash §3.3.1](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- **Tilt [simple]:** Hough lines, length-weighted mean angle (ignoring lines over ±45°), normalized by π/4. A tilt score of 0.4 is "unusable". On phones, gyro or orientation data can replace this. Vertical phone video may make the horizontal-line heuristic weaker; that's an inference. — [MoViMash §3.3.2](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- **Shake [simple]:** project pixels onto the axes, match projections between frames to get motion, median-filter it, then sum |raw − smoothed|. Normalized at 300 per 100-frame window, saturating at 1. — [MoViMash §3.3.3](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- **Image quality [simple]:** blockiness, blur (Crete no-reference metric), illumination = mean gray / 255, contrast = std / 255, burned pixels: S_bp = 1 − N_burnt / (0.25·N), so 0 at ≥25% clipped pixels. Scores are **multiplied** "to give priority to the videos that are good in all aspects". — [MoViMash §3.5](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- **Live re-check:** check occlusion and shake every 1 s. If either crosses the threshold, cut away immediately. "While a lower video quality can still be acceptable, an occluded or shaky video annoys the viewers." — [MoViMash §3.8](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Tune the weights by genre: give less weight to shake for energetic hip-hop, more for smooth performances. — [MoViMash §3.7](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Blur by variance of Sobel gradient magnitude, sampled every ~0.2 s after a 5×5 Gaussian. Below 20 = fully blurred (excluded), 20–25 = partially blurred. The thresholds aren't normalized for resolution or exposure. On their audience camera the blur classifier failed (F1 0.00), so thresholds need calibration per footage type. — [arXiv:2610.35816](https://arxiv.org/abs/2610.35816)
- Sports broadcast sub-camera minimum is about 1.5 s. **[older]** — [MoViMash §2 citing Wang et al.](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)
- Concert editing **[anecdotal]**: when one camera is moving around, cut to the stable camera. Short shots hide small imperfections. — [Sound On Sound](https://www.soundonsound.com/techniques/faking-multi-camera-shoot)

### Inferences
- **Rule Q1 [simple]:** compute per-clip, per-0.5 s quality: brightness, contrast, sharpness (Laplacian or Sobel variance), clipped-pixel fraction, shake, and edge-density occlusion. Downscaled frames (e.g. 180p) are enough; MoViMash notes resolution isn't critical.
- **Rule Q2 [simple]:** hard-exclude a segment if it's dark (mean luma under ~0.15 of the range; this cut-off is an inference, no source number), more than 25% clipped, occlusion over 0.2, or over the shake threshold.
- **Rule Q3 [simple]:** minimum shot length is 2 beats (≈0.9–1.0 s at 120–128 BPM), and never under ~0.7 s. Sub-second shots only inside a deliberate fast section. The sourced floor is 1.5 s for broadcast sub-cameras; going lower is justified only by short-form beat cutting.
- **Rule Q4 [simple]:** a clip shorter than ~1 bar of usable footage after trimming is eligible only for a 2-beat accent shot.
- **Rule Q5 [simple]:** if fewer than 3 clips survive filtering, switch to "quality-first" mode: longer holds (2 bars) and repeats allowed with a gap of at least 1 shot. This follows MoViMash's skewed-quality finding.
- **Rule Q6:** night concerts. MoViMash's test footage was all night-time phone video, so these metrics have been tried in similar conditions. Stage lights clip easily, so the burned-pixel term matters.

### Gaps
- I found no sourced numeric darkness threshold for phone concert footage.
- MoViMash's shake threshold for filtering isn't given as a number in the extracted text; only the normalization is.

---

## 8. On-screen text and caption conventions

### Takeaway
Keep text minimal and inside the safe zone. TikTok officially recommends 5–10 words per second when text is used. No official pixel safe zone exists. Community specs for 1080×1920 keep text roughly between x 60–960 and y 108–1600, because the bottom ~270–370 px is covered by caption and UI and the right ~120 px by buttons. For a 720×1280 render, scale by 2/3.

### Cited Findings
- TikTok: "We recommend displaying 5-10 words per second when using text." Use captions or overlays for context. 9:16, at least 720p. Keep content "within the UI safe zone". — [TikTok Ads Help](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)
- Meta: keep the top, bottom and sides free of key text and logos. Taller phones may crop to fill. Ads Manager shows a safe-zone overlay. No official pixel numbers. — [Search Engine Land / Meta guidance (via search summary)](https://searchengineland.com/meta-ads-vertical-video-formats-452902)
- Community TikTok safe zone at 1080×1920: top 108 px, left 60 px, right 120 px, bottom 270–320 px (370 px with an ad CTA). Conservative combined safe area about 900×1492, with x 60–960 and y 108–1600. TikTok publishes no official pixel spec. — [Ignite Social Media](https://www.ignitesocialmedia.com/content-creation/what-are-the-safe-zones-for-tiktoks-and-instagram-reels/); [Adaptly](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide); [Quso](https://quso.ai/blog/tiktok-dimensions)
- Long post captions (multi-line plus hashtags) can cover 250 px or more of the bottom. — [Adaptly](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide)
- The project and contest rule is that AI-generated content carries an "AI edit" label (Art. 9.2). — project file `vault/design/design-system.md` (internal)

### Inferences
- **Rule C1:** burned-in text is limited to (a) an "AI edit" label (small, persistent, top-left inside the safe zone, y ≥ 108 px at 1080 or ≥ 72 px at 720) and (b) optionally one short hook line in the first ~1.5–2 s (≤ 5–6 words, so ≤ 1 s of reading at 5–10 words/s), in the upper third. Put hashtags and the long caption in the post text (`drop_edits.caption`/`hashtags`), not on the video.
- **Rule C2:** no text in the bottom ~25% of the frame or the right ~11%.
- **Rule C3:** keep the text identical in the first and last frame, or absent from both, to protect the loop (section 6).

### Gaps
- I found no official TikTok, Meta or YouTube pixel safe-zone spec. All numbers are community or vendor estimates and change with the UI.
- I found no data on on-screen text specifically for music or concert edits.

---

## Summary table: which rules need what signal

| Rule | Signal | Local/cheap? |
|---|---|---|
| Beat/downbeat grid, cut placement (R1–R6), loop on bar (L1) | music track audio analysis | yes [simple] |
| Quality filter: brightness, contrast, blur, clipped pixels, shake, edge-density occlusion (Q1–Q5) | per-frame pixel stats, motion | yes [simple] |
| No-repeat, history diversity, anti jump-cut by SSIM (A1, A2, A4) | frame similarity | yes [simple] |
| Near/far, left/center/right class (A3) | stage-blob size and position (proxy) or a local classifier | proxy [simple]; exact needs [semantic] |
| Hook = best shot (H1–H3) | quality + motion score | yes [simple] |
| Stage vs crowd, motivated reaction shots (A5, H4) | scene classification; faces involved | [semantic]: local only, never cloud, per project rule |
| Text placement (C1–C3) | none | yes |
