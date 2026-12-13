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

1. **Join, cu cont** (Frontend → Backend; contul e obligatoriu din 12 dec, 19:08). Fanul scanează QR-ul și ajunge pe `/join/[squadId]`. Fără sesiune, aplicația face sign-in anonim în Supabase, doar pentru pașii contului. Fanul își scrie numele și @username-ul (Ghid §13): `profiles.upsert` cu `{ id, handle, display_name }` (id = `auth.uid()`), apoi `PATCH /api/me { full_name }`. Urmează contul (pasul 9), peste aceeași sesiune, deci `auth.uid()` și `profile_id` nu se schimbă. Abia cu sesiunea de cont (`is_anonymous: false`, după `signInWithPassword`) se creează rândul din `squad_members`, iar fanul ajunge pe `/drop`. Un fan anonim primește `42501` la intrarea în squad sau solo. **Solo** (fără squad, din 12 dec, 15:55): fanul intră la eveniment, nu într-un squad: același profil și același cont, apoi rândul lui din `event_fans` (`event_id`, `profile_id`), fără `squad_members`. Un fan e ori solo, ori într-un squad (Ghid §9).
2. **Gata de filmat** (Frontend). Pe `/drop` fanul dă voie la cameră și intră în Presence pe canalul `drop:{event_id}`, cu `{ profile_id, squad_id }` (`squad_id: null` pentru un fan solo). Dashboard-ul numără prezențele: ăsta e KPI-ul „fans ready to film”. Un fan care nu e pe `/drop` cu camera pornită nu filmează nimic.
3. **DROP** (Design+Pitch → Backend). Butonul de pe dashboard cheamă `POST /api/drops`. Ruta creează rândul din `drops` (`live`, cu `artist_id` = headliner-ul evenimentului, `billing` 1; artistul demo doar la un eveniment fără line-up) și trimite pe canal `{ type: "countdown", drop_id, starts_at }`, cu `starts_at` = ora serverului + 5 s (3 s până la 12 dec, 14:15; la test broadcast-ul ajunsese doar cu 1,6 s înainte).
4. **Filmare** (Frontend). Fiecare telefon numără până la `starts_at` și filmează 15 s.
5. **Upload** (Frontend → Backend). Telefonul cheamă `POST /api/drops/[id]/clips` (cu `squad_id` sau, solo, cu `squad_id: null`). Ruta creează rândul din `drop_clips` și răspunde cu un signed upload URL (`path`, `token`). Telefonul urcă fișierul cu `uploadToSignedUrl(path, token, file)` și arată „clip trimis”. Dashboard-ul primește rândul nou din `drop_clips` și crește contorul de clipuri de pe proiector.
6. **Sfârșit** (Design+Pitch → Backend → AI). La `starts_at + 30 s`, dashboard-ul cheamă `POST /api/drops/[id]/end`. Ruta pune `drops.status = ended`, trimite `{ type: "ended", drop_id }` și creează rândul din `drop_edits` cu `queued`. Montajul îl ia singur worker-ul AI, din rândurile `queued` (ruta `POST /api/ai/drop-edit` a fost scoasă pe 13 dec). Măsurat la testul din 12 dec, 13:38: un clip de 12 MB a ajuns în Storage la `starts_at + 40 s`, deci după `/end`. Tot `/end` creează memories: câte un rând în `memories` pentru fiecare clip din `drop_clips` al drop-ului, cu `unlock_at = drops.starts_at + 21 de zile`. Un al doilea apel adaugă doar ce lipsește. Dacă pasul ăsta pică, `/end` răspunde la fel. *Gata* (testat pe producție, 12 dec, 15:34).
7. **Tăiere** (AI). Pune `processing` și așteaptă fișierele: pentru fiecare rând din `drop_clips` al drop-ului trebuie să existe fișierul de la `storage_path`. Verifici la ~2 s, cel mult 60 s de la `queued`, apoi folosești doar clipurile care chiar există în `drop-clips/{drop_id}/`. Ordinea la final:
   - urci `drop-edits/{drop_id}.mp4`;
   - urci posterul `drop-edits/{drop_id}.jpg` (un cadru JPEG de la ~1 s, 540 px lățime; din 13 dec, 07:35); dacă posterul pică, montajul merge mai departe fără el;
   - pui `used_in_edit = true` pe clipurile din `drop_clips` folosite în montaj;
   - abia apoi pui `ready` cu `video_path`, `poster_path` (doar dacă posterul a urcat), `caption` și `hashtags`, într-un singur update. Nu trimiți `ready_at`: se pune singur.

   `video_path` e cheia din bucket, fără numele bucket-ului: `{drop_id}.mp4` (`data.path` din `upload`, nu `fullPath`), ca `drop_clips.storage_path`. `hashtags` sunt cuvinte fără „#”, `[]` dacă nu sunt, niciodată `null`; `caption` nu conține hashtag-uri. Dacă pică doar textul, pui oricum `ready` cu `video_path`. Dacă pică montajul: `failed`, fără să atingi `used_in_edit`.
8. **Rezultat** (Design+Pitch, Frontend). Dashboard-ul primește schimbarea pe `drop_edits` și arată „Ready to post”: video-ul, `caption` și `hashtags`. Rezumatul drop-ului vine din `drop_stats`, iar leaderboard-ul din `squad_points`. Telefonul fanului urmărește montajul drop-ului și, la `ready`, își citește o dată clipul: cu `used_in_edit = true` arată „Clipul tău e în montajul final”, altfel „Montajul e gata” (§1).
9. **Contul, la intrare** (Frontend → Backend). Din 12 dec, 19:08, contul e obligatoriu și se face la join (pasul 1), înainte de squad și de DROP. Sesiunea anonimă rămâne doar pentru pașii de mai jos.
   - Se face peste sesiunea anonimă: același `auth.uid()`, același `profile_id`, aceleași clipuri, squad-uri și memories.
   - Fără acord, fără vârsta de 14+ și fără poză nu există cont.
   - Nu pleacă niciun email.

   Pașii:
   1. **Acordul**, pe un ecran separat, cu două bife obligatorii: „Accept termenii kru” și „Sunt de acord ca poza mea să fie păstrată și văzută de fanii kru cu cont”.
   2. **Vârsta.** Fanul scrie data nașterii; la 14–15 ani apare bifa „Părintele meu e de acord”. Telefonul cheamă `POST /api/me/photo`.
      - Serverul calculează vârsta cu data de azi din București.
      - Sub 14 ani refuză, iar la 14–15 ani cere bifa părintelui.
      - Data nașterii nu se salvează nicăieri.
      - Răspunsul e linkul de upload pentru poză.
   3. **Poza**, făcută pe loc cu camera frontală: un cadru JPEG, urcat cu `uploadToSignedUrl` în `avatars`.
   4. **Emailul și parola** → `POST /api/me/account`. Serverul verifică acordul, vârsta și poza, apoi face din sesiunea anonimă un cont.
   5. **Imediat după**, telefonul face `signInWithPassword({ email, password })`. Când serverul pune parola, Supabase închide toate sesiunile fanului, inclusiv pe cea anonimă. Rezultatul e același id, acum cu `is_anonymous: false`.

10. **Memories** (Backend → Frontend). Fiecare clip al unui drop devine un memory, deblocat la `drops.starts_at + 21 de zile`.
   - Până atunci nu apare deloc.
   - Ecranul Me citește `GET /api/me/memories`.
   - Merge și pentru fanii anonimi; contul îl păstrează pe alt telefon.
   - Fără push: doar card sau banner.
   - La demo, `POST /api/drops/[id]/memories/unlock` le deschide pe loc, doar cu `KRU_DEMO_UNLOCK=1` pe server.

## Date (Supabase Postgres)
| Tabel | Câmpuri cheie | Note |
|---|---|---|
| `profiles` | id (= `auth.uid()`: întâi sesiunea anonimă, apoi contul, cu același id), handle, display_name, city, avatar_color, created_at, consent_at, age_confirmed_at, parental_consent_at, avatar_path, full_name | `full_name` = numele real (1–40 de caractere, din 12 dec, 18:07): îl citește și îl scrie doar serverul, prin `PATCH /api/me`, și îl dau rutele doar fanilor cu cont. handle are 3–24 caractere (litere mici, cifre, punct și underscore; începe și se termină cu literă sau cifră; fără două puncte la rând), nu poate fi un nume rezervat sau handle-ul unui artist ori o variantă a lui (check și trigger din 12 dec, 19:08: `23514`), și e **unic**, fără să țină cont de literele mari (din 12 dec, 17:55; un nume luat dă `23505`, HTTP 409, la `profiles.upsert`; verifici înainte cu `supabase.rpc('handle_available', { p_handle })`). **Din browser se citesc doar** `id, handle, display_name, city, avatar_color, created_at`: `select('*')` sau `profiles(*)` dau `42501`. Fanul scrie doar `id, handle, display_name, city, avatar_color`. Ultimele patru coloane sunt ale contului și le scrie și le citește doar serverul: `consent_at` (cele două bife de acord), `age_confirmed_at` (vârsta de 14+ verificată pe server), `parental_consent_at` (bifa părintelui, doar la 14–15 ani), `avatar_path` (`{id}.jpg` în `avatars`, pus de `POST /api/me/account`). Data nașterii nu se salvează nicăieri. `demo_points` (din 13 dec, 08:14) = punctele de start ale unui cont demo (100, altfel 0): o scrie și o citește doar serverul și intră în `fan_wallet` (§16, §18). Lungimi (din 13 dec, 06:47): `display_name` cel mult 40, `city` 60, `avatar_color` 32. |
| `artists` | id, name, handle, photo_path, photo_credit, bio, genre, created_at | fictivi în demo (în afară de excepțiile din „Date demo”) sau făcuți de artiști cu cont (din 13 dec, 04:15, „Artiștii cu cont”). `handle` e unic (fără litere mari) și în formatul @username-ului; `name` 2–40 de caractere. `bio` 1–160 de caractere sau null, `genre` din lista serilor (`pop`, `dance`, `electronic`, `house`, `techno`, `hip-hop`, `trap`, `rock`, `indie`, `disco`) sau null; le schimbă artistul cu cont prin `PATCH /api/artists/me`. `photo_path` = poza din `public/`, de forma `/brand/artists/<nume>.(jpg\|jpeg\|png\|webp)`, cu litere mici, sau null. `photo_credit` (1–80 de caractere) vine mereu împreună cu `photo_path`: amândouă sau niciuna |
| `events` | id, name, venue, city, starts_at, ends_at, kind (`festival` / `club` / `concert`), genres `text[]`, featured, cover_path, cover_credit, lat, lng, blurb, created_by, created_at | feed-ul de evenimente. `created_by` (din 13 dec, 04:15) = contul de artist care a pus seara prin `POST /api/events` (badge-ul „New” din Discover), null la serile din seed și după ștergerea contului. `blurb` = descrierea scurtă a serii, 1–80 de caractere (din 13 dec, 03:14): apare sub afiș și pe pagina serii, în locul creditului; `cover_credit` rămâne în bază, iar UI-ul arată din el doar chip-ul „AI” când e `Imagine generată AI` (Art. 9.2). `lat` și `lng` = punctul evenimentului pe harta României (grade zecimale, WGS84), amândouă sau niciuna, doar în România; pentru cele 10 evenimente demo sunt coordonatele orașului. `featured` = serile cu afiș care urmează: …001–…004, …054, …055, …057–…059, plus …020 (Noua Unspe: Live, din 12 dec, 19:16); …053 și …056 au afiș, dar sunt trecute, deci nu sunt featured (din 13 dec, 03:03). `cover_path` = calea afișului din `public/`, de forma `/brand/events/<nume>.(jpg\|jpeg\|png\|webp)`, cu litere mici, sau null. `cover_credit` (1–80 de caractere, ex. „Imagine generată AI”) vine mereu împreună cu `cover_path`: amândouă sau niciuna |
| `event_artists` | event_id, artist_id, billing | line-up-ul unui eveniment; cheie primară compusă. `billing` = poziția pe afiș: 1 = headliner, apoi 2, 3 |
| `squads` | id, event_id, artist_id, name, max_members, vibe_tags `text[]`, created_at, created_by | artist_id poate fi null. `created_by` (din 13 dec, 03:27) = fanul care l-a făcut prin `POST /api/squads`, null la cele din seed și după ștergerea contului lui. Un fan face cel mult un squad pe eveniment, iar numele e unic pe eveniment, fără să țină cont de literele mari (indexuri unice). Îl scrie doar serverul |
| `squad_members` | squad_id, profile_id, joined_at | cheie primară compusă. Din 13 dec, 06:47: `max_members` se respectă și în bază (un fan care nu e deja membru primește `23514` `squad_full` la un squad plin); fanul scrie doar `squad_id` și `profile_id`, `joined_at` îl pune baza (la fel în `event_fans`) |
| `messages` | id, squad_id, profile_id, body, created_at | chat. body are 1–500 caractere. Fanul scrie doar `squad_id`, `profile_id` și `body` (din 13 dec, 06:47); `id` și `created_at` le pune baza |
| `drops` | id, event_id, artist_id, status (`armed` / `live` / `ended`), starts_at, created_at | starts_at e null doar cât drop-ul e `armed` |
| `drop_clips` | id, drop_id, squad_id, profile_id, storage_path, duration_ms, ai_score, used_in_edit, created_at | un clip de fan. `squad_id` e `null` la un fan solo (punctele lui merg în `solo_points`). Unic pe (drop_id, profile_id): retry-ul e upsert. `used_in_edit` (implicit `false`) îl pune AI pe `true` când clipul intră în montajul final |
| `drop_edits` | id, drop_id, status (`queued` / `processing` / `ready` / `failed`), video_path, poster_path, caption, hashtags `text[]`, ready_at, created_at, updated_at | rezultatul AI. `poster_path` (din 13 dec, 07:35) = `{drop_id}.jpg` în `drop-edits` sau null (montaj fără poster): îl pune doar worker-ul, cu `ready`. Ăsta e „Drop clip”-ul din UI; `drop_clips` are doar clipurile brute ale fanilor. Unul singur per drop (drop_id unic). `hashtags` sunt fără „#” (îl pune UI-ul), implicit `{}`. `updated_at` și `ready_at` se pun singure: `ready_at` = ultima trecere pe `ready` (AI nu-l trimite) |
| `squad_points` | squad_id, event_id, points | view: 10 puncte pentru fiecare clip din `drop_clips` cu squad; clipurile solo nu intră |
| `event_fans` | event_id, profile_id, joined_at | fanii care participă **singuri** la un eveniment (fără squad). Cheie primară compusă. Fanul intră și iese doar el. `POST /api/drops/[id]/clips` cere rândul ăsta pentru un clip solo |
| `solo_points` | event_id, profile_id, handle, avatar_color, points | view: clasamentul solo, 10 puncte pentru fiecare clip fără squad, pe evenimentul drop-ului. Apar și fanii din `event_fans` care n-au filmat încă (0 puncte), iar punctele câștigate rămân și dacă fanul iese de la eveniment |
| `fan_points` | profile_id, clip_points, win_points, points | view (din 13 dec, 02:05): punctele personale ale fanului, peste toate concertele, pentru că squad-ul ține doar o seară. `clip_points` = 10 pentru fiecare clip din `drop_clips` (orice eveniment, cu squad sau solo); `win_points` = 50 pentru fiecare eveniment la care un squad în care fanul e membru **acum** e pe primul loc în `squad_points`, cu puncte > 0 (la egalitate pe primul loc, primesc toți; un eveniment se numără o dată); `points` = suma. Un rând pentru fiecare profil, cu 0 la fanul nou. Premiul se mișcă odată cu clasamentul: cât seara e în curs, îl are squad-ul de pe primul loc acum, iar un fan ieșit din squad îl pierde (clipurile rămân). Se citește ca `anon` și `authenticated`: `.from('fan_points').select('points, clip_points, win_points').eq('profile_id', profileId).maybeSingle()` |
| `drop_stats` | drop_id, event_id, clips, fans, squads, cities, edit_status, ready_at, seconds_to_ready, solo_fans | view: rezumatul unui drop, pentru dashboard. `solo_fans` = câți fani au filmat singuri; `squads` numără doar squad-urile. `fans` = `clips` (un fan are un singur clip pe drop). `cities` numără doar profilurile cu `city` completat; join-ul nu-l cere acum, deci e 0 și îl arăți doar dacă e > 0. `seconds_to_ready` = de la `starts_at` până la `ready_at` (DROP, filmare, așteptarea de 30 s și AI), doar când `edit_status = 'ready'`; timpul doar al AI-ului e `ready_at − created_at` din `drop_edits` |
| `rewards` | id, event_id, rank (1–3), kind (`meet_greet` / `backstage` / `merch` / `shoutout`), title, created_at | premiile din Battles: câte 3 pe fiecare eveniment cu design. `rank` 1 = premiul squad-ului de pe primul loc în `squad_points`; un singur premiu pe loc. Titlurile nu conțin nume de artiști (Art. 9.1) |
| `memories` | id, profile_id, event_id, drop_id, clip_id, unlock_at, seen_at, created_at | clipul fanului dintr-un drop, ca amintire. Unic pe (profile_id, drop_id) și pe clip_id. Îl creează `/end`, cu `unlock_at = drops.starts_at + 21 de zile` (nu `events.ends_at`: evenimentele demo sunt în 2027). Fanul vede doar rândurile lui deja deblocate și schimbă doar `seen_at`. Merge și pentru fanii anonimi. Nu e în realtime |
| `squad_meetups` | squad_id (cheie primară), zone, label, lat, lng, meet_at, set_by, updated_at | punctul de întâlnire al squad-ului, unul pe squad (upsert pe `squad_id`). `zone` = cheia zonei de pe harta festivalului (`^[a-z][a-z0-9_]{1,31}$`, ex. `main_stage`); `lat`/`lng` pentru harta reală de mai târziu, opționale, doar în România. Un punct are zona sau coordonatele. `label` 1–60 de caractere, opțional; `meet_at` opțional. `set_by` = fanul care l-a pus (trebuie să fie el). `updated_at` se pune singur. Îl citește oricine; îl pun, îl mută și îl șterg doar membrii squad-ului. În realtime. Locația fanilor nu se salvează |
| `squad_snaps` | id, squad_id, profile_id, back_path, front_path, caption, created_at | pozele din squad, în stilul BeReal (poza din spate + selfie opțional, oricând, fără timer). Căile le face serverul: `{squad_id}/{profile_id}/{id}-back.jpg` și `-front.jpg`, fixate de un check. `caption` 1–80 de caractere, opțional. Rândurile le citesc doar membrii squad-ului **cu cont** (și în realtime); scrie doar serverul. Pleacă în cascadă cu userul |
| `friendships` | id, requester_id, addressee_id, status (`pending` / `accepted`), created_at, accepted_at | prieteniile, în afara squad-urilor. Cheie primară `id` (din 13 dec, 01:30; înainte, perechea) și o singură relație pe pereche, oricare ar fi direcția (index unic). O citesc doar cei doi, cu cont (și în realtime); scrie doar serverul (`/api/friends`). Pleacă în cascadă cu userul |
| `friend_snaps` | id, profile_id, back_path, front_path, caption, created_at | pozele pentru prieteni, în stilul BeReal. Căile le face serverul: `{profile_id}/{id}-back.jpg` și `-front.jpg`, fixate de un check. Le văd autorul și prietenii lui acceptați, cu cont (și în realtime); scrie doar serverul. Pleacă în cascadă cu userul |
| `artist_members` | artist_id, user_id, role (`owner`), created_at | contul care conduce un artist (din 13 dec, 04:15). `user_id` e din `auth.users`: artistul n-are profil de fan. Un cont, un artist (unic pe `user_id`). Îl scrie doar serverul, la `POST /api/artists`, și doar pentru un artist **nou**: artiștii din seed (INNA, artiștii reali, cei inventați) n-au rând și nu se pot revendica. Fiecare cont își citește doar rândul lui; `anon` nu citește nimic. Pleacă în cascadă cu userul sau cu artistul |
| `artist_follows` | artist_id, profile_id, created_at | fanii care urmăresc un artist (din 13 dec, 04:15). Cheie primară compusă. Fanul cu cont își pune și își scoate singur rândul (RLS: doar `profile_id = auth.uid()`, doar cu cont; `created_at` nu se scrie) și își vede doar rândurile lui; numărul de fani vine din `GET /api/artists/[id]/followers`. Pleacă în cascadă cu fanul sau cu artistul |
| `point_rewards` | id, title, description, kind (`drink` / `discount` / `merch` / `upgrade` / `backstage`), cost, stock, active, sort, created_at | catalogul recompenselor pe puncte (din 13 dec, 07:07): 6 în seed (…301–…306), titluri generice, fără mărci sau artiști reali (Art. 9.1). `stock` null = nelimitat. Îl citește oricine, îl scrie doar serverul |
| `point_redemptions` | id, profile_id, reward_id, cost, code, status (`active` / `used`), created_at, used_at | ce a revendicat fanul (din 13 dec, 07:07), cu codul `KRU-XXXX-XXXX` de arătat la stand. Fanul își citește doar rândurile lui; scrie doar serverul (`redeem_reward`, `use_redemption`). Pleacă în cascadă cu fanul |

