---
tags: [decizii]
---
# Decizii

Se adaugă doar la final; cel mai nou rând e jos. La conflict, git păstrează singur ambele rânduri (`.gitattributes`).

| Data | Decizie | De ce | Cine |
|---|---|---|---|
| 2026-12-09 | Numele aplicației: **kru** (nu „groupify”) | | echipa |
| 2026-12-09 | Stack: Next.js + Tailwind + shadcn/ui + Supabase, deploy pe Vercel | pornire rapidă; realtime și storage incluse | echipa |
| 2026-12-09 | Un singur vault Obsidian în repo + un fișier personal pe rol | regulile comune stau într-un singur loc și se sincronizează prin git | echipa |
| 2026-12-09 | Design pornit din mock-up-ul groupify | | echipa |
| 2026-12-09 | *Propus:* `mute-text` #6B6B72 și labels la 70% | contrast: în mock-up erau 3,3:1 și 3,5:1, sub pragul WCAG AA | Claude, de confirmat de Design+Pitch |
| 2026-12-09 | *Propus:* date demo fictive (artiști, festival) | Art. 9.1; întrebăm organizatorii la check-in | Claude, de confirmat de echipă |
| 2026-12-10 | Build-ul e de 24 h non-stop; programul din [[mvp-si-demo]] e refăcut, cu somn pe ture | Actul adițional nr. 1 la regulament (Art. 2.2, 12.5) | Claude, de confirmat de echipă |
| 2026-12-10 | *Propus:* lucrăm direct pe `main`; branch-uri doar pentru preview pe telefon | ownership-ul pe fișiere evită conflictele; PR-urile ar ascunde „Status live” până la merge | Claude, de confirmat de echipă |
| 2026-12-10 | *De decis înainte de sâmbătă:* repo public sau Vercel Pro trial | pe Hobby, cu repo privat, Vercel publică doar commit-urile proprietarului contului | echipa |
| 2026-12-10 | *De decis:* licența repo-ului: MIT (open source, bun pentru portofoliu) sau „All rights reserved” (păstrăm opțiunea de a continua kru ca produs) | Art. 8.4 s-a scos, deci organizatorul nu mai are opțiune de licență; o licență open source nu se mai poate retrage; trebuie să fim de acord toți patru | echipa |
| 2026-12-10 | Licența repo-ului: **MIT** (`LICENSE`, „the kru authors” = toți cei care au commit-uri) | portofoliu; Art. 8.4 s-a scos | echipa, de confirmat de toți patru |
| 2026-12-10 | Licența repo-ului: **All rights reserved**, nu MIT (`LICENSE`). Înlocuiește rândul de mai sus | vrem să putem dezvolta kru mai departe ca produs; MIT nu fusese publicat nicăieri, deci nu s-a acordat nimic | echipa, de confirmat de toți patru |
| 2026-12-10 | **Repo privat + Vercel Pro trial**, pornit vineri de Frontend; ceilalți trei invitați în echipa Vercel | vrem să păstrăm codul pentru noi (All rights reserved); pe Hobby, cu repo privat, s-ar publica doar commit-urile proprietarului | echipa |
| 2026-12-12 | *Propus:* paleta **N3a**: fundal `black` #0B0B0B, card erou roz #FF2E88 (în locul lui `red`), accent lime #B8FF00 (în locul lui `punk`). Pe roz textul e negru #0B0B0B; lime niciodată ca text pe roz. Schițele sunt în Figma, „kru · combinații de culori” | contrast măsurat: negru pe roz 5,6:1, lime pe negru 16,3:1, ink pe lime 12,0:1, lime pe roz 2,9:1. `paper`, `line` și `mute-text` trebuie refăcute pentru fundal închis | Frontend, de confirmat de Design+Pitch |
| 2026-12-12 | Codul stă în **două repo-uri separate**, clonate în `kru/`: `Kru-Hackstage.ai-frontend` (aplicația Next.js, inclusiv rutele API) și `kru-hasckstage.ai-backend` (Supabase și worker-ul AI). Vault-ul rămâne în repo-ul mare, care primește codul duminică la 09:00, cu `git subtree` | fiecare parte cu repo-ul ei; am ales să las rutele API în frontend (un singur proiect Vercel, fără CORS), nu un API separat; istoricul păstrat la unire arată că tot codul s-a scris la eveniment (Art. 5.2) | echipa |
| 2026-12-11 | *Propus:* `GET /api/time` și offset-ul de ceas pe telefoane ([[contracte]], „Ceasul comun”) | ceasurile telefoanelor pot diferi între ele, iar un clip decalat strică montajul cu mai multe unghiuri; fără rută, telefoanele merg ca acum | Backend, de confirmat la 10:30 |
| 2026-12-12 | *Propus:* **contul de după DROP cere o poză cu tine și vârsta de 14+.** Poza se face cu camera telefonului și o văd doar fanii cu cont (bucket privat, linkuri semnate); fără cont vezi inițiale. Vârsta: data nașterii, calculată pe server și nesalvată (păstrăm doar ora confirmării); la 14–15 ani e nevoie și de bifa „Părintele meu e de acord”. Preview-ul de squad arată membrii cu pozele lor | siguranța fanilor minori; GDPR art. 8 (în România consimțământul digital e de la 16 ani); Art. 9.1 (poza doar cu acord) și 9.5 (vârsta nu se estimează din poză cu AI) | Andrei, de confirmat de echipă |
| 2026-12-12 | *Propus de Backend:* **dashboard-ul artistului** (`app/(artist)/**`, `components/artist/**`) trece de la Design+Pitch la Frontend, ca să fie gata până la Checkpoint 2 (19:00): butonul DROP, contorul de clipuri, rezultatul AI, rezumatul și leaderboard-ul ([[contracte]], Ghid §2). Design+Pitch rămâne pe tokens și pe KpiCard, DropStage și DropButton din [[componente]] | Frontend are deja ceasul comun, canalul `drop:{event_id}` și abonările de pe `/drop`, pe care dashboard-ul le refolosește; Design+Pitch rămâne liber pentru pitch | Backend, Frontend; de confirmat Design+Pitch |
| 2026-12-12 | Montajul AI rulează ca **worker pe laptop** (`python3 scripts/ai/drop_worker.py`), care ia singur rândurile `queued`; `POST /api/ai/drop-edit` doar răspunde cu statusul | cel mai sigur pentru demo: fără limita de 300 s de pe Vercel și fără `ffmpeg-static` în `package.json`; laptopul trebuie să rămână pornit și online | Ianuș (AI) |
