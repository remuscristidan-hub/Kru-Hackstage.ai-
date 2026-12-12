---
tags: [log]
owner: AI
---
# Jurnal AI: rolul AI

Regulamentul (Art. 5.2) cere să notăm ce tool-uri AI am folosit și ce părți sunt generate sau asistate de AI. Claude adaugă un rând la fiecare bucată terminată. Din jurnalele astea se scrie secțiunea „AI” din README.

Aici intră două lucruri: AI-ul folosit ca să scriem cod **și** AI-ul folosit în produs (modelele care aleg momentele, fac tăierea și scriu caption-urile).

| Ora | Tool / model | Ce a generat sau asistat | Fișiere |
|---|---|---|---|
| 10:25 | Higgsfield: Seedance 2.5 (video), ElevenLabs Music v2.5 | 7 clipuri de test cu fani fictivi (5 s, 9:16) și o piesă generată de 30 s, doar pentru testarea editorului. Nu sunt în repo și nu intră în demo | — |
| 11:00 | Claude (Opus 5.5) | editorul automat: analiza clipurilor (OpenCV: detecție de fețe → cameră față/spate, claritate, mișcare, lumină → `ai_score`), analiza piesei (tempo, beat, refren) și 5 stiluri de montaj: crowd_cut, dual_cam, singalong_grid, angles, crowd_takeover; watermark pe planul free | `scripts/ai/kru_edit.py` |
| 12:30 | Claude (Opus 5.5) | „Pass the Mic”: sincronizarea clipurilor după sunet (corelație încrucișată cu piesa, cu încredere per clip și rezervă pe cel mai bun clip), detectarea momentului în care se oprește muzica, montaj de 15 s: piesa → vocile fanilor → piesa | `scripts/ai/pass_the_mic.py` |
| 12:30 | — (componente open source) | OpenCV (Apache 2.0) și modelul Haar `haarcascade_frontalface_default.xml` (licența Intel/OpenCV, BSD), ffmpeg (LGPL/GPL), numpy (BSD), fontul Bricolage Grotesque (OFL) | `scripts/ai/assets/` |
| 13:04 | Claude (Opus 5.5) | Pass the Mic, testat pe clipuri reale de concert: sincronizare cu ferestre glisante (clipuri pornite înainte/după piesă), fix la marginile envelope-ului (potriviri false la început), vocea vine din clipul selfie, nu din piesă | `scripts/ai/pass_the_mic.py` |
| 14:47 | Claude (Opus 5.5) | worker-ul AI după nota de cercetare „Tăiem drop clip-ul pe beat, în buclă”: lungime = număr întreg de unități de beat (~13–15 s), 6–9 cadre tăiate doar pe beat, filtre dure (întuneric, ars, tremur), scor robust pe drop (mediană + MAD), greedy fără repetări la rând și la cusătura buclei, anti-jump-cut cu dHash; doar ffmpeg + numpy, fără fețe și fără audio de la fani. Pașii din contract (processing → așteptarea fișierelor → upload → used_in_edit → ready / failed), caption și hashtag-uri din date nepersonale; ruta /api/ai/drop-edit răspunde cu statusul | `scripts/ai/montage.py`, `scripts/ai/drop_worker.py`, `app/api/ai/drop-edit/route.ts` |
| 14:47 | Claude (Opus 5.5) | pregătirea piesei: loudnorm în două treceri (-14 LUFS, -1 dBTP) și grila de beat-uri cu un tracker propriu (numpy; Beat This! nu era instalat), verificată cu click track | `scripts/ai/prepare_track.py`, `lib/ai/track-beats.json`, `scripts/ai/assets/track.mp3` (piesa generată cu ElevenLabs Music prin Higgsfield) |
| 15:10 | Claude (Opus 5.5) | stilul „cinematic” peste planul pe beat, după editul de referință al echipei: titlu cu litere rărite + subtitlu typewriter cu cuvânt evidențiat, cadre-preview care apar scurt sub titlu, flash alb pe downbeat, zoom „punch-in”, micro-burst de 3 tăieturi din 3 telefoane, slow-motion pe cadrul lung, grade ușor + vignetă | `scripts/ai/styles.py`, `scripts/ai/montage.py`, `scripts/ai/prepare_track.py` |
| 01:38 | Claude (Sonnet 5.5) | logo kru (13 dec): variante de concept și setul final al variantei 31 (iconițe, lockup, wordmark, o culoare), SVG generat din cod; imaginile de explorare din Higgsfield (GPT Image) nu au fost folosite în logo | `public/brand/logo/` |