Cine scrie ce (RLS): toată lumea citește tot, cu două excepții: din `profiles` se citesc doar coloanele publice, iar `memories` le vede fiecare fan doar pe ale lui, deblocate. Fanul are rolul `authenticated`, fie că e anonim, fie că are cont. Din 12 dec, 19:08, toate scrierile de mai jos, în afară de profil și de ieșirea din squad sau din `event_fans`, cer cont (`is_anonymous: false` în JWT); un fan anonim primește `42501`. El:
- își creează și își schimbă doar profilul lui, și doar `handle`, `display_name`, `city` și `avatar_color`;
- intră și iese doar el din squad și din `event_fans` (solo);
- scrie mesaje doar în squad-urile în care e membru;
- pune `seen_at` doar pe memories lui deblocate.
`events`, `event_artists`, `artists`, `artist_members`, `squads`, `drops`, `drop_clips`, `drop_edits`, `rewards`, `memories` și coloanele contului din `profiles` le scrie doar serverul, cu `SUPABASE_SECRET_KEY`. Funcțiile `artist_name_problem`, `create_artist` și `create_artist_event` le poate chema doar serverul (`service_role`).

Migrația `accounts_memories` (coloanele contului, grant-urile pe coloane la `profiles`, `memories`, bucket-ul `avatars`) e pe Supabase din 12 dec, 15:18.

### Feed de evenimente
Frontend citește `events` direct cu clientul Supabase. Filtre:
- oraș: `.eq('city', 'București')`
- dată: `.gte('starts_at', from).lt('starts_at', to)`, ordonat cu `.order('starts_at')`
- tip: `.eq('kind', 'club')`; valorile sunt `festival`, `club` și `concert`
- gen: `.contains('genres', ['techno'])` (le are pe toate) sau `.overlaps('genres', ['techno', 'house'])` (măcar unul)
- cu afiș: `.eq('featured', true)`
- pe hartă: `.select('id, name, city, starts_at, kind, featured, lat, lng').not('lat', 'is', null)`; un eveniment fără coordonate nu apare pe hartă
- line-up, în ordinea de pe afiș: `.select('*, event_artists(billing, artists(*))').order('billing', { referencedTable: 'event_artists' })`. Headliner-ul are `billing = 1`.

Lista de orașe pentru butoane se scoate din cele 10 rânduri. Când `cover_path` e null, cardul arată varianta fără imagine.

## Storage
- `drop-clips/{drop_id}/{profile_id}.{webm|mp4}`: clipurile fanilor. Bucket privat, maximum 50 MB, `video/webm` sau `video/mp4`. Fanul urcă doar prin signed upload URL. La `uploadToSignedUrl` se trimite `contentType: 'video/webm'` sau `'video/mp4'`. Tipul cu `;codecs=...` de la MediaRecorder e acceptat și el (testat: se salvează ca `video/webm`). Fanul își revede clipul ca memory, prin linkul semnat de 10 minute din `GET /api/me/memories`. `DELETE /api/me` șterge clipurile fanului.
- `drop-edits/{drop_id}.mp4`: video-ul final. Bucket public, maximum 50 MB (limita globală pe planul Free), `video/mp4`. Lângă el, `drop-edits/{drop_id}.jpg`: posterul (`image/jpeg`, ~50 KB, din 13 dec, 07:35), cu `getPublicUrl(poster_path)`. Toate montajele din bucket au marca kru („made with kru · AI edit”): worker-ul refuză `--tier pro` (fără marcă) când scrie în Supabase.
- `drop-assets/track.mp3`: piesa de sub video. O urcă AI. Bucket privat, maximum 20 MB, `audio/mpeg`.
- `friend-snaps/{profile_id}/{snap_id}-back.jpg` și `-front.jpg`: pozele pentru prieteni. Bucket privat, maximum 2 MB, doar `image/jpeg`. Se urcă prin linkurile de la `POST /api/friends/snaps` și se văd doar prin linkurile de 10 minute de la `GET /api/friends/snaps`. Fără politici pe `storage.objects`. `DELETE /api/me` le șterge.
- `squad-snaps/{squad_id}/{profile_id}/{snap_id}-back.jpg` și `-front.jpg`: pozele din squad. Bucket privat, maximum 2 MB, doar `image/jpeg`. Se urcă doar prin linkurile semnate de la `POST /api/squads/[id]/snaps` și se văd doar prin linkurile de 10 minute de la `GET /api/squads/[id]/snaps`, pentru membrii cu cont. Fără politici pe `storage.objects`. Nu ajung la niciun model AI (Art. 9.5). `DELETE /api/me` le șterge.
- `avatars/{profile_id}.jpg`: poza din cont. Bucket privat, maximum 2 MB, `image/jpeg` (acceptă și `image/png` și `image/webp`, dar aplicația trimite JPEG).
  - Se urcă doar prin signed upload URL-ul de la `POST /api/me/photo`, cu `contentType: 'image/jpeg'`. Refacerea pozei suprascrie fișierul.
  - Se vede doar prin linkuri semnate de 10 minute, create de server doar pentru fanii cu cont (`GET /api/squads/[id]/members`, `GET /api/me`). Fără cont vezi inițiale.
  - Fără politici pe `storage.objects`.
  - Poza nu ajunge niciodată la un model AI (Art. 9.5), iar worker-ul AI nu citește bucket-ul.

## Realtime
- Canalul `drop:{event_id}`: broadcast (`countdown`, `ended`) și presence (`{ profile_id, squad_id }`). Canalul e public: telefonul se abonează cu clientul din `lib/supabase/client.ts`.
  - `countdown`: `.on('broadcast', { event: 'countdown' }, ({ payload }) => ...)`, cu payload `{ type: 'countdown', drop_id, starts_at }`. `starts_at` e un string ISO în UTC (ex. `2026-12-12T09:34:09.960Z`); telefonul îl citește cu `Date.parse(starts_at)`. Cu `starts_at` = server + 5 s, mesajul ajunge cu ~3,5 s înainte de start (la testul din 12 dec, 13:38, cu 3 s, ajunsese cu 1,6 s înainte).
  - `ended`: `.on('broadcast', { event: 'ended' }, ({ payload }) => ...)`, cu payload `{ type: 'ended', drop_id }`. Vine o singură dată, la `POST /api/drops/[id]/end`.
- Postgres changes pe `drop_clips` și `drop_edits` → dashboard-ul artistului (contorul de clipuri și rezultatul AI), și pe `messages` → chatul squad-ului. Backend adaugă toate trei tabelele în publicația `supabase_realtime`, în migrație, cu politică RLS de SELECT pentru `anon` și `authenticated`. Fără ea evenimentele nu ajung, iar eroare nu apare nicăieri. Testat: dashboard-ul abonat ca `anon` primește INSERT-ul din `drop_edits` în timp real. Testat și pe 12 dec, 13:53: un mesaj trimis din chatul unui squad (`/squads/[id]`) ajunge la un al doilea client abonat cu `filter: 'squad_id=eq.' + squadId`, în ~0,5 s. Abonarea: `supabase.channel('orice-nume').on('postgres_changes', { event: '*', schema: 'public', table: 'drop_edits', filter: 'drop_id=eq.' + dropId }, cb)`.
- UPDATE pe `drop_clips`, filtrat pe `profile_id` → telefonul fanului (creditul de la pasul 8): `.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'drop_clips', filter: 'profile_id=eq.' + profileId }, ({ new: clip }) => ...)`. `clip.used_in_edit` e `true` când clipul a intrat în montaj. Testat pe 12 dec, 13:40: UPDATE-ul filtrat pe `profile_id` ajunge la un client abonat, la fel ca UPDATE-urile pe `drop_edits` (`processing`, apoi `ready` cu `ready_at` și `hashtags`). Două reguli:
  - Fiecare abonare postgres_changes are canalul ei (ex. `credit:` + dropId); nu pui niciodată postgres_changes pe `drop:{event_id}`, unde stau countdown-ul și presence.
  - Postgres changes nu se reiau: un telefon care nu era abonat în momentul update-ului nu-l mai primește. La `SUBSCRIBED` și la revenirea în aplicație (`visibilitychange`) citești o dată rândul.
- Realtime nu merge pe view-uri (`squad_points`, `solo_points`, `drop_stats`, `fan_points`): le recitești la INSERT în `drop_clips` și la UPDATE în `drop_edits`.
- Postgres changes pe `squad_meetups` (12 dec, 17:25) → harta festivalului: `.on('postgres_changes', { event: '*', schema: 'public', table: 'squad_meetups', filter: 'squad_id=eq.' + squadId }, cb)`, pe un canal al lui (ex. `meetup:` + squadId). Ca la celelalte, la `SUBSCRIBED` și la `visibilitychange` citești o dată rândul.
- Postgres changes pe `squad_snaps` (INSERT, filtrat pe `squad_id`, canal separat, ex. `snaps:` + squadId) → feed-ul de poze al squad-ului. Evenimentul vine doar la membrii cu cont (RLS) și nu conține linkuri: la fiecare INSERT recitești `GET /api/squads/[id]/snaps`.
- Postgres changes pe `friendships` (cererile primite: `filter: 'addressee_id=eq.' + profileId`; ale tale: `requester_id=eq.`) și pe `friend_snaps` (INSERT, fără filtru: RLS trimite doar pozele prietenilor) → secțiunea Friends. La eveniment recitești `GET /api/friends` sau `GET /api/friends/snaps`; evenimentul nu are linkuri. Din 13 dec, 01:30, un DELETE pe `friendships` are în `old` doar `id`, deci nu mai ajunge pe abonamentele filtrate: o cerere refuzată sau o prietenie scoasă apare la celălalt la următoarea recitire (deschidere, `visibilitychange`).
- `memories` nu e în `supabase_realtime`: un rând care se deblochează odată cu timpul nu scrie nimic, deci nu vine niciun eveniment. Ecranul Me recitește `GET /api/me/memories` la deschidere și la `visibilitychange`.
- Pe canalul `drop:{event_id}` apare broadcast-ul `memories`, doar la deblocarea de demo: `.on('broadcast', { event: 'memories' }, ({ payload }) => ...)`, cu payload `{ type: 'memories', drop_id }`. Telefonul care îl prinde recitește memories.

