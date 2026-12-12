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
- **Acum:** Discover cu swipe (02)
- **Urmează:** legarea la Supabase când apare `lib/supabase`. Gata pe mock, testat pe telefon: Join (`/join/[squadId]`), Drop (`/drop`: cameră + wakeLock, countdown 3 s, 15 s cu `MediaRecorder`, „Clip sent”, buton „Test DROP” în loc de canal), leaderboard pe `/battles` (polling la 5 s). Mock-uri de înlocuit: `joinSquad` din `hooks/use-join-squad.ts`, canalul și `uploadClip` din `hooks/use-drop.ts`, `fetchSquadPoints` din `hooks/use-squad-points.ts`
- **Blocat de:** —
- **Am nevoie de la:** Backend: proiectul Supabase cu sign-in anonim activat, cheile pe Vercel, `POST /api/drops/[id]/clips` până pe la 12:00. Design+Pitch: confirmarea paletei N3a și tokens în `globals.css` (până atunci aplicația de fan folosește mock-ul `app/(fan)/kru-mock.css`, cu valorile din Figma N3a), Button `lg` de 56 px, TabBar
- **Actualizat:** 11:25
