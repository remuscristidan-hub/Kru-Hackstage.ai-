---
tags: [hackathon, pitch, demo]
sursa: foaia „Prejurizare” primită de la organizator, 12 dec, ~16:15
---
# Prejurizarea: sâmbătă, 20:00–22:00

## Ce cere organizatorul
1. **Trimitem materialele, între 20:00 și 22:00,** prin linkul din codul QR de la check-in (vine și pe email):
   - ce am construit până acum: link online, video, prezentare etc.;
   - categoria aleasă și ideea, în două fraze.
2. **Prezentăm la masă,** în fața juraților și a mentorilor, sau ne cheamă în alt loc din sală:
   - **3 minute** ca să arătăm ce am construit;
   - **2 minute** de întrebări.
- Criteriile și ponderile sunt cele din finală: Impact 30%, Funcționalitate 25%, Originalitate 20%, Aplicabilitate 15%, Prezentare 10% ([[hackstage-2026]]).
- **Nu e eliminatorie,** dar contează parțial la selecția pentru finală, alături de predarea finală.
- **Nu schimbăm ideea.** Putem îmbunătăți proiectul, dar dacă schimbăm ideea complet, echipa e descalificată.
- **Mâine, 10:00: Stop Code** și predarea proiectului final, în același link.

## Ce înseamnă pentru noi
- **Diseară e prima jumătate a selecției.** Finaliștii se aleg după prejurizarea de diseară și după predarea de mâine, de la 10:00. Juriul vrea să vadă produsul mergând, nu slide-uri: în cele 3 minute contează DROP-ul live.
- **Cele 3 minute sunt mai scurte decât pitch-ul din finală** (4 + 3). Folosim structura din [[pitch]], dar tăiem contextul la o frază și lăsăm demo-ul să ocupe aproape tot timpul.
- **Spunem diseară toată ideea,** inclusiv ce vine până mâine (memories după 21 de zile, contul cu poză, fanii solo). Așa, ce arătăm mâine e o îmbunătățire, nu altă idee.
- **Juriul vine la masă, nu la proiector.** Pregătim totul pe laptop și pe telefoanele echipei, gata de mutat dacă ne cheamă în alt loc.
- **Fluxul de aur cu AI nu a rulat încă pe producție cu worker-ul pornit.** Checkpoint 2 (19:00) devine repetiția generală pentru diseară: dacă nu merge la 19:00, diseară nu merge nici atât.

## Categoria și ideea, în două fraze
Categoria: cea aleasă la înscriere. În [[hackstage-2026]] câmpul e gol: căutați în emailul de confirmare. Dacă se poate alege, propunem **Jackpot** (conținut automatizat pentru artiști): DROP-ul exact asta face, iar Impactul se judecă „în categoria aleasă”. A doua variantă e **Fans & Audience**.

Ideea, în două fraze (Design+Pitch o scurtează, dacă vrea):
> kru transformă publicul unui concert în echipa de filmare a artistului: artistul apasă DROP, toți fanii filmează aceleași 15 secunde, iar AI-ul taie din clipuri un video vertical gata de postat pe TikTok și Instagram. Fanii intră în kru ca să-și găsească squad-ul pentru festival și primesc puncte, premii și clipul lor ca amintire.

## Ce trimitem (20:00–22:00)
| Ce | Cine | Gata până la |
|---|---|---|
| Linkul la prototip: https://kru-xi.vercel.app (aplicația de fan) și `/artist` (dashboard-ul) | Design+Pitch | 20:00 |
| Video demo de 60–90 s, din DROP-ul real de la 19:00: înregistrarea ecranului de pe laptop (dashboard) și de pe un telefon (countdown și filmare). Montajul AI și textul primesc eticheta „generat cu AI” (Art. 9.2) | Design+Pitch | 19:50 |
| Prezentarea: 4 slide-uri, ca PDF (fraza și QR-ul, problema, după DROP cu cifrele noastre, cine plătește și cererea) | Design+Pitch | 19:30 |
| Categoria și cele două fraze | Design+Pitch | 19:30 |

Repo-ul nu îl trimitem diseară. Rămâne privat; dăm acces de citire mâine, la predare, conturilor indicate de organizator.

**Design+Pitch nu are completat Status live.** Confirmați în chat cine urcă materialele diseară.

## Pregătirea, 18:30–20:00
1. **AI (până la 19:00):** worker-ul rulează pe producție (`python3 scripts/ai/drop_worker.py`), cu laptopul la curent și fără sleep (`caffeinate -dis` într-un terminal separat). Cheia `SUPABASE_SECRET_KEY` o primiți de la Backend pe privat, niciodată în chat.
2. **19:00, Checkpoint 2 = repetiția generală:** un DROP real pe evenimentul demo, cu 3 telefoane pe date mobile. Notăm:
   - secundele până la „Ready to post” (`drop_stats.seconds_to_ready`);
   - dacă apar video-ul, `caption`, `hashtags`, leaderboard-ul și rezumatul.

   Din DROP-ul ăsta facem video-ul pentru diseară.
3. **Filmăm doar echipa,** masa sau ecranul, nu alți participanți: chipurile altor persoane reale sunt interzise fără acord (Art. 9.1).
4. **19:30:** cele 3 minute, repetate de două ori, cu cronometru, cu cine vorbește și cine apasă.
5. **19:50:** pe masă, laptopul cu dashboard-ul deschis din bookmark, pe hotspot sau pe cablu, nu pe Wi-Fi-ul sălii. 3 telefoane ale echipei, încărcate, deja intrate într-un squad și deschise pe `/drop`, cu camera pornită. Un QR pentru jurații care vor să intre de pe telefonul lor, pe date mobile.

