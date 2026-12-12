---
tags: [workflow]
---
# Git și colaborare

## Cum integrăm
- Lucrăm direct pe `main`, în pași mici. Merge fără conflicte pentru că fiecare atinge doar fișierele lui ([[ownership]]).
- `main` se publică automat pe Vercel (production): e link-ul pe care juriul îl poate deschide oricând în timpul build-ului. Un build picat pe Vercel nu înlocuiește versiunea care merge, dar o eroare la rulare o strică. De-asta testezi înainte de push.
- Vrei să încerci ceva riscant sau să testezi camera pe telefon? Împingi un branch `<rol>/<ce>` (ex. `fe/drop-camera`) și Vercel îi face un link de preview. Când merge, de pe branch: `git pull --rebase origin main`, apoi `git push origin HEAD:main`.

## Ciclul unei bucăți de lucru
1. `git pull --rebase`
2. Lucrezi doar în fișierele tale.
3. Verifici că trece `npm run build` (sau măcar `npm run lint` și `npx tsc --noEmit`).
4. Commit mic, plus rândul din jurnalul AI și „Status live” în fișierul tău din `vault/echipa/`.
5. `git pull --rebase && git push`. Claude dă push doar după ce îi spune omul lui.

## Commit-uri
- Mici și dese, cu formatul `<rol>: <ce>`: `fe: discover swipe card`, `be: drop broadcast channel`, `ai: pick top clips`, `ds: dashboard kpi cards`.
- Niciodată `git push --force` pe `main`. Pe un branch de preview, doar `--force-with-lease`.

## Conflicte
- Conflict într-un fișier al tău: îl rezolvi tu.
- Conflict într-un fișier al altcuiva: păstrezi varianta lui și îi spui ce schimbare de-a ta s-a pierdut. Atenție: în timpul unui `rebase`, varianta din `main` se ia cu `git checkout --ours <fișier>` (la rebase, „ours” și „theirs” sunt inversate).
- `package-lock.json`: iei varianta din `main`, rulezi `npm install` și dai commit.
- `vault/decizii.md`: git păstrează singur ambele rânduri (`merge=union` în `.gitattributes`).

## Supabase
- Avem un singur proiect Supabase, comun. **Doar Backend** face migrații (`supabase/migrations/`), cu timestamp în nume.
- Nimeni nu rulează `supabase db reset` sau `DROP` pe proiectul comun.
- Îți trebuie o coloană nouă? O ceri la Backend.

## Secrete și env
- `.env.local` stă doar pe laptopul tău, niciodată în git. `.env.example` are lista cheilor, fără valori.
- Cheile se trimit pe privat (password manager sau DM), nu pe chatul de grup și nu în vault.
- `SUPABASE_SECRET_KEY` și cheile AI se folosesc doar pe server (fără prefixul `NEXT_PUBLIC_`). Numele exacte sunt în [[contracte]].
- Variabilele de pe Vercel le setează Backend. Repo-ul e privat, iar toți patru sunteți în echipa Vercel (Pro trial).

## Comunicare
- Un singur chat de echipă: grupul de **WhatsApp**. Mesaje scurte, cu prefixul rolului: `[BE] schema v0 e pe main, faceți pull`.
- Tipuri de mesaje: `claim` / `gata` (pentru fișierele comune), `blocat` (aștept ceva), `pe main` (am integrat ceva important), `contract` (s-a schimbat un contract).
- Checkpoint-uri la 14:00 și 19:00, plus feature freeze la 01:00 (vezi [[mvp-si-demo]]): 5 minute în care fiecare spune ce merge, ce nu și de ce are nevoie.
