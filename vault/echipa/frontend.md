---
rol: Frontend
nume: Dan Cristian
tags: [membru]
---
# Frontend: Dan Cristian

Tu (Claude) lucrezi cu Dan Cristian, care are rolul **Frontend** în echipa kru. Construiești **aplicația de fan, pe mobil**.

Ce fișiere sunt ale tale și ce nu atingi: [[ownership]].

## Prima oră (sâmbătă)
1. **10:00 Scaffold.** `create-next-app` refuză un folder care are deja fișiere, așa că îl faci în `/tmp` și îl copiezi peste repo fără `.gitignore` (al nostru are deja liniile de Next) și fără `README.md`:
   - `npx create-next-app@latest /tmp/kru-tmp --ts --tailwind --eslint --app --no-src-dir --use-npm --disable-git`
   - `rsync -a --exclude .git --exclude node_modules --exclude .gitignore --exclude README.md --exclude CLAUDE.md /tmp/kru-tmp/ ./`
   - `npm install && npx shadcn@latest init -d`
   - `npx shadcn@latest add button card badge avatar input progress` (primitivele pe care Design+Pitch le restilizează)
   - `npm install @supabase/supabase-js @supabase/ssr motion qrcode.react`

   Dacă `next.config.ts` are `cacheComponents: true`, îl scoți: cu el, `cookies()` din clienții Supabase cere `Suspense` peste tot. `AGENTS.md`-ul generat îl păstrezi și adaugi `@AGENTS.md` în `CLAUDE.md`, ca toți Claude-ii să citească ghidul pentru versiunea asta de Next. `app/page.tsx` doar trimite la `/discover`.
   Scaffold-ul e singura excepție de la ownership: creezi și fișiere ale altora (`app/globals.css`, `app/layout.tsx`, `components/ui/`). După push, fiecare preia ce e al lui.
2. Push pe `main`, legi repo-ul de un proiect în echipa Vercel (Pro trial) și oprești Vercel Authentication (Settings → Deployment Protection), altfel link-urile de preview cer login și nu se deschid pe telefoane. Anunți `[FE] scaffold pe main`. Abia apoi ceilalți încep să lucreze în cod.
3. Shell-ul aplicației de fan în `app/(fan)/layout.tsx`: coloană de max 560 px, TabBar (mock până îl face Design), rutele goale din [[kru]].

## Backlog, în ordine
Pașii sunt cei din [[contracte]], „Fluxul DROP”.
1. **Join** (pasul 1): `/join/[squadId]`, sign-in anonim, nickname, intrarea în squad. E mic, dar fără el clipul nu are `profile_id`. ← fluxul de aur
2. **Drop Moment** (pașii 2, 4, 5): camera pornită și Presence pe `/drop`, countdown sincronizat după `starts_at`, 15 s cu `MediaRecorder`, upload cu signed URL, „clip trimis”. ← fluxul de aur
3. Leaderboard-ul squad-urilor (07). ← fluxul de aur
4. Discover cu swipe (02)
5. Squad + chat (03)
6. Restul ecranelor, doar dacă fluxul de aur merge

## Atenție
- Pe telefon, camera cere HTTPS. Testezi pe link-ul de preview Vercel (orice branch împins primește unul), nu pe `localhost` deschis de pe telefon. QR-ul pentru juriu duce mereu la domeniul de producție.
- Fanul trebuie să fie pe `/drop`, cu camera deja permisă, **înainte** de DROP. Ține ecranul aprins cu `navigator.wakeLock`: dacă ecranul se stinge sau tab-ul trece în fundal, telefonul pierde camera și canalul realtime.
- `MediaRecorder` scoate `mp4` pe iOS Safari și `webm` pe Chrome. Alegi formatul cu `MediaRecorder.isTypeSupported` și le accepți pe amândouă la upload.
- Până e gata Backend, lucrezi pe ID-urile fixe din [[contracte]] (date demo).
- Folosești doar componentele din `components/ui` și tokens din [[design-system]]. Dacă lipsește ceva, faci un mock local marcat `// mock: înlocuiește cu components/ui/<x>` și îl ceri la Design+Pitch.

## Status live
Doar Frontend editează secțiunea asta. Ceilalți o citesc ca să știe la ce lucrezi.
- **Acum:** Memories pe Me (Ghid §8): lista din `GET /api/me/memories` la deschidere și la revenirea în aplicație, bannerul cu memories încă blocate, „NEW” până la prima redare (`seen_at`), montajul public când clipul n-a ajuns; pe dashboard, sub „Ready to post”, butonul de demo „Jump 21 days” (`POST /api/drops/[id]/memories/unlock`, mesaj la 404). Tot acum: DROP solo (contractul Backend de la ~15:50), pe mock până e migrația: „Film solo” pe pagina evenimentului și `/join/event/[eventId]` (`event_fans`), `/drop` cu `squad_id: null` și „+10 for you”, clasamentul solo pe Battles și pe dashboard (`solo_points`), „Solo” în rezumat (`drop_stats.solo_fans`), Me fără secțiunile de squad și „Leave solo”. Înainte: contul de după DROP pe `/account` (Ghid §6): acord, data nașterii (bifa părintelui la 14–15), poza cu camera frontală, email și parolă, apoi sign-in; „Sign in” pentru alt telefon; pe Me, „Keep your memories” și „Delete my data”. Discover cu bilete: line-up-ul ca pe afiș (mărimea după billing), cotorul cu squad-uri și locuri libere; serile fără squad-uri ca program. Gata pe main: dashboard-ul `/artist`, membrii pe cardul de swipe, Leave squad
- **Urmează:** testul contului când apar rutele `/api/me/photo`, `/api/me/account`, `GET /api/me`, `DELETE /api/me`; pozele membrilor din `GET /api/squads/[id]/members` (§5); testul dashboard-ului cu un DROP real
- **Blocat de:** rutele de cont (Backend, ~21:00): ecranele merg până la primul apel. Solo: `event_fans`, `solo_points` și `drop_stats.solo_fans` pe Supabase și în `lib/supabase/types.ts` (până atunci cast fără tipuri, marcat mock; clasamentul solo nu apare)
- **Am nevoie de la:** Backend: rutele de cont și curățarea datelor de test înainte de demo. Design+Pitch: textele de acord (acum provizorii, în engleză) și o pagină de termeni, pe care nu o avem. Design+Pitch: confirmarea paletei N3a și tokens în `globals.css` (până atunci `app/(fan)/kru-mock.css`), Button `lg` de 56 px (acum mock în `components/fan/fan-button.ts`), TabBar, decizia pe cuvântul lime pe cardurile pink (2,9:1, sub 3:1 chiar și la 64 px)
- **Actualizat:** 16:24
