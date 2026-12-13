<p align="center">
  <img src=".github/readme/kru-logo.gif" width="560" alt="A pink drop falls on the kru logo and forms it, then: kru. Find your squad before the drop.">
</p>

<p align="center">
  <a href="https://kru-xi.vercel.app"><img alt="Live: kru-xi.vercel.app" src="https://img.shields.io/badge/live-kru--xi.vercel.app-B8FF00?labelColor=0B0B0B"></a>
  <img alt="Hackstage 2026" src="https://img.shields.io/badge/Hackstage-2026-FF2E88?labelColor=0B0B0B">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-0B0B0B?logo=nextdotjs">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%C2%B7%20Realtime-0B0B0B?logo=supabase">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-deployed-0B0B0B?logo=vercel">
</p>

# kru

**kru turns the crowd into the artist's camera crew.** The artist presses DROP, every fan films the same 15 seconds on their phone, and an AI editor syncs the clips and cuts them on the beat into one vertical video, ready to post. Around the DROP, fans find their squad for the night, chat, meet up, earn points and get their own clip back as a memory.

Built at Hackstage 2026 (Bucharest, 12–13 December 2026). Challenge: **Fans & Audience**, plus **Jackpot**.

- **App:** https://kru-xi.vercel.app (fan app, best on a phone)
- **Artist DROP dashboard:** https://kru-xi.vercel.app/artist (demo, no login)
- **Pitch (PDF):** [pitch/kru-pitch-hackstage.pdf](pitch/kru-pitch-hackstage.pdf)