## API (route handlers Next.js)
| Rută | Cine o face | Primește | Răspunde |
|---|---|---|---|
| `POST /api/drops` | Backend | `{ event_id }`, opțional: fără body se folosește evenimentul demo | `201 { drop_id, starts_at }`. `drops.artist_id` = headliner-ul evenimentului (pe …001 rămâne INNA; pe Subgrid, Bass Mamas), deci caption-ul montajului și lista din `/artist/drops` au artistul corect. `409 { error, drop_id, starts_at }` dacă pe eveniment rulează deja un drop din ultimele 30 s (dublu-click). `502 { error, reason: 'broadcast_failed', drop_id }` dacă countdown-ul n-a plecat pe canal: drop-ul se închide pe loc, deci apeși din nou și pornește unul nou (din 12 dec, 23:46, pe producție după push). `404` dacă evenimentul nu există. Cu `KRU_ARTIST_PIN` setat pe server, cere header-ul `x-kru-artist-pin`; fără el sau greșit: `401 { reason: 'artist_pin_required' }`. Din 13 dec, 04:15: contul de artist al headliner-ului serii trece fără PIN; PIN-ul rămâne rezerva (demo-ul pentru juriu). La fel `/end`, după `drops.artist_id`; `/memories/unlock` rămâne doar cu PIN (un artist nu sare peste cele 21 de zile). *Gata* |
| `POST /api/drops/[id]/clips` | Backend | `{ squad_id, ext, duration_ms }`, cu `ext` = `'webm'` / `'mp4'` și `squad_id` = squad-ul fanului sau `null` pentru un fan solo. Fanul vine din sesiunea lui, nu din body: `fetch` din browser pe același domeniu, iar cookie-urile de sesiune pleacă singure | `201 { clip_id, path, token }`, apoi `supabase.storage.from('drop-clips').uploadToSignedUrl(path, token, blob, { contentType })`. Un retry întoarce același `clip_id` și suprascrie fișierul. `401` fără sesiune, `403` cu `reason: 'account_required'` pentru o sesiune anonimă (din 12 dec, 19:08), `403` dacă fanul nu e în squad, `403` cu `reason: 'wrong_event'` dacă squad-ul e la alt eveniment, `403` cu `reason: 'not_at_event'` dacă un fan solo nu e în `event_fans` la evenimentul drop-ului, `404` drop inexistent, `409` drop terminat. Excepție (din 12 dec, 23:46, pe producție după push): retry-ul unui clip deja înregistrat cât drop-ul era live primește și după `/end` `201`, cu același `clip_id`, aceeași cale și un link nou; un clip nou după `/end` primește tot `409`. Un clip salvat chiar în timp ce rula `/end` primește și el memory (din 13 dec, 01:40, verificat după răspuns, fără să întârzie upload-ul). *Gata* (solo din 12 dec, 15:55) Din 13 dec, 06:47: un drop rămas `live` (fără `/end`) nu mai primește clipuri noi la peste 120 s de la `starts_at` (`409`); retry-ul unui clip deja înregistrat merge în continuare. |
| `POST /api/drops/[id]/end` | Backend | nimic | `201 { drop_edit_id }`: drop-ul trece pe `ended`, pleacă `ended` pe canal și se creează rândul `queued` din `drop_edits`. Se poate apela de mai multe ori: un al doilea apel întoarce `200` cu același `drop_edit_id`. `404` drop inexistent, `409` drop care nu e live. Cu `KRU_ARTIST_PIN` setat pe server, cere header-ul `x-kru-artist-pin`; fără el sau greșit: `401 { reason: 'artist_pin_required' }`. *Gata*. Creează și memories, câte unul pentru fiecare clip, blocate până la `starts_at + 21 de zile`; un al doilea apel le completează pe cele care lipsesc; dacă pasul ăsta pică, răspunsul e același. *Gata* |
| `GET /api/time` | Backend (vezi „Ceasul comun”) | nimic | `200 { server_ms }`, fără cache (`no-store`). *Gata* |
| `POST /api/me/photo` | Backend | `{ birth_date: 'YYYY-MM-DD', parental_consent: boolean, accept_terms: true, photo_consent: true }`. Fanul vine din sesiune, anonimă sau cont | `201 { path, token }`, apoi `supabase.storage.from('avatars').uploadToSignedUrl(path, token, blob, { contentType: 'image/jpeg' })`. Serverul calculează vârsta cu data de azi din București și nu salvează data nașterii; pune `consent_at`, `age_confirmed_at` și, la 14–15 ani, `parental_consent_at`. Erorile au `{ error, reason }`: `400` (`invalid_body`, `consent_required`, `invalid_birth_date`), `401` fără sesiune, `403` (`under_14`, `parental_consent_required`; la `403` nu se salvează nimic), `409` (`no_profile`). *Gata* (testat cap-coadă pe baza comună, 16:10; pe producție după push) |
| `POST /api/me/account` | Backend | `{ email, password }`; parola are 8–72 de bytes | `201 { profile_id, has_account: true }`: sesiunea anonimă a devenit cont, cu același `profile_id`. **Imediat după:** `supabase.auth.signInWithPassword({ email, password })`, fiindcă serverul a închis toate sesiunile fanului. `200` cu același corp dacă e deja cont. `400` (`invalid_body`, `invalid_email`, `weak_password`), `401`, `409` (`no_profile`, `age_required`, `photo_missing`, `email_taken`), `500` (cu sau fără `reason: 'conversion_failed'`). Emailul nu se verifică și nu pleacă niciun email. *Gata* (testat cap-coadă pe baza comună, 16:10; pe producție după push) |
| `GET /api/squads/[id]/members` | Backend | nimic; sesiunea e opțională | `200 { squad_id, viewer_has_account, photo_expires_in: 600, members: [{ profile_id, handle, avatar_color, joined_at, photo_url }] }`, în ordinea intrării. `photo_url` e link semnat de 10 minute doar dacă tu ai cont și membrul are poză; altfel `null`. Fără cont nu afli cine are poză. `400` id greșit, `404` squad inexistent. *Gata* (testat cap-coadă pe baza comună, 16:10; pe producție după push) |
| `POST /api/squads` | Backend | `{ event_id, name, max_members?, vibe_tags? }`: `name` 2–24 de caractere (litere, cifre, spații, `. & ' ! -`), `max_members` 4, 6, 8 sau 10 (implicit 8), `vibe_tags` cel mult 3 din lista din `lib/db/squad-rules.ts` | `201 { squad_id, event_id, name, artist_name, max_members, vibe_tags }`: squad-ul fanului la seara asta, cu headliner-ul serii ca artist. Apoi telefonul intră în el ca la un join obișnuit (`squad_members`). Doar cu cont: `401`, `403 account_required`. `400` (`invalid_body`, `name_invalid`, `invalid_vibes`), `404 not_found`, `409` (`event_over`; `name_taken`; `already_created`, cu `squad_id` și `name` ale squad-ului pe care fanul l-a făcut deja). *Gata* (03:27, testat cap-coadă 18/18 pe baza comună; pe producție după push) |
| `GET /api/me/memories` | Backend | nimic | `200 { memories: [{ id, drop_id, event: { id, name, city }, dropped_at, unlock_at, seen_at, created_at, clip_url }], locked: { count, next_unlock_at }, url_expires_in: 600 }`. Doar memories tale deblocate, cele mai noi primele. `clip_url` e link semnat de 10 minute sau `null` dacă fișierul n-a ajuns. `locked` e pentru banner. `401`. *Gata* (testat pe producție, 15:34) |
| `POST /api/drops/[id]/memories/unlock` | Backend (doar demo) | nimic | Fără `KRU_DEMO_UNLOCK=1` pe server: `404`. Altfel completează memories care lipsesc, le deschide pe toate ale drop-ului și trimite broadcast-ul `memories`: `200 { unlocked }` (`0` la al doilea apel). `400`, `404` drop inexistent, `409` drop care nu e `ended`. Cu `KRU_ARTIST_PIN` setat pe server, cere header-ul `x-kru-artist-pin`; fără el sau greșit: `401 { reason: 'artist_pin_required' }`. *Gata* (testat pe producție, 15:34) |
| `DELETE /api/me` | Backend | `{ confirm: true }` | `200 { deleted: true, clips_removed, photo_removed, snaps_removed, montages_kept }`. Întâi pleacă clipurile tale, poza și pozele din squad (și cele urcate, dar nepublicate) din Storage, apoi contul, cu profilul, squad-urile, mesajele, clipurile și memories. Cookie-urile de sesiune se șterg. Montajele publice din `drop-edits` rămân (`montages_kept` = câte clipuri de-ale tale erau în montaje). `400` fără `confirm`, `401`, `500` (repeți; nu rămâne nimic pe jumătate). Merge și pentru fanii anonimi. *Gata* (testat cap-coadă pe baza comună, 16:10; pe producție după push) |
| `GET /api/me/export` | Backend | nimic; orice sesiune, anonimă sau cont | `200`: fișierul `kru-my-data-YYYY-MM-DD.json` (`Content-Disposition: attachment`, fără cache), cu tot ce păstrăm despre fan: `account` (inclusiv emailul lui), `profile` (cu `photo_url`), `squads`, `solo_events`, `messages`, `drop_clips` (cu `clip_url`), `memories` (și cele blocate, cu `locked`), `meeting_points_you_set`, `squad_snaps`, `friend_snaps`, `friendships` (doar handle-ul celuilalt), `artists_you_follow` (din 13 dec, 04:45). Linkurile expiră în 10 minute. Data nașterii nu există, deci nu apare. `401` fără sesiune, `404` (`no_profile`), `500` (exportul e complet sau deloc). *Gata* local (23:35, testat 15/15 pe baza comună); pe producție după push |
| `GET /api/me` | Backend | nimic | `200 { profile_id, handle, avatar_color, is_anonymous, has_account, photo_url, photo_expires_in: 600, squads: [{ squad_id, event_id, squad_name, artist_name, joined_at }], solo_events: [{ event_id, event_name, joined_at }] }`, fără cache. `squads` și `solo_events` sunt cele mai noi primele; un fan solo are `squads: []`. `photo_url` e poza ta, link semnat de 10 minute, doar cu cont; altfel `null`. Emailul nu apare. Pe alt telefon: după `signInWithPassword`, refaci `kru.profile` din `squads[0]` sau, dacă e gol, din `solo_events[0]` (`squadId: null`). `401` fără sesiune, `404` (`no_profile`). *Gata* (testat cap-coadă pe baza comună, 16:10; pe producție după push) |
| `PATCH /api/me` | Backend | `{ full_name?: string, handle?: string }` | Îți salvezi numele real și/sau @username-ul (merge și cu sesiunea anonimă de la pasul de cont): `200 { profile_id, handle, full_name }`. `400` (`invalid_body`, `full_name_invalid`, `handle_invalid`, `handle_reserved`), `409` (`handle_taken`, `no_profile`), `401`. *Gata* (18:07) |
| `GET /api/handles` | Backend | `?u=<username>` sau `?name=<numele tău>`; fără sesiune | `?u=`: `200 { handle, available, reason, suggestions }`, cu `reason` = `null`, `handle_invalid`, `handle_reserved` sau `handle_taken` și până la 3 variante libere când nu e disponibil. `?name=`: `200 { suggestions }` („Ana Popescu” → `ana.popescu`, `ana_popescu`, `ana.popescu.ro`). `400` fără parametri. *Gata* (18:07) |
| `POST /api/squads/[id]/snaps` | Backend | `{ front?: boolean }` (implicit `true`: poza din spate + selfie) | `201 { snap_id, back: { path, token }, front: { path, token } \| null }`, apoi `supabase.storage.from('squad-snaps').uploadToSignedUrl(path, token, blob, { contentType: 'image/jpeg' })` pentru fiecare. Doar membru cu cont complet: `401` fără sesiune, `403` `account_required` (anonim sau cont incomplet), `403` `not_member`, `404` squad inexistent, `400`. *Gata* (17:37) |
| `POST /api/squads/[id]/snaps/[snapId]` | Backend | `{ caption?: string }` (cel mult 80 de caractere) | Publică poza după upload: `201 { snap: { id, profile_id, caption, created_at, back_url, front_url } }`; un al doilea apel dă `200` cu aceeași poză. Selfie-ul intră doar dacă a ajuns. `409` `photo_missing` dacă poza din spate n-a ajuns. Erorile de acces ca mai sus. *Gata* (17:37) |
| `GET /api/squads/[id]/snaps` | Backend | nimic; `?before=<ISO>` pentru pagina următoare | `200 { squad_id, snaps: [{ id, profile_id, handle, avatar_color, caption, created_at, back_url, front_url }], url_expires_in: 600 }`, cele mai noi primele, câte 30. Linkuri de 10 minute. Erorile de acces ca mai sus. *Gata* (17:37) |
| `DELETE /api/squads/[id]/snaps/[snapId]` | Backend | nimic | Îți ștergi poza (fișierele, apoi rândul), și după ce ai ieșit din squad (din 23:46): `200 { deleted: true }`; `404` dacă nu e a ta. *Gata* (17:37) |
| `GET /api/friends/search?q=` | Backend | `q` = începutul nickname-ului, 2–24 caractere | `200 { results: [{ profile_id, handle, display_name, avatar_color, photo_url, relation }], photo_expires_in: 600 }`, doar fani cu cont, fără tine, cel mult 20. `relation`: `none`, `friends`, `pending_out` (ai trimis), `pending_in` (ți-a trimis). Doar cu cont: `401`, `403 account_required`, `400 invalid_query`. *Gata* (17:55) Din 13 dec, 06:47: căutarea după numele real pornește de la 3 caractere, iar `full_name` apare doar pentru prietenii acceptați (`null` pentru ceilalți). |
| `GET /api/friends` | Backend | nimic | `200 { friends: [card + since], incoming: [card + requested_at], outgoing: [card + requested_at], photo_expires_in: 600 }`, cu `card = { profile_id, handle, display_name, avatar_color, photo_url }`. Doar cu cont. *Gata* (17:55) |
| `POST /api/friends` | Backend | `{ profile_id }` | Trimite cererea: `201 { status: 'pending' }`. Dacă celălalt ți-a trimis deja o cerere, o accepți: `200 { status: 'friends' }`. Deja prieteni: `200 { status: 'friends' }`; cererea ta e deja trimisă: `200 { status: 'pending' }`. `400` (`invalid_body`, `self`), `404 not_found` (profil fără cont). Doar cu cont. *Gata* (17:55) |
| `DELETE /api/friends/[profileId]` | Backend | nimic | Refuzi, retragi sau scoți prietenul: `200 { removed }`. Doar cu cont. *Gata* (17:55) |
| `POST /api/friends/snaps` | Backend | `{ front?: boolean }` (implicit `true`) | `201 { snap_id, back: { path, token }, front: { path, token } \| null }`, apoi `supabase.storage.from('friend-snaps').uploadToSignedUrl(path, token, blob, { contentType: 'image/jpeg' })`. Doar cu cont. *Gata* (17:55) |
| `POST /api/friends/snaps/[snapId]` | Backend | `{ caption?: string }` (cel mult 80) | Publică după upload: `201 { snap }`, `200` la retry, `409 photo_missing` dacă poza din spate n-a ajuns. *Gata* (17:55) |
| `GET /api/friends/snaps` | Backend | nimic; `?before=<ISO>` | `200 { snaps: [{ id, profile_id, handle, avatar_color, caption, created_at, back_url, front_url, mine }], url_expires_in: 600 }`: pozele tale și ale prietenilor acceptați, cele mai noi primele, câte 30. *Gata* (17:55) |
| `DELETE /api/friends/snaps/[snapId]` | Backend | nimic | Îți ștergi poza: `200 { deleted: true }`, `404` dacă nu e a ta. *Gata* (17:55) |
| `GET /api/me/rewards` | Backend | nimic | Portofelul, catalogul și revendicările (din 13 dec, 07:07): `200 { wallet: { earned, spent, balance, welcome }, rewards: [{ id, title, description, kind, cost, stock, affordable }], redemptions: [{ id, code, status, cost, created_at, used_at, reward: { id, title, kind } }] }`. `earned` = 10 pe seară la care fanul a urcat un clip (fișierul e în `drop-clips`; o dată pe seară) + 50 pe seară terminată în care squad-ul cu care a filmat e pe primul loc + `welcome` (20, abia după primul clip); `balance` = `earned` − `spent`, nu scade decât prin cheltuieli (din 07:11, `point_rewards_hardening`). Doar cu cont complet: `401`, `403 account_required` / `artist_account`. *Gata* (testat 19/19) |
| `POST /api/rewards/[id]/redeem` | Backend | nimic | Fanul își schimbă punctele (din 13 dec, 07:07): `201 { redemption_id, code, balance }`, cu `code` = `KRU-XXXX-XXXX`. Totul într-o tranzacție (lock pe fan, stoc, sold, cel mult 5 în 24 de ore). `400` id greșit, `404 reward_not_found`, `409` (`not_enough_points`, `out_of_stock`, `daily_limit`), `401`/`403` ca la `GET`. *Gata* |
| `POST /api/redemptions/use` | Backend | `{ code }` (fără să conteze literele mari) | La stand, codul se folosește o singură dată (din 13 dec, 07:07): `200 { code, reward, used_at }`. Doar un cont de artist sau, cu `KRU_ARTIST_PIN` pe server, header-ul `x-kru-artist-pin`; altfel `401 staff_required` / `artist_pin_required`. `400 invalid_body` (alt format), `404 code_not_found`, `409 already_used`. *Gata* |
| `POST /api/artists` | Backend | `{ email, password, name, handle?, genre?, invite_code }`; `handle` implicit din nume („Luna Vex” → `luna.vex`), 5–24 caractere | Contul de artist (din 13 dec, 04:15): un cont nou (email și parolă, fără email trimis) și un artist **nou**, legat în `artist_members`. `201 { artist_id, handle }`, apoi `supabase.auth.signInWithPassword({ email, password })`. `403` (`signup_closed` fără `KRU_ARTIST_INVITE_CODE` pe server, `invite_invalid`), `400` (`invalid_body`, `invalid_email`, `weak_password`, `name_invalid`, `handle_invalid`, `invalid_genre`), `409` (`name_reserved`, `name_taken`: numele sau handle-ul unui artist existent ori o variantă, ex. „Inna Live Session”, „Carlas Dreams”, „Carla Dreams”, „Nicole Chery”, „lNNA”, „K4i 5olen”; `name_reserved`: și „Global Records”, „Official …” sau un nume care începe cu „kru”; `handle_taken`: @username-ul unui fan sau o variantă; `email_taken`), `500`. Numele de scenă: doar litere latine cu diacriticele românești, cifre, spațiu și `. & ' ’ ! -` (un „ІNNA” cu I chirilic dă `400 name_invalid`). Userul are `app_metadata.kru_artist = true`: nu e cont de fan (`jwt_is_account()` e fals), deci nu intră în squad-uri, solo, chat și follows. Un refuz după crearea userului șterge userul. *Gata* (testat cap-coadă) |
| `GET /api/artists/me` | Backend | nimic | `200 { artist_id, name, handle, genre, bio }` pentru contul de artist din sesiune; `401 { reason: 'artist_required' }`. *Gata* |
| `PATCH /api/artists/me` | Backend | `{ bio?: string \| null, genre?: string \| null }` | Artistul își schimbă descrierea (cel mult 160 de caractere; `""` sau `null` o șterge) și genul (din listă). `200` ca la GET. `400` (`invalid_body`, `bio_invalid`: peste 160 sau cu litere chirilice/grecești, `invalid_genre`, `mentions_artist`: bio-ul pomenește alt artist), `401`. Numele și handle-ul nu se schimbă. *Gata* |
| `GET /api/artists/[id]/followers` | Backend | nimic; sesiunea e opțională | `200 { artist_id, followers, following }`: câți fani urmăresc artistul și dacă tu ești unul dintre ei (fără sesiune, `false`). Fără lista fanilor. `400` id greșit, `404` artist inexistent. *Gata* |
| `POST /api/events` | Backend | `{ name, venue, city, date: 'YYYY-MM-DD', time: 'HH:MM', kind?, blurb? }`, cu data și ora din București; `city` din `lib/db/cities.ts` | Seara artistului (din 13 dec, 04:15): `201 { event_id }`. Seara are coordonatele orașului, `kind` (implicit `concert`), genul artistului, `featured: false`, fără afiș, ține 5 ore și are artistul ca headliner (`billing` 1); `created_by` = contul. Doar cu cont de artist: `401 artist_required`. `400` (`invalid_body`, `name_invalid` 2–60, `venue_invalid` 2–60, `city_invalid`, `invalid_date`: în trecut, sub o oră de acum sau peste 2 ani, `kind_invalid`, `blurb_invalid` peste 80, `text_invalid`: litere care nu sunt latine, `mentions_artist`: numele, locul sau descrierea pomenesc alt artist, ex. „INNA: Live”), `409 too_many_nights` (10 seri viitoare, și cu cereri în paralel). *Gata* (testat cap-coadă) |
| `POST /api/demo/fan` | Backend | nimic; sesiunea e opțională | Contul demo pentru jurizare (din 13 dec, 07:48; §18): doar cu `KRU_DEMO_FANS=1` pe server, altfel `404 { reason: 'demo_off' }`. Face un cont adevărat, fără formular: email inventat, parolă aleatoare, `app_metadata.kru_demo = true`, profilul `guest.xxxx` cu coloanele contului puse de server și logo-ul kru ca poză. `201 { profile_id, handle, email, password }`, apoi **imediat** `supabase.auth.signInWithPassword({ email, password })` (parola nu se păstrează nicăieri). `200 { already: true }` dacă sesiunea e deja un cont. `429 demo_full` peste 300 de conturi demo, `500`. O sesiune anonimă primește un cont nou, cu alt id. *Gata* (testat 12/12 local pe baza comună; pe producție după push și după ce e pus flag-ul) |

