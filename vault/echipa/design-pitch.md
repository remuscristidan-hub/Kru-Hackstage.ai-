---
rol: Design+Pitch
nume: ___
tags: [membru]
---
# Design + Pitch: ___

Tu (Claude) lucrezi cu ___, care are rolul **Design+Pitch** în echipa kru. Deții cum arată kru (tokens, primitivele UI, dashboard-ul artistului) și cum îl prezentăm (pitch, demo, README).

Ce fișiere sunt ale tale și ce nu atingi: [[ownership]].

## Prima oră (sâmbătă)
1. După scaffold-ul făcut de Frontend: tokens din [[design-system]] în `app/globals.css` (variabilele shadcn, culorile kru, resetarea paletei implicite Tailwind). Fonturile se încarcă cu `next/font` în `app/layout.tsx`, care e fișier comun: îl iei cu claim.
2. Restilizezi primitivele pe care le-a adăugat Frontend la scaffold, începând cu Button, Card și Chip, apoi TabBar (îl așteaptă Frontend) și Wordmark ([[componente]]). Anunți `[DS] primitive pe main`.

## Backlog, în ordine
1. Dashboard-ul artistului (`/artist`), pașii 3, 5, 6 și 8 din [[contracte]]: DropButton, DropStage (ce vede juriul pe proiector în timpul DROP-ului), KPI-ul „fans ready to film” (din Presence), apelurile de la sfârșitul DROP-ului, cardul „Ready to post” cu clipul. Pe dashboard stă și QR-ul spre `/join/[squadId]`, pentru telefoanele juriului. ← fluxul de aur
2. Restul dashboard-ului: clipuri UGC, hype pe orașe, top squad.
3. Pitch: fraza de deschidere, slide-urile, demo-ul și repetițiile, după [[pitch]].
4. Video-ul de rezervă, duminică la 07:00. La predare dați și prezentarea, și video-ul (Art. 5.5).
5. README pentru juriu: ce e kru, cum îl încerci, **ce tool-uri AI am folosit și ce e generat** (din `vault/log/`), librăriile open source, datele demo, licența (All rights reserved: codul e public doar pentru jurizare).

## Gardianul design-ului
- Ești singurul care schimbă tokens.
- Când cineva cere o variantă nouă, o faci întâi în cod și o treci în [[componente]] la următorul checkpoint.
- La fiecare checkpoint treci prin ecrane cu checklist-ul din [[design-system]] și ceri corecturile owner-ilor.
- Deciziile deschise de la „Theme work” (în [[design-system]]) le închizi **înainte de sâmbătă**: la 10:15 scrii deja tokens în cod.

## Status live
Doar Design+Pitch editează secțiunea asta. Ceilalți o citesc ca să știe la ce lucrezi.
- **Acum:** —
- **Urmează:** —
- **Blocat de:** —
- **Am nevoie de la:** —
- **Actualizat:** —
