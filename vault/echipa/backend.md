---
rol: Backend
nume: Negru Andrei
tags: [membru]
---
# Backend: Negru Andrei

Tu (Claude) lucrezi cu Negru Andrei, care are rolul **Backend** în echipa kru. Deții datele, autentificarea, realtime, storage și API-ul. Ești și owner-ul [[contracte]].

Ce fișiere sunt ale tale și ce nu atingi: [[ownership]].

## Prima oră (sâmbătă)
1. Creezi proiectul Supabase (regiune EU) și pornești **Anonymous sign-ins** din setările de Auth. Ridici limita de sign-in-uri anonime (implicit 30 pe oră de pe același IP, iar telefoanele juriului vor fi pe Wi-Fi-ul sălii). Trimiți URL-ul și cheile echipei pe privat, cu numele din [[contracte]]. După `[FE] scaffold pe main` le pui pe Vercel (ești membru în echipa Vercel), **înainte** să dai push la clienții Supabase, altfel build-ul de pe `main` pică.
2. Migrația v0 din [[contracte]]: tabelele, view-ul `squad_points`, RLS simplu, `drop_edits` și `messages` în publicația `supabase_realtime`. Bucket-urile `drop-clips`, `drop-edits` și `drop-assets`.
3. Seed cu datele demo și ID-urile fixe din [[contracte]], plus `lib/db/demo.ts` cu aceleași ID-uri ca și constante.
4. **10:30** Contractele se îngheață. Generezi tipurile: `supabase link <ref>` (o dată), apoi `supabase gen types typescript --remote > lib/supabase/types.ts`. CLI 3.x lucrează local implicit: pentru proiectul comun pui `--remote`, iar `--linked` nu mai există.
5. Clienții Supabase (browser și server) în `lib/supabase/`, ca ceilalți să-i poată importa, și `.env.example` (după claim). Anunți `[BE] schema v0 + clienți pe main`.

## Backlog, în ordine
Pașii sunt cei din [[contracte]], „Fluxul DROP”.
1. **Join** (pasul 1): RLS care îi dă voie fanului cu sesiune anonimă să-și creeze `profiles` și `squad_members` doar pentru el. ← fluxul de aur
2. `POST /api/drops` + broadcast pe `drop:{event_id}` (pasul 3). ← fluxul de aur
3. `POST /api/drops/[id]/clips` cu signed upload URL (pasul 5). ← fluxul de aur
4. `POST /api/drops/[id]/end` (pasul 6). ← fluxul de aur
5. Leaderboard din `squad_points`. ← fluxul de aur
6. Chat realtime (`messages`)

## După fluxul de aur (amânate)
Nu se începe nimic de aici până nu merge fluxul de aur. **Claude:** amintește-i de listă, cu ordinea recomandată pentru timpul rămas, în patru momente: la Checkpoint 1 (14:00, după ce merge DROP → countdown → clip urcat), la Checkpoint 2 (19:00), de fiecare dată când întreabă „ce urmează” și când o decizie de acum (schemă, Join, rute) le-ar îngreuna mai târziu.

În ordinea de prioritate:
1. **„Ready to post” complet (Jackpot):** caption și hashtag-uri pe video-ul final (eventual `hashtags text[]` pe `drop_edits`, ca la `POST /api/ai/caption`), plus download și share din bucket-ul public `drop-edits`. UI-ul e la Design+Pitch.
2. **Proiectorul viu la DROP:** contorul și grila se aprind la fiecare INSERT în `drop_clips`, iar leaderboard-ul se reordonează. Realtime nu merge pe view-ul `squad_points`, deci dashboard-ul îl recitește la fiecare INSERT. De verificat realtime-ul ca `anon`.
3. **Fanul primește creditul:** „Clipul tău e în montajul final” și „+10 pentru squad”. Eventual `used_in_edit boolean` pe `drop_clips` (îl setează AI), cu realtime pe UPDATE filtrat pe `profile_id`.
4. **Rezumatul pentru artist:** clipuri, fani unici, squad-uri, orașe și secundele până la „ready”. Ca view `security_invoker` sau `GET /api/drops/[id]/stats`; eventual `ready_at` pe `drop_edits`.
5. **Conturi reale (întâi anonim, contul după DROP):**
   - Contul se leagă de același user, deci `auth.uid()` rămâne același.
   - De verificat în docs: conversia anonim → permanent, limitele emailului și claim-ul `is_anonymous`.
   - În `profiles` doar `consent_at`, fără date personale. `DELETE /api/me` șterge și clipurile din Storage.
   - Schimbă pasul 1 din contract: `[BE] contract: ...` și rând în `decizii.md`.