## Ceasul comun
`starts_at` vine în ora serverului, dar fiecare telefon numără după ceasul lui. Ceasurile telefoanelor pot diferi între ele, iar un clip pornit mai devreme sau mai târziu strică montajul cu mai multe unghiuri.

- `GET /api/time` răspunde `{ server_ms }`: ora serverului în milisecunde (epoch, UTC). Răspunsul nu se cache-uiește nicăieri, altfel telefoanele primesc o oră veche.
- Pe `/drop` (pasul 2), telefonul cheamă ruta de 5 ori și păstrează măsurătoarea cu dus-întorsul cel mai scurt: `offset = server_ms + rtt / 2 − t1`, unde `t0` și `t1` sunt ora locală la trimitere și la primire, iar `rtt = t1 − t0`.
- La pasul 4, telefonul numără până la `starts_at` după `ora locală + offset`.
- Dacă ruta nu răspunde, telefonul folosește ceasul lui (`offset = 0`), ca acum. Fluxul de aur nu depinde de ea.

Ruta și calculul sunt gata: `lib/db/server-clock.ts` are `measureServerOffset()`, care face cele 5 măsurători și întoarce `offset` (0 dacă ruta nu răspunde), și `serverNow(offset)`. Pe `/drop`: `const offset = await measureServerOffset()` o dată, înainte de DROP, iar la countdown `Date.parse(starts_at) - serverNow(offset)` dă milisecundele până la start. Testat: un telefon cu ceasul dat înainte cu 5 s ajunge la eroare 0 ms. Frontend decide dacă îl folosește; fără el, totul merge ca până acum.

## Ghid pentru Frontend (de la Backend, 12 dec)
Ce rămâne de legat, în ordine. Rutele, payload-urile și abonările sunt mai sus, la „API”, „Realtime” și „Feed de evenimente”. Clienții sunt în `lib/supabase/client.ts`, ID-urile în `lib/db/demo.ts`, ceasul în `lib/db/server-clock.ts`. Backend-ul e live pe kru-xi.vercel.app.

