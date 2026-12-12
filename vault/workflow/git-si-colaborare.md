---
tags: [workflow]
---
# Git și colaborare

## Cele trei repo-uri
Codul stă în `frontend/` (aplicația Next.js, inclusiv rutele API) și `backend/` (Supabase și worker-ul AI), două repo-uri clonate în `kru/`. Repo-ul mare are vault-ul. Cine e în ce repo: [[ownership]]. Regulile de mai jos se aplică în fiecare repo: fiecare are `main`-ul lui, iar un commit merge în repo-ul în care stă fișierul.

## Cum integrăm
- Lucrăm direct pe `main`, în pași mici. Merge fără conflicte pentru că fiecare atinge doar fișierele lui ([[ownership]]).
- `main` din repo-ul de frontend se publică automat pe Vercel (production): e link-ul pe care juriul îl poate deschide oricând în timpul build-ului. Un build picat pe Vercel nu înlocuiește versiunea care merge, dar o eroare la rulare o strică. De-asta testezi înainte de push.
- Vrei să încerci ceva riscant sau să testezi camera pe telefon? Împingi un branch `<rol>/<ce>` (ex. `fe/drop-camera`) și Vercel îi face un link de preview. Când merge, de pe branch: `git pull --rebase origin main`, apoi `git push origin HEAD:main`.

## Ciclul unei bucăți de lucru
1. `git pull --rebase` în `kru/`, `frontend/` și `backend/`.
2. Lucrezi doar în fișierele tale.
3. Verifici că trece `npm run build` în `frontend/` (sau măcar `npm run lint` și `npx tsc --noEmit`).
4. Commit mic în repo-ul de cod, plus, în `kru/`, rândul din jurnalul AI și „Status live” în fișierul tău din `vault/echipa/`.
5. `git pull --rebase && git push` în fiecare repo în care ai commit-uri. Claude dă push doar după ce îi spune omul lui.

## Commit-uri
- Mici și dese, cu formatul `<rol>: <ce>`: `fe: discover swipe card`, `be: drop broadcast channel`, `ai: pick top clips`, `ds: dashboard kpi cards`.
- Niciodată `git push --force` pe `main`. Pe un branch de preview, doar `--force-with-lease`.

## Conflicte
- Conflict într-un fișier al tău: îl rezolvi tu.
- Conflict într-un fișier al altcuiva: păstrezi varianta lui și îi spui ce schimbare de-a ta s-a pierdut. Atenție: în timpul unui `rebase`, varianta din `main` se ia cu `git checkout --ours <fișier>` (la rebase, „ours” și „theirs” sunt inversate).
- `package-lock.json`: iei varianta din `main`, rulezi `npm install` și dai commit.
- `vault/decizii.md`: git păstrează singur ambele rânduri (`merge=union` în `.gitattributes`).

## Supabase
- Avem un singur proiect Supabase, comun. **Doar Backend** face migrații (`supabase/migrations/` în repo-ul de backend), cu timestamp în nume.
- Nimeni nu rulează `supabase db reset` sau `DROP` pe proiectul comun.
- Îți trebuie o coloană nouă? O ceri la Backend.

## Secrete și env
- `.env.local` stă doar pe laptopul tău, niciodată în git: unul în `frontend/` și, pentru worker-ul AI, unul în `backend/`. `.env.example` din fiecare repo are lista cheilor, fără valori.
- Cheile se trimit pe privat (password manager sau DM), nu pe chatul de grup și nu în vault.
- `SUPABASE_SECRET_KEY` și cheile AI se folosesc doar pe server (fără prefixul `NEXT_PUBLIC_`). Numele exacte sunt în [[contracte]].
- Variabilele de pe Vercel le setează Backend, pe proiectul legat de repo-ul de frontend. Toți patru sunteți în echipa Vercel (Pro trial).

## Unirea, duminică la 09:00
Juriul primește repo-ul mare, cu tot codul în `frontend/` și `backend/`. Îl aduce proprietarul repo-ului mare, după ultimul push de cod. `git subtree` păstrează istoricul fiecărui repo, deci din ora commit-urilor se vede că tot codul s-a scris la eveniment (Art. 5.2). Vercel rămâne legat de repo-ul de frontend, așa că demo-ul nu se atinge.

1. Ceilalți trei își urcă ultimele rânduri din jurnalul AI și din „Status live” în `kru/`.
2. În `kru/`: `git pull --rebase`, apoi muți clonele afară (`mv frontend ../kru-frontend && mv backend ../kru-backend`), altfel `git subtree` refuză folderele.
3. Scoți liniile `/frontend/` și `/backend/` din `.gitignore` și dai commit.
4. `git subtree add --prefix=frontend https://github.com/remuscristidan-hub/Kru-Hackstage.ai-frontend.git main`
5. `git subtree add --prefix=backend https://github.com/remuscristidan-hub/kru-hasckstage.ai-backend.git main`
6. `git push`, apoi verifici pe GitHub că `frontend/` și `backend/` sunt în repo-ul mare.

Un fix de după unire se urcă întâi în repo-ul lui de cod (Vercel îl publică), apoi în repo-ul mare cu `git subtree pull --prefix=frontend https://github.com/remuscristidan-hub/Kru-Hackstage.ai-frontend.git main`. Ceilalți nu mai dau `git pull` în `kru/` cât au clonele înăuntru: git refuză să le suprascrie. Dacă mai trebuie, își mută întâi și ei clonele afară.

## Comunicare
- Un singur chat de echipă. Mesaje scurte, cu prefixul rolului: `[BE] schema v0 e pe main, faceți pull`.
- Tipuri de mesaje: `claim` / `gata` (pentru fișierele comune), `blocat` (aștept ceva), `pe main` (am integrat ceva important), `contract` (s-a schimbat un contract).
- Checkpoint-uri la 14:00 și 19:00, plus feature freeze la 01:00 (vezi [[mvp-si-demo]]): 5 minute în care fiecare spune ce merge, ce nu și de ce are nevoie.
