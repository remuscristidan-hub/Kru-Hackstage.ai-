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
- **Preluat înapoi:** 13 dec, 06:20, de la Andrei (`57b9ede`); `main` face build (tsc, lint, build).
- **Acum:** testul în simulatorul de iPhone, pe producție (07:02): Discover, pagina serii, cardul squad-ului, join, `/drop` (mesajul de eroare când nu e cameră), Me, pagina squad-ului (Chat, Map), Friends și Hype merg; camera nu există în simulator, deci filmarea, DROP-ul, poza din cont și Snap rămân pentru telefonul real. Reparat după test: Battles arăta mereu clasamentul serii demo (NIBIRU), chiar pentru un fan din alt squad; acum arată seara fanului, cu seara demo doar fără profil. Înainte: „Squad full” (06:52): când baza refuză intrarea cu `23514` (squad plin, de la Backend), formularul de join scrie „Squad full. Pick another squad.”, iar la finalul fluxului de cont fanul primește „Pick another squad” spre seara lui, nu „Try again”. Înainte: reparațiile de Frontend din auditul repo-ului (06:47): pe `/drop`, „Turn on camera” nu mai ascunde „Try again”, upload-ul și „Clip sent” când iOS oprește camera (după DROP apare „Turn on camera for the next DROP” sub rezultat); `ended` nu mai șterge „Try again”; verificarea drop-ului în bază are timeout crescător pe încercare (2, 3, 4 s), ca o citire blocată să fie reluată, și ignoră un countdown sau un `ended` pentru un drop pornit acum peste 10 minute (retrimiteri, pe telefon și pe proiector); upload-ul se oprește abia la 180 s; „Last DROP” se golește la un DROP nou; canalele `edit:` și `meetup:` au nume unic; dashboard-ul nu mai cheamă `POST /api/ai/drop-edit` (worker-ul ia singur rândurile `queued`); „Delete my data” golește profilul și pe ecranele deschise. Înainte: toate ecranele refăcute, cu animații (13 dec, 01:31, pe main): pe DROP, cifra care cade la countdown, inelul de 15 s și stickerul la „clip trimis”; pe dashboard, unda la DROP, blitzul la filmare, bara AI și „Ready to post” care crește pe scenă; contul ca un singur flux cu bară pe pași; swipe-ul cu ștampile JOIN/SKIP; Battles cu duelul tras din ambele capete și +10 care urcă; Me cu inelul care se desenează și punctele care cresc; Snap cu blitz; harta cu foaia pentru punctul de întâlnire. Tokens noi de mișcare doar în `app/(fan)/kru-mock.css`. Verificat pe un backend fals local (build, 390 și 360 px, dashboard la 1280 × 720 cu un DROP cap-coadă); camera și telefonul real nu. Înainte: Discover refăcut, cu animații: banda de artiști care curge, căutarea cu buton de ștergere, filtrele cu pastila care alunecă, țiglele care intră pe rând și se reașază la filtrare, stickerul cu numărul de squad-uri, montajul DROP care pornește singur când e pe ecran, harta care se desenează și pin-urile care apar. Tap pe o seară: țigla se transformă în capul paginii serii (view transition), pagina alunecă, iar cardul squad-ului intră ca o carte dată. TabBar cu pastila care alunecă și fade la schimbarea tab-ului. Totul se oprește la `prefers-reduced-motion`. Tokens noi de mișcare doar în `app/(fan)/kru-mock.css` (ease-enter/exit din design system). Înainte: cererile lui Backend din review-ul de securitate: countdown-ul și `ended` de pe canal pornesc ceva doar dacă rândul din `drops` e `live` / `ended` și e al evenimentului, cu `starts_at` din bază (pe `/drop` și pe dashboard); „Download my data” pe Me (`/api/me/export`); numele real (`PATCH /api/me`) pleacă abia după `201` de la `/api/me/photo`; PIN-ul de artist pe dashboard (`x-kru-artist-pin` din `sessionStorage` pe DROP, `/end` și unlock; câmpul apare doar la `401`, deci fără `KRU_ARTIST_PIN` nu se schimbă nimic). Înainte: Discover ca grila de Explore (mock-up-ul C din Figma, „Discover · feed”): căutare după seară, artist sau squad, filtre de tip și oraș, mozaic cu prima seară featured mare, țigla cu ultimul montaj DROP („AI edit”) și harta României ca țiglă (`?view=map` pentru harta mare). Înainte: aplicația doar cu cont, cu primul pas nou (Ghid §13): numele real și @username-ul, verificat live cu `GET /api/handles` (sugestii din nume și variante libere), apoi `profiles.upsert` și `PATCH /api/me { full_name }`; după cont, fanul intră în squad-ul de pe QR. Social, doar cu cont: pozele din squad în stilul BeReal (Chat | Photos pe pagina squad-ului), prietenii (`/friends`: căutare după username sau nume, cereri, listă) și feed-ul de poze pentru prieteni, live; pe Me, editarea numelui și a username-ului și linkul spre Friends. Dashboard: pagina `/artist/drops` („Your drops”, din header, în tab nou), cu toate montajele gata ale artistului (Ghid §14), live
- **Urmează, în ordine:** (1) testul cap-coadă pe un telefon real, pe kru-xi.vercel.app, cu cont: QR → cont (poza și parola le face omul) → `/drop` cu camera → DROP de pe dashboard → clip trimis → creditul și montajul → Me (memories, „Download my data”). Refacerea GUI (01:31) și verificarea countdown-ului în `drops` nu sunt testate pe telefon. (2) Dashboard-ul pe proiector, la 1280 × 720, cu un DROP real; după ce e setat `KRU_ARTIST_PIN`, câmpul de PIN la `401`. (3) Înainte de demo: profilul de test `qa.flow.test` (Backend), branch-urile vechi `fe-*` de pe GitHub. (4) Harta din pagina squad-ului arată zonele festivalului NIBIRU (Main stage, Lunapark…) și la serile de club; de ascuns sau de înlocuit la serile care nu sunt festival. (5) După demo, din audit: căutările și fetch-urile copiate în ecrane (`edit-profile`, `my-profile`, formularele de artist) pe `call`/`send` din `use-account.ts`; `SquadName` și `SquadTitle` într-una singură, după decizia Design pe lime pe pink
- **Blocat de:** nimic
- **Am nevoie de la:** Backend: reparațiile din auditul de la 06:30 (lista e în chatul echipei, nu în repo, pentru că repo-ul e public). Backend: curățarea datelor de test înainte de demo. Design+Pitch: textele de acord (acum provizorii, în engleză) și o pagină de termeni, pe care nu o avem. Design+Pitch: confirmarea paletei N3a și tokens în `globals.css` (până atunci `app/(fan)/kru-mock.css`), Button `lg` de 56 px (acum mock în `components/fan/fan-button.ts`), TabBar, decizia pe cuvântul lime pe cardurile pink (2,9:1, sub 3:1 chiar și la 64 px)
- **Actualizat:** 07:02
