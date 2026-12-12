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
3. **DROP** (Design+Pitch → Backend). Butonul de pe dashboard cheamă `POST /api/drops`. Ruta creează rândul din `drops` (`live`) și trimite pe canal `{ type: "countdown", drop_id, starts_at }`, cu `starts_at` = ora serverului + 5 s (3 s până la 12 dec, 14:15; la test broadcast-ul ajunsese doar cu 1,6 s înainte).
4. **Filmare** (Frontend). Fiecare telefon numără până la `starts_at` și filmează 15 s.
5. **Upload** (Frontend → Backend). Telefonul cheamă `POST /api/drops/[id]/clips`. Ruta creează rândul din `drop_clips` și răspunde cu un signed upload URL (`path`, `token`). Telefonul urcă fișierul cu `uploadToSignedUrl(path, token, file)` și arată „clip trimis”. Dashboard-ul primește rândul nou din `drop_clips` și crește contorul de clipuri de pe proiector.
6. **Sfârșit** (Design+Pitch → Backend → AI). La `starts_at + 30 s`, dashboard-ul cheamă `POST /api/drops/[id]/end`. Ruta pune `drops.status = ended`, trimite `{ type: "ended", drop_id }` și creează rândul din `drop_edits` cu `queued`. Apoi dashboard-ul cheamă `POST /api/ai/drop-edit`. Dacă AI a ales la spike worker-ul local, worker-ul ia singur rândurile `queued` și apelul ăsta nu mai e nevoie. `/end` oprește doar clipurile noi: un telefon care are deja signed upload URL-ul își termină upload-ul și după `ended`. Măsurat la testul din 12 dec, 13:38: un clip de 12 MB a ajuns în Storage la `starts_at + 40 s`, deci după `/end`.
7. **Tăiere** (AI). Pune `processing` și așteaptă fișierele: pentru fiecare rând din `drop_clips` al drop-ului trebuie să existe fișierul de la `storage_path`. Verifici la ~2 s, cel mult 60 s de la `queued`, apoi folosești doar clipurile care chiar există în `drop-clips/{drop_id}/`. Ordinea la final:
   - urci `drop-edits/{drop_id}.mp4`;
   - pui `used_in_edit = true` pe clipurile din `drop_clips` folosite în montaj;
   - abia apoi pui `ready` cu `video_path`, `caption` și `hashtags`, într-un singur update. Nu trimiți `ready_at`: se pune singur.

   `video_path` e cheia din bucket, fără numele bucket-ului: `{drop_id}.mp4` (`data.path` din `upload`, nu `fullPath`), ca `drop_clips.storage_path`. `hashtags` sunt cuvinte fără „#”, `[]` dacă nu sunt, niciodată `null`; `caption` nu conține hashtag-uri. Dacă pică doar textul, pui oricum `ready` cu `video_path`. Dacă pică montajul: `failed`, fără să atingi `used_in_edit`.
8. **Rezultat** (Design+Pitch, Frontend). Dashboard-ul primește schimbarea pe `drop_edits` și arată „Ready to post”: video-ul, `caption` și `hashtags`. Rezumatul drop-ului vine din `drop_stats`, iar leaderboard-ul din `squad_points`. Telefonul fanului urmărește montajul drop-ului și, la `ready`, își citește o dată clipul: cu `used_in_edit = true` arată „Clipul tău e în montajul final”, altfel „Montajul e gata” (§1).