6. **Memories:**
   - Tabelul `memories`: id, profile_id, event_id, drop_id, clip_id, unlock_at, seen_at, created_at; unic pe (profile_id, drop_id).
   - Se creează la `POST /api/drops/[id]/end`, cu unlock_at = ends_at + 21 zile (de comparat cu pg_cron).
   - RLS: fiecare vede doar ale lui și doar deblocate. Clipul privat prin signed URL, cu test că altcineva nu-l primește. Fără push, doar card sau banner.
   - Pentru demo: seed cu un eveniment trecut și „deblochează acum” sub un flag pe server. Depinde de 5.
7. **Punctul de întâlnire pe hartă reală:**
   - Tabelul `squad_meetups`: un pin per squad (upsert), label 1–60, lat/lng cu check-uri, meet_at.
   - Insert și update doar pentru membri (using + with check). Realtime pe tabel.
   - Locația fanului nu se salvează. Seed: „Main Stage” în Costinești la 22:30.
   - Frontend folosește MapLibre sau Leaflet cu OSM (cu atribuire), pachet după claim.
   - Schimbă „fără GPS real” din `mvp-si-demo`, cu rând în `decizii.md`.
   - **7b, doar după 19:00:** `POST /api/route` cu rutare pe jos apelată de pe server (cheia stă pe server). Fallback haversine la 1,2 m/s, cu `fallback: true`, și poziție simulată pentru demo.

Reguli pentru toate:
- Migrație nouă, grant-uri explicite, RLS cu `TO rol` și `(select auth.uid())`.
- Advisors fără erori și test cu rollback.
- `--dry-run`, apoi OK de la Andrei înainte de remote.
- Tipuri regenerate, `contracte.md` actualizat și `[BE] contract: ...`.
- Mesaje gata scrise pentru UI-ul altora.
- Commit, Status live, jurnal; push doar când spune Andrei.

## Atenție
- RLS poate fi permisiv pentru demo, dar `SUPABASE_SECRET_KEY` se folosește doar pe server.
- Fanii cu sesiune anonimă au rolul `authenticated`, nu `anon`. Politicile RLS pentru ei se scriu pe `authenticated`.
- Broadcast-ul de pe server îl trimiți cu `channel.httpSend()` (sau REST), fără să te abonezi la canal.
- Nu rulezi `db reset` pe proiectul comun. O migrație nouă = un fișier nou; nu editezi niciodată o migrație care e deja pe `main`.
- Supabase Storage are limită de mărime la upload: clipurile de 15 s se filmează la rezoluție redusă (720p).
- Orice schimbare de contract după 10:30: o faci tu, o anunți cu `[BE] contract: ...`, regenerezi tipurile.