## Demo-ul de 3 minute, la masă
DROP-ul durează: 5 s countdown, 15 s filmare, 30 s până la `/end`, apoi tăierea AI. De aceea îl pornim din primele secunde și vorbim despre problemă cât filmează și cât taie AI-ul.

| Timp | Ce facem | Ce spunem |
|---|---|---|
| 0:00–0:15 | Le dăm juraților telefoanele echipei, deja pe `/drop` | Fraza de deschidere. „Voi sunteți publicul.” |
| 0:15 | Apăsăm DROP pe laptop | „Artistul apasă DROP.” |
| 0:20–0:40 | Telefoanele numără și filmează 15 s; contorul de clipuri crește pe dashboard | Nimic: îi lăsăm să filmeze |
| 0:40–1:15 | AI-ul taie | Problema: concertul de aseară a fost filmat de mii de telefoane, iar artistul n-a primit nimic. Cu kru, primește un video în câteva minute, iar fanii primesc puncte pentru squad |
| 1:15–2:15 | „Ready to post”: video-ul, caption-ul și hashtag-urile, download-ul, leaderboard-ul, rezumatul (clipuri, secunde până la video). Pe un telefon: „Clipul tău e în montajul final” | Cifrele din DROP-ul de acum, nu estimări |
| 2:15–2:45 | Slide-ul cu modelul | Cine plătește (artistul, casa de discuri, organizatorul de festival), ce vine până mâine (memories după 21 de zile, contul, fanii solo) |
| 2:45–3:00 | | Cererea: un DROP la un concert Global Records. Fraza, încă o dată |

- **Dacă AI-ul durează mai mult** decât arată repetiția de la 19:00: arătăm „Ready to post” din DROP-ul de la 19:00 și spunem că cel de acum se taie.
- **Dacă ceva nu pornește în 10 secunde:** trecem pe video, fără scuze lungi.
- **Trei roluri:** unul vorbește, unul conduce laptopul, unul ajută jurații cu telefoanele.

## Întrebările (2 minute)
Răspunsuri de una-două propoziții, câte un om pe întrebare (lista completă e în [[pitch]]):
- **Cine plătește?** (Design+Pitch) Artistul sau casa de discuri, pe DROP sau pe turneu: video-uri gata de postat, fără echipă de filmare.
- **Ce face AI-ul concret?** (AI) Alege cele mai bune momente din clipurile fanilor și le taie pe beat-ul piesei, într-un video vertical de 13–15 s, cu caption și hashtag-uri.
- **Ce se întâmplă cu 10.000 de fani?** (Backend) Acum rulăm pe planul gratuit Supabase, cu 200 de conexiuni realtime simultane. Pentru un concert real, limita se ridică pe planul plătit. Telefoanele urcă clipurile direct în Storage, prin linkuri semnate (720p, ~5 MB pe clip), deci serverul nostru nu cară video. AI-ul e un worker separat, care se poate rula în mai multe copii.
- **Datele fanilor, GDPR?** (Backend sau Design+Pitch) Contul se face la intrare (din 12 dec, 19:08), cu acord explicit pentru termeni și pentru poză și cu vârsta de 14+ verificată pe server (la 14–15 ani, bifa părintelui). Data nașterii nu se salvează. Poza și numele real le văd doar fanii cu cont, prin linkuri de 10 minute, și nu ajung la niciun model AI. Fanul își șterge singur contul și toate datele, inclusiv clipurile; rămâne doar montajul public.
- **E sigur?** (Backend) Regulile stau în baza de date, nu doar în aplicație: fiecare fan scrie doar ce e al lui, iar fără cont nu poate intra în squad, scrie în chat sau filma. Clipurile și pozele urcă direct în Storage, prin linkuri semnate. Testat cap-coadă pe producție la 19:35 (53/53), fără montajul AI.
- **De ce ar filma fanii?** (Frontend) Puncte și premii pentru squad, apar în video-ul oficial al artistului și își păstrează clipul ca memory.
- **Ce e real și ce e mock?** (Frontend) DROP-ul, filmarea, upload-ul, montajul AI, leaderboard-ul, chatul și contul sunt reale. Match/Spotify și harta folosesc date demo. Tot codul s-a scris aici (Art. 5.2).

## În timpul prejurizării (20:00–22:00)
- **Fără push pe `main` pentru `/drop`, dashboard sau rutele DROP-ului,** decât cu acordul echipei. Orice push face un deploy nou pe linkul pe care îl vede juriul.
- **Fără migrații și fără schimbări de setări** pe Supabase.
- **Worker-ul AI rămâne pornit tot intervalul,** iar telefoanele echipei stau la încărcat între demo-uri.
- Jurații pot veni de mai multe ori: după fiecare demo, verificăm că dashboard-ul a revenit la starea de start.

## După
- Ce ne-au spus jurații și mentorii trece în [[decizii]] (un rând la final), ca să știm ce îmbunătățim până la 10:00.
- Mâine, la 10:00, predăm proiectul final în același link: prototipul, repo-ul (acces de citire), prezentarea și video-ul ([[mvp-si-demo]], programul).