## Date (Supabase Postgres)
| Tabel | Câmpuri cheie | Note |
|---|---|---|
| `profiles` | id (= `auth.uid()`, sesiune anonimă), handle, display_name, city, avatar_color, created_at | handle are 2–24 caractere și nu e unic |
| `artists` | id, name, handle, created_at | fictivi în demo |
| `events` | id, name, venue, city, starts_at, ends_at, kind (`festival` / `club` / `concert`), genres `text[]`, featured, cover_path, created_at | feed-ul de evenimente. `featured` = cele 4 cu afiș. `cover_path` = calea afișului din `public/` sau null |
| `event_artists` | event_id, artist_id, billing | line-up-ul unui eveniment; cheie primară compusă. `billing` = poziția pe afiș: 1 = headliner, apoi 2, 3 |
| `squads` | id, event_id, artist_id, name, max_members, vibe_tags `text[]`, created_at | artist_id poate fi null |
| `squad_members` | squad_id, profile_id, joined_at | cheie primară compusă |
| `messages` | id, squad_id, profile_id, body, created_at | chat. body are 1–500 caractere |
| `drops` | id, event_id, artist_id, status (`armed` / `live` / `ended`), starts_at, created_at | starts_at e null doar cât drop-ul e `armed` |
| `drop_clips` | id, drop_id, squad_id, profile_id, storage_path, duration_ms, ai_score, used_in_edit, created_at | un clip de fan. Unic pe (drop_id, profile_id): retry-ul e upsert. `used_in_edit` (implicit `false`) îl pune AI pe `true` când clipul intră în montajul final |
| `drop_edits` | id, drop_id, status (`queued` / `processing` / `ready` / `failed`), video_path, caption, hashtags `text[]`, ready_at, created_at, updated_at | rezultatul AI. Ăsta e „Drop clip”-ul din UI; `drop_clips` are doar clipurile brute ale fanilor. Unul singur per drop (drop_id unic). `hashtags` sunt fără „#” (îl pune UI-ul), implicit `{}`. `updated_at` și `ready_at` se pun singure: `ready_at` = ultima trecere pe `ready` (AI nu-l trimite) |
| `squad_points` | squad_id, event_id, points | view: 10 puncte pentru fiecare clip din `drop_clips` |
| `drop_stats` | drop_id, event_id, clips, fans, squads, cities, edit_status, ready_at, seconds_to_ready | view: rezumatul unui drop, pentru dashboard. `fans` = `clips` (un fan are un singur clip pe drop). `cities` numără doar profilurile cu `city` completat; join-ul nu-l cere acum, deci e 0 și îl arăți doar dacă e > 0. `seconds_to_ready` = de la `starts_at` până la `ready_at` (DROP, filmare, așteptarea de 30 s și AI), doar când `edit_status = 'ready'`; timpul doar al AI-ului e `ready_at − created_at` din `drop_edits` |
| `rewards` | id, event_id, rank (1–3), kind (`meet_greet` / `backstage` / `merch` / `shoutout`), title, created_at | premiile din Battles: câte 3 pe fiecare eveniment cu design. `rank` 1 = premiul squad-ului de pe primul loc în `squad_points`; un singur premiu pe loc. Titlurile nu conțin nume de artiști (Art. 9.1) |

Cine scrie ce (RLS): toată lumea citește tot. Fanul (sesiune anonimă = rolul `authenticated`) își creează și își schimbă doar profilul lui, intră și iese doar el din squad și scrie mesaje doar în squad-urile în care e membru. `events`, `event_artists`, `artists`, `squads`, `drops`, `drop_clips`, `drop_edits` și `rewards` le scrie doar serverul, cu `SUPABASE_SECRET_KEY`.

### Feed de evenimente
Frontend citește `events` direct cu clientul Supabase. Filtre:
- oraș: `.eq('city', 'București')`
- dată: `.gte('starts_at', from).lt('starts_at', to)`, ordonat cu `.order('starts_at')`
- tip: `.eq('kind', 'club')`; valorile sunt `festival`, `club` și `concert`
- gen: `.contains('genres', ['techno'])` (le are pe toate) sau `.overlaps('genres', ['techno', 'house'])` (măcar unul)
- cu afiș: `.eq('featured', true)`
- line-up, în ordinea de pe afiș: `.select('*, event_artists(billing, artists(*))').order('billing', { referencedTable: 'event_artists' })`. Headliner-ul are `billing = 1`.

Lista de orașe pentru butoane se scoate din cele 10 rânduri. Când `cover_path` e null, cardul arată varianta fără imagine.

## Storage
- `drop-clips/{drop_id}/{profile_id}.{webm|mp4}`: clipurile fanilor. Bucket privat, maximum 50 MB, `video/webm` sau `video/mp4`. Fanul urcă doar prin signed upload URL. La `uploadToSignedUrl` se trimite `contentType: 'video/webm'` sau `'video/mp4'`. Tipul cu `;codecs=...` de la MediaRecorder e acceptat și el (testat: se salvează ca `video/webm`).
- `drop-edits/{drop_id}.mp4`: video-ul final. Bucket public, maximum 50 MB (limita globală pe planul Free), `video/mp4`.
- `drop-assets/track.mp3`: piesa de sub video. O urcă AI. Bucket privat, maximum 20 MB, `audio/mpeg`.