### Ce e nou pentru Frontend (13 dec, 06:47)
Citește de aici, nu din chat. Fiecare punct trimite la secțiunea cu detaliile.
- **Juriul intră fără formular** (§18, „API”, 07:48, cerut de Andrei): cât e pornit `KRU_DEMO_FANS=1`, `AccountGate` face pe loc un cont demo cu `POST /api/demo/fan` și se loghează, în loc să trimită la `/account`. Juriul ajunge direct în Discover, iar Join, Film solo și DROP merg din prima. **De făcut de Dan.**
- **Feed-ul DROPs și posterele** (§17, „Date”, „Storage”, 07:35): răspunsul la cererea lui Dan. Marca kru e garantată pe toate montajele (fără `fan_video_path`), fiecare montaj are posterul în `drop_edits.poster_path`, iar serile puse de artiști rămân în afara feed-ului (fără `approved_at`).
- **Recompensele pe puncte** (§16, „API”, „Date”, 07:07): fanul își schimbă punctele pe o băutură, stickere, o reducere la merch, fast lane, tote bag sau backstage și primește un cod de arătat la stand; punctele de cheltuit vin din DROP-uri reale (un clip urcat dă 10 pe seară, plus 20 de bun venit la primul clip), deci un DROP cu telefonul ajunge pentru băutură sau stickere. Pașii pentru UI sunt în §16.
- **Din auditul lui Dan pe Backend** („Date”, „API”, 06:47, migrația `pre_submission_hardening`): squad-ul plin refuză în bază (`23514` `squad_full` la `squad_members`, de arătat ca „Squad full”); `messages`, `squad_members` și `event_fans` primesc doar coloanele pe care le trimite deja aplicația; căutarea de prieteni după nume de la 3 caractere și fără `full_name` la cei care nu sunt prieteni; `/clips` refuză clipurile noi la un drop `live` vechi de peste 120 s; ruta `POST /api/ai/drop-edit` e scoasă (apelul din `hooks/use-drop-stage.ts` dă 404, prins de `.catch`; îl scoate Dan).
- **Artiștii cu cont** (§15, „API”, „Date”, 04:15): „I'm an artist” pe `/artist` (cont nou cu cod de invitație, doar pentru un artist nou), dashboard-ul artistului pe serile lui (DROP fără PIN pe ele), `/artist/nights/new` (seara lui în Discover, cu sticker-ul „New”), pagina publică `/a/[handle]` cu Follow, linkuri din line-up-ul serii și din banda din Discover. Fără cont de artist, `/artist` rămâne demo-ul pentru juriu. **Făcut de Andrei pe Frontend.**
- **Toate cele 18 seri au afiș; logo-ul e în aplicație** (03:43): …005–…010 au afișe desenate din cod (nu generate AI, deci fără chip), credit „Afiș: kru”, fără featured; se leagă în bază după deploy. Logo-ul (varianta 31, `public/brand/logo/`, adus de pe branch-ul `logo-kru`) e în capul din Discover, în locul wordmark-ului provizoriu, iar iconițele sunt în metadata din `app/(fan)/layout.tsx`.
- **Fanii își fac singuri squad-ul** („API”, `POST /api/squads`, „Date”, `squads.created_by`, 03:27): pe pagina serii, butonul „Create a squad” (doar la serile care n-au trecut) duce la `/discover/[eventId]/squad/new`: nume, mărime, până la 3 vibe-uri, cu cardul squad-ului desenat live. După `201`, `addToEvent` și animația de join, apoi `/drop`. **Făcut de Andrei pe Frontend** (`components/fan/create-squad.tsx`).
- **Descrieri scurte și chip-ul AI** („Date”, `events.blurb`, 03:14): fiecare seară are o descriere de 1–80 de caractere, arătată sub afiș și pe pagina serii în locul creditului („Afiș: …”). Imaginile generate AI au un chip „AI” în colț (`components/fan/ai-chip.tsx`), nu rândul „Imagine generată AI”. **…001 e acum NIBIRU 2027** (fost Driftline 2027), cu fotografia oficială de noapte de pe nibiru.net, fără artiști (Art. 9.1); datele și line-up-ul rămân inventate. …010 a rămas Driftline Winter Session.
- **Afișele celor 11 seri, în bază** („Date demo”, 03:03): fișierele puse de Dan pe main la 02:59 sunt legate: `cover_path` și `cover_credit` pe …001–…004 („Imagine generată AI”) și pe …053–…059 („Afiș: …”, după logo-ul de pe afiș). `featured` doar la serile care urmează (…054, …055, …057–…059 noi; …053 și …056 sunt trecute). Discover și pagina serii le arată singure, fără schimbare de cod; țigla mare rămâne Noua Unspe.
- **Punctele personale ale fanului** („Date”, `fan_points`, 02:05): squad-ul se schimbă la fiecare concert, deci punctele de squad țin o seară; punctele personale îl urmează pe fan: 10 pe clip, de la orice concert, plus 50 pentru fiecare seară în care squad-ul lui e pe primul loc. View nou pe Supabase, fără schimbări în `squad_points` sau `solo_points`. **Făcut de Andrei pe Frontend** (preluat temporar): Me arată „Your points” din `fan_points.points` (cu rezerva de 10 × clipuri dacă view-ul nu răspunde) și linia „10 per clip · +50 when your squad tops the night”; Battles are sub duel „Top squad right now: +50 points for every member”. Constanta `POINTS_PER_WIN` e în `components/fan/duel.ts`.
- **Prieteniile nu mai apar la alții în realtime** („Realtime”, „Date”, 01:30): `friendships` are acum cheia `id`, așa că ștergerea unei prietenii nu mai arată nimănui cine pe cine a scos (fix din review-ul de securitate). Rutele și payload-urile rămân la fel. Singurul efect: DELETE-urile nu mai ajung pe abonamentele filtrate din `friends.tsx`; lista se recitește la deschidere și la `visibilitychange`, ca acum.
- **7 seri reale cu afiș** („Date demo”, 00:31): evenimentele …053–…059 și artiștii lor, …033–…039 (câte un headliner, `billing` 1), sunt pe Supabase, cu OK-ul lui Andrei pentru afișe. Ce lipsea de pe afiș e fictiv (ani, oraș, ore; lista e în seed). Fără squad-uri, deci tap-ul duce la „No squads yet”. Chișinău (…056) n-are `lat`/`lng`: apare în grilă, nu pe hartă. **Afișele sunt în bază din 03:03** (vezi primul punct): `featured` doar la serile care urmează, ca Balul Bobocilor (7 nov 2025) să nu devină țigla mare.
- **Fix-uri din review-ul de securitate** (23:46, pe producție după push): `POST /api/drops` dă `502` cu `reason: 'broadcast_failed'` și închide drop-ul dacă countdown-ul n-a plecat (dashboard-ul arată deja „Couldn't start the DROP… press again”, iar a doua apăsare pornește un DROP nou); `/end` nu mai dă 500 dacă pică broadcast-ul `ended`; `/clips` acceptă retry-ul unui clip deja înregistrat și după `/end` (același `clip_id`, link nou), deci pe `/drop` un upload picat se reîncearcă tot cu `/clips`; un fan ieșit din squad își poate șterge pozele; `DELETE /api/me` șterge și pozele urcate, nepublicate, din squad-uri părăsite. **De făcut pe telefon (important):** la `countdown`, verifici drop-ul în bază înainte să pornești (vezi mesajul Backend).
- **„Download my data” pe Me** (23:35, pe producție după push): `GET /api/me/export` dă un fișier JSON cu toate datele fanului (GDPR, dreptul de acces). Pe Me, lângă „Delete my data”, un link simplu: `<a href="/api/me/export" download>Download my data</a>` (cookie-urile de sesiune pleacă singure). Merge și pentru fanii anonimi.
- **PIN de artist pentru butoanele dashboard-ului** (21:15, pe producție după push): linkul `/artist` e public, deci oricine poate porni un DROP. Cu `KRU_ARTIST_PIN` setat pe server, `POST /api/drops`, `/end` și `/memories/unlock` cer header-ul `x-kru-artist-pin`. Pe dashboard: la primul DROP (sau la `401` cu `reason: 'artist_pin_required'`) ceri PIN-ul o dată, îl ții în `sessionStorage` (nu în cod, nu în `localStorage`) și îl trimiți pe toate trei apelurile; la `401` îl ceri din nou. Fără PIN, dashboard-ul se vede, doar butoanele nu merg. Cât timp variabila nu e setată, nu se schimbă nimic.
- **DROP-ul ia headliner-ul evenimentului** (21:00, pe producție după push): `drops.artist_id` = artistul cu `billing` 1; pe Driftline rămâne INNA.
- **Noua Unspe: Live la Beach, Please!** („Date demo”, 19:16): evenimentul …020 (concert, Costinești, 8–12 iulie 2026, featured, pe hartă lângă …001) și artistul …019 (headliner, `billing` 1) sunt pe Supabase. Afișul e și el în bază din 19:27: `cover_path` = `/brand/events/noua-unspe-live.webp`, `cover_credit` = „Afiș: Beach, Please!”. Fără squad-uri, deci tap-ul duce la „No squads yet”.
- **Testate cap-coadă** (19:00, pe baza comună, 101/101): `GET /api/handles`, `PATCH /api/me`, pozele din squad (§11), prietenii și pozele pentru prieteni (§12), cu RLS-ul, Storage și `DELETE /api/me`. Userii de test au fost șterși la final.
- **Montajele artistului, pe dashboard** (§14, 18:42): lista cu toate video-urile gata ale artistului (video, caption, hashtags, download, rezumat). Datele se citesc deja direct din Supabase, fără rută nouă. E și rezerva pentru prejurizare: „Ready to post” dispare la reîncărcarea paginii, lista nu.
- **@username și numele real** (§13, 18:07): `full_name` (numele real, doar prin server), `GET /api/handles` (verificare și sugestii), `PATCH /api/me`. Căutarea de prieteni merge și după nume.
- **Prietenii și feed-ul de poze pentru prieteni** (§12, 17:55): căutare după nickname, cereri, listă și feed BeReal, doar cu cont. **Nickname-ul e acum unic:** `profiles.upsert` pe un nume luat dă `23505`; verifici cu `rpc('handle_available')`.
- **Pozele din squad, în stilul BeReal** (§11, 17:37): tabelul `squad_snaps`, bucket-ul privat `squad-snaps` și 4 rute, doar pentru membrii cu cont. `DELETE /api/me` le șterge și pe ele (`snaps_removed`).
- **Cont obligatoriu** (*Gata*, pe Supabase din 19:08; decis de Andrei la 17:30): join-ul în squad și solo, mesajele, punctul de întâlnire și `seen_at` cer cont (`42501` pentru anonim), iar `/clips` dă `403 account_required` (pe producție după push). Sesiunea anonimă rămâne doar pentru pașii contului: `profiles.upsert`, `PATCH /api/me`, `POST /api/me/photo`, `POST /api/me/account`. Ieșirea din squad și din `event_fans` merge și anonim. Username-ul are acum în bază formatul strict și numele rezervate: un `profiles.upsert` cu un nume greșit sau rezervat dă `23514`. Cele 6 username-uri de test cu liniuță au devenit cu punct (ex. `fe-test` → `fe.test`).
- **Punctul de întâlnire pe harta festivalului** (§10, 17:25): tabelul `squad_meetups` e pe Supabase, în realtime și în `lib/supabase/types.ts`. Locația lui Driftline 2027 e acum NIBIRU (numele se poate folosi).
- **Harta României și INNA** (§3, §4, „Feed de evenimente”, 17:13): `events.lat` și `events.lng` sunt pe Supabase și în `lib/supabase/types.ts`, completate pentru toate cele 10 evenimente. Artistul …011 e acum INNA în DB; numele se citește din DB, ca până acum.
- **Fani demo** („Date demo”, 16:58): 34 de fani inventați în squad-uri și 15 mesaje de chat, fără puncte. Nu schimbă nimic în cod.
- **Creditele imaginilor** (§2–§4, „Date”, 16:35): `events.cover_credit`, `artists.photo_path` și `artists.photo_credit` sunt pe Supabase și în `lib/supabase/types.ts`. Acum sunt null peste tot: le completează Backend în seed când Design pune imaginile în `public/brand/`. Imaginea și creditul vin mereu împreună, deci unde ai imagine ai și creditul de pus lângă ea. Căile sunt locale (`/brand/...`): `<img>` simplu sau `next/image` fără `remotePatterns`.
- **Contul, pozele și `GET /api/me`** (§5, §6, 16:10): toate cinci rutele sunt *Gata* și testate cap-coadă pe baza comună; pe producție după push. Nou față de ce scria: `GET /api/me` întoarce și `solo_events` (fanul solo are `squads: []`) și `photo_expires_in`. Erorile și pașii sunt la „API” și în §6.
- **DROP solo, fără squad** (§9, 15:52): `event_fans`, `squad_id: null` la `/clips`, clasamentul `solo_points` și `drop_stats.solo_fans` sunt pe Supabase. Ce ai cu squad-uri merge la fel; în plus, `/clips` refuză un squad de la alt eveniment (`403 wrong_event`).
- **Atenție, migrația `accounts_memories` e pe Supabase (15:18):** din `profiles` citești doar coloane explicite; `select('*')` și `profiles(*)` dau eroare `42501`. Select-urile de acum (`profiles(id, handle)`, `profiles(id, handle, avatar_color)`) și join-ul merg la fel (testat).
- **Cont cu poză și vârstă 14+** (§6) și **Memories** (§8): contractul e scris, iar Memories e *Gata* pe producție (15:37; testat cap-coadă cu un telefon: DROP, `/end`, memory blocat, deblocare, clipul se redă). Contul e *Gata* (16:10): `POST /api/me/photo`, `POST /api/me/account`, `DELETE /api/me` și `GET /api/me`, testate cap-coadă pe baza comună (vârsta, poza, contul cu același id, sign-in, pozele doar pentru cei cu cont, ștergerea). Pe producție după push.
- **Pozele în preview** (§5): `GET /api/squads/[id]/members` e *Gata* (16:10).
- **Match și feed-ul, cu mai mulți artiști** („Date demo”, 15:10): în bază sunt acum 8 artiști inventați, iar toate cele 10 evenimente au line-up. Match și EventCard le citesc singure, fără schimbare de cod. Cele 6 evenimente fără afiș au acum line-up pe card, dar tot fără squad-uri.
- **Premiile din Battles** (§7, 14:40): tabelul `rewards` e pe Supabase, cu câte 3 premii pe fiecare eveniment cu design.
- **Creditul și după ce închizi pagina** (§1, 14:35): la testul cu 3 telefoane, fanii au închis `/drop` după „Clip sent” și nu au mai văzut creditul. Arată-l și pe Me, pe fiecare clip, și la redeschiderea `/drop`. *Făcut în `1add5ec`.*
- **Creditul, revizuit** (§1, 14:05): pe lângă UPDATE-ul pe clipul tău, urmărești montajul (`drop_edits` pe `drop_id`, canal separat) și la `ready` îți citești clipul o dată. Așa acoperi și „Montajul e gata” (clip nefolosit), `failed` și telefonul care nu era abonat în momentul update-ului. *Făcut în `ff2600c`.*
- **Dashboard, precizări** (§2, pașii 6 și 8): textul de postat cu hashtag-uri, `cities` doar dacă e > 0, `seconds_to_ready` doar la `ready`.
- **Clip mai mic** (§1): 720p și `videoBitsPerSecond: 2_500_000`. La testul de la 13:38, un clip de 15 s a avut 12 MB și a ajuns în Storage după `/end`. *Făcut în `881346a`.*
- **Creditul fanului** (§1): „+10 pentru squad” după upload și „Clipul tău e în montajul final” din UPDATE pe `drop_clips` (`used_in_edit`). Testat. *Făcut în `881346a`.*
- **Dashboard** (§2, pașii 6 și 8): `hashtags` lângă `caption`, download-ul și rezumatul din `drop_stats`.
- **Preview la squad** (§5): cerut de Andrei. *Făcut în `d3e5b0d` (handle și inițiale, fără sesiune); pozele vin cu §6.*

### 1. `/drop`, pentru Checkpoint 1 (14:00)
- La intrarea pe pagină:
  - `const offset = await measureServerOffset()`, o dată;
  - abonare la `drop:${DEMO_EVENT_ID}`;
  - după `SUBSCRIBED`, `channel.track({ profile_id, squad_id })` (presence: KPI-ul „fans ready to film” de pe dashboard).
- La `countdown`: `msUntilStart = Date.parse(payload.starts_at) - serverNow(offset)`, apoi filmarea de 15 s.
- Extensia: `ext: 'mp4'` dacă MediaRecorder dă `video/mp4` (Safari pe iPhone), altfel `'webm'`.
- Clipul trebuie să fie mic. La testul de la 13:38, 15 s pe iPhone au dat 12 MB și ~24 s de upload; cu 10 telefoane pe același Wi-Fi ar dura mult mai mult. Cere 720p la `getUserMedia` (`width: { ideal: 1280 }, height: { ideal: 720 }`) și `videoBitsPerSecond: 2_500_000` la `MediaRecorder` (~5 MB pentru 15 s); verifică pe iPhone cât iese.
- După filmare: `POST /api/drops/${drop_id}/clips` cu `{ squad_id, ext, duration_ms }` (`fetch` pe același domeniu, cookie-urile pleacă singure). Răspunsul are `{ path, token }`, iar upload-ul e `supabase.storage.from('drop-clips').uploadToSignedUrl(path, token, blob, { contentType: blob.type })`.
- Dacă upload-ul pică, se cheamă `/clips` din nou: același clip, token nou.
- `401`: fără sesiune, trimiți fanul la join. `403`: `squad_id` greșit.
- La `ended`: starea de final.
- Creditul (după fluxul de aur): „+10 pentru squad” se poate arăta imediat ce clipul e urcat, pentru că punctele vin din `drop_clips`. Pentru montaj (revizuit la 14:00):
  - după „clip trimis”, deschizi un canal separat (ex. `supabase.channel('edit:' + dropId)`) cu UPDATE pe `drop_edits` și `filter: 'drop_id=eq.' + dropId`;
  - la `SUBSCRIBED` și la `visibilitychange` (pagina redevine vizibilă) citești o dată `drop_edits.status` pentru drop;
  - la `ready` îți citești o dată clipul: `.from('drop_clips').select('used_in_edit').eq('drop_id', dropId).eq('profile_id', profileId).maybeSingle()`. `true` → „Clipul tău e în montajul final”, `false` → „Montajul e gata”;
  - la `failed`: un mesaj de rezervă.

  AI pune `used_in_edit` înainte de `ready`, deci citirea de la `ready` vede valoarea finală. UPDATE-ul pe `drop_clips` filtrat pe `profile_id` (vezi „Realtime”) merge și el, dar singur nu acoperă „nefolosit”, `failed` sau un telefon care nu era abonat în acel moment.
- Creditul și după ce fanul închide pagina (14:35). Starea din `/drop` se pierde la închidere, iar fanii bagă telefonul în buzunar după filmare. Datele sunt în bază, deci:
  - pe **Me**, la lista de clipuri: `.from('drop_clips').select('id, created_at, used_in_edit, drops(events(name), drop_edits(status))').eq('profile_id', profileId)`. `drops.drop_edits` vine ca obiect (unul per drop) sau `null`. `ready` + `used_in_edit` → „În montajul final”, `ready` fără → „Montajul e gata”, `failed` → „Montajul a picat”, `queued`/`processing` → „Se taie…”. Select verificat ca anon pe 12 dec, 14:33;
  - pe **`/drop`**, la „Clip sent” păstrezi `drop_id`-ul în `localStorage`; la redeschidere, dacă există, faci aceeași verificare ca la `SUBSCRIBED` și arăți rezultatul.

### 2. Dashboard-ul artistului (`app/(artist)/artist/`), până la Checkpoint 2 (19:00)
**Owner:** Frontend, din 12 dec (`9ca2f13`: `ownership.md` și rândul din `decizii.md`, de confirmat de Design+Pitch). Design+Pitch rămâne pe tokens și pe KpiCard, DropStage și DropButton.

Componentele KpiCard, DropStage și DropButton sunt descrise în `vault/design/componente.md`.
1. **Header:** artistul cu id-ul `DEMO_ARTIST_ID`, cu `name`, `photo_path` și `photo_credit` (pe Supabase din 12 dec, 16:35; acum null peste tot, până vin pozele). Fără poză, inițiale pe punk sau ink.
2. **„Fans ready to film”:** numărul de prezențe pe `drop:${DEMO_EVENT_ID}`.
3. **Butonul DROP:** `POST /api/drops` → `201 { drop_id, starts_at }`. `409` înseamnă că rulează deja un drop: starea „running”, cu `drop_id`-ul primit.
4. **DropStage:** countdown-ul din `starts_at` cu `serverNow(offset)`, în aceeași secundă cu telefoanele. Contorul „clips in” = un `select count` inițial pe `drop_clips` + realtime INSERT pe `drop_clips` cu `filter: 'drop_id=eq.' + dropId`.
5. **La `starts_at + 30 s`:** `POST /api/drops/${drop_id}/end` → `{ drop_edit_id }`; montajul îl ia worker-ul AI singur. Dublu-click-ul nu strică nimic (`200`, același id).
6. **„AI edit in progress”:** realtime pe `drop_edits` (filter `drop_id`). `processing`, apoi `ready`, cu `video_path` (URL public: `supabase.storage.from('drop-edits').getPublicUrl(video_path)`; pentru download, `getPublicUrl(video_path, { download: 'kru-drop.mp4' })`), `caption` și `hashtags` (fără „#”). Textul de postat: `[caption, ...hashtags.map((h) => '#' + h)].filter(Boolean).join(' ')`. La `failed`, un mesaj de rezervă.
7. **Leaderboard:** `squad_points` pentru eveniment. Realtime nu merge pe view, deci îl recitești la fiecare INSERT din `drop_clips`.
8. **Rezumatul** (după `ready`): `.from('drop_stats').select('*').eq('drop_id', dropId).single()` dă clipurile, squad-urile, orașele (doar dacă sunt > 0; join-ul nu cere orașul) și `seconds_to_ready` (de la DROP până la „ready”, doar când `edit_status = 'ready'`). Îl recitești la INSERT în `drop_clips` și la UPDATE în `drop_edits`.

### 3. Feed-ul de evenimente, după fluxul de aur
- **Harta României** (12 dec, 17:13): în Discover, un comutator „List | Map”. Pe hartă, toate evenimentele cu `lat` și `lng` (acum toate 10), cu pin-ul mai mare la cele `featured`; tap → pagina evenimentului. Select-ul e la „Feed de evenimente”. Locația fanului nu se cere și nu se salvează pentru harta asta.
- **Lista:** cele 10 evenimente, featured primele, apoi după dată. Filtrele sunt la „Feed de evenimente”, iar filtrul de tip are trei valori: festival, club și concert. Chips-urile de oraș se scot din date.
- **EventCard:** arată ca o postare cu afișul evenimentului.
  - cu afiș: `cover_path`, imaginea din `public/`;
  - fără afiș: card colorat din tokens (6 din 10 rămân așa);
  - sub imagine, `cover_credit` (ex. „Imagine generată AI”); câmpul e pe Supabase din 16:35 și e completat ori de câte ori e `cover_path`;
  - line-up-ul ordonat după `billing`, cu headliner-ul (`billing = 1`) primul și mai mare. Avatarele: `artists.photo_path` sau inițiale;
  - Sticker „FEATURED” pe cele 4.
  - **„Postat de”** apare doar la artiștii inventați (ex. „postat de KAI SOLEN”). La un artist real (INNA) ar fi o acțiune inventată a unei persoane reale, deci cardul scrie doar „Headliner: INNA”.
- **Tap pe eveniment:** Discover cu squad-urile lui (`.eq('event_id', id)`). Doar cele 4 featured au squad-uri; restul primesc ecranul gol „No squads yet”.

### 4. Artistul și imaginile
- **Artistul de pe dashboard e INNA (Global Records),** cu OK-ul organizatorului (12 dec, 17:00; în DB din 17:13). Numele vine **doar din DB**, după `DEMO_ARTIST_ID`; nu se scrie în cod, ca după eveniment să-l scoatem doar din seed.
- **Imaginile le pune Design** în `public/brand/events/` și `public/brand/artists/`. Backend le leagă în DB (`cover_path`, `photo_path`, creditele), iar Frontend afișează mereu creditul lângă imagine.
- **Toate numele sunt provizorii** și se citesc din DB.

### 5. Preview la squad, pe lângă swipe (cerut de Andrei, 13:45)
- Pe cardul din Discover, pe lângă swipe, un „Preview” care arată squad-ul fără să intri în el: numele, evenimentul, câți sunt din `max_members`, `vibe_tags` și membrii.
- Datele există deja și le poate citi oricine, cu sau fără sesiune. E același select ca în `/squads/[id]`: `.from('squads').select('id, name, max_members, vibe_tags, events(name, city), squad_members(joined_at, profiles(id, handle, avatar_color))').eq('id', squadId).maybeSingle()`.
- **Pozele membrilor:** `fetch('/api/squads/' + squadId + '/members')`.
  - Când `photo_url` nu e `null`, îl pui într-un `<img>` simplu sau în `AvatarImage`. Nu folosești `next/image`: ar cere `remotePatterns` în `next.config`, care e fișier comun.
  - Când e `null`, arăți inițialele pe `avatar_color`, ca acum. Dacă tu n-ai cont, răspunsul nu spune cine are poză.
  - La `viewer_has_account: false`, rândul „Fă-ți cont ca să vezi pozele”.
  - Linkul expiră în 10 minute: nu-l salvezi, iar la `onError` pe `<img>` ceri lista din nou.
  - Select-ul direct de mai sus merge în continuare, fără poze.

### 6. Contul: poză cu tine și vârsta 14+ (după DROP)
Pașii sunt la „Fluxul DROP” (pasul 9), iar rutele și erorile la „API”. Ecranele sunt ale tale; textele de acord le dă Design+Pitch.
- **Intrarea:** din starea „clip trimis” de pe `/drop` și din Me: „Păstrează-ți memory-ul: fă-ți cont”.
- **Ecranul 1, acordul:** două bife separate, ambele obligatorii: „Accept termenii kru” și „Sunt de acord ca poza mea să fie păstrată și văzută de fanii kru cu cont”. Fără ambele nu treci mai departe.
- **Ecranul 2, vârsta:** `<input type="date">`, care dă `YYYY-MM-DD`. Pragul nu-l scrii pe ecran.
  - Calculezi vârsta doar ca să știi dacă arăți bifa „Părintele meu e de acord” (14–15 ani). Decide serverul.
  - Data stă doar în starea componentei: nu în `localStorage`, nu în loguri.
  - Trimiți `POST /api/me/photo` cu `{ birth_date, parental_consent, accept_terms: true, photo_consent: true }`.
  - `201 { path, token }` → ecranul 3.
  - `403 under_14` → ecran neutru („Accounts aren't available”), fără pragul scris. Fanul rămâne anonim, iar DROP-ul și memories merg mai departe.
  - `403 parental_consent_required` → arăți bifa părintelui.
  - `409 no_profile` → trimiți fanul la join.
- **Ecranul 3, poza:** doar camera, fără galerie și fără file picker. E o regulă de UI: serverul verifică doar că poza există, nu cine e în ea (fără verificări cu AI, Art. 9.5).
  - Oprești întâi stream-ul de pe `/drop`, apoi `getUserMedia({ video: { facingMode: 'user' }, audio: false })`.
  - Un cadru pe un canvas de 480×480, apoi `canvas.toBlob(cb, 'image/jpeg', 0.8)`: ~50–100 KB, urcă repede pe Wi-Fi-ul sălii.
  - Upload: `supabase.storage.from('avatars').uploadToSignedUrl(path, token, blob, { contentType: 'image/jpeg' })`.
  - „Refă poza” = același upload, cu același link (valabil 2 ore); fișierul se suprascrie.
- **Ecranul 4, emailul și parola** (minimum 8 caractere): `POST /api/me/account` cu `{ email, password }`.
  - La `201` sau `200`: **imediat** `await supabase.auth.signInWithPassword({ email, password })`. Serverul închide toate sesiunile fanului când pune parola; fără sign-in, telefonul rămâne fără sesiune.
  - La `500`, la o eroare de rețea sau la `401` după ce ai trimis: încerci o dată `signInWithPassword`.
    - Dacă merge, contul s-a făcut: chemi din nou `POST /api/me/account`, care dă `200`.
    - Dacă nu merge, contul nu s-a făcut: fanul e tot anonim și poate încerca din nou.
  - Cât rulează fluxul ăsta, ignori `SIGNED_OUT` din `onAuthStateChange`: nu trimiți fanul la join.
  - `409 photo_missing` → ecranul 3; `409 age_required` → ecranul 2; `409 email_taken` → „Ai deja cont? Intră”; `400 invalid_email` sau `weak_password` → mesaj lângă câmp.
- **Emailul** nu se verifică și nu trimitem emailuri: e doar pentru login. Parola nu se poate reseta, deci textul spune „ține minte parola”.
- **Are cont?** După sign-in, `session.user.is_anonymous === false`. Poza ta pe Me e blob-ul pe care tocmai l-ai urcat sau `photo_url` din `GET /api/me` (link de 10 minute).
- **După cont, un `401` duce la sign-in** (email și parolă), nu la join-ul anonim: un join nou ar face alt profil. Pe `/join`, cu o sesiune de cont, nu mai chemi `signInAnonymously()`.
- **Pe alt telefon:** `signInWithPassword`, apoi `GET /api/me`, și refaci `kru.profile` din `squads[0]` (`nickname` = `handle`). Un fan solo are `squads: []`: refaci din `solo_events[0]`, cu `squadId: null` și `eventId`.
- **Ștergerea** (Me → „Șterge contul și datele mele”): confirmare, apoi `fetch('/api/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirm: true }) })` → `200` → `localStorage.removeItem('kru.profile')` și `supabase.auth.signOut({ scope: 'local' })`, apoi `/discover`. Merge și pentru fanii anonimi.
- **Pe `/drop`**, lângă butonul de filmare, o linie: „Your clip may appear in this drop's public video.”
- **Fără:** `select('*')` sau `profiles(*)`, poze din galerie, data nașterii în `localStorage`, `updateUser` sau `linkIdentity` din browser.

### 7. Premiile din Battles (pe Supabase din 12 dec, 14:40)
- `.from('rewards').select('rank, kind, title').eq('event_id', eventId).order('rank')`. Le poate citi oricine, cu sau fără sesiune. Cele 4 evenimente cu design au 3 premii fiecare, celelalte niciunul: atunci nu arăți secțiunea.
- `rank` 1 = premiul squad-ului de pe primul loc în `squad_points` pentru eveniment; la fel 2 și 3. Lângă duel poți scrie ce câștigă squad-ul dacă trece de rival.
- `kind` e pentru iconiță: `meet_greet`, `backstage`, `merch`, `shoutout`. `title` e textul gata de afișat, în engleză, ca restul aplicației.
- Nu pui nume de artist lângă premiu: „Meet & greet with the headliner” rămâne fără nume (Art. 9.1). Meet & greet există doar unde headliner-ul e inventat; la Driftline și Copperline premiul 1 e backstage.

### 8. Memories, pe Me
- `GET /api/me/memories` la deschiderea ecranului și la `visibilitychange`.
- Un memory: `{ id, drop_id, event: { id, name, city }, dropped_at, unlock_at, seen_at, created_at, clip_url }`.
  - Clipul: `<video src={clip_url} playsInline controls>`. Linkul expiră în 10 minute, deci la eroarea video-ului ceri lista din nou.
  - `clip_url: null` înseamnă că fișierul n-a ajuns: arăți doar montajul public (`drop_edits.video_path` pe `drop_id`, cu `getPublicUrl`).
- `locked: { count, next_unlock_at }` dă bannerul „Memory-ul tău se deschide pe …”. Memories blocate nu apar în listă.
- Văzut: `supabase.from('memories').update({ seen_at: new Date().toISOString() }).eq('id', id)`. Orice altă coloană dă `403`.
- Fără push și fără realtime: card sau banner când deschizi aplicația.
- Merge și pentru fanii anonimi. Contul face memory-ul să reziste: pe alt telefon sau după ce Safari șterge sesiunea.
- **Demo:** pe dashboard, după „Ready to post”, butonul „⏩ 21 de zile” cheamă `POST /api/drops/${dropId}/memories/unlock`. La `404` flag-ul e oprit și ascunzi butonul. Pe `/drop`, după `ended`, poți asculta broadcast-ul `memories` și arăta „Memory deblocat”, cu link spre Me.

### 9. DROP solo, fără squad (pe Supabase din 12 dec, 15:55)
Cerut de Andrei: la DROP participi și singur, cu puncte și cu un clasament separat de cel al squad-urilor.
- **Join solo:** un buton „Join solo” pe pagina evenimentului (și, dacă vrei, un QR per eveniment pe o rută a ta, de exemplu `/join/event/[eventId]`).
  - Ca join-ul de acum: `signInAnonymously()` dacă n-ai sesiune, apoi `profiles.upsert({ id, handle, display_name })`.
  - În loc de `squad_members`: `supabase.from('event_fans').upsert({ event_id: eventId, profile_id: user.id }, { ignoreDuplicates: true })`.
  - Un fan e ori solo, ori într-un squad. La join solo ieși din squad-ul vechi, ca acum. La join într-un squad poți șterge rândul din `event_fans` pentru eveniment; punctele solo câștigate rămân în clasament.
  - `kru.profile` are `squadId: null` (și `squadName: null`), plus `eventId`.
- **`/drop` pentru un fan solo:**
  - același canal, `drop:${eventId}`; presence: `track({ profile_id, squad_id: null })`;
  - `POST /api/drops/${dropId}/clips` cu `{ squad_id: null, ext, duration_ms }`;
  - `403` cu `reason: 'not_at_event'` (nu e înscris la eveniment) sau `reason: 'wrong_event'` (squad-ul lui e la alt eveniment): trimiți fanul la join, ca la 403 de acum;
  - creditul: „+10 for you” în loc de „+10 pentru squad”. Memories și creditul de montaj merg la fel.
- **Două clasamente pe eveniment:**
  - squad-uri, ca acum: `squad_points`;
  - solo: `supabase.from('solo_points').select('profile_id, handle, avatar_color, points').eq('event_id', eventId).order('points', { ascending: false })`. Apar și fanii înscriși cu 0 puncte;
  - realtime nu merge pe view-uri: le recitești la fiecare INSERT din `drop_clips`.
- **Dashboard:** `drop_stats.solo_fans`, de exemplu „3 squads · 2 solo” în rezumat. „Fans ready to film” numără deja și fanii solo (presence). Pe proiector poți pune ambele clasamente.
- **Doar pentru squad-uri:** chatul, Battles și premiile (`rewards`). Un fan solo nu are chat. Pe Me ascunzi secțiunile de squad, iar „Leave” devine `supabase.from('event_fans').delete().eq('event_id', eventId).eq('profile_id', profileId)`.

### 10. Harta festivalului: punctul de întâlnire (pe Supabase din 12 dec, 17:25)
Harta 3D e a lui Driftline 2027, a cărui locație e NIBIRU (Costinești; numele e folosit cu OK-ul organizatorului). Zonele sunt cele din `components/fan/festival-zones.ts`; în DB, zona e o cheie: `main_stage`, `center_stage`, `food_court`, `hype_dome`, `lunapark`, `entrance`.
- **Citirea:** `.from('squad_meetups').select('squad_id, zone, label, meet_at, set_by, updated_at').eq('squad_id', squadId).maybeSingle()`. `null` = squad-ul n-are încă punct.
- **Pune sau mută punctul** (doar un membru al squad-ului): `.from('squad_meetups').upsert({ squad_id: squadId, zone: 'main_stage', label: null, meet_at: null, set_by: profileId }, { onConflict: 'squad_id' })`. `set_by` trebuie să fie fanul din sesiune; un fan care nu e în squad primește `42501`.
- **Șterge punctul:** `.from('squad_meetups').delete().eq('squad_id', squadId)`.
- **Live:** postgres changes pe `squad_meetups`, filtrat pe `squad_id` (vezi „Realtime”), ca mutarea să apară la toți membrii.
- **Membrii pe zone** („sunt aici”) nu trec prin DB: dacă îi faci live, folosește Realtime Presence pe un canal al squad-ului (ex. `squad:` + squadId), cu `track({ profile_id, zone })`. Zona fanului nu se salvează nicăieri.
- Un fan solo n-are squad, deci n-are punct de întâlnire.

### 11. Pozele din squad, în stilul BeReal (pe Supabase din 12 dec, 17:37)
Cerut de Andrei: membrii squad-ului își pun poze oricând (fără timer), ca la BeReal: o poză cu camera din spate și un selfie mic în colț. Le văd doar membrii squad-ului, doar cu cont.
- **Butonul:** pe pagina squad-ului, „Snap”. Doar camera, fără galerie.
- **Captura:** pe iPhone, Safari nu pornește două camere deodată, deci le faci una după alta. Întâi `getUserMedia({ video: { facingMode: 'environment' } })` → un cadru pe canvas → `toBlob('image/jpeg', 0.8)` (~1080 px pe latura lungă, sub 2 MB). Apoi oprești stream-ul și repeți cu `facingMode: 'user'` pentru selfie. Oprești întâi stream-ul de pe `/drop`, dacă e pornit.
- **Upload:** `POST /api/squads/${squadId}/snaps` (cu `{ front: false }` dacă fanul sare peste selfie) → urci `back` și `front` cu `uploadToSignedUrl` → `POST /api/squads/${squadId}/snaps/${snap_id}` cu `{ caption }` → `201`. Un retry cu același `snap_id` e sigur.
- **Feed-ul:** `GET /api/squads/${squadId}/snaps`: poza mare = `back_url`, selfie-ul mic în colț = `front_url`; tap pe selfie inversează pozele, ca la BeReal. Live: INSERT pe `squad_snaps` (vezi „Realtime”), apoi recitești lista. Linkurile expiră în 10 minute: la `onError` pe `<img>` ceri lista din nou. `<img>` simplu, nu `next/image`.
- **Ștergerea:** pe poza ta, „Delete” → `DELETE /api/squads/${squadId}/snaps/${id}`.
- **Fără cont:** `403` cu `reason: 'account_required'` → trimiți fanul în fluxul de cont. `not_member` → fanul nu e în squad.
- **Demo:** filmați doar echipa (Art. 9.1); pozele nu ajung la niciun model AI.

### 12. Prietenii și pozele pentru prieteni (pe Supabase din 12 dec, 17:55)
Cerut de Andrei: prieteni în afara squad-urilor, găsiți după nickname, și un feed de poze pentru prieteni, ca la BeReal. Doar cu cont.
- **Nickname unic:** la crearea profilului, verifici întâi `supabase.rpc('handle_available', { p_handle: nickname })` (`true` = liber sau deja al tău) și arăți „nickname luat” la `false` sau la eroarea `23505` de la `profiles.upsert`.
- **Căutarea:** câmp „Caută după nickname” → `GET /api/friends/search?q=` (de la 2 caractere, cu debounce de ~300 ms). Rezultatul are poza și `relation`: „Add” la `none`, „Requested” la `pending_out`, „Accept” la `pending_in`, „Friends” la `friends`.
- **Adăugarea și acceptarea:** același apel, `POST /api/friends { profile_id }`. Pe lista membrilor din squad poți pune și acolo „Add friend”.
- **Lista:** `GET /api/friends` dă prietenii, cererile primite (cu „Accept” / „Decline”) și cererile trimise (cu „Cancel”). „Decline”, „Cancel” și „Remove” sunt toate `DELETE /api/friends/${profileId}`.
- **Feed-ul Friends:** `GET /api/friends/snaps`; poza mare e `back_url`, selfie-ul din colț e `front_url`, iar tap pe selfie le inversează. „Snap” folosește aceeași captură ca pozele din squad (§11), dar cu rutele `/api/friends/snaps`. `mine: true` → „Delete”.
- **Live:** INSERT pe `friend_snaps` și orice schimbare pe `friendships` (vezi „Realtime”) → recitești lista.
- **Fără cont:** `403 account_required` → fluxul de cont.

### 13. @username și numele real (din 12 dec, 18:07)
Cerut de Andrei: un @username unic și, separat, numele real.
- **@username** (`handle`): unic, fără diferență între litere mari și mici. Formatul cerut: 3–24 caractere, litere mici, cifre, punct și underscore, începe și se termină cu literă sau cifră, fără două puncte la rând. Nu se pot folosi numele rezervate (`kru`, `admin`, `support`...) și nici handle-ul unui artist sau o variantă a lui (`inna`, `inna.ro`, `inna2`). Apare peste tot: căutare, prieteni, chat, clasamente, proiector.
- **Numele real** (`full_name`): 1–40 de caractere, cu diacritice, nu e unic. E dat personal: nu-l citești și nu-l scrii direct din Supabase, ci prin `PATCH /api/me`. Rutele îl dau doar fanilor cu cont (membri, prieteni, căutare, feed-uri; `GET /api/me` îți dă numele tău). Pe proiector și în clasamente nu apare.
- **Ecranul de cont** (primul pas):
  - „Numele tău” → `GET /api/handles?name=` → precompletezi username-ul cu `suggestions[0]`, editabil;
  - la fiecare modificare a username-ului (debounce ~300 ms): `GET /api/handles?u=` → bifă verde sau mesajul după `reason`, cu `suggestions` ca butoane;
  - la „Continuă”: `profiles.upsert({ id, handle, display_name: handle })`, ca acum, apoi `PATCH /api/me { full_name }`. `23505` la upsert = username luat între timp.
- **Pe Me:** editarea numelui și a username-ului, tot prin `PATCH /api/me` (`409 handle_taken` → mesaj lângă câmp).
- **Formatul strict și numele rezervate se verifică și în bază** (din 12 dec, 19:08): check-ul `profiles_handle_format` și un trigger pentru numele rezervate și variantele de artist dau `23514` la `profiles.upsert`. Rutele le verifică la fel, deci `GET /api/handles` spune dinainte dacă trece.

### 14. Montajele artistului, pe dashboard (din 12 dec, 18:42)
Cerut de Andrei: un loc pe dashboard unde artistul își găsește toate video-urile tăiate de AI, nu doar pe cel din DROP-ul de acum. „Ready to post” (§2, pasul 6) ține montajul doar în starea paginii: la reîncărcare dispare. Lista e și rezerva pentru prejurizare, când arătăm montajul de la repetiție.
- **Unde:** o secțiune „Your drops” sub DropStage sau o pagină a ta, ex. `/artist/drops` (`app/(artist)/artist/drops/page.tsx`).
- **Datele:** fără rută nouă, cu clientul din `lib/supabase/client.ts` sau `server.ts`. Le poate citi oricine (testat ca `anon` la 18:40):
  - `.from('drops').select('id, starts_at, events(name, city), drop_edits(status, video_path, caption, hashtags, ready_at)').eq('artist_id', DEMO_ARTIST_ID).order('starts_at', { ascending: false })`;
  - `drop_edits` vine ca obiect (unul per drop) sau `null`;
  - arăți doar drop-urile cu `drop_edits.status === 'ready'` și `video_path` completat. Montajele de test de la 13:38 și 14:27 sunt `ready`, dar fără video, deci nu apar.
- **Pe fiecare card:**
  - video-ul: `supabase.storage.from('drop-edits').getPublicUrl(video_path)` în `<video playsInline controls>`;
  - download: `getPublicUrl(video_path, { download: 'kru-drop.mp4' })`;
  - textul de postat: `[caption, ...hashtags.map((h) => '#' + h)].filter(Boolean).join(' ')`, cu buton de copiere;
  - evenimentul și ora DROP-ului (`starts_at`);
  - eticheta „Generat cu AI” pe video și pe text (Art. 9.2).
- **Rezumatul:** `.from('drop_stats').select('drop_id, clips, squads, solo_fans, cities, seconds_to_ready').in('drop_id', ids)`. Afișezi clipurile, squad-urile, fanii solo, orașele doar dacă sunt > 0, și „gata în N s” din `seconds_to_ready`.
- **Live:** abonare la `drop_edits` fără filtru (`event: 'UPDATE'`), pe un canal al listei (ex. `edits:artist`). La `ready` recitești lista, așa că un montaj nou apare fără reîncărcare. Ca peste tot, la `SUBSCRIBED` și la `visibilitychange` citești o dată.
- **Nimic nou în bază:** `drops`, `drop_edits` și `drop_stats` sunt deja publice la citire, iar bucket-ul `drop-edits` e public.

### 15. Artiștii cu cont (din 13 dec, 04:15)
Cerut de Andrei: artiștii își fac cont, au dashboard-ul lor, o pagină pentru fani și își pun singuri serile. Migrația `artist_accounts`, rutele la „API”, tabelele la „Date”.
- **Contul:** `/artist/join` („I'm an artist” din capul dashboard-ului): numele de scenă, pagina (`/a/<handle>`, implicit din nume), genul, emailul, parola, codul de invitație → `POST /api/artists` → `signInWithPassword`. Același ecran are „Sign in”; un cont de fan care intră aici e scos din nou („This is a fan account”). Un artist existent nu se revendică: numele, handle-ul și variantele lor sunt blocate (`artist_name_problem`), iar handle-ul nou intră și el în lista blocată pentru fani (triggerul de la profiles).
- **Dashboard-ul:** cu sesiune de artist, `/artist` arată serile unde e headliner (următoarea, sau `?event=`), cu un selector de seară, „New night”, „Your page” și ieșirea din cont; DROP, `/end` și deblocarea merg fără PIN pe serile lui. „Your drops” (`/artist/drops`) arată montajele lui. Fără seri: ecranul „Put your first night on kru.” Fără sesiune de artist (sau cu un cont de fan): dashboard-ul demo, ca până acum, cu PIN-ul.
- **Seara:** `/artist/nights/new` → `POST /api/events`. Apare în Discover (`created_by` → sticker-ul „New”), pe hartă (coordonatele orașului) și pe pagina artistului; fanii își fac squad-ul sau filmează solo, ca la orice seară.
- **Pagina publică** `/a/[handle]` (în tab-uri, fără cont: e linkul pe care artistul îl dă fanilor): inițialele (sau `photo_path`), numele, @handle, genul, bio-ul, numărul de fani și „Follow” (`artist_follows`, direct din client; fără cont → `/account?next=`), „Next nights” (țiglele serilor care urmează) și „DROPs” (montajele gata, cu eticheta „AI edit”, Art. 9.2). Artistul își vede pagina cu „Edit” → `/artist/profile` (bio și gen). Pe Me, fanul are „Artists you follow” (rândul lui din `artist_follows`, cu linkuri spre pagini); secțiunea nu apare fără niciun artist. Un cont de artist care deschide aplicația de fan ajunge pe `/artist` (în afară de paginile `/a/`).
- **Linkuri:** line-up-ul de pe pagina serii (headliner-ul pe lime) și numele din banda din Discover duc la `/a/[handle]`.
- **Contul de artist nu e cont de fan** (`artist_accounts_hardening`, 04:24): `jwt_is_account()` cere acum și ca `app_metadata.kru_artist` să nu fie `true`, deci un artist nu intră în squad-uri, solo, chat, punct de întâlnire sau follows și nu urcă clipuri ca fan. Fanii cu cont nu sunt afectați. Triggerul de handle de la `profiles` compară handle-ul artistului ca text (un artist `a.a` nu mai blochează fanii `ana.popescu`).
- **A doua rundă** (`artist_accounts_hardening_2`, 04:43, după verificarea adversă): sosiile scurtate sau cu cel mult 2 litere schimbate sunt prinse (`fuzzystrmatch`), cuvintele rezervate se compară pe schelet, numele serii, locul, descrierea și bio-ul nu pot pomeni alt artist (`text_mentions_other_artist`), crearea serii ține un lock pe cont (limita de 10), handle-ul unui artist nou are cel puțin 5 caractere, iar un fan nu mai poate lua `@lnna`, `@1nna` sau `@i.nna` (fanii de azi nu sunt afectați: un handle neschimbat nu se verifică din nou). Rutele de fan (`requireAccount`, `/api/me/photo`, `/api/me/account`, `/clips`, `GET /api/me`, membrii squad-ului) refuză contul de artist cu `403 { reason: 'artist_account' }`. Tile-ul „Last DROP” din Discover arată doar montaje de la serile kru (fără `created_by`).
- **Fără:** upload de poză sau de afiș (check-urile cer căi din `public/brand/`), schimbarea numelui sau a handle-ului, mai mulți oameni pe același artist, deblocarea memories din contul de artist.

### 16. Recompensele pe puncte (din 13 dec, 07:07)
Cerut de Andrei: fanii își folosesc punctele pe reduceri, merch și altele. Migrația `point_rewards`, rutele la „API”, tabelele la „Date”.
- **Punctele:** portofelul vine din `GET /api/me/rewards` (`wallet.balance`). Un cont demo (§18) pornește cu 100 de puncte (`demo_points`, incluse în `earned` și `balance`). Câștigi 10 pe seară la care ai urcat un clip, 50 pentru fiecare seară terminată în care squad-ul cu care ai filmat e pe primul loc și 20 de bun venit după primul clip; cheltui pe recompense. Diferă de `fan_points` (Me de acum): acolo se numără orice clip înregistrat și squad-ul în care ești acum. Pe Me, „Your points” arată `wallet.balance` (rezerva: `fan_points.points`), cu linia „10 per night you film · +50 when your squad wins the night · +20 after your first clip”. La sold 0, pe Rewards: „Film a DROP to earn points”.
- **Ecranul Rewards** (ex. `/me/rewards`, cu un rând „Rewards · N pts” pe Me): lista din `rewards`, în ordine, cu titlul, descrierea, costul și o iconiță după `kind` (`drink`, `discount`, `merch`, `upgrade`, `backstage`). Butonul „Claim · N pts” e activ doar la `affordable`; la `stock` mic (ex. sub 10) arăți „N left”.
- **Revendicarea:** o confirmare („Spend N points on …?”), apoi `POST /api/rewards/${id}/redeem`. La `201`, codul mare (și un QR cu `qrcode.react`, deja în pachete) și textul „Show this code at the stand”; soldul nou e `balance`. Erori: `not_enough_points` → „Not enough points yet”, `out_of_stock` → „This one is gone”, `daily_limit` → „5 a day. Come back tomorrow”, `reward_not_found` → reîncarci lista.
- **„Your rewards”:** sub catalog, din `redemptions`: titlul, codul, „Ready to use” la `active` sau „Used” cu ora la `used`. Recitești la deschidere și la `visibilitychange` (fără realtime).
- **La stand (dashboard-ul artistului, opțional):** un câmp „Check a code” → `POST /api/redemptions/use { code }` cu `artistPost` (trimite și PIN-ul, dacă e cerut). `200` → „✓ {reward}”, `409 already_used` → „Already used”, `404` → „No such code”, `401` → „Sign in with your artist account”.
- **Fără:** puncte date de mână, recompense legate de un artist real, plăți. Știut și acceptat pentru demo: cât `KRU_ARTIST_PIN` nu e setat, orice cont de artist poate valida un cod la stand.

### 17. Feed-ul DROPs pe Hype (din 13 dec, 07:35)
Făcut de Dan pe Frontend (`/hype?view=drops`, `e655f5f`): toate montajele AI gata de la serile kru, cel mai nou DROP primul. Backend a adăugat posterul și garanția mărcii kru (migrația `drop_edits_poster`).
- **Select-ul**, direct din Supabase, fără rută (le poate citi oricine):
  ```ts
  supabase.from('drops')
    .select('id, starts_at, events!inner(name, city, created_by), artists(name), drop_edits!inner(status, video_path, poster_path)')
    .is('events.created_by', null)
    .eq('drop_edits.status', 'ready')
    .not('drop_edits.video_path', 'is', null)
    .not('starts_at', 'is', null)
    .order('starts_at', { ascending: false })
    .limit(LIMIT)
  ```
  `drop_edits` vine ca obiect (unul per drop).
- **Video-ul:** `getPublicUrl(video_path)`. **Posterul:** când `poster_path` nu e null, `<video poster={getPublicUrl(poster_path).data.publicUrl} preload="none" playsInline>`: telefonul nu mai cere metadata fiecărui video până la tap sau până intră în ecran. Când e null, ca acum. Montajele de dinainte au primit posterul cu `scripts/ai/backfill_posters.py`.
- **Marca kru:** fiecare montaj din `drop-edits` are „made with kru · AI edit” arsă în video. Worker-ul refuză `--tier pro` când scrie în Supabase, deci nu există o variantă fără marcă și nu e nevoie de `fan_video_path`.
- **Doar serile kru** (`events.created_by` null), ca tile-ul „Last DROP”: montajele de la serile puse de artiști cu cont se văd pe `/artist/drops` și pe `/a/[handle]`, nu în feed. Un semn de review (`approved_at`) nu se face înainte de predare: n-are cine să aprobe.
- **Live (opțional):** UPDATE pe `drop_edits` fără filtru, pe un canal al feed-ului (ex. `edits:hype`); la `ready` recitești lista. Ca peste tot, la `SUBSCRIBED` și la `visibilitychange` citești o dată.

### 18. Juriul intră fără formular: contul demo (din 13 dec, 07:48)
Cerut de Andrei: juriul are multe proiecte și n-are timp pentru pașii contului (nume, acord, vârstă, selfie, email). Regulile din bază rămân: fără cont nu intri în squad, nu filmezi, nu scrii. De aceea serverul face un cont adevărat pentru fiecare vizitator, fără formular, doar cât e pornit `KRU_DEMO_FANS=1`.
- **În `AccountGate`** (fără sesiune sau cu sesiune anonimă), în loc de `router.replace('/account?next=…')`:
  1. `const r = await fetch('/api/demo/fan', { method: 'POST' })`, o singură dată (un flag în modul, ca două ecrane deschise să nu facă două conturi);
  2. la `201`: `await supabase.auth.signInWithPassword({ email, password })` cu valorile din răspuns, apoi `kru.hasAccount` și `kru.profile` ca după contul obișnuit (`nickname` = `handle`, fără squad), și `setAllowed(true)`. Parola nu se salvează nicăieri;
  3. la `200 { already: true }`: `setAllowed(true)`;
  4. la `404 demo_off`, `429 demo_full`, `500` sau o eroare de rețea: ca acum, `/account?next=…`.
- **Ce primește juratul:** un cont `guest.xxxx`, cu logo-ul kru ca poză (avatarul din `avatars`), fără nume real, și **100 de puncte de start** (`profiles.demo_points`, din 08:14), ca să poată revendica imediat o recompensă (§16): băutura (20), stickerele (30) sau reducerea (50). Merge peste tot ca un cont: Join, Film solo, Create a squad, DROP, chat, Snap, prieteni, puncte, Download și Delete my data.
- **`/account`, „I have an account” și contul obișnuit** rămân cum sunt (cine vrea își face contul lui). Contul de artist nu se schimbă.
- **Siguranța:** conturile demo sar peste 14+ și selfie, deci flag-ul stă pornit doar cât ține jurizarea, maximum 300 de conturi; după eveniment se șterg toți userii cu `app_metadata.kru_demo` (cu pozele din `avatars`). Decizia e în [[decizii]].

## Variabile de mediu
`.env.example` (Backend, după claim) are exact numele astea, fără valori:

| Variabilă | Unde se folosește |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser și server |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser și server |
| `SUPABASE_SECRET_KEY` | doar server: rutele API și worker-ul AI |
| cheia modelului AI (ex. `ANTHROPIC_API_KEY`) | doar server. O adaugă AI după spike |
| `KRU_ARTIST_PIN` | doar server. Dacă e setat, butoanele dashboard-ului (`POST /api/drops`, `/end`, `/memories/unlock`) cer header-ul `x-kru-artist-pin` cu aceeași valoare; dacă lipsește, rutele merg fără PIN, ca înainte. Îl pune Andrei pe Vercel Production, după ce dashboard-ul trimite header-ul |
| `KRU_ARTIST_INVITE_CODE` | doar server. Codul de invitație pentru conturile de artist (`POST /api/artists`, ecranul „I'm an artist” de pe `/artist`). Dacă lipsește sau are sub 16 caractere, conturile de artist sunt închise (`403 signup_closed`): altfel oricine ar putea pune seri în Discover sau ar putea ghici codul. Îl pune Andrei pe Vercel Production (un cod lung și aleator, dat doar artiștilor) |
| `KRU_DEMO_UNLOCK` | doar server. `1` pornește `POST /api/drops/[id]/memories/unlock` pentru demo; dacă lipsește, ruta dă `404`. Pornit pe Vercel Production pentru jurizare (13 dec, 09:07, decizia lui Andrei; îl pune Dan, cu redeploy), ca juriul să vadă Memories după DROP („Jump 21 days” pe dashboard); se scoate după pitch, odată cu `KRU_DEMO_FANS` |
| `KRU_DEMO_FANS` | doar server. `1` pornește `POST /api/demo/fan`: fiecare vizitator fără cont primește pe loc un cont demo (§18). Îl pune Andrei pe Vercel Production pentru jurizare, cu redeploy, și îl scoate după pitch; fără el, ruta dă `404` și aplicația cere contul obișnuit |

## Date demo (fictive)
Seed-ul folosește ID-uri fixe, ca toată lumea să poată lucra pe mock înainte să fie gata baza de date. Constantele stau în `lib/db/demo.ts` (Backend).

**Numele și imaginile sunt provizorii.** Le dau alții, nu Backend, și nu știm când. ID-urile rămân aceleași, deci codul nu scrie niciodată un nume de mână: citește din DB după ID (constantele din `lib/db/demo.ts` sunt doar ID-uri). Când vin numele sau imaginile finale, Backend schimbă doar `supabase/seed.sql` și rulează `supabase db query --remote -f supabase/seed.sql --yes` (seed-ul face upsert pe id). `db push --include-seed` nu ajunge: nu rulează din nou un seed deja aplicat.

| Ce | Nume (provizoriu) | id |
|---|---|---|
| eveniment ★ | Driftline 2027 · NIBIRU, Costinești · festival (NIBIRU e un loc real, folosit cu OK-ul organizatorului; harta 3D a festivalului) | `00000000-0000-0000-0000-000000000001` |
| eveniment ★ | Copperline Fest 2027 · Cluj-Napoca · festival | `00000000-0000-0000-0000-000000000002` |
| eveniment ★ | Subgrid Night · București · club | `00000000-0000-0000-0000-000000000003` |
| eveniment ★ | KAI SOLEN: Live · Echo Vault, Timișoara · concert | `00000000-0000-0000-0000-000000000004` |
| eveniment | Pixel Bloom Club Night · Cluj-Napoca · club | `00000000-0000-0000-0000-000000000005` |
| eveniment | Greenvale Weekender 2027 · Sibiu · festival | `00000000-0000-0000-0000-000000000006` |
| eveniment | Glowmark District · Iași · club | `00000000-0000-0000-0000-000000000007` |
| eveniment | Neon Criș Fest 2027 · Oradea · festival | `00000000-0000-0000-0000-000000000008` |
| eveniment | Lowlight Sessions · Brașov · club | `00000000-0000-0000-0000-000000000009` |
| eveniment | Driftline Winter Session · București · club | `00000000-0000-0000-0000-000000000010` |
| artist (pe dashboard) | INNA (Global Records, cu OK-ul organizatorului) | `00000000-0000-0000-0000-000000000011` |
| artist | Bass Mamas (duo DJ) | `00000000-0000-0000-0000-000000000012` |
| artist | KAI SOLEN (hip-hop) | `00000000-0000-0000-0000-000000000013` |
| artist | Velvet Quarry (duo disco/house) | `00000000-0000-0000-0000-000000000014` |
| artist | Tin Lantern Parade (trupă indie rock) | `00000000-0000-0000-0000-000000000015` |
| artist | Glass Heron Club (duo synth-pop) | `00000000-0000-0000-0000-000000000016` |
| artist | NIGHT LEDGER (DJ techno/house) | `00000000-0000-0000-0000-000000000017` |
| artist | IRON LATTICE (producător techno) | `00000000-0000-0000-0000-000000000018` |
| artist (real) | Noua Unspe, cu OK-ul de la Beach, Please! (confirmat de Andrei la 19:16) | `00000000-0000-0000-0000-000000000019` |
| eveniment ★ (real) | Noua Unspe: Live · Beach, Please!, Costinești · concert · 8–12 iulie 2026 (datele de pe afiș) | `00000000-0000-0000-0000-000000000020` |
| artiști (reali) | Eva Timush · Alina Eremia · Carla's Dreams · Irina Rimes · Nicole Cherry · Erika Isac · The Motans | `…033`–`…039` |
| eveniment (real) | Balul Bobocilor CNTD 2025 · Sala Polivalentă, Caransebeș* · concert · 7 nov 2025, 16:00 | `…053` |
| eveniment (real) | Alina Eremia: Antifragil · Palatul Bragadiru, București · concert · 8 dec 2027*, 20:00* | `…054` |
| eveniment (real) | Carla's Dreams Simfonic · Sala Palatului, București · concert · 20 feb 2027*, 20:00* | `…055` |
| eveniment (real) | Irina Rimes · Palatul Național „Nicolae Sulac”, Chișinău · concert · 13 nov 2026, 20:00* (fără `lat`/`lng`) | `…056` |
| eveniment (real) | NORD Festival · Mamaia Nord, Mamaia · festival · 14 aug 2027*, 18:00–02:00* | `…057` |
| eveniment (real) | Erika Isac la Beach, Please! · Costinești · festival · 11–13 iul 2027*, 18:00–23:00* | `…058` |
| eveniment (real) | The Motans: Concert extraordinar · Piața Unirii, Focșani · concert · 16 aug 2027*, 21:00 | `…059` |
| squad (Driftline) | Neon Wolves · Bass Mamas Crew · Costinești Crew | `…021` · `…022` · `…023` |
| squad (Copperline) | Copper Kids · Indie Owls · Cluj Crew | `…024` · `…025` · `…026` |
| squad (Subgrid) | Strobe Squad · Glitter Unit · București Crew | `…027` · `…028` · `…029` |
| squad (KAI SOLEN: Live) | Trap Pack · Bars & Stars · Timișoara Crew | `…030` · `…031` · `…032` |

**Fani demo** (pe Supabase din 12 dec, 16:58): 34 de fani inventați în toate cele 12 squad-uri (1–4 pe squad, fiecare squad rămâne cu locuri libere), 39 de mesaje de chat (în toate squad-urile; 24 adăugate pe 12 dec, la 23:53) și punctele de întâlnire ale celor 3 squad-uri de pe Driftline (Main Stage, Hype Dome, Lunapark), puse de fani demo. Sunt în `supabase/seed_demo_fans.sql`, separat de seed. ID-urile sunt fixe: fanii `…000000000101`–`…000000000134`, mesajele `…000000000201`–`…000000000239`. Nu se pot loga și nu au clipuri, deci nu au puncte: leaderboard-ul crește doar din DROP-urile reale. La întrebarea „ce e real”: membrii din squad-uri sunt date demo; DROP-ul, punctele și chatul live sunt reale. Se șterg după eveniment cu comanda din antetul fișierului.

★ = `featured`: are afiș, line-up și 3 squad-uri (…020 are doar line-up-ul). Line-up-urile, în ordinea de pe afiș (`billing`):
- Driftline: …011 · Bass Mamas · KAI SOLEN
- Copperline: …011 · KAI SOLEN · Bass Mamas
- Subgrid: Bass Mamas · KAI SOLEN
- KAI SOLEN: Live: KAI SOLEN · Bass Mamas
- Noua Unspe: Live: Noua Unspe

**Excepția de la Art. 9.1 pentru …019 și …020** (12 dec, 19:16): Beach, Please! permite folosirea afișului original al concertului și a numelui trupei, doar pentru eveniment, ca la INNA și NIBIRU (`vault/decizii.md`, 19:10; Andrei păstrează OK-ul în scris). Datele sunt cele reale de pe afiș (8–12 iulie 2026, deci în trecut): fără ediție 2027 inventată, fără squad-uri, fără premii, iar …019 nu intră în alte line-up-uri. Afișul (`cover_path` = `/brand/events/noua-unspe-live.webp`, `cover_credit` = „Afiș: Beach, Please!”) e în bază din 19:27, după ce fișierul a ajuns pe main (`67649ee`). După eveniment, …019, …020 și afișul ies din seed și din repo, ca materialele INNA.

**Montajele demo cu Noua Unspe** (13 dec, 06:19): cele 2 montaje ale lui Dan, tăiate cu editorul AI (`drop-editor/examples/E6-zoom-hq.mp4` și `E8-poveste-hq.mp4`, stilul ales), sunt DROP-uri ale serii …020, cu artistul …019: `drops` `8b7b7580…` (E6, 10 iul 2026, 22:30) și `eb4d600a…` (E8, 11 iul 2026, 22:30), `ended`, cu `drop_edits` `ready` și fără `drop_clips` (deci `drop_stats` arată 0 clipuri). În `drop-edits` stau versiuni web (1080×1920, ~6 Mbps, faststart, ~9 MB); originalele HQ rămân în repo. Le vede juriul pe `/a/nouaunspe` (DROPs) și în tile-ul „Last DROP” din Discover (E8, cel mai nou), cu chip-ul discret „AI” (Art. 9.2) și eticheta arsă în video „made with kru · AI edit”. OK-ul de la Beach, Please! acoperă și videoclipurile (confirmat de Andrei, 13 dec). După eveniment ies odată cu …019 și …020.

**Cele 7 seri reale cu afiș (…053–…059)** (13 dec, 00:31): cerute de Frontend la 00:19; Andrei a confirmat la 00:29 OK-ul organizatorilor pentru toate cele 7 afișe (Art. 9.1), iar la 00:30 că ce lipsește de pe afiș poate fi fictiv. Valorile cu * din tabel sunt fictive. Fiecare artist (…033–…039) apare doar în seara afișului lui, ca headliner (`billing` 1). Seri fără squad-uri și fără premii. Afișele sunt în bază din 13 dec, 03:03 (`cover_path`, `cover_credit`; `featured` doar la …054, …055, …057–…059, care urmează). După eveniment, serile, artiștii și afișele ies din seed și din repo, ca materialele INNA.

Celelalte 6 evenimente au line-up (pentru Match), dar nu au afiș și nici squad-uri. Line-up-urile lor, după genurile evenimentelor:
- Pixel Bloom Club Night: Glass Heron Club · Tin Lantern Parade · IRON LATTICE
- Greenvale Weekender 2027: Tin Lantern Parade · Glass Heron Club
- Glowmark District: Velvet Quarry · NIGHT LEDGER · Bass Mamas
- Neon Criș Fest 2027: Velvet Quarry · Glass Heron Club · KAI SOLEN
- Lowlight Sessions: IRON LATTICE · NIGHT LEDGER
- Driftline Winter Session: Bass Mamas · Velvet Quarry · NIGHT LEDGER

Artiștii …014–…018 sunt inventați și verificați pe 12 dec cu o căutare web: niciunul nu există și niciunul nu e aproape de un artist real din același gen (Art. 9.1). …011 (INNA) nu apare în line-up-urile celor 6: un artist real nu e pus la evenimente inventate. Toate ID-urile au forma `00000000-0000-0000-0000-0000000000NN`.

Piesa e liberă de drepturi sau generată și o trecem în README. Dacă organizatorii ne dau voie să folosim nume reale, schimbăm doar seed-ul.
