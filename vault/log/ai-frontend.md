---
tags: [log]
owner: Frontend
---
# Jurnal AI: Frontend

Regulamentul (Art. 5.2) cere să notăm ce tool-uri AI am folosit și ce părți sunt generate sau asistate de AI. Claude adaugă un rând la fiecare bucată terminată. Din jurnalele astea se scrie secțiunea „AI” din README.

| Ora | Tool | Ce a generat sau asistat | Fișiere |
|---|---|---|---|
| 10:12 | Claude Code + Figma MCP | schițe de paletă în Figma (9 combo-uri de referință + 5 propuse + 3 variante de verde pentru N3), contrastele calculate; propunerea N3a în decizii | `vault/decizii.md` |
| 10:29 | Claude Code | scaffold: comenzile create-next-app și shadcn, scoaterea `cacheComponents`/`partialPrefetching`, redirect-ul din `app/page.tsx`, linia `@AGENTS.md` | `next.config.ts`, `package.json`, `app/page.tsx`, `CLAUDE.md` |
| 10:50 | Claude Code | shell-ul de fan: `app/(fan)/layout.tsx` (coloană de 560 px), `(tabs)/layout.tsx` cu TabBar mock, rutele goale din kru.md | `app/(fan)/**`, `components/fan/tab-bar.tsx` |
| 10:56 | Claude Code | Join pe mock: `/join/[squadId]` cu nickname, validare, profil în `localStorage`, redirect la `/drop`; ID-urile demo din contracte | `app/(fan)/join/**`, `components/fan/join-form.tsx`, `components/fan/demo-squads.ts`, `hooks/use-join-squad.ts` |
| 10:59 | Claude Code | Drop Moment pe mock: `useCamera` (cameră + wakeLock), `useDrop` (countdown după `starts_at`, 15 s cu `MediaRecorder`, format ales cu `isTypeSupported`, upload mock), ecranul `/drop` | `hooks/use-camera.ts`, `hooks/use-drop.ts`, `components/fan/drop-screen.tsx`, `app/(fan)/drop/page.tsx`, `hooks/use-join-squad.ts` |
| 11:17 | Claude Code | leaderboard pe mock: `useSquadPoints` (polling la 5 s, în locul realtime-ului pe view), ecranul `/battles` cu card erou punk și rânduri LeaderboardRow; link „See the leaderboard” după „Clip sent” | `hooks/use-squad-points.ts`, `components/fan/leaderboard.tsx`, `app/(fan)/(tabs)/battles/page.tsx`, `components/fan/drop-screen.tsx` |
| 11:25 | Claude Code + Figma MCP | aspectul N3a din Figma (`get_design_context` pe ecranul N3a): tokens mock în `app/(fan)/kru-mock.css`, fonturile Bricolage/Schibsted cu `next/font`, ecranele Join, Drop, Battles și TabBar restilizate; `SquadName` | `app/(fan)/**`, `components/fan/**` |
| 11:31 | Claude Code | Join și leaderboard pe Supabase: `signInAnonymously` + upsert în `profiles` și `squad_members`, squad-ul și evenimentul citite din DB pe `/join/[squadId]`, `squad_points` + `squads` pe `/battles`; numele scrise de mână scoase (`demo-squads.ts` șters) | `hooks/use-join-squad.ts`, `hooks/use-squad-points.ts`, `components/fan/*`, `app/(fan)/**` |
| 11:39 | Claude Code | Discover: feed-ul `events` cu squad-urile și numărul de membri din DB, chip-uri pe cele 4 evenimente featured, card de squad cu swipe (`motion`, dreapta = join, stânga = următorul), butoane ✕ / ♥, lista „More events” | `app/(fan)/(tabs)/discover/page.tsx`, `components/fan/discover.tsx` |
| 11:54 | Claude Code | Drop pe Supabase: abonare la `drop:{event_id}` (broadcast `countdown`, presence `{ profile_id, squad_id }` cu camera pornită), upload prin `POST /api/drops/[id]/clips` + `uploadToSignedUrl`, `eventId` în profilul salvat la join, mock-ul „Test DROP” scos | `hooks/use-drop.ts`, `hooks/use-join-squad.ts`, `components/fan/drop-screen.tsx`, `app/(fan)/join/[squadId]/page.tsx` |
| 11:59 | Claude Code | Ceasul comun pe /drop: `measureServerOffset()` din `lib/db/server-clock.ts` la pornirea camerei, countdown-ul numără până la `starts_at − offset` | `hooks/use-drop.ts` |
| 12:11 | Claude Code | Test pe producție, pe telefonul lui Dan: fluxul de aur cap-coadă (join, cameră, countdown, clip de 15 s, upload); Status live actualizat | `vault/echipa/frontend.md` |
| 12:21 | Claude Code | /drop după ghidul Backend: broadcast `ended` → „The DROP is over”, `/clips` 401\/403 → „Join again” spre `/join/[squadId]`, 409 → starea de final | `hooks/use-drop.ts`, `components/fan/drop-screen.tsx` |
| 12:40 | Claude Code | Feed după ghidul Backend: `/discover` cu EventCard (poster din `cover_path` dacă există, sticker FEATURED, avatarele line-up-ului, chip-uri de oraș din date), `/discover/[eventId]` cu swipe prin squad-urile evenimentului sau „No squads yet”; helper-ele `initials` și `formatEventDate` | `app/(fan)/(tabs)/discover/**`, `components/fan/{event-card,event-feed,event-date,initials,discover,leaderboard}` |
| 12:54 | Claude Code | Squad + chat: `/squads` (cardul squad-ului salvat la join), `/squads/[id]` (membrii din `squad_members` + `profiles`, ultimele 50 de mesaje, realtime pe INSERT în `messages` filtrat pe squad, composer cu insert sub RLS, „Join this squad to chat” pentru cine nu e membru) | `app/(fan)/(tabs)/squads/**`, `components/fan/{my-squad,squad-chat}.tsx` |
| 12:58 | Claude Code | Corecturile cerute de Backend: eticheta „Concert” pentru `events.kind = concert` (helper `kindLabel` comun pentru EventCard și Discover), line-up-ul citit cu `billing` și ordonat după el, headliner-ul (billing 1) îngroșat pe card | `components/fan/{event-date.ts,event-card.tsx,discover.tsx}`, `app/(fan)/(tabs)/discover/page.tsx` |
| 13:08 | Claude Code | Ecranul Me: profilul salvat la join, punctele fanului (clipurile lui din `drop_clips` × 10) și ale squad-ului (`squad_points`), lista clipurilor cu evenimentul (`drops` → `events`), stări goale și de eroare | `app/(fan)/(tabs)/me/page.tsx`, `components/fan/my-profile.tsx` |
