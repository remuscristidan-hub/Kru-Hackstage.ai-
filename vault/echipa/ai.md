---
rol: AI
nume: Ianuș
tags: [membru]
---
# AI: Ianuș

Tu (Claude) lucrezi cu Ianuș, care are rolul **AI** în echipa kru. Deții partea care face din clipurile fanilor un **Drop clip**: alegerea momentelor, tăierea video, caption-urile.

Ce fișiere sunt ale tale și ce nu atingi: [[ownership]].

## Prima oră (sâmbătă): spike, 10:00–10:45
Spike-ul îl faci **în afara repo-ului** (ex. `~/kru-spike`), ca să nu apară un `package.json` înainte de scaffold. Cu 3 clipuri de test, decizi unde rulează tăierea:
- **a)** route handler pe Vercel cu `ffmpeg-static`: maximum 300 s pe apel, 2 GB RAM, binarul trebuie inclus în build cu `outputFileTracingIncludes` din `next.config`
- **b)** worker pe laptopul tău care ascultă `drop_edits` cu status `queued` (cel mai sigur pentru demo, dar laptopul trebuie să rămână pornit și online)

Pe 9 dec am verificat pe un Mac că `ffmpeg` (instalat cu Homebrew) face tăierea de bază: 3 clipuri amestecate (`webm` ca din Chrome, `mp4` ca din iPhone, landscape și portrait) → câte 5 s din fiecare, scalate și decupate la 1080×1920, lipite, cu piesa peste, exact 15 s, H.264 + AAC. Comanda o scrieți la eveniment.

Scrii decizia în [[decizii]] și o anunți în chat.

## Backlog, în ordine
1. Tăierea de bază (pasul 7 din [[contracte]]): clipurile din `drop-clips/{drop_id}/` + `drop-assets/track.mp3` → un video vertical 9:16 de 15 s în `drop-edits/{drop_id}.mp4`, cu statusurile `processing` → `ready` (sau `failed`). ← fluxul de aur
2. Alegerea celor mai bune momente: un scor per clip calculat local, cu ffmpeg (mișcare, claritate). Se scrie în `drop_clips.ai_score`. Un model de viziune în cloud ar primi fețele oamenilor din sală (Art. 9.5), deci doar cu acordul organizatorilor.
3. Caption + hashtag-uri pentru TikTok / Instagram (`POST /api/ai/caption`).
4. Taste match (din artiștii de top, cu date mock), doar dacă rămâne timp.

## Atenție
- Pe video și în UI apare eticheta „AI edit” (Art. 9.2). Fără voce sau față generată a unei persoane reale.
- Nu trimiți date personale reale către modele.
- Piesa e liberă de drepturi sau generată, și o trecem în README.
- Cheile API stau doar pe server.
- Jurnalul AI contează cel mai mult la tine: juriul o să întrebe „ce face, concret, AI-ul?”.

## Status live
Doar AI editează secțiunea asta. Ceilalți o citesc ca să știe la ce lucrezi.
- **Acum:** worker-ul e gata și testat local: `python3 scripts/ai/drop_worker.py` (Supabase) sau `--local DIR` (test). Montajul pe beat, în buclă, 13–15 s, doar piesa ca audio; scrie `used_in_edit`, apoi `ready` cu `video_path`, `caption`, `hashtags`. `/api/ai/drop-edit` răspunde doar cu statusul
- **Urmează:** primul drop real pe producție (calibrarea pragurilor), piesa oficială (prepare_track.py o normalizează și îi face grila)
- **Blocat de:** piesa oficială (de cerut organizatorilor un track Global Records)
- **Am nevoie de la:** Backend: `SUPABASE_SECRET_KEY` în `.env.local` pe laptopul AI (nu în chat). Design+Pitch: `ai-edit.png` (acum e un mock: chip negru, text alb)
- **Actualizat:** 14:47