## Realtime
- Canalul `drop:{event_id}`: broadcast (`countdown`, `ended`) și presence (`{ profile_id, squad_id }`). Canalul e public: telefonul se abonează cu clientul din `lib/supabase/client.ts`.
  - `countdown`: `.on('broadcast', { event: 'countdown' }, ({ payload }) => ...)`, cu payload `{ type: 'countdown', drop_id, starts_at }`. `starts_at` e un string ISO în UTC (ex. `2026-12-12T09:34:09.960Z`); telefonul îl citește cu `Date.parse(starts_at)`. Cu `starts_at` = server + 5 s, mesajul ajunge cu ~3,5 s înainte de start (la testul din 12 dec, 13:38, cu 3 s, ajunsese cu 1,6 s înainte).
  - `ended`: `.on('broadcast', { event: 'ended' }, ({ payload }) => ...)`, cu payload `{ type: 'ended', drop_id }`. Vine o singură dată, la `POST /api/drops/[id]/end`.
- Postgres changes pe `drop_clips` și `drop_edits` → dashboard-ul artistului (contorul de clipuri și rezultatul AI), și pe `messages` → chatul squad-ului. Backend adaugă toate trei tabelele în publicația `supabase_realtime`, în migrație, cu politică RLS de SELECT pentru `anon` și `authenticated`. Fără ea evenimentele nu ajung, iar eroare nu apare nicăieri. Testat: dashboard-ul abonat ca `anon` primește INSERT-ul din `drop_edits` în timp real. Testat și pe 12 dec, 13:53: un mesaj trimis din chatul unui squad (`/squads/[id]`) ajunge la un al doilea client abonat cu `filter: 'squad_id=eq.' + squadId`, în ~0,5 s. Abonarea: `supabase.channel('orice-nume').on('postgres_changes', { event: '*', schema: 'public', table: 'drop_edits', filter: 'drop_id=eq.' + dropId }, cb)`.
- UPDATE pe `drop_clips`, filtrat pe `profile_id` → telefonul fanului (creditul de la pasul 8): `.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'drop_clips', filter: 'profile_id=eq.' + profileId }, ({ new: clip }) => ...)`. `clip.used_in_edit` e `true` când clipul a intrat în montaj. Testat pe 12 dec, 13:40: UPDATE-ul filtrat pe `profile_id` ajunge la un client abonat, la fel ca UPDATE-urile pe `drop_edits` (`processing`, apoi `ready` cu `ready_at` și `hashtags`). Două reguli:
  - Fiecare abonare postgres_changes are canalul ei (ex. `credit:` + dropId); nu pui niciodată postgres_changes pe `drop:{event_id}`, unde stau countdown-ul și presence.
  - Postgres changes nu se reiau: un telefon care nu era abonat în momentul update-ului nu-l mai primește. La `SUBSCRIBED` și la revenirea în aplicație (`visibilitychange`) citești o dată rândul.
- Realtime nu merge pe view-uri (`squad_points`, `drop_stats`): le recitești la INSERT în `drop_clips` și la UPDATE în `drop_edits`.

## API (route handlers Next.js)
| Rută | Cine o face | Primește | Răspunde |
|---|---|---|---|
| `POST /api/drops` | Backend | `{ event_id }`, opțional: fără body se folosește evenimentul demo | `201 { drop_id, starts_at }`. `409 { error, drop_id, starts_at }` dacă pe eveniment rulează deja un drop din ultimele 30 s (dublu-click). `404` dacă evenimentul nu există. *Gata* |
| `POST /api/drops/[id]/clips` | Backend | `{ squad_id, ext, duration_ms }`, cu `ext` = `'webm'` / `'mp4'`. Fanul vine din sesiunea lui, nu din body: `fetch` din browser pe același domeniu, iar cookie-urile de sesiune pleacă singure | `201 { clip_id, path, token }`, apoi `supabase.storage.from('drop-clips').uploadToSignedUrl(path, token, blob, { contentType })`. Un retry întoarce același `clip_id` și suprascrie fișierul. `401` fără sesiune, `403` dacă fanul nu e în squad, `404` drop inexistent, `409` drop terminat. *Gata* |
| `POST /api/drops/[id]/end` | Backend | nimic | `201 { drop_edit_id }`: drop-ul trece pe `ended`, pleacă `ended` pe canal și se creează rândul `queued` din `drop_edits`. Se poate apela de mai multe ori: un al doilea apel întoarce `200` cu același `drop_edit_id`. `404` drop inexistent, `409` drop care nu e live. *Gata* |
| `POST /api/ai/drop-edit` | AI | `{ drop_id }` | `{ status }` |
| `POST /api/ai/caption` | AI | `{ drop_id }` | `{ caption, hashtags }` |
| `GET /api/time` | Backend (vezi „Ceasul comun”) | nimic | `200 { server_ms }`, fără cache (`no-store`). *Gata* |

