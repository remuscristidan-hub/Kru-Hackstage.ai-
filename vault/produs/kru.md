---
tags: [produs]
---
# kru

> **Find your squad before the drop.**

kru e o aplicație cu swipe în care îți găsești gașca (squad-ul) pentru festivaluri și cluburi. Când un artist apasă **DROP**, toate squad-urile din public filmează aceleași 15 secunde, iar kru taie automat clipurile într-un video vertical cu piesa artistului, gata de postat pe TikTok sau Instagram.

- **Pentru fani:** găsești oameni cu gusturi muzicale apropiate, mergi cu ei la festival, vă regăsiți în mulțime, strângeți puncte și premii.
- **Pentru artiști:** primesc automat conținut UGC filmat din mii de unghiuri, în momentul ales de ei, plus date despre fanii din sală.
- **Pentru branduri:** teme sponsorizate pentru squad-uri și filtre pe clipuri.

## Numele
- Aplicația se numește **kru**. Numele vechi „groupify” nu mai apare nicăieri: nici în cod, UI, pitch sau commit-uri.
- Se scrie mereu cu literă mică: `kru`. Wordmark-ul e **kru.**, cu punctul roșu. Partea pentru artiști se numește „kru for artists”.

## Ecrane (din mock-up)
### Aplicația de fan: mobil, 390 × 844
| # | Ecran | Rută | Ce face |
|---|---|---|---|
| 01 | Match (onboarding) | `/match` | conectezi Spotify, vezi artiștii de top și „taste match” (ex. 87%) cu fanii care merg la același festival |
| 02 | Discover | `/discover` | swipe prin squad-uri pentru un festival: card mare cu sticker „92% MATCH”, membri, locuri libere, tag-uri de vibe, butoane ✕ / ⚡ / ♥ |
| 03 | Squad | `/squads`, `/squads/[id]` | membrii, chatul, „squad deal” (bilete în grup cu reducere), tema sponsorizată, carpool |
| 04 | Hype | `/hype` | provocări de la artist înainte de show (ex. filmați-vă ținuta pe piesa nouă), clipurile trimise de squad-uri |
| 05 | Live | `/live` | harta festivalului cu membrii squad-ului, butonul „I'm lost”, mesaj SOS cu un tap |
| 06 | Drop Moment | `/drop` | ecran negru de cameră: „[artist] triggered the DROP”, countdown 3·2·1, filmezi 15 s, filtru de brand. Fără tab bar |
| 07 | Battles & rewards | `/battles` | squad contra squad, leaderboard, premii (meet & greet, merch, shoutout) |
| 08 | Profile | `/me` | puncte, badge-uri, festivaluri, clipurile tale de la DROP-uri |
| | Join din QR | `/join/[squadId]` | intri direct într-un squad, fără cont (vezi [[contracte]], fluxul DROP) |

Tab bar: Discover · Squads · Live · Hype · Me. Rutele de fan stau în `app/(fan)/`, iar `/` trimite la `/discover`.

### Dashboard-ul artistului: desktop, 1440
Ruta e `/artist`, în `app/(artist)/artist/` (numele unui route group nu apare în URL). Butonul mare **DROP** („Hit DROP on your biggest song”), câți fani sunt gata să filmeze, clipul final „Ready to post” (Post to TikTok / Post to Instagram), clipurile UGC pe 7 zile, hype-ul pe orașe, vizualizările clipului, provocarea de brand și squad-ul de top al serii (Shoutout).

## Vocabular
Folosiți exact aceste cuvinte în UI, cod și pitch.

| Termen | Înseamnă | În cod |
|---|---|---|
| squad | grupul de fani care merg împreună | `squad`, `squads` |
| DROP / Drop Moment | momentul declanșat de artist în care toți filmează 15 s | `drop`, `drops` |
| clip | filmarea de 15 s a unui fan | `clip`, `drop_clips` |
| Drop clip | video-ul final, tăiat de AI din clipurile fanilor | `dropEdit`, `drop_edits` |
| taste match | potrivirea muzicală, în % | `tasteMatch` |
| Hype | provocările dinainte de show | `hype` |
| battle | competiția squad contra squad | `battle` |
| squad points | punctele squad-ului | `points` |
| SOS / I'm lost | regăsirea în mulțime | `sos` |
| squad deal | bilete în grup cu reducere | `deal` |
| sponsored theme | tema de brand pentru squad-uri | `theme` |

## Mock-up-ul de referință
https://groupify-mockup-redline24.vercel.app: e protejat cu login Vercel, pe contul echipei.
- E **doar referință vizuală**. Nu copiați HTML sau CSS din el, pentru că tot codul trebuie scris la eveniment. Ce contează din el e deja trecut în [[design-system]] și [[componente]].
- Datele din mock-up (INNA, Carla's Dreams, Beach, Please! etc.) sunt reale. În demo folosim date fictive, vezi [[contracte]].