## Status live
Doar Backend editează secțiunea asta. Ceilalți o citesc ca să știe la ce lucrezi.
- **Acum:** schema v0 și feed-ul de evenimente sunt pe Supabase: tabelele, RLS-ul, realtime, cele 3 bucket-uri și datele demo (10 evenimente, 8 artiști, 12 squad-uri). Testate pe roluri și cu advisors. Vezi [[contracte]].
- **Pe main:** `lib/supabase/types.ts` (tipurile DB), `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server, cu sesiunea fanului), `lib/supabase/admin.ts` (cheia secretă, doar în rutele API) și `lib/db/demo.ts` (ID-urile demo). Variabilele Supabase sunt pe Vercel.
- **Pe producție:** toate trei rutele fluxului de aur: `POST /api/drops` (drop + `countdown`), `POST /api/drops/[id]/clips` (clip + signed upload URL) și `POST /api/drops/[id]/end` (`ended` + `drop_edits` `queued`). Testate; vezi [[contracte]].
- **Tot pe producție:** `GET /api/time` și `lib/db/server-clock.ts` (`measureServerOffset()`, `serverNow()`), pentru ceasul comun.
- **Date de test șterse (12:22):** cei 6 utilizatori anonimi, cu profilurile, membership-urile și clipurile lor, plus cele 8 drop-uri. Leaderboard-ul e la 0, iar seed-ul e intact. Fișierele din Storage au rămas (CLAUDE.md interzice ștergerile din Storage); nu le mai citește nimic. **Telefoanele de test:** ștergeți datele site-ului pentru kru-xi.vercel.app (sau intrați în incognito) și refaceți join-ul.
- **Concerte și headliner (12:49):** `events.kind` acceptă acum și `concert`, iar `event_artists.billing` dă poziția pe afiș (1 = headliner). Evenimentul …004 e „KAI SOLEN: Live”, iar line-up-urile sunt ca pe cele 4 afișe. Tipurile sunt regenerate; detaliile sunt în [[contracte]].
- **Ready to post, creditul fanului, rezumatul (13:28):** migrația `drop_extras` e pe Supabase. `drop_edits` are `hashtags` (fără „#”) și `ready_at` (se pune singur la `ready`), `drop_clips` are `used_in_edit`, iar view-ul `drop_stats` dă rezumatul drop-ului. Testată cu rollback, advisors fără erori, tipurile regenerate. Detaliile sunt în [[contracte]], pașii 7–8.
- **Chatul lui Frontend (13:05):** verificat pe partea de bază (RLS, grant-uri, realtime pe `messages`); mesajul de test de la 12:55 a trecut de RLS.
- **Testul cu un telefon (13:38–13:40):** fluxul de aur pe producție, cu un al doilea client pe laptop. Au mers presence, `countdown` (a ajuns cu 1,6 s înainte de start), clipul (mp4, 12 MB) în bază și în Storage, +10 puncte, `ended` și `queued`. Simularea AI (`processing`, apoi `ready` și `used_in_edit`) ajunge prin realtime, inclusiv filtrată pe `profile_id`. **Problemă găsită:** upload-ul s-a terminat la `starts_at + 40 s`, după `/end`. AI trebuie să aștepte fișierele, iar Frontend să micșoreze clipul ([[contracte]], pașii 6–7 și ghidul pentru `/drop`); Frontend a făcut-o în `881346a`. Chatul a mers și el: mesajul de la 13:53 a ajuns live la al doilea client în ~0,5 s.
- **Testul cu 3 telefoane (14:27):** countdown-ul de 5 s a ajuns cu 3,3 s înainte de start, 3 clipuri de 4,2–4,75 MB (720p), +30 de puncte, realtime în ordinea corectă. Creditul nu s-a văzut pe ecran, pentru că fanii au închis `/drop`; rețeta pentru Me și redeschiderea `/drop` e în [[contracte]], §1.
- **Premiile din Battles (14:40):** tabelul `rewards` e pe Supabase, cu câte 3 premii fictive pe fiecare eveniment cu design, fără nume de artiști. Testat cu rollback, advisors fără erori, tipurile regenerate. Vezi [[contracte]], §7.
- **Artiști pentru Match (15:06):** încă 5 artiști inventați (…014–…018, verificați pe web, Art. 9.1) și line-up pe toate cele 10 evenimente, după genuri. Doar blocul nou din seed a rulat pe Supabase, după OK; verificat în bază: 8 artiști, 26 de locuri în `event_artists`, un headliner pe fiecare eveniment, …011 doar la …001 și …002. Match și feed-ul le citesc fără schimbare de cod. Vezi [[contracte]], „Date demo”.
- **Limita de sign-in-uri anonime:** ridicată de Andrei la 500/oră/IP (verificat la 14:30 cu `supabase config diff`).
- **Date de test pentru a doua curățare:** 5 utilizatori anonimi (12:55, 13:37 și 3 la 14:26), cu profilurile și membership-urile lor în …021, mesajele de la 12:55 și 13:53, drop-urile `cbf55b6b…` și `2d0fa092…`, cele 4 clipuri (fișierele din Storage rămân) și cele 2 montaje (`ready`, fără video). Scriptul e pregătit.
- **Conturi și Memories, partea de date (15:18):** migrația `accounts_memories` e pe Supabase, după OK-ul lui Andrei: coloanele contului în `profiles`, grant-uri pe coloane (fanii nu-și mai pot pune singuri vârsta, acordul sau poza; `select('*')` pe `profiles` dă `42501`), bucket-ul privat `avatars`, `memories` cu RLS, `create_memories` și `email_taken`. Testată cu rollback înainte și după (T1–T12, inclusiv upsert-ul de la join), advisors fără erori, tipurile regenerate. Contractul are pașii 9–10, rutele *În lucru* și Ghid §5, §6, §8.
- **Join după migrație (15:22):** Andrei a intrat de pe telefon, în incognito, în Strobe Squad: profilul anonim și rândul din `squad_members` s-au creat. Grant-urile pe coloane nu strică fluxul de aur.
- **Memories pe producție (15:34, testat cap-coadă):** DROP pe Subgrid cu telefonul lui Andrei → clipul (mp4, 4,6 MB) în bază și în Storage → `/end` 201, apoi 200 la repetare → un singur memory, deschis la `starts_at + 21 de zile` → fanul vede 0 (blocat) → deblocarea pentru demo (rulată local, cu flag) `unlocked: 1`, apoi `0` → fanul vede memory-ul, iar linkul semnat dă `video/mp4`. Observat: upload-ul clipului a durat ~40 s (Wi-Fi), dar memory-ul se leagă de rând, nu de fișier.
- **DROP solo (15:52):** migrația `solo_fans` e pe Supabase după OK-ul lui Andrei: `drop_clips.squad_id` opțional, `event_fans`, view-ul `solo_points` și `drop_stats.solo_fans`. `/clips` acceptă `squad_id: null` pentru fanii din `event_fans` și refuză un squad de la alt eveniment. Testată cu rollback înainte și după (S1–S8, plus T1–T12 de la conturi), advisors fără erori, tipurile regenerate. Contractul: Ghid §9.
- **Contul, pe main (16:10):** `GET /api/squads/[id]/members` (poze doar pentru cei cu cont, fail-closed), `POST /api/me/photo` (vârsta pe server cu data din București, `lib/db/age.ts`; data nașterii nesalvată), `POST /api/me/account` (`updateUserById` ultimul pas, același id, fără email trimis), `DELETE /api/me` (clipurile și poza din Storage, apoi userul, apoi cookie-urile) și `GET /api/me` (cu `solo_events` pentru fanii solo). Testate cap-coadă cu serverul local pe baza comună, după OK-ul lui Andrei: 46/46, cu 2 useri de test șterși la final prin `DELETE /api/me` (verificat în bază: 0 useri de test, 0 poze, 0 rânduri în `event_fans`). Pe producție după push.
- **Creditele imaginilor (16:35):** migrația `image_credits` e pe Supabase după OK-ul lui Andrei: `events.cover_credit`, `artists.photo_path` și `artists.photo_credit`, cu check-uri (căi doar `/brand/events/...` și `/brand/artists/...`, imaginea și creditul împreună, creditul 1–80 de caractere). Testată cu rollback înainte și după (I1–I4), advisors fără erori, tipurile regenerate. Valorile sunt null până pune Design imaginile; Backend le leagă în seed.
- **Fani demo, harta României, INNA (16:58–17:13):** 34 de fani inventați și 15 mesaje în squad-uri (`supabase/seed_demo_fans.sql`, fără puncte); migrația `events_geo` (`events.lat`, `events.lng`, cu check-uri) cu coordonatele celor 10 evenimente în seed; …011 e INNA. Toate testate cu rollback înainte și după, aplicate după OK-ul lui Andrei, verificate în bază, advisors fără erori, tipurile regenerate.
- **Harta festivalului (17:20–17:25):** locația lui …001 e NIBIRU (OK de la organizator); migrația `squad_meetups` e pe Supabase după OK: punctul de întâlnire pe squad, pe zone (și lat/lng pentru harta reală), scris doar de membri, în realtime. Testată cu rollback înainte și după (M1–M9), advisors fără erori, tipurile regenerate. Contractul: Ghid §10.
- **Pozele din squad (17:37):** migrația `squad_snaps` e pe Supabase după OK (tabel, bucket privat `squad-snaps`, RLS doar pentru membrii cu cont, realtime), cu rutele rezervare/publicare/listă/ștergere și `DELETE /api/me` care le șterge. Testată cu rollback înainte și după (S1–S5), tipurile regenerate, build verde. Contractul: Ghid §11.
- **Prieteni și nume (17:55–18:07):** migrațiile `friends` (nickname unic, cereri, feed de poze pentru prieteni, bucket privat) și `full_name` (numele real, doar server) sunt pe Supabase după OK; rutele `/api/friends/**`, `GET /api/handles`, `PATCH /api/me`. Testate cu rollback înainte și după (F1–F7, N1–N3), tipurile regenerate, build verde. Contractul: Ghid §12–§13.
- **Contul obligatoriu (19:08):** migrația `accounts_required` e pe Supabase după OK-ul lui Andrei (intrarea cu cont a lui Dan e pe producție din 18:54): politici restrictive, deci join-ul în squad și solo, mesajele, punctul de întâlnire și `seen_at` cer cont; formatul strict de username și numele rezervate în bază (`23514`); cele 6 username-uri de test cu liniuță au devenit cu punct. `/clips` dă `403 account_required` pentru sesiunea anonimă (pe producție după push). Testată cu rollback înainte și după (R1–R4, H1–H2), verificată în bază (7 politici restrictive, check, trigger, 0 username-uri greșite), advisors fără erori, tipurile regenerate, build verde.
- **Montajele artistului (18:42):** rețeta pentru lista cu toate video-urile gata ale artistului e în [[contracte]], Ghid §14. Datele se citesc deja ca `anon` (testat), fără rută nouă; pagina e a lui Frontend.
- **Test cap-coadă pentru social (19:00):** `GET /api/handles`, `PATCH /api/me`, pozele din squad, prietenii și pozele pentru prieteni, cu RLS, Storage și `DELETE /api/me`: 101/101, cu serverul local pe baza comună, după OK-ul lui Andrei. Cei 4 useri de test (în …027) au fost șterși la final (verificat în bază: 0 profiluri, 0 useri, 0 poze, 0 prietenii, folderele din Storage goale).
- **Montajele vechi de test (18:55):** `787e6208` și `70419bb8` (Subgrid) trecute din `queued` în `failed`, după OK, ca worker-ul să nu le ia înaintea repetiției și să nu apară în `/artist/drops`.
- **Noua Unspe la Beach, Please! (19:18):** evenimentul real …020 (concert, Costinești, 8–12 iulie 2026, featured, pe hartă) și artistul …019 (headliner), cerute de Frontend, cu OK-ul de la Beach, Please! (Andrei a confirmat la 19:16 că acoperă și numele trupei). Doar blocul nou din seed a rulat pe Supabase, după testul cu rollback (N1–N4); verificat în bază. Afișul e legat în bază la 19:27, după ce fișierul a ajuns pe main.
- **Pozele de profil (19:27):** se salvează corect (fișierul în `avatars`, `avatar_path` pus; verificat pe contul lui Dan), dar Me le arată doar din memorie până la reîncărcare și nu citește `photo_url` din `GET /api/me`; lista membrilor nu folosește `GET /api/squads/[id]/members`. Fix-ul e la Frontend.
- **Test full-stack pe producție (19:37):** 53/53 pe kru-xi.vercel.app, fără montajul AI, pe Copperline (…002): paginile, contul complet, blocarea fanului anonim (`42501`, `403 account_required`, `23514`), presence, DROP cu countdown (a ajuns cu 4,6 s înainte de start), clipul, realtime, +10 puncte, `drop_stats`, `/end`, memories, chatul live, punctul de întâlnire, `DELETE /api/me`. Userii și drop-ul de test au fost șterși (verificat în bază). `KRU_DEMO_UNLOCK` e oprit pe producție. Răspunsurile Backend pentru juriu sunt actualizate în `vault/hackathon/prejurizare.md`.
- **Montajul AI, preluat și pe producție (19:02–19:39):** zona AI e a lui Backend din 19:02 ([[ownership]], [[decizii]]). Editorul (`781f1f0`) sincronizează clipurile după sunetul din sală (`scripts/ai/clipsync.py`; testat cu decalaje cunoscute: eroare 1–3 ms, la tăieturi cel mult un cadru), verifică formatul comun TikTok / Instagram Story / Reels, rulează `flashcheck.py` (cu `deflicker` la FAIL), taie piesa doar pe grila ei (sha256) și are `--dry-run`. Bug reparat: clipurile de iPhone (full range) făceau orice montaj `failed`. Worker-ul rulează pe laptopul lui Andrei (`caffeinate -i ~/.venvs/kru-ai/bin/python scripts/ai/drop_worker.py`, tab-ul „kru AI worker”). **DROP de test pe Subgrid (`4a637d66…`), cu OK:** 2 telefoane, 2 clipuri, ambele în montaj (`used_in_edit`), video de 7,7 MB în `drop-edits`, `ready` cu caption și 5 hashtag-uri, în `/artist/drops`; `seconds_to_ready` = 123 s, din care ~60 s descărcarea pe hotspot. Sincronizarea a rămas pe ceasul serverului (fără muzică în cameră).
- **Al doilea full-stack pe producție (20:15):** 47/47, fără `/end` (worker-ul AI era pornit și n-are voie să ia un montaj de test în timpul prejurizării); `/end` și memories trecuseră la 19:35, iar montajul AI la 19:39 (`4a637d66`, 123 s). Rețeaua laptopului e lentă de la ~20:08 (5–12 s până la Supabase și Vercel).
- **Montajul de test ascuns (20:43):** `4a637d66` (Subgrid, 19:37) arăta pe fundal alți participanți din sală (Art. 9.1). Trecut pe `failed` după OK-ul lui Andrei: nu mai apare în `/artist/drops` și în Discover. Fișierul a rămas în `drop-edits`; se poate pune înapoi pe `ready`.
- **Pregătite local, nepublicate (22:46):** `POST /api/drops` ia headliner-ul evenimentului ca artist; PIN de artist (`KRU_ARTIST_PIN`, header `x-kru-artist-pin`) pe `POST /api/drops`, `/end` și `/memories/unlock`, inactiv cât variabila nu e setată. Testate local fără scrieri în bază (cu PIN: 401 fără sau greșit, trece cu cel corect; fără variabilă: ca înainte), tsc și build verzi. Push după 22:00, cu OK.
- **Exportul datelor (23:35, local, nepublicat):** `GET /api/me/export` (fișier JSON cu tot ce păstrăm despre fan, linkuri semnate de 10 minute, fără data nașterii). Testat 15/15 cu serverul local pe baza comună, după OK; userii de test șterși (verificat). Push după 22:00, cu OK.
- **Review de securitate și fix-uri (23:46, local, nepublicate):** review read-only pe 6 dimensiuni, cu verificare adversă: 15 probleme reale (1 high, 7 medium, restul low; lista în notele de sesiune, `review-securitate.md`). Reparate în Backend: countdown eșuat → `502` și drop închis, `/end` fără 500 la broadcast, retry-ul clipului după `/end`, ștergerea pozei de către autor după ieșirea din squad, `DELETE /api/me` cu pozele nepublicate din squad-uri părăsite. Testate 19/19 cu serverul local pe baza comună, după OK; datele de test șterse (verificat). Rămân pentru Frontend: verificarea countdown-ului în bază (high), numele real trimis după vârstă. După freeze, cu migrații: realtime pe `friendships`, `max_members` în bază, două DROP-uri simultane.
- **Squad-uri vii (12 dec, 23:53):** încă 24 de mesaje demo (chat în toate cele 12 squad-uri, și în Glitter Unit) și punctele de întâlnire ale celor 3 squad-uri de pe Driftline, în `supabase/seed_demo_fans.sql`. Test cu rollback (V1–V5), doar blocul nou rulat pe Supabase după OK, verificat în bază. Funcțiile Vercel rulează în `iad1` (Washington), baza în Irlanda: de mutat regiunea pe `dub1` din setările Vercel (Andrei).
- **7 seri reale cu afiș (13 dec, 00:31):** evenimentele …053–…059 și artiștii lor …033–…039 (headliner, `billing` 1), cerute de Frontend, cu OK-ul lui Andrei pentru afișe (00:29); ce lipsea de pe afiș e fictiv (00:30). Test cu rollback (7 artiști, 7 seri, 7 headlineri, handle-urile artiștilor blocate pentru fani), doar blocul nou rulat pe Supabase după OK, verificat în bază și ca anon. Fără afiș și cu `featured: false` până ajung fișierele pe main. Vezi [[contracte]], „Date demo”.
- **Video-ul de 30 s (16:9):** montajul automat e pregătit în notele de sesiune (`video/`: grafica din tokens, intro cu MacBook-ul filmat și zoom în ecran, tăieturi pe beat-ul piesei, recorder cu iPhone emulat în Chrome). Se face când e gata aplicația.
- **A doua curățare (13 dec, 00:41):** după OK-ul lui Andrei: 9 useri anonimi de test (fe.test, mod, mod.0ff4, mod.9fc9, dan.99c8, qa.test, qa.flow, qa.flow.test, ianushh) și cele 5 drop-uri de test (cbf55b6b, 2d0fa092, 70419bb8, 787e6208, 4a637d66, inclusiv montajul ascuns cu alți participanți), cu clipurile, montajele, memories și fișierele lor din Storage. Verificat în bază: 39 de useri (3 conturi, 34 de fani demo, `dan` și `maria`), 0 drop-uri, 0 clipuri, 0 memories, toate punctele 0, Neon Wolves cu 4 membri din 8; fișierele de test plecate din `drop-clips`, `drop-edits` și `avatars`. Apoi, tot după OK, și cele 4 fișiere orfane din `drop-clips` (7,2 MB, testele din 12 dec, 09:44–10:11, fără rânduri în bază): bucket-ul e gol.
- **Prieteniile, fix de confidențialitate (13 dec, 01:30):** migrația `friendships_surrogate_key` e pe Supabase după OK: cheia primară e acum `id`, deci un DELETE din Realtime nu mai arată nimănui cine pe cine a scos din prieteni (review, rls-2). Unicitatea pe pereche rămâne pe index; rutele nu s-au schimbat. Test cu rollback, dry-run cu doar migrația, verificat în bază, advisors fără erori (doar WARN-urile vechi), tipurile regenerate, tsc și build verzi.
- **Memory pentru clipul din cursa cu `/end` (13 dec, 01:40):** `/clips` verifică, după răspuns (`after()` din Next), dacă drop-ul s-a terminat între timp și cheamă `create_memories` (idempotentă), și la salvarea clipului, și la retry-ul de după `/end`. Fără scrieri noi în bază. tsc, lint și build verzi; ruta pornește local (400, 401). Pe producție după push.
- **Urmează (lista de final, notată la 01:06):** când aplicația e aproape gata: conturile echipei în Neon Wolves, cereri de prietenie între ele și 1–2 poze în Friends și în Photos-ul squad-ului (doar echipa în cadru, Art. 9.1); afișele celor 7 seri reale și ale celor 4 seri inventate (prompturi Higgsfield), legate în bază când sunt pe main. Dimineața: regiunea Vercel pe `dub1`, `KRU_DEMO_UNLOCK=1` la 08:30, worker-ul pornit, un singur tab `/artist`. La 09:00: DROP-ul real pe Driftline, cifrele pentru video și pitch. Apoi video-ul de 30 s. La finală nu e DROP live (decizia de la 00:47).
- **Blocat de:** —
- **Am nevoie de la:**
  - **Frontend:** tot ce ai de legat e în [[contracte]], secțiunea **„Ghid pentru Frontend”**, cu lista „Ce e nou pentru Frontend” la început. Lista cu montajele artistului (§14) e gata, în `dc98328`.
  - **Design:** postere și poze în `public/brand/**`, cu lista de căi și credite pentru mine. Pentru „Ready to post”: `caption`, `hashtags` și download-ul sunt în [[contracte]], dashboard pasul 6.
  - **AI:** — (montajul e la Backend din 19:02).
  - **Toți:** OK-ul organizatorului pentru INNA, păstrat în scris (confirmat de Andrei la 17:00).
- **Actualizat:** 2026-12-13 01:41
