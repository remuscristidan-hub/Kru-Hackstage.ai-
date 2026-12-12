---
rol: Frontend
nume: ___
tags: [membru]
---
# Frontend: ___

Tu (Claude) lucrezi cu ___, care are rolul **Frontend** în echipa kru. Construiești **aplicația de fan, pe mobil**.

Ce fișiere sunt ale tale și ce nu atingi: [[ownership]].

## Prima oră (sâmbătă)
1. **10:00 Scaffold, în repo-ul de frontend** (`kru/frontend/`, gol până acum, deci `create-next-app` merge direct în el):
   - `cd frontend && npx create-next-app@latest . --ts --tailwind --eslint --app --no-src-dir --use-npm --disable-git`
   - În `.gitignore`-ul generat, sub linia `.env*`, adaugi `!.env.example`: altfel `.env.example` nu intră în git.
   - `npm install && npx shadcn@latest init -d`
   - `npx shadcn@latest add button card badge avatar input progress` (primitivele pe care Design+Pitch le restilizează)
   - `npm install @supabase/supabase-js @supabase/ssr motion qrcode.react`

   Dacă `next.config.ts` are `cacheComponents: true`, îl scoți: cu el, `cookies()` din clienții Supabase cere `Suspense` peste tot. `AGENTS.md`-ul generat îl păstrezi. Dacă lângă el nu s-a generat și un `CLAUDE.md`, creezi `frontend/CLAUDE.md` cu o singură linie, `@AGENTS.md`: Claude îl citește singur când lucrează în `frontend/`, deci toți Claude-ii văd ghidul pentru versiunea asta de Next. `app/page.tsx` doar trimite la `/discover`.
   Scaffold-ul e singura excepție de la ownership: creezi și fișiere ale altora (`app/globals.css`, `app/layout.tsx`, `components/ui/`). După push, fiecare preia ce e al lui.
2. Push pe `main` în repo-ul de frontend, legi **repo-ul de frontend** de un proiect în echipa Vercel (Pro trial) și oprești Vercel Authentication (Settings → Deployment Protection), altfel link-urile de preview cer login și nu se deschid pe telefoane. Anunți `[FE] scaffold pe main`. Abia apoi ceilalți încep să lucreze în cod.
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
- **Acum:** —
- **Urmează:** —
- **Blocat de:** —
- **Am nevoie de la:** —
- **Actualizat:** —
