# Delivery specs and posting conventions for an AI-edited vertical concert clip (TikTok, Instagram Reels, YouTube Shorts), 2025–2026

Research date: 12 Dec 2026. Search tools are US-indexed; EU-specific platform variants were not checked separately.

## 1. Technical specs per platform (resolution, aspect, fps, codec, duration, size, bitrate, audio, loudness)

### Takeaway
One master file works on all three: 1080x1920 (9:16), H.264 High profile, progressive, BT.709, 30 fps (or the native recording rate), about 8 Mbps VBR, AAC-LC stereo at 48 kHz, MP4 with faststart, under about 60 s and well under 500 MB. Only YouTube publishes a full encoding spec. TikTok's official numbers come from its Ads help center, and Instagram's help page could not be read. None of the three platforms publishes an official loudness target. -14 LUFS integrated with a -1 dBTP true-peak ceiling is the common third-party default.

### Cited Findings
**YouTube (official, applies to all uploads including Shorts)**
- Container MP4 with "moov atom at the front of the file (Fast Start)" and "No Edit Lists". — [YouTube Help: recommended upload encoding settings](https://support.google.com/youtube/answer/1722171?hl=en)
- Video: H.264, progressive, High Profile, 2 consecutive B-frames, closed GOP, CABAC, variable bitrate, 4:2:0 chroma. — [YouTube Help](https://support.google.com/youtube/answer/1722171?hl=en)
- Audio: AAC-LC (or Opus), stereo, 48 kHz. Recommended audio bitrate: stereo 384 kbps, mono 128 kbps. — [YouTube Help](https://support.google.com/youtube/answer/1722171?hl=en)
- Frame rate: "encode and upload at the frame rate you recorded" (24/25/30/48/50/60). Deinterlace first. — [YouTube Help](https://support.google.com/youtube/answer/1722171?hl=en)
- SDR bitrate: 1080p 8 Mbps (24–30 fps) / 12 Mbps (48–60 fps); 720p 5 / 7.5 Mbps. The table is written for landscape; for vertical, "the player automatically adapts itself". Colour: BT.709. — [YouTube Help](https://support.google.com/youtube/answer/1722171?hl=en). Note: an earlier search snippet of the same page showed 10/15 Mbps for 1080p; the fetched live page says 8/12 Mbps. Use the fetched figure.
- Shorts definition: a square or vertical video up to 3 minutes long is categorised as a Short (uploads after 15 Oct 2024). The help page also mentions a 8 Dec 2025 date for standard channels without explaining it. — [YouTube Help: Understand three-minute YouTube Shorts](https://support.google.com/youtube/answer/15424877?hl=en)
- CHANGED: older third-party guides still say "60 s max" for Shorts. That is outdated. — [vidIQ guide (outdated claim)](https://vidiq.com/es/blog/post/youtube-shorts-vertical-video)
- 1080x1920 (9:16) is the common recommendation, but it comes from third-party guides; YouTube itself allows square or vertical. — [Adobe guide](https://www.adobe.com/in/creativecloud/roc/blog/video/youtube-shorts-size-resolution-aspect-ratio-guide.html)

**TikTok (official numbers only from the Ads help center; organic upload spec page not found)**
- Auction In-Feed ads: 9:16, at least 540x960 px; duration up to 10 min; file size ≤ 500 MB; bitrate ≥ 516 kbps. — [TikTok Ads Help: Auction In-Feed Ads](https://ads.tiktok.com/help/article/video-ads-specifications?lang=en)
- TopView (premium reserved format): 5–60 s (9–15 s recommended), ≤ 500 MB, bitrate ≥ 2,500 kbps. — [TikTok Ads Help: TopView](https://ads.tiktok.com/help/article/tiktok-reservation-topview?lang=en)
- 1080x1920 is a third-party recommendation, not a TikTok minimum. — [manypixels TikTok specs 2026](https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs)

**Instagram Reels (official page unreadable; figures below are secondary)**
- Instagram's own "Reels Resolution and Size" page (per its search snippet) gives aspect ratios from 1.91:1 to 9:16, a 30 fps minimum and a 720 px minimum resolution. WebFetch returned an empty page, so the full spec could not be verified. — [Instagram Help: Reels Resolution and Size](https://help.instagram.com/1038071743007909)
- Recommended size is 1080x1920 (9:16); file size cap is often cited as 4 GB; one guide advises staying under 1 GB to avoid failed uploads or bad compression. — [Hootsuite: Instagram video sizes](https://blog.hootsuite.com/instagram-video-sizes); [Manychat](https://manychat.com/blog/the-right-instagram-reel-size/)
- Maximum Reels length is reported inconsistently: 90 s (older sources), 3 min (SocialPilot 2026), and up to 15–20 min in other guides. — [SocialPilot 2026](https://www.socialpilot.co/instagram-marketing/instagram-video-size); [Alphr](https://www.alphr.com/instagram-reels-file-size-limit/)

**Loudness (not published by any of the three platforms)**
- YouTube: widely reported at about -14 LUFS, and it only turns loud audio down, never up; -1 dBTP ceiling is the common recommendation. — [Fora Soft: LUFS targets per platform 2026](https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026); [iZotope](https://www.izotope.com/en/learn/mastering-for-streaming-platforms.html)
- TikTok and Instagram: "No published target (~−14 internal, context-adaptive)". Another guide claims -10 to -12 LUFS, which is an outlier. — [Fora Soft](https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026); [Opus Clip blog](https://opus.pro/blog/best-loudness-normalizers)
- Inter-sample peaks after AAC decoding can be 2–3 dB above the sample peak, which is why a -1 dBTP true-peak limit is recommended. — [Opus Clip blog](https://opus.pro/blog/best-loudness-normalizers)

### Inferences
- Recommended master for kru: 1080x1920, 9:16, 30 fps CFR, H.264 High, yuv420p, BT.709, about 8 Mbps VBR, AAC-LC 48 kHz stereo at 192–384 kbps, MP4 with `+faststart`, loudness -14 LUFS integrated and -1 dBTP. Example ffmpeg flags: `-c:v libx264 -profile:v high -pix_fmt yuv420p -r 30 -b:v 8M -maxrate 10M -bufsize 16M -c:a aac -ar 48000 -b:a 192k -af loudnorm=I=-14:TP=-1:LRA=11 -movflags +faststart`.
- File size: 30 s at about 8.2 Mbps total is about 31 MB. That fits the 50 MB `drop-edits` bucket limit in `vault/produs/contracte.md`. A 60 s edit at the same bitrate (about 62 MB) would not, so keep the edit at or under about 45 s, or drop the video to about 6 Mbps.
- Fan phone clips are 720p (per the contract). Upscaling them to 1080x1920 adds no detail, but it is still the safer delivery size, because all three apps treat 1080x1920 as native. The platforms' official minimums (TikTok 540x960, Instagram 720 px) mean a 720x1280 export would also be accepted.
- Mixed-fps sources (iPhone mp4 at 30/60 fps, Chrome webm at variable fps) should be conformed to one constant frame rate before the cut.

### Gaps
- No official TikTok organic (non-ad) upload spec page was found. TikTok's ad specs are the best official proxy.
- The Instagram Help Center page could not be read (empty render), so its exact Reels codec, bitrate and length limits are not verified.
- No platform publishes an official loudness target. All LUFS figures are third-party measurements or estimates.

## 2. Safe zones on 1080x1920

### Takeaway
None of the three platforms publishes official pixel safe zones for organic posts. Third-party templates agree on roughly: keep text and faces out of the top ~210–250 px, the bottom ~320–420 px, and the right ~120–180 px, where the action buttons sit. A centred box of about 900x1400 px is commonly cited as safe on all three.

### Cited Findings
- Cross-platform safe box: a centred 900x1400 px area. Per-platform safe areas: TikTok about 900x1492, Instagram Reels about 996x1400, YouTube Shorts about 984x1500. — [Adaptlypost: safe zones 2026](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide); [Adaptlypost 2027](https://adaptlypost.com/blog/social-media-safe-zones-2027-complete-guide)
- UI overlap: TikTok's bottom caption band is about 320 px; the YouTube Shorts channel and subscribe band is about 300 px. — [Adaptlypost 2026](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide)
- There is "no permanent pixel box" for all three apps; UI changes between versions, so preview each upload. — [Reap: short-form safe zones](https://reap.video/blog/short-form-video-safe-zones)
- Alternative templates are available from Jon Loomer and Strike Social, and Adobe Express has safe-zone overlays. — [Jon Loomer](https://www.jonloomer.com/tiktok-instagram-reels-safe-zones-templates/); [Adobe Express safe zones](https://helpx.adobe.com/express/web/share-and-publish/share-and-collaborate/supported-formats-for-safe-zones-in-adobe-express.html)

### Inferences
- Universal safe zone for kru burn-ins, derived from the box above: x 90–990, y 260–1660 (900x1400 centred, shifted slightly up). Put the "AI edit" mark and any event wordmark inside it, upper third, not near the right edge.
- Under the kru design system's spacing scale, 90 px is not a token value, but this is the video canvas, not app UI. Note this for Design+Pitch.

### Gaps
- No official platform documentation of organic safe zones was found. All pixel figures are approximate and from third parties.

## 3. On-screen text: size, duration, burned-in vs platform captions

### Takeaway
Little sourced guidance was found. Practical consensus: keep text inside the safe box, short, and on screen long enough to read. Burned-in text is guaranteed to show, while platform auto-captions are optional for the viewer. For a music-only concert clip with no speech, captions mostly matter for the hook text and the AI disclosure.

### Cited Findings
- YouTube lists "caption creation" with AI as a minor edit that does not need AI disclosure. — [YouTube Help: altered or synthetic content](https://support.google.com/youtube/answer/14328491?hl=en)
- Safe-zone guides recommend placing captions, faces and CTAs inside the safe area, away from the bottom UI band. — [Reap](https://reap.video/blog/short-form-video-safe-zones)

### Inferences
- At 1080 px width, text of roughly 48–64 px cap height is readable on a phone (inference, not sourced). Keep each text card on screen for at least ~1.5–2 s.

### Gaps
- No primary-source guidance on minimum text size or duration was found. I did not search specifically for it, given the tool-call budget.

## 4. Caption and hashtag best practices (2025–2026)

### Takeaway
Hashtags matter less than they used to. Instagram cut the limit from 30 to 5 hashtags per post/Reel in December 2025. On TikTok, keyword-rich, short captions with a few niche hashtags beat generic tags like #fyp. Put the hook and main keyword in the first line.

### Cited Findings
- Instagram: maximum hashtags per post and Reel cut from 30 to 5. Rollout began in December 2025. — [Business Today, 19 Dec 2025](https://www.businesstoday.in/technology/news/story/no-more-hashtag-stuffing-instagram-limits-hashtag-usage-to-just-5-per-reel-and-post-507444-2025-12-19); [Social Media Today](https://www.socialmediatoday.com/news/instagrams-implementing-new-limits-on-hashtag-use/808309/)
- The five slots are shared between caption and comments; splitting them does not add slots. — [Later](https://later.com/blog/instagram-hashtags/amp)
- Adam Mosseri has said hashtags are no longer the primary driver of reach. — [Business Today](https://www.businesstoday.in/technology/news/story/no-more-hashtag-stuffing-instagram-limits-hashtag-usage-to-just-5-per-reel-and-post-507444-2025-12-19)
- CHANGED: guides that recommend up to 30 Instagram hashtags (for example Hootsuite's 2021 experiment) are outdated. — [Hootsuite](https://blog.hootsuite.com/experiment-instagram-hashtags/)
- TikTok: niche hashtags outperform generic ones like #viral and #fyp. Mix broad and niche tags. — [Sprout Social: TikTok hashtags](https://sproutsocial.com/insights/tiktok-hashtags); [Buffer: TikTok hashtags 2026](https://www.buffer.com/library/tiktok-hashtags/)
- TikTok captions act as search keywords. Use audience language, avoid keyword stuffing, and put the main phrase early, because the preview shows only the opening. — [CapCut: caption keywords](https://www.capcut.com/create/tiktok-caption-keywords-search-seo); [Hootsuite: TikTok SEO](https://blog.hootsuite.com/tiktok-seo/)
- Short, hook-driven captions are preferred: engaging and concise first, keyword-optimised second. — [Nestscale](https://nestscale.com/blog/write-good-caption-for-tiktok.html)

### Inferences
- kru's AI should output at most 5 hashtags (the strictest limit, Instagram) as a mix: 1–2 broad (genre, e.g. `techno`, `concert`), 1–2 event-specific (event name, city), and one branded tag (`kru`). Store them without "#", as the contract says.
- Caption pattern: line 1 = hook plus keyword (the event or moment), line 2 = credit/context ("Shot by 10 fans in 15 s · AI edit"), optional CTA ("Tag your squad"). Keep it under about 150 characters so it shows without "more" on all three apps. The 150-character figure is an inference.
- Limit the length of kru's assembled post text (caption plus hashtags) so it stays short.

### Gaps
- The exact current TikTok caption character limit (often quoted as 4,000) was not confirmed by any source found.
- No official 2025–2026 YouTube Shorts hashtag guidance was gathered.

## 5. AI content labelling: platforms and EU AI Act Article 50

### Takeaway
All three platforms require a label for realistic content that is AI-generated or meaningfully AI-altered, and all three auto-label content that carries C2PA metadata. An AI-assembled edit of real fan footage (cuts, sync, a music bed) is most likely a "minor/assistive edit" on YouTube and below the platforms' "realistic synthetic" threshold. Labelling it anyway is low-risk, and the hackathon requires it. Under the EU AI Act, Article 50 applies from 2 August 2026. Its machine-readable marking duty (50(2)) excludes AI that performs "an assistive function for standard editing" or does "not substantially alter the input data". The deepfake disclosure (50(4)) is unlikely to apply to a cut of genuine footage, but an AI-generated music track could fall under 50(2) at the provider level.

### Cited Findings
**YouTube**
- Creators must disclose realistic content that is AI-generated or meaningfully altered, e.g. content that "alters footage of a real event or place", generates a realistic scene that didn't happen, or creates music that's the main focus. — [YouTube Help: altered or synthetic content](https://support.google.com/youtube/answer/14328491?hl=en)
- No disclosure is needed for minor, "primarily aesthetic" edits: beauty filters, colour and lighting adjustments, background blur, vintage effects, caption creation, generative AI used for production help, and audio repair. — [YouTube Help](https://support.google.com/youtube/answer/14328491?hl=en)
- YouTube may auto-label content that "contains C2PA metadata", and creators can't change that label. The label shows in the player for photorealistic content or AI music, otherwise in the expanded description. — [YouTube Help](https://support.google.com/youtube/answer/14328491?hl=en)

**TikTok**
- Creators must label all AI-generated content that contains realistic images, audio or video, "completely generated or significantly edited by AI". — [TikTok Help: About AI-generated content](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content) (the page redirected and could not be fetched; the quote is from its search snippet)
- TikTok auto-labels AIGC that carries C2PA Content Credentials (since May 2024), including content made on other platforms. An auto label cannot be removed by the creator. — [TikTok Newsroom, 9 May 2024](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en); [TikTok Transparency Center](https://www.tiktok.com/transparency/en/supporting-responsible-transparent-ai-generated-content/)
- Cartoon-style AI content is not covered by the labelling requirement (2024 report). — [Fortune, 9 May 2024](https://fortune.com/2024/05/09/tiktok-deepfakes-ai-labels-content-credentials-adobe/)

**Meta (Instagram/Facebook)**
- An "AI info" label may be required for photorealistic video or realistic audio created or altered with AI. Examples that need it: a realistic video of people at an outdoor market, a reel with a realistic AI voiceover. Minor edits such as cropping or resizing do not need it. Creators use "Label as made with AI" when posting; Meta also auto-labels from C2PA/IPTC signals. — [Meta Help: AI content identification and labeling](https://www.meta.com/help/artificial-intelligence/1783222608822690/); [Meta Transparency: labeling AI content](https://transparency.meta.com/governance/tracking-impact/labeling-ai-content)
- Unlabelled realistic AI content is reportedly made ineligible for recommendations (an announcement dated 2 December; sources disagree on the year). — [Digital Trends](https://www.digitaltrends.com/social-media/instagram-unlabeled-ai-posts-recommendations/); [Wccftech](https://wccftech.com/instagram-declares-war-on-undisclosed-ai-generated-content-will-restrict-the-reach-of-posts-and-repeat-offenders/)

**EU AI Act Article 50**
- 50(2): providers of systems generating synthetic audio, image or video must mark outputs in a machine-readable, detectable format. The duty "shall not apply to the extent the AI systems perform an assistive function for standard editing or do not substantially alter the input data provided by the deployer or the semantics thereof". — [AI Act Service Desk: Article 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50)
- 50(4): deployers of AI that generates or manipulates image, audio or video "constituting a deep fake" must disclose it. For "evidently artistic, creative, satirical, fictional or analogous" work, the duty is limited to disclosure "in an appropriate manner that does not hamper the display or enjoyment of the work". — [AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50)
- 50(5): the information must be "clear and distinguishable", given "at the latest at the time of the first interaction or exposure", and must meet accessibility requirements. — [AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50)
- Timeline: Article 50 applies from 2 August 2026. The Digital Omnibus gives generative systems already on the market before 2 Aug 2026 until 2 Dec 2026 for the 50(2) marking duty only; 50(1), (3) and (4) are unchanged. — [Ropes & Gray, Aug 2026](https://www.ropesgray.com/en/insights/viewpoints/2026/08/102nfqm/you-talkin-to-me-operationalising-the-eu-ai-acts-transparency-obligations); [Addleshaw Goddard](https://www.addleshawgoddard.com/en/insights/insights-briefings/2026/technology/ai-transparency-ai-act-what-businesses-need-know-before-2-august-2026/)
- The Code of Practice on Transparency of AI-Generated Content was published on 10 June 2026. It is voluntary and covers 50(2), (4) and (5). The Commission and the AI Board confirmed it as adequate (reported 30 July 2026); final Commission guidelines on Article 50 were published alongside. — [European Commission: Code of practice](https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content); [IRIS/Merlin](https://merlin.obs.coe.int/article/10565); [Faegre Drinker, 30 Jul 2026](https://www.faegredrinker.com/zh/insights/publications/2026/7/eu-ai-act-commission-confirms-transparency-code-of-practice-as-adequate-and-publishes-final-version-of-its-guidelines-on-transparency-obligations)
- Reported from the guidelines: the "evidently" artistic test is read strictly, and commercial advertising rarely qualifies. A deployer cannot rely on the provider's embedded marking to satisfy 50(4). Deepfakes circulating before 2 Aug 2026 need no retroactive label. — [Stibbe](https://www.stibbe.com/publications-and-insights/deep-fakes-real-transparency-labelling-deep-fakes-and-ai-generated-public); [Search Engine Journal](https://searchenginejournal.com/eu-commission-article-50-ai-transparency-law-has-four-exemptions/584528) (secondary commentary, not the guidelines text)

### Inferences
- Is kru's edit a deepfake? The Act's Art. 3(60) definition (from memory of the Act text, not fetched here) needs content that "would falsely appear to a person to be authentic or truthful". A cut of real fan clips of a real moment is authentic, so 50(4) most likely does not apply to the video. It would apply if the AI generated or altered people, faces or voices.
- 50(2) and kru: cutting, ordering, cropping to 9:16 and syncing to music is arguably "assistive ... standard editing" that does not "substantially alter the input data", so machine-readable marking is likely not required for the edit. If the music track is AI-generated, the provider of the music generator (or kru, if it runs the model) is in scope of 50(2) for the audio.
- On the platforms: under YouTube's examples the edit itself needs no disclosure. If the track is AI-generated and is "the main focus", YouTube's rule on AI-created music could apply, so label it then. On TikTok and Meta, label only if realistic synthetic elements are added. Voluntary labelling is allowed and is the safe default for the demo.
- Practical recommendation: keep the in-app "AI edit" label. Add a small burned-in "AI edit" mark inside the safe zone (this follows the hackathon rule and Art. 50(5)'s "first exposure" logic). Have the dashboard remind the artist to switch on the platform toggle (TikTok AI-generated label, Instagram "AI info", YouTube "altered or synthetic") if the music is AI-generated. Writing C2PA metadata into the mp4 would trigger irreversible auto-labels on TikTok and YouTube; decide deliberately, and don't add it just for the demo.

### Gaps
- The TikTok help page could not be fetched (redirect, then empty page). The TikTok quotes come from search snippets, and the newest TikTok AIGC policy updates after 2024 are not confirmed.
- The year of Meta's "2 December" announcement extending enforcement could not be confirmed from Meta's own newsroom.
- The final Commission guidelines text on Article 50 was not read directly; the points from it rely on law-firm summaries.

## 6. Music rights for a royalty-free or generated track

### Takeaway
Royalty-free does not mean claim-free. If anyone registered the track with Content ID, or another fingerprinting system, the video can be claimed. Lowest risk: a track kru generated itself, or one with a licence that explicitly excludes Content ID registration, with the licence on file and the track credited in the description.

### Cited Findings
- Royalty-free music from the YouTube Audio Library "won't get a Content ID claim". Songs added through Shorts creation tools from the Shorts audio library get a special claim that creators can't see or dispute. Songs added from outside that library are eligible for standard claims. — [YouTube Help: Music eligibility for Shorts](https://support.google.com/youtube/answer/13486873?hl=en); [YouTube Help: Manage Shorts as a rights holder](https://support.google.com/youtube/answer/13053317?hl=en)
- "Royalty-free" tracks can still be registered with Content ID by their owner or distributor, and a licence or credit line does not stop a claim by itself. — [Content ID music guide 2026 (Foxi)](https://www.foximusic.com/blog/content-id-music-guide-monetization/)
- AI-generated music is "generally not registered" in Content ID as of early 2026, but some AI-music providers do register their output. Sources conflict, and the situation is unstable. — [Foxi](https://www.foximusic.com/blog/content-id-music-guide-monetization/); [Thematic](https://hellothematic.com/ai-music-for-youtube/)
- YouTube is reported to exclude fully AI-generated music from subscription payouts (secondary source). — [Uppbeat](https://uppbeat.io/blog/creator-news/youtube-is-cutting-fully-ai-generated-music-out-of-subscription-payouts-and-protecting-artists-voices)
- YouTube requires disclosure when AI "creates music that's the main focus" of the video. — [YouTube Help](https://support.google.com/youtube/answer/14328491?hl=en)

### Inferences
- For kru: use a track with a written licence that allows commercial social use on all three platforms and is not registered with Content ID or similar systems. Store the licence and source URL in the README (the contract already says "the track goes in the README"). Add a credit line to the caption or description, e.g. "Music: <title> by <author> (licence)". Note that the credit line takes caption characters.
- Platform audio libraries (TikTok Commercial Music Library, Instagram audio) attach native music to the post, but they don't apply to a pre-mixed file uploaded from kru. The burned-in track is what gets fingerprinted.

### Gaps
- No official TikTok or Meta documentation on claims for pre-mixed royalty-free audio was gathered.
- No primary source on crediting conventions was found; the credit format above is an inference.

## 7. Consent and privacy for crowd footage of fans (GDPR, briefly)

### Takeaway
Fans in kru film themselves and the crowd. Publishing the edit to the artist's public accounts is a new processing purpose. The common position is legitimate interest plus clear advance notice, a documented balancing test, and an easy objection and takedown route. Consent buried in ticket terms is weak.

### Cited Findings
- Buying a ticket does not amount to informed consent to being broadcast, and blanket or pre-ticked T&C consent does not meet GDPR standards. Failing to give a privacy notice (Arts. 13/14) is a violation. — [AGP Law: Coldplay kiss-cam and GDPR](https://www.agplaw.com/coldplay-privacy-and-the-gdpr/)
- The Irish DPC notes that consent is hard to obtain for incidental crowd shots; organisers can rely on legitimate interest with notice. — [Data Protection Commission (IE): photos at public events](https://dataprotection.ie/en/faqs/topical-data-protection-issues/when-i-am-attending-public-event-can-organisers-take-promotional-photographs-me-without-my-consent); [DPC: Taking photos and videos (Dec 2025)](https://www.dataprotection.ie/sites/default/files/uploads/2025-12/Sports-TakingPhotosandVideos.pdf)
- Practical notice channels: ticket terms and signage at the entrance. — [EASA: filming at an event](https://easa.europa.eu/en/domains/civil-drones/privacy/case-studies/at-an-event)
- EDPB video-device guidelines treat consent as an exceptional basis for video monitoring and set out the legitimate-interest test. — [EDPB Guidelines 3/2019](https://www.edpb.europa.eu/sites/default/files/files/file1/edpb_guidelines_201903_video_devices_en.pdf)

### Inferences
- For kru: the fan who films gives explicit opt-in at join ("your clip may be used in a public edit posted by the artist"). Bystanders in the background rely on the organiser's notice (signage or projector slide) and a takedown contact. Avoid close-up faces of non-participants in the hero shots. Don't send faces to AI models (this matches the hackathon's Art. 9.5 rule). Minors (the app targets 14+) increase the care needed: Romania sets the age of digital consent at 16 (from memory, not verified here).

### Gaps
- No Romanian authority (ANSPDCP) guidance on event filming was found.
- No case law specific to fan-shot concert crowd footage was found.
