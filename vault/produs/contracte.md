---
tags: [contracte]
owner: Backend
status: v0, propunere. Se îngheață sâmbătă la 10:30
---
# Contracte

Contractele sunt singurul loc unde se întâlnesc bucățile fiecăruia. După ce se îngheață (10:30), orice schimbare o face Backend: o anunță în chat cu prefixul `contract`, iar ceilalți fac `git pull`. Niciun câmp nu se schimbă „în treacăt”.

## Convenții de nume
- Tabele și coloane: `snake_case`, iar tabelele la plural (`squad_members`).
- TypeScript: `camelCase` pentru variabile, `PascalCase` pentru tipuri și componente.
- Fișiere: `kebab-case.tsx`. Rutele și textele din cod sunt în engleză; lista rutelor e în [[kru]], la ecrane.
- ID-uri: `uuid`. Timp: `timestamptz`, în UTC.
- Tipurile DB le generează Backend cu `supabase gen types` în `lib/supabase/types.ts`. Nimeni nu le editează de mână.

## Fluxul DROP, pas cu pas
Cine cheamă ce și în ce ordine. Ce nu e scris aici nu face parte din contract.

1. **Join** (Frontend → Backend). Fanul scanează QR-ul și ajunge pe `/join/[squadId]`. Aplicația face sign-in anonim în Supabase, fanul își scrie un nickname, apoi se creează rândul din `profiles` (id = `auth.uid()`) și cel din `squad_members`. Fanul ajunge pe `/drop`.
2. **Gata de filmat** (Frontend). Pe `/drop` fanul dă voie la cameră și intră în Presence pe canalul `drop:{event_id}`, cu `{ profile_id, squad_id }`. Dashboard-ul numără prezențele: ăsta e KPI-ul „fans ready to film”. Un fan care nu e pe `/drop` cu camera pornită nu filmează nimic.
3. **DROP** (Design+Pitch → Backend). Butonul de pe dashboard cheamă `POST /api/drops`. Ruta creează rândul din `drops` (`live`) și trimite pe canal `{ type: "countdown", drop_id, starts_at }`, cu `starts_at` = ora serverului + 3 s.
4. **Filmare** (Frontend). Fiecare telefon numără până la `starts_at` și filmează 15 s.
5. **Upload** (Frontend → Backend). Telefonul cheamă `POST /api/drops/[id]/clips`. Ruta creează rândul din `drop_clips` și răspunde cu un signed upload URL (`path`, `token`). Telefonul urcă fișierul cu `uploadToSignedUrl(path, token, file)` și arată „clip trimis”. Dashboard-ul primește rândul nou din `drop_clips` și crește contorul de clipuri de pe proiector.
6. **Sfârșit** (Design+Pitch → Backend → AI). La `starts_at + 30 s` (15 s de filmare plus timp de upload), dashboard-ul cheamă `POST /api/drops/[id]/end`. Ruta pune `drops.status = ended`, trimite `{ type: "ended", drop_id }` și creează rândul din `drop_edits` cu `queued`. Apoi dashboard-ul cheamă `POST /api/ai/drop-edit`. Dacă AI a ales la spike worker-ul local, worker-ul ia singur rândurile `queued` și apelul ăsta nu mai e nevoie.
7. **Tăiere** (AI). Pune `processing`, folosește doar clipurile care chiar există în `drop-clips/{drop_id}/`, scrie `drop-edits/{drop_id}.mp4`, apoi pune `ready` cu `video_path` și `caption`. Dacă pică: `failed`.
8. **Rezultat** (Design+Pitch). Dashboard-ul primește schimbarea pe `drop_edits` și arată „Ready to post”. Leaderboard-ul citește `squad_points`.

## Date (Supabase Postgres)
| Tabel | Câmpuri cheie | Note |
|---|---|---|
| `profiles` | id (= `auth.uid()`, sesiune anonimă), handle, display_name, city, avatar_color | |
| `artists` | id, name, handle | fictivi în demo |
| `events` | id, name, venue, city, starts_at, ends_at | festival sau seară în club |
| `squads` | id, event_id, artist_id, name, max_members, vibe_tags `text[]` | |
| `squad_members` | squad_id, profile_id, joined_at | cheie primară compusă |
| `messages` | id, squad_id, profile_id, body, created_at | chat |
| `drops` | id, event_id, artist_id, status (`armed` / `live` / `ended`), starts_at | |
| `drop_clips` | id, drop_id, squad_id, profile_id, storage_path, duration_ms, ai_score | un clip de fan |
| `drop_edits` | id, drop_id, status (`queued` / `processing` / `ready` / `failed`), video_path, caption | rezultatul AI. Ăsta e „Drop clip”-ul din UI; `drop_clips` are doar clipurile brute ale fanilor |
| `squad_points` | squad_id, event_id, points | view: 10 puncte pentru fiecare clip din `drop_clips` |