**Contents:** [Why kru](#why-kru) · [Screens](#screens) · [Try it](#try-it-about-5-minutes) · [What's in kru](#whats-in-kru) · [How a DROP works](#how-a-drop-works) · [AI](#ai-in-the-product-and-in-how-we-built-it) · [Real and demo](#whats-real-and-whats-demo) · [Credits](#credits-and-permissions-art-91) · [Privacy](#privacy-and-safety) · [Tech](#tech-and-open-source) · [Run it locally](#run-it-locally) · [Team](#team)

## Why kru
- **Going alone.** A concert is better with your people, but plans fall apart: friends cancel at the last minute, and many fans go alone or stay home.
- **A thousand angles, no video.** At the big moment the whole crowd films the same seconds. The clips stay in camera rolls, shaky and unedited.
- **Artists miss the best footage.** The show filmed from every angle is already on the fans' phones, and it never reaches the artist.

kru connects the three: fans find a squad for the night, and when the artist presses DROP, the crowd's clips become one edited video that the artist posts and every fan gets back.

## Screens
![The fan app: Discover with the map of Romania, the NIBIRU 2027 night, the Neon Wolves squad on the festival map, and the DROPs feed with an AI montage](.github/readme/screens.png)

The artist's DROP dashboard, made for a projector: fans ready to film, the DROP button, the DROP stage and the squad leaderboard.

![The artist dashboard for NIBIRU 2027 with the DROP button](.github/readme/dashboard.png)

## Try it (about 5 minutes)
You need a phone for the fan and a laptop for the artist.

1. **Open the app on the phone:** https://kru-xi.vercel.app. During judging you get a guest account on the spot (`guest.xxxx`, no form, 100 points to spend) and land straight in Discover.
   - Outside judging, kru asks for a real account first, because squads, chat and photos are between real people: your name and @username, two consent boxes, your date of birth (14+, checked on the server and never stored), a selfie taken on the spot, then an email and a password. No email is ever sent.
   - If you see that form, the guest accounts are off: make the account, it takes about a minute.
2. **Join NIBIRU 2027.** In Discover open **NIBIRU 2027** and join a squad (Neon Wolves, Bass Mamas Crew or Costinești Crew), or press **Film solo**. The demo dashboard runs its DROP on this night.
3. **Get ready to film.** Open the DROP screen and allow the camera. Keep it open.
4. **Press DROP on the laptop.** On https://kru-xi.vercel.app/artist you see "Fans ready to film: 1". Press DROP. Every phone counts down together, films the same 15 seconds and uploads the clip. The dashboard counts the clips live and moves the squad leaderboard. After 30 seconds the DROP ends and the AI edit starts; when it's ready you get the video, a caption, hashtags and a download.
   - The AI editor is a worker on a team laptop. It runs during judging.
   - The edit needs at least one clip from a phone: a DROP with no clips ends without a video.
   - When the video is ready, **Jump 21 days** on the dashboard opens the memories at once: on the phone, Me shows your clip as a memory (normally it comes back 21 days after the DROP).
5. **See finished AI montages.** https://kru-xi.vercel.app/a/nouaunspe (DROPs), and the "Last DROP" tile in Discover.
6. **Make your own artist account (optional).** On /artist press **I'm an artist**: an invented stage name (artists already on kru can't be claimed), an email, a password and the invite code **from the hand-in form** (it isn't here because this repo is public). You get your own dashboard: "New night" puts your night in Discover with a "New" sticker, fans join it, and you press DROP for it. Your public page is `/a/<your-handle>`, where fans follow you.
7. **On Me** (fan app): **Rewards** (spend your points on a drink, stickers or a merch discount and get a `KRU-XXXX-XXXX` code to show at the stand), your clips and whether they made the final cut, memories (your clip comes back 21 days after the DROP), friends, Download my data and Delete my data.

## What's in kru
- **Discover:** nights on a list and on a map of Romania, filters, posters, line-ups, artist pages with Follow.
- **Squads:** join with a swipe or start your own (name, size, vibes). Squad chat, BeReal-style squad photos, a festival map with the squad's meeting point.
- **DROP:** synced countdown, 15 s clips, live clip counter and leaderboards (squads and solo), AI montage with caption and hashtags, credit for the fan whose clip made the cut.
- **Points and rewards:** 10 points for every night you film, +50 when the squad you filmed with wins the night, +20 after your first clip; squads change every concert, so the points follow the fan. Spend them on 6 rewards (a drink, stickers, merch discount, fast lane, tote bag, backstage) and show the code at the stand.
- **Friends:** search by @username, requests, a BeReal-style feed for friends.
- **Artists:** accounts with an invite code, their own nights in Discover, DROPs without a PIN on their nights, a list of their montages.
- **Memories:** every clip comes back 21 days after the DROP.

## How a DROP works
1. **Presence.** Phones on the DROP screen join a Supabase Realtime channel for the event. The dashboard counts them as "Fans ready to film".
2. **Countdown.** `POST /api/drops` creates the DROP and broadcasts `starts_at` = server time + 5 s. Each phone corrects its own clock against `/api/time` (best of 5 round trips), so clips start in the same second.
3. **Upload.** Each phone films 15 s at 720p and uploads straight to Storage through a signed upload URL. Our server never carries video. The squad gets +10 points per clip.
4. **End.** At `starts_at + 30 s` the dashboard calls `/api/drops/[id]/end`, which queues the AI edit and creates the memories.
5. **AI edit.** A Python worker takes the queued edit, syncs the clips by their room sound, picks the moments, cuts them on the beat of the track into a 9:16 video, checks it for flashes (WCAG 2.3.1) and publishes it with a caption and hashtags. In the test on production: 123 s from DROP to "Ready to post".
6. **Credit.** The fan's phone shows "Your clip is in the final cut" (or that the edit is ready), also after reopening the app.

Contracts (tables, routes, realtime events, the DROP step by step): [vault/produs/contracte.md](vault/produs/contracte.md).

## AI: in the product and in how we built it
- **In the product: the AI editor** ([scripts/ai/](scripts/ai/)). It syncs clips by sound (cross-correlation), scores the shots, cuts on a beat grid, loops to the track and runs a flash check. It runs locally with ffmpeg, numpy and OpenCV. Fan clips and photos are never sent to an external AI model (Art. 9.5). The caption and hashtags come from a template filled with the night and artist, not from a model.
- **Building it:** all four of us worked with **Claude Code** (Claude Opus 5.5 and Claude Sonnet 5.5): code, database migrations, tests, security reviews, the AI editor, copy. What AI generated is logged by role in [vault/log/](vault/log/): `ai-frontend.md`, `ai-backend.md` and `ai-ai.md`, one row per finished piece. The exports of our AI conversations are attached to the hand-in.
- **Generated media, labelled in the app with an "AI" chip (Art. 9.2):**
  - the montage track: generated with ElevenLabs Music (through Higgsfield);
  - the posters of Copperline Fest 2027, Subgrid Night and KAI SOLEN: Live (AI-generated images);
  - the NIBIRU festival map renders: a Blender scene built with Claude Code;
  - the montages: AI edit, also burned into the video ("made with kru · AI edit").
  - the pitch video and the logo animation at the top of this README: motion design written as code with Claude Code (Remotion), around real screens of the app.
- **Not AI:** the posters of the 6 smaller nights are drawn from code ("Afiș: kru"); the kru logo is an SVG written in code.
- Test clips with invented fans (Higgsfield Seedance) were used only to test the editor and are not in the repo.

## What's real and what's demo
- **Real, on production:** accounts, squads, chat, photos, friends, meeting points, the DROP, filming, upload, the AI montage, leaderboards, points and rewards, memories, artist accounts, data export and deletion.
- **Demo data:** the 34 fans already in the squads and their messages are invented (they can't log in and have no points). The invented artists (Bass Mamas, KAI SOLEN, Velvet Quarry, Tin Lantern Parade, Glass Heron Club, NIGHT LEDGER, IRON LATTICE) were checked against real artists. Most nights are invented.
- **Real artists and venues, with invented details:** where a real artist or venue appears (INNA, the 7 Global Records nights, NIBIRU, Noua Unspe at Beach, Please!), dates, times and line-ups that weren't on the poster are illustrative, not announcements.
- **Tested on production:** 53/53 full stack (DROP and account), 101/101 social (friends, photos, usernames); on the morning of the hand-in, 18/18 on the jury's path, 11/11 for guest accounts and 6/6 for rewards (100 points → a drink → a `KRU-…` code → 80 left).

## Credits and permissions (Art. 9.1)
- **INNA** (Global Records) is the demo dashboard's artist, with the organizer's OK.
- **The 7 Global Records nights** (Eva Timush, Alina Eremia, Carla's Dreams, Irina Rimes, Nicole Cherry, Erika Isac, The Motans): posters used with the organizers' OK.
- **Noua Unspe at Beach, Please!**: the poster and the 2 concert montages, with Beach, Please!'s OK.
- **NIBIRU**: the venue name and the photo from nibiru.net, with the organizer's OK.
- **Music in `drop-editor/music/`** (INNA, Noua Unspe): from the artists' official channels, used only for this event.
- **Pitch video:** music "LIGHTS ON (Instrumental Version)" by Heyson & Tilden Parc, and sound effects, from Epidemic Sound under our licence.
- All of the above leave the repo after the event. The decisions, with times, are in [vault/decizii.md](vault/decizii.md). Only the team appears in our own photos and video.

## Privacy and safety
- An account needs explicit consent (terms and photo) and age 14+, checked on the server with today's date in Bucharest; at 14–15 a parent's OK. The date of birth is never stored.
- Real names and profile photos are shown only to fans with an account, through links that expire in 10 minutes.
- Rules live in the database (Row Level Security on every table), not only in the app: without an account you can't join a squad, write in chat or film.
- **Guest accounts for judging** (`POST /api/demo/fan`): while `KRU_DEMO_FANS=1` is on, a visitor without an account gets a real account with no form, so the database rules stay the same. Guest accounts skip the 14+ check and the selfie (the kru logo is their photo), so they are on only during judging, capped at 300, and deleted after the event.
- Fans download all their data (`GET /api/me/export`) and delete their account with every clip and photo (`DELETE /api/me`). Only a public montage they were part of stays.

## Tech and open source
- **App:** [Next.js](https://nextjs.org) 16 (App Router), [React](https://react.dev) 19, [Tailwind CSS](https://tailwindcss.com) 4, [shadcn/ui](https://ui.shadcn.com) with [Base UI](https://base-ui.com), [Motion](https://motion.dev), [Lucide](https://lucide.dev), [qrcode.react](https://github.com/zpao/qrcode.react), TypeScript, on Vercel.
- **Backend:** [Supabase](https://supabase.com): Postgres with RLS, Auth (an anonymous session only while the account is made, then the same id as a real account), Realtime (broadcast, presence, postgres changes), Storage (private buckets, signed links). `supabase-js` and `@supabase/ssr`.
- **AI editor:** Python with [ffmpeg](https://ffmpeg.org), [NumPy](https://numpy.org), [OpenCV](https://opencv.org), [Pillow](https://python-pillow.org), [Requests](https://requests.readthedocs.io).
- **Fonts (SIL Open Font License):** Bricolage Grotesque, Schibsted Grotesk, Geist.

## Run it locally
```bash
npm install
npm run dev
```
`.env.local` needs these variables (no values in the repo):

| Variable | What it does |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `SUPABASE_SECRET_KEY` | server only: API routes and the AI worker |
| `KRU_ARTIST_INVITE_CODE` | invite code for artist accounts (16+ characters); without it artist sign-up is closed |
| `KRU_ARTIST_PIN` | optional: a PIN for the demo dashboard buttons |
| `KRU_DEMO_UNLOCK` | `1` turns on the demo button that unlocks memories at once |
| `KRU_DEMO_FANS` | `1` gives every visitor without an account a guest account (judging only) |

The schema is in [supabase/migrations/](supabase/migrations/), the demo data in `supabase/seed.sql` and `supabase/seed_demo_fans.sql`. The AI worker: `python3 scripts/ai/drop_worker.py` (needs ffmpeg and the Python packages above).

## Repo map
- `app/(fan)/`, `components/fan/`: the fan app
- `app/(artist)/`, `components/artist/`: the artist dashboard
- `app/api/`: API routes
- `lib/supabase/`, `lib/db/`: Supabase clients, rules, demo ids
- `supabase/`: migrations and seed
- `scripts/ai/`, `drop-editor/`: the AI editor
- `reports/`, `research_notes/`: our research on automatic montage
- `nibiru/`: the NIBIRU festival map renders
- `pitch/`: the pitch deck
- `setup/`: per-role Claude Code settings (who can edit which files)
- `.github/readme/`: the images in this README
- `vault/`: our docs: product, contracts, decisions, AI logs ([vault/00-start.md](vault/00-start.md))

## Team
Andrei (Backend and the AI editor) · Dan (Frontend) · Ianuș (AI) · Maria (Design and Pitch)

## License
All rights reserved (see [LICENSE](LICENSE)). The repository is public only so the Hackstage 2026 jury and organizers can read the project.