## Ceasul comun
`starts_at` vine în ora serverului, dar fiecare telefon numără după ceasul lui. Ceasurile telefoanelor pot diferi între ele, iar un clip pornit mai devreme sau mai târziu strică montajul cu mai multe unghiuri.

- `GET /api/time` răspunde `{ server_ms }`: ora serverului în milisecunde (epoch, UTC). Răspunsul nu se cache-uiește nicăieri, altfel telefoanele primesc o oră veche.
- Pe `/drop` (pasul 2), telefonul cheamă ruta de 5 ori și păstrează măsurătoarea cu dus-întorsul cel mai scurt: `offset = server_ms + rtt / 2 − t1`, unde `t0` și `t1` sunt ora locală la trimitere și la primire, iar `rtt = t1 − t0`.
- La pasul 4, telefonul numără până la `starts_at` după `ora locală + offset`.
- Dacă ruta nu răspunde, telefonul folosește ceasul lui (`offset = 0`), ca acum. Fluxul de aur nu depinde de ea.

Ruta și calculul sunt gata: `lib/db/server-clock.ts` are `measureServerOffset()`, care face cele 5 măsurători și întoarce `offset` (0 dacă ruta nu răspunde), și `serverNow(offset)`. Pe `/drop`: `const offset = await measureServerOffset()` o dată, înainte de DROP, iar la countdown `Date.parse(starts_at) - serverNow(offset)` dă milisecundele până la start. Testat: un telefon cu ceasul dat înainte cu 5 s ajunge la eroare 0 ms. Frontend decide dacă îl folosește; fără el, totul merge ca până acum.

## Ghid pentru Frontend (de la Backend, 12 dec)
Ce rămâne de legat, în ordine. Rutele, payload-urile și abonările sunt mai sus, la „API”, „Realtime” și „Feed de evenimente”. Clienții sunt în `lib/supabase/client.ts`, ID-urile în `lib/db/demo.ts`, ceasul în `lib/db/server-clock.ts`. Backend-ul e live pe kru-xi.vercel.app.

### Ce e nou pentru Frontend (12 dec, 15:10)
Citește de aici, nu din chat. Fiecare punct trimite la secțiunea cu detaliile.
- **Match și feed-ul, cu mai mulți artiști** („Date demo”, 15:10): în bază sunt acum 8 artiști inventați, iar toate cele 10 evenimente au line-up. Match și EventCard le citesc singure, fără schimbare de cod. Cele 6 evenimente fără afiș au acum line-up pe card, dar tot fără squad-uri.
- **Premiile din Battles** (§7, 14:40): tabelul `rewards` e pe Supabase, cu câte 3 premii pe fiecare eveniment cu design.
- **Creditul și după ce închizi pagina** (§1, 14:35): la testul cu 3 telefoane, fanii au închis `/drop` după „Clip sent” și nu au mai văzut creditul. Arată-l și pe Me, pe fiecare clip, și la redeschiderea `/drop`. *Făcut în `1add5ec`.*
- **Creditul, revizuit** (§1, 14:05): pe lângă UPDATE-ul pe clipul tău, urmărești montajul (`drop_edits` pe `drop_id`, canal separat) și la `ready` îți citești clipul o dată. Așa acoperi și „Montajul e gata” (clip nefolosit), `failed` și telefonul care nu era abonat în momentul update-ului. *Făcut în `ff2600c`.*
- **Dashboard, precizări** (§2, pașii 6 și 8): textul de postat cu hashtag-uri, `cities` doar dacă e > 0, `seconds_to_ready` doar la `ready`.
- **Clip mai mic** (§1): 720p și `videoBitsPerSecond: 2_500_000`. La testul de la 13:38, un clip de 15 s a avut 12 MB și a ajuns în Storage după `/end`. *Făcut în `881346a`.*
- **Creditul fanului** (§1): „+10 pentru squad” după upload și „Clipul tău e în montajul final” din UPDATE pe `drop_clips` (`used_in_edit`). Testat. *Făcut în `881346a`.*
- **Dashboard** (§2, pașii 6 și 8): `hashtags` lângă `caption`, download-ul și rezumatul din `drop_stats`.
- **Preview la squad** (§5): cerut de Andrei. *Făcut în `d3e5b0d` (handle și inițiale, fără sesiune); pozele vin cu §6.*
- **Cont cu poză și vârstă 14+** (§6): în lucru la Backend. Nu lega nimic de cont până nu vine contractul.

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
**Înainte:** dashboard-ul trece de la Design+Pitch la Frontend. Pașii:
- `vault/echipa/ownership.md` se schimbă, cu acordul echipei, plus un rând în `decizii.md`;
- Frontend scoate cu mâna `Edit(/app/(artist)/**)` și `Edit(/components/artist/**)` din `.claude/settings.local.json` și din `setup/frontend.settings.json`. Altfel Claude-ul lui e refuzat.