## Storage
- `drop-clips/{drop_id}/{profile_id}.{webm|mp4}`: clipurile fanilor
- `drop-edits/{drop_id}.mp4`: video-ul final
- `drop-assets/track.mp3`: piesa de sub video. O urcă AI.

## Realtime
- Canalul `drop:{event_id}`: broadcast (`countdown`, `ended`) și presence (`{ profile_id, squad_id }`).
- Postgres changes pe `drop_clips` și `drop_edits` → dashboard-ul artistului (contorul de clipuri și rezultatul AI), și pe `messages` → chatul squad-ului. Backend adaugă toate trei tabelele în publicația `supabase_realtime`, în migrație, cu politică RLS de SELECT pentru `anon` și `authenticated`. Fără ea evenimentele nu ajung, iar eroare nu apare nicăieri.

## API (route handlers Next.js)
| Rută | Cine o face | Primește | Răspunde |
|---|---|---|---|
| `POST /api/drops` | Backend | `{ event_id }` | `{ drop_id, starts_at }` |
| `POST /api/drops/[id]/clips` | Backend | `{ squad_id, ext, duration_ms }` | `{ clip_id, path, token }` |
| `POST /api/drops/[id]/end` | Backend | nimic | `{ drop_edit_id }` |
| `POST /api/ai/drop-edit` | AI | `{ drop_id }` | `{ status }` |
| `POST /api/ai/caption` | AI | `{ drop_id }` | `{ caption, hashtags }` |
| `GET /api/time` | Backend (*propus*, vezi „Ceasul comun”) | nimic | `{ server_ms }` |

## Ceasul comun (*propunere Backend, se confirmă la 10:30*)
`starts_at` vine în ora serverului, dar fiecare telefon numără după ceasul lui. Ceasurile telefoanelor pot diferi între ele, iar un clip pornit mai devreme sau mai târziu strică montajul cu mai multe unghiuri.

- `GET /api/time` răspunde `{ server_ms }`: ora serverului în milisecunde (epoch, UTC). Răspunsul nu se cache-uiește nicăieri, altfel telefoanele primesc o oră veche.
- Pe `/drop` (pasul 2), telefonul cheamă ruta de 5 ori și păstrează măsurătoarea cu dus-întorsul cel mai scurt: `offset = server_ms + rtt / 2 − t1`, unde `t0` și `t1` sunt ora locală la trimitere și la primire, iar `rtt = t1 − t0`.
- La pasul 4, telefonul numără până la `starts_at` după `ora locală + offset`.
- Dacă ruta nu răspunde, telefonul folosește ceasul lui (`offset = 0`), ca acum. Fluxul de aur nu depinde de ea.

Ruta o face Backend. Frontend o folosește doar dacă echipa e de acord la 10:30; fără ea, totul merge ca până acum.

## Variabile de mediu
`.env.example` (Backend, după claim) are exact numele astea, fără valori:

| Variabilă | Unde se folosește |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser și server |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser și server |
| `SUPABASE_SECRET_KEY` | doar server: rutele API și worker-ul AI |
| cheia modelului AI (ex. `ANTHROPIC_API_KEY`) | doar server. O adaugă AI după spike |

## Date demo (fictive)
Seed-ul folosește ID-uri fixe, ca toată lumea să poată lucra pe mock înainte să fie gata baza de date. Constantele stau în `lib/db/demo.ts` (Backend).

| Ce | Nume | id |
|---|---|---|
| eveniment | Sunwave 2027 · Costinești | `00000000-0000-0000-0000-000000000001` |
| artist (pe dashboard) | MIRA K (pop) | `00000000-0000-0000-0000-000000000011` |
| artist | Bass Mamas (duo DJ) | `00000000-0000-0000-0000-000000000012` |
| squad | Neon Wolves | `00000000-0000-0000-0000-000000000021` |
| squad | Bass Mamas Crew | `00000000-0000-0000-0000-000000000022` |
| squad | Costinești Crew | `00000000-0000-0000-0000-000000000023` |

Piesa e liberă de drepturi sau generată și o trecem în README. Dacă organizatorii ne dau voie să folosim nume reale, schimbăm doar seed-ul.
