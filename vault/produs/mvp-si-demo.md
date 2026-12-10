---
tags: [produs, demo]
status: propunere, se confirmă la kickoff
---
# MVP și demo

Avem 24 de ore de build, non-stop (sâmbătă 10:00 → duminică 10:00). Juriul dă cele mai multe puncte pe Impact (30%) și Funcționalitate (25%), iar funcționalitatea e urmărită și în timpul build-ului. Deci întâi construim **un singur flux care merge cap-coadă, pe un link public, toată ziua**. Funcțiile în plus vin după.

## Fluxul de aur (trebuie să meargă live)
1. Fanul deschide kru pe telefon (scanează un QR) și intră într-un squad din datele demo.
2. Artistul apasă **DROP** pe dashboard.
3. Toate telefoanele primesc în timp real countdown-ul 3·2·1 și filmează 15 s.
4. Clipurile se urcă în Supabase Storage.
5. AI-ul alege cele mai bune momente și taie un video vertical cu piesa.
6. Dashboard-ul arată „Ready to post” cu clipul, iar leaderboard-ul squad-urilor se actualizează.

La demo: juriul ține telefoanele, artistul apasă DROP pe proiector. Ăsta e momentul „wow”.

## Ordinea în care adăugăm restul
Doar după ce fluxul de aur merge pe `main`:
1. Discover cu swipe (02)
2. Squad + chat realtime (03)
3. Battles: squad contra squad și premiile (07). Leaderboard-ul e deja în fluxul de aur
4. Hype challenge (04)
5. Live / SOS (05), Profile (08), Match / Spotify (01): cu date mock, fără integrări reale

**Nu facem:** plăți reale, login Spotify real, GPS real, notificări push, dark mode pe toată aplicația, traduceri.

## Programul
Juriul trece pe la echipe toată noaptea și alege finaliștii în timpul build-ului, așa că fluxul de aur trebuie să meargă pe link-ul de producție cât mai devreme. Noaptea nu se lucrează la funcții noi: se doarme pe ture.

| Ora | Ce | Cine |
|---|---|---|
| Sâm 10:00–10:15 | Scaffold Next.js + shadcn în repo, push pe `main`, proiectul legat la Vercel | Frontend |
| 10:00–10:30 | Proiectul Supabase, schema v0 din [[contracte]], date demo | Backend |
| 10:15–10:45 | Tokens din [[design-system]] → `app/globals.css`, fonturi, primitivele shadcn | Design+Pitch |
| 10:00–10:45 | Spike: tăierea video pe 3 clipuri de test | AI |
| **10:30** | **Contractele se îngheață** (5 min, toată echipa) | toți |
| 10:45–14:00 | Fiecare își face partea pe date mock | toți |
| **14:00** | **Checkpoint 1:** DROP → countdown pe 2 telefoane → clip urcat (fără AI). Dacă dashboard-ul nu e gata, DROP-ul se pornește cu `curl -X POST <link-producție>/api/drops` | toți |
| 14:00–19:00 | Tăierea AI reală, dashboard-ul real, ecranele de fan | toți |
| **19:00** | **Checkpoint 2:** fluxul de aur merge pe link-ul de producție | toți |
| 19:00–01:00 | Restul funcțiilor, în ordinea de mai sus. Pitch-ul, în paralel | toți |
| **01:00** | **Feature freeze.** De aici doar bug-uri, polish și date demo | toți |
| 01:00–07:00 | Somn pe ture, câte doi: unul doarme, celălalt repară bug-uri | toți |
| 07:00 | Înregistrăm video-ul de rezervă al demo-ului | Design+Pitch |
| 08:30 | README (cu secțiunile AI și open source), totul e pe `main` | toți |
| 09:00–10:00 | Verificare finală pe telefoane, repetiția pitch-ului | toți |
| **Dum 10:00–11:00** | **Predarea:** link la prototip, repo, prezentare, video demo. Repo-ul e privat: înainte de termen dați acces de citire conturilor comunicate de organizator (Art. 5.5) | Design+Pitch |

## Pitch-ul (4 min), pe criteriile juriului
| Timp | Ce | Criteriu |
|---|---|---|
| 0:00–0:30 | Problema: fanii își pierd gașca, artiștii au nevoie de UGC | Impact |
| 0:30–2:30 | Demo live: fluxul de aur, cu telefoanele juriului | Funcționalitate, Originalitate |
| 2:30–3:15 | Cifre: câte clipuri și unghiuri ies dintr-un DROP, ce reach estimăm | Impact |
| 3:15–3:45 | Cum ar folosi kru mâine o casă de discuri sau un festival | Aplicabilitate |
| 3:45–4:00 | Închidere: „Find your squad before the drop.” | Prezentare |

Plan B: dacă pică internetul, rulăm video-ul de rezervă.

## De întrebat organizatorii la check-in
- Ce materiale ale artiștilor Global Records ne indicați pentru demo (Art. 9.1)? Cu un artist real pe dashboard, demo-ul ar avea mai mult impact. Până aflăm, rămânem pe date fictive.
- Cum se face predarea: formular sau email? Cărui cont îi dăm acces la repo, dacă e privat?
- Putem trimite cadre din clipurile filmate în sală la un model de viziune în cloud, ca să alegem momentele (Art. 9.5)? Până aflăm, scorul se calculează local.