Componentele KpiCard, DropStage și DropButton sunt descrise în `vault/design/componente.md`.
1. **Header:** artistul cu id-ul `DEMO_ARTIST_ID`, cu `name`, `photo_path` și `photo_credit`. Ultimele două vin după următoarea migrație Backend; fără poză, inițiale pe punk sau ink.
2. **„Fans ready to film”:** numărul de prezențe pe `drop:${DEMO_EVENT_ID}`.
3. **Butonul DROP:** `POST /api/drops` → `201 { drop_id, starts_at }`. `409` înseamnă că rulează deja un drop: starea „running”, cu `drop_id`-ul primit.
4. **DropStage:** countdown-ul din `starts_at` cu `serverNow(offset)`, în aceeași secundă cu telefoanele. Contorul „clips in” = un `select count` inițial pe `drop_clips` + realtime INSERT pe `drop_clips` cu `filter: 'drop_id=eq.' + dropId`.
5. **La `starts_at + 30 s`:** `POST /api/drops/${drop_id}/end` → `{ drop_edit_id }`, apoi `POST /api/ai/drop-edit { drop_id }`, dacă AI nu folosește worker. Dublu-click-ul nu strică nimic (`200`, același id).
6. **„AI edit in progress”:** realtime pe `drop_edits` (filter `drop_id`). `processing`, apoi `ready`, cu `video_path` (URL public: `supabase.storage.from('drop-edits').getPublicUrl(video_path)`; pentru download, `getPublicUrl(video_path, { download: 'kru-drop.mp4' })`), `caption` și `hashtags` (fără „#”). Textul de postat: `[caption, ...hashtags.map((h) => '#' + h)].filter(Boolean).join(' ')`. La `failed`, un mesaj de rezervă.
7. **Leaderboard:** `squad_points` pentru eveniment. Realtime nu merge pe view, deci îl recitești la fiecare INSERT din `drop_clips`.
8. **Rezumatul** (după `ready`): `.from('drop_stats').select('*').eq('drop_id', dropId).single()` dă clipurile, squad-urile, orașele (doar dacă sunt > 0; join-ul nu cere orașul) și `seconds_to_ready` (de la DROP până la „ready”, doar când `edit_status = 'ready'`). Îl recitești la INSERT în `drop_clips` și la UPDATE în `drop_edits`.

### 3. Feed-ul de evenimente, după fluxul de aur
- **Lista:** cele 10 evenimente, featured primele, apoi după dată. Filtrele sunt la „Feed de evenimente”, iar filtrul de tip are trei valori: festival, club și concert. Chips-urile de oraș se scot din date.
- **EventCard:** arată ca o postare cu afișul evenimentului.
  - cu afiș: `cover_path`, imaginea din `public/`;
  - fără afiș: card colorat din tokens (6 din 10 rămân așa);
  - sub imagine, `cover_credit` (ex. „Imagine generată AI”); câmpul vine după migrația Backend;
  - line-up-ul ordonat după `billing`, cu headliner-ul (`billing = 1`) primul și mai mare. Avatarele: `artists.photo_path` sau inițiale;
  - Sticker „FEATURED” pe cele 4.
  - **„Postat de”** apare doar la artiștii inventați (ex. „postat de KAI SOLEN”). La un artist real (INNA) ar fi o acțiune inventată a unei persoane reale, deci cardul scrie doar „Headliner: INNA”.
- **Tap pe eveniment:** Discover cu squad-urile lui (`.eq('event_id', id)`). Doar cele 4 featured au squad-uri; restul primesc ecranul gol „No squads yet”.

### 4. Artistul și imaginile
- **Artistul de pe dashboard va fi INNA (Global Records),** după OK-ul scris al organizatorului. Numele vine **doar din DB**, după `DEMO_ARTIST_ID`; nu se scrie în cod, ca după eveniment să-l scoatem doar din seed.
- **Imaginile le pune Design** în `public/brand/events/` și `public/brand/artists/`. Backend le leagă în DB (`cover_path`, `photo_path`, creditele), iar Frontend afișează mereu creditul lângă imagine.
- **Toate numele sunt provizorii** și se citesc din DB.

### 5. Preview la squad, pe lângă swipe (cerut de Andrei, 13:45)
- Pe cardul din Discover, pe lângă swipe, un „Preview” care arată squad-ul fără să intri în el: numele, evenimentul, câți sunt din `max_members`, `vibe_tags` și membrii.
- Datele există deja și le poate citi oricine, cu sau fără sesiune. E același select ca în `/squads/[id]`: `.from('squads').select('id, name, max_members, vibe_tags, events(name, city), squad_members(joined_at, profiles(id, handle, avatar_color))').eq('id', squadId).maybeSingle()`.
- Membrii se văd acum cu `handle` și inițiale pe `avatar_color`. Pozele vin odată cu conturile (§6); câmpul și cine le poate vedea se stabilesc acolo.

### 6. Contul: poză cu tine și vârsta 14+ (în lucru la Backend)
- Cerut de Andrei: la crearea contului, fanul își pune obligatoriu o poză cu el, iar vârsta de 14+ se verifică.
- Contul vine după DROP, peste sesiunea anonimă, deci `auth.uid()` și `profile_id` rămân aceleași.
- Backend face acum designul: câmpurile, rutele, bucket-ul pentru poze și cine vede pozele. Vin aici, în contract, după OK-ul lui Andrei. Până atunci nu lega nimic de cont.
- Știut deja: vârsta nu se estimează din poză cu un model AI (Art. 9.5: fără date personale reale în tool-uri AI), iar poza se pune doar cu acordul explicit al fanului (Art. 9.1).

### 7. Premiile din Battles (pe Supabase din 12 dec, 14:40)
- `.from('rewards').select('rank, kind, title').eq('event_id', eventId).order('rank')`. Le poate citi oricine, cu sau fără sesiune. Cele 4 evenimente cu design au 3 premii fiecare, celelalte niciunul: atunci nu arăți secțiunea.
- `rank` 1 = premiul squad-ului de pe primul loc în `squad_points` pentru eveniment; la fel 2 și 3. Lângă duel poți scrie ce câștigă squad-ul dacă trece de rival.
- `kind` e pentru iconiță: `meet_greet`, `backstage`, `merch`, `shoutout`. `title` e textul gata de afișat, în engleză, ca restul aplicației.
- Nu pui nume de artist lângă premiu: „Meet & greet with the headliner” rămâne fără nume (Art. 9.1). Meet & greet există doar unde headliner-ul e inventat; la Driftline și Copperline premiul 1 e backstage.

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

**Numele și imaginile sunt provizorii.** Le dau alții, nu Backend, și nu știm când. ID-urile rămân aceleași, deci codul nu scrie niciodată un nume de mână: citește din DB după ID (constantele din `lib/db/demo.ts` sunt doar ID-uri). Când vin numele sau imaginile finale, Backend schimbă doar `supabase/seed.sql` și rulează `supabase db query --remote -f supabase/seed.sql --yes` (seed-ul face upsert pe id). `db push --include-seed` nu ajunge: nu rulează din nou un seed deja aplicat.

| Ce | Nume (provizoriu) | id |
|---|---|---|
| eveniment ★ | Driftline 2027 · Costinești · festival | `00000000-0000-0000-0000-000000000001` |
| eveniment ★ | Copperline Fest 2027 · Cluj-Napoca · festival | `00000000-0000-0000-0000-000000000002` |
| eveniment ★ | Subgrid Night · București · club | `00000000-0000-0000-0000-000000000003` |
| eveniment ★ | KAI SOLEN: Live · Echo Vault, Timișoara · concert | `00000000-0000-0000-0000-000000000004` |
| eveniment | Pixel Bloom Club Night · Cluj-Napoca · club | `00000000-0000-0000-0000-000000000005` |
| eveniment | Greenvale Weekender 2027 · Sibiu · festival | `00000000-0000-0000-0000-000000000006` |
| eveniment | Glowmark District · Iași · club | `00000000-0000-0000-0000-000000000007` |
| eveniment | Neon Criș Fest 2027 · Oradea · festival | `00000000-0000-0000-0000-000000000008` |
| eveniment | Lowlight Sessions · Brașov · club | `00000000-0000-0000-0000-000000000009` |
| eveniment | Driftline Winter Session · București · club | `00000000-0000-0000-0000-000000000010` |
| artist (pe dashboard) | LYSA VORN (pop); devine INNA după OK-ul scris al organizatorului | `00000000-0000-0000-0000-000000000011` |
| artist | Bass Mamas (duo DJ) | `00000000-0000-0000-0000-000000000012` |
| artist | KAI SOLEN (hip-hop) | `00000000-0000-0000-0000-000000000013` |
| artist | Velvet Quarry (duo disco/house) | `00000000-0000-0000-0000-000000000014` |
| artist | Tin Lantern Parade (trupă indie rock) | `00000000-0000-0000-0000-000000000015` |
| artist | Glass Heron Club (duo synth-pop) | `00000000-0000-0000-0000-000000000016` |
| artist | NIGHT LEDGER (DJ techno/house) | `00000000-0000-0000-0000-000000000017` |
| artist | IRON LATTICE (producător techno) | `00000000-0000-0000-0000-000000000018` |
| squad (Driftline) | Neon Wolves · Bass Mamas Crew · Costinești Crew | `…021` · `…022` · `…023` |
| squad (Copperline) | Copper Kids · Indie Owls · Cluj Crew | `…024` · `…025` · `…026` |
| squad (Subgrid) | Strobe Squad · Glitter Unit · București Crew | `…027` · `…028` · `…029` |
| squad (KAI SOLEN: Live) | Trap Pack · Bars & Stars · Timișoara Crew | `…030` · `…031` · `…032` |

★ = `featured`: are afiș, line-up și 3 squad-uri. Line-up-urile, în ordinea de pe afiș (`billing`):
- Driftline: …011 · Bass Mamas · KAI SOLEN
- Copperline: …011 · KAI SOLEN · Bass Mamas
- Subgrid: Bass Mamas · KAI SOLEN
- KAI SOLEN: Live: KAI SOLEN · Bass Mamas

Celelalte 6 evenimente au line-up (pentru Match), dar nu au afiș și nici squad-uri. Line-up-urile lor, după genurile evenimentelor:
- Pixel Bloom Club Night: Glass Heron Club · Tin Lantern Parade · IRON LATTICE
- Greenvale Weekender 2027: Tin Lantern Parade · Glass Heron Club
- Glowmark District: Velvet Quarry · NIGHT LEDGER · Bass Mamas
- Neon Criș Fest 2027: Velvet Quarry · Glass Heron Club · KAI SOLEN
- Lowlight Sessions: IRON LATTICE · NIGHT LEDGER
- Driftline Winter Session: Bass Mamas · Velvet Quarry · NIGHT LEDGER

Artiștii …014–…018 sunt inventați și verificați pe 12 dec cu o căutare web: niciunul nu există și niciunul nu e aproape de un artist real din același gen (Art. 9.1). …011 (va fi INNA) nu apare în line-up-urile celor 6: un artist real nu e pus la evenimente inventate. Toate ID-urile au forma `00000000-0000-0000-0000-0000000000NN`.

Piesa e liberă de drepturi sau generată și o trecem în README. Dacă organizatorii ne dau voie să folosim nume reale, schimbăm doar seed-ul.
