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

## Atenție
- RLS poate fi permisiv pentru demo, dar `SUPABASE_SECRET_KEY` se folosește doar pe server.
- Fanii cu sesiune anonimă au rolul `authenticated`, nu `anon`. Politicile RLS pentru ei se scriu pe `authenticated`.
- Broadcast-ul de pe server îl trimiți cu `channel.httpSend()` (sau REST), fără să te abonezi la canal.
- Nu rulezi `db reset` pe proiectul comun. O migrație nouă = un fișier nou; nu editezi niciodată o migrație care e deja pe `main`.
- Supabase Storage are limită de mărime la upload: clipurile de 15 s se filmează la rezoluție redusă (720p).
- Orice schimbare de contract după 10:30: o faci tu, o anunți cu `[BE] contract: ...`, regenerezi tipurile.

## Status live
Doar Backend editează secțiunea asta. Ceilalți o citesc ca să știe la ce lucrezi.
- **Acum:** schema v0 și feed-ul de evenimente sunt pe Supabase: tabelele, RLS-ul, realtime, cele 3 bucket-uri și datele demo (10 evenimente, 3 artiști, 12 squad-uri). Testate pe roluri și cu advisors. Vezi [[contracte]].
- **Gata de folosit (după push):** `lib/supabase/types.ts` (tipurile DB), `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server, cu sesiunea fanului), `lib/supabase/admin.ts` (cheia secretă, doar în rutele API) și `lib/db/demo.ts` (ID-urile demo).
- **Urmează:** `POST /api/drops`, apoi `/clips` și `/end`.
- **Blocat de:** variabilele Supabase pe Vercel, înainte de push-ul cu clienții.
- **Am nevoie de la:** cine are numele și imaginile finale: să mi le dea; eu actualizez doar seed-ul, ID-urile rămân. Frontend: nume de evenimente sau artiști scrise de mână în cod nu; le citești din DB după ID.
- **Actualizat:** 2026-12-12 10:46
