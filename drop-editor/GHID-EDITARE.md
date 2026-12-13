# Ghid de editare kru, din cele 8 clipuri de referință

Pentru Dan (Frontend), pentru owner-ul AI (pipeline-ul din `scripts/ai/`) și pentru agentul `kru-drop-editor.md` din același folder. Scris pe 12 dec 2026.

Clipurile de referință sunt private (WhatsApp) și **nu intră în repo**: au oameni reali, watermark-uri și muzică cu drepturi (Art. 9). Din ele luăm doar reguli. Nu folosim niciun cadru, sunet sau text din ele.

## 0. Pe scurt

1. **Tăietura cade pe lovitură, cu 0–1 frame înainte, niciodată după.** Mediana pe 102 tăieturi: −16 ms; 75% sunt la ±40 ms.
2. **Drop-ul vine devreme** (1,8–5,2 s de la început) și primește tăietură, flash și schimbare de culoare, toate pe același frame.
3. **Cea mai mare schimbare din fiecare frază de 2 bare cade pe începutul frazei** (30: 8 din 8).
4. **Densitatea urmează energia:** cadre de ~1 beat (mediana 1,14) și rafale de cadre de 3 frame-uri în secțiunile pline; hold-uri de 2–17 beaturi în intro, breakdown și final.
5. **Rafala e semnătura kru:** același moment real, văzut din 4–8 telefoane, câte 3 frame-uri fiecare.
6. **Efectele stau doar pe evenimente muzicale** (drop, downbeat, snare, pauza dinaintea downbeat-ului) și durează 1–8 frame-uri. Flash-urile din referințe au 1–5 frame-uri, nu 7.
7. **Culoarea urmează structura:** intro întunecat sau fără culoare (fundalul titlului din 32, intro-ul mono din 21), drop-ul cu materialul cel mai colorat, o frază întreagă alb-negru în 30. Culoarea revine pe un început de frază.
8. **Culoarea:** negrul rămâne negru, culoarea stă în luminile de scenă, fără LUT global. Gradul kru de acum e bun.
9. **Cel mult 3 flash-uri pe secundă** (WCAG 2.3.1). 5 din 6 referințe măsurate depășesc limita, parțial din stroboscoapele din club. Montajul kru se verifică cu `flashcheck.py`.
10. **Doar piesa, la −14 LUFS / −1 dBTP.** Piesa kru de acum e plată (basul constant până la 25,4 s), deci structura vine doar din imagine până când AI alege o piesă cu build și drop.

## 1. Ce am analizat și cum

| Clip (`16.16.NN`) | Format | Partea utilă | BPM estimat | Tăieturi/s |
|---|---|---|---|---|
| 21 | 672×480, 25 fps | 1,08–14,24 s (fără logo-ul și creditul creatorului) | 160 (simțit 80, half-time) | ~4,5 (detectorul: 2,25) |
| 24 | 640×480, 25 fps | 0–36,0 s | două piese: 107,1, apoi 72,1 | 1,06 |
| 25 | 480×848 (vertical), VFR | 0–8,0 s | 157,8 (sau 79) | 0,75 |
| 26 | 656×480, 29,97 fps | 0–7,24 s | 124 | 0,97 |
| 27 | 480×480 (pătrat), 30 fps | 0–9,83 s | 126,8 | 1,5 (detectorul: 0,10) |
| 28 | 480×848 (vertical), 29,97 fps | 0–10,0 s | 97,4 | 2,4 |
| 30 | 640×480, 23,976 fps | 0–26,82 s | 128 (snare în half-time, o dată pe bară) | 1,97 |
| 32 | 848×480, 25 fps | 0–13,3 s | 130 | 0,75 (detectorul ratează 6 tăieturi moi) |

„Partea utilă” e editul propriu-zis. După el, 7 din 8 clipuri au un end card de platformă de ~2–4 s (sunet „bum” + ton care urcă), iar 24 are înainte și un logo animat al creatorului (36,0–37,8 s). Le-am scos pe toate din măsurători.

Măsurătorile vin din `analyze.py` (doar ffmpeg, local): `python3 drop-editor/analyze.py <clip> <out.json>` dă tăieturile, flash-urile, tempo-ul, grila de beat, alinierea tăieturilor, loudness-ul și luminanța pe frame. Pentru un clip de referință nou îl rulezi întâi pe el, apoi verifici tempo-ul și tăieturile ca mai jos.

BPM-ul l-am verificat cu un comb fit pe hi-hat-uri și kick-uri. Autocorelația greșise la patru clipuri: 160 la 21 (nu 107: o figură de bas la o optime cu punct), 97,4 la 28 (nu 120), 124 la 26 (nu 120) și 128 la 30 (nu 85,8: kick-ul sincopat la 3 optimi). La 27 era aproape (126,8, nu 130,4).

**Detectorul de tăieturi ratează mult pe filmarea întunecată de camcorder:** la 27 a găsit 1 tăietură din 15, la 21 cam jumătate. Ritmurile de mai sus pentru 21 și 27 vin din numărarea cadru cu cadru.

Metode (toate locale, nimic urcat nicăieri):
- **Tăieturi și flash-uri:** ffmpeg `scdet` + `signalstats`, cadru cu cadru.
- **Tempo, lovituri, structură:** energia RMS pe benzi (tot, bas sub 150 Hz, înalte peste 4 kHz) la 20 ms, autocorelație pentru BPM, plus spectrograme.
- **Volum:** `ebur128` (LUFS integrat, LRA, true peak).
- **Culoare:** CIE Lab pe zone de luminanță, cu mediană și MAD, după metoda din skill-ul `taste-distillation`.
- **Efecte:** vizionare cadru cu cadru (skill-ul `watch` + contact sheets la frame rate-ul nativ), de 4 subagenți în paralel, apoi verificare.

Limitări:
- Sunetul nu l-am ascultat. Concluziile despre piesă vin din spectrograme și din energia pe benzi.
- BPM-ul e o estimare și poate fi dublu sau jumătate.
- WhatsApp a recomprimat clipurile, deci contururile fine și grain-ul nu se mai pot judeca.
- Ce e efect de edit și ce e în piesă (de exemplu opririle de bas din 28) nu se poate separa doar din sunet.

## 2. Sunetul

**Doar piesa.** Toate 8 au o piesă produsă (bas curat, structură de piesă). Nu apare ambianța din sală ca strat separat. kru face la fel: doar piesa, fără sunetul de pe telefoane.

**Structura din partea utilă**, după basul sub 150 Hz:

| Clip | Ce face piesa |
|---|---|
| 21 | 160 BPM, accentele de frază la fiecare 3,0 s (1,72; 4,72; 7,72; 10,72; 13,72). Logo (0,36–1,04) → intro fără bas, perechi de stab-uri la 0,75 s, build 3,6–5,8 → **basul intră la 5,85–5,91 s** → groove (crash la 7,72) → lovitură la 10,72 și o scădere de bas 11,2–11,7 → climax (11,84; 13,72) → credit (14,28) → sunetul tăiat sec la 15,03 |
| 24 | **două piese.** Piesa A (107 BPM): intro (0–3,85) → **drop la 3,85 s** → energie plină (3,85–17,48) → **breakdown fără bas** (17,48–25,5; basul scade cu 26 dB). Piesa B (72 BPM, kick sincopat) intră la 25,52 s, cu primul downbeat la **26,04 s** → energie plină până la 36,0 s, unde editul se termină pe un downbeat |
| 25 | compilație „meme”: piesa nu are o schimbare mare; muzica se oprește la 8,0 s |
| 26 | intro fără percuție (0–1,94; −17 LUFS) → **drop la 1,94 s** (+16,6 dB, −11 LUFS) → până la 7,24 s |
| 27 | 126,8 BPM, half-time hip-hop. Intro fără bas (0–1,76) → **drop la 1,77–1,80 s** (+23,6 dB) → groove → ultimele ~5 beaturi accelerează → sunetul tăiat sec pe beat la 9,82 |
| 28 | 4 măsuri la 97,4 BPM, energie plină de la început. Kick sincopat (șaisprezecimile 0, 9, 10), clap pe 2 și 4. **Fiecare măsură se termină cu o pauză aproape mută de ~0,25 s înainte de downbeat** (2,23–2,50; 4,71–4,95; 7,17–7,41; 9,64–9,88). Ultimul downbeat: 9,91 s |
| 30 | 128 BPM, snare o dată pe bară, **fraze de 2 bare (3,74 s)** care încep la 0,71; 4,46; 8,20; 11,94; 15,68; 19,43; 23,17; 26,91. Build (0,71–4,46) → **fraza cu basul cel mai gros** (4,46–8,20) → secțiuni pline până la 19,43 → textura dispare la ~20,0 → final rar, sfârșit la 26,82 |
| 32 | intro (0–2,0) → secțiunea principală de la ~2,0 s (se umplu înaltele) → final la 13,9 s |

Ce reiese:
- **Drop-ul vine devreme:** la 1,8–5,9 s de la început în 6 clipuri (21, 24, 26, 27, 30, 32).
- **Finalul e de obicei sec:** ultima tăietură sau micro-rafală pe ultimul downbeat, fără fade (21, 26, 27, 28). Excepții: 32 face fade la negru, imagine și sunet împreună, pe un beat (13,32–13,76), apoi ~0,3 s de negru; 24 taie pe downbeat la logo, iar muzica se stinge în ~1 s.

**Volum:**

| Clip | LUFS integrat | LRA | True peak |
|---|---|---|---|
| 21 | −9,7 | 10,1 | +2,8 dBTP |
| 24 | −14,2 | 5,5 | +0,6 |
| 25 | −11,8 | 4,5 | +0,9 |
| 26 | −12,3 | 3,9 | +0,6 |
| 27 | −14,1 | 4,8 | +0,7 |
| 28 | −6,9 | 6,7 | +2,5 |
| 30 | −14,4 | 9,0 | +1,3 |
| 32 | −10,5 | 3,7 | +1,0 |

Toate 8 trec de 0 dBTP, deci clipesc după recomprimare. kru nu copiază asta: piesa rămâne la −14 LUFS și −1 dBTP, cum face deja `prepare_track.py`.

**Efecte sonore** (whoosh, riser, impact) adăugate peste piesă: n-am găsit niciunul sigur. În 28 apare o măturare care urcă (0–2,6 s, 4–10 kHz), dar poate fi din piesă.

## 3. Tempo și ritmul tăieturilor

**Unde cade tăietura.** Am comparat fiecare tăietură cu cea mai apropiată lovitură puternică din piesă (kick, snare), în fereastra de ±80 ms:
- 102 tăieturi au o lovitură atât de aproape;
- mediana: tăietura vine cu **16 ms înainte** de lovitură;
- 75% sunt la ±40 ms (un cadru);
- în 24, aproape toate sunt la −40 ms (exact un cadru înainte, la 25 fps).

Regula: **tăietura pe lovitură, cel mult un cadru mai devreme, niciodată după.** Clipul 25 (compilație meme) nu urmează regula.

Clipul 30 arată al doilea stil: **doar începuturile de frază sunt pe grilă.** Toate cele 8 începuturi de frază de 2 bare au cea mai mare schimbare a frazei (culoare, flash, titlu, blur) la cel mult 2 frame-uri, de obicei înainte. Insert-urile de 1 frame cad pe snare. Celelalte tăieturi sunt libere: nu sunt mai aproape de beat decât niște momente la întâmplare. 21 face la fel: pe fiecare accent de frază (la 3,0 s) cade un eveniment (micro-rafala de la 7,72, negrul de la 10,72, tăieturile tot mai scurte de la 13,72). 27 taie pe acțiune; muzica e marcată acolo doar de flash-ul drop-ului, de text și de final. Pentru kru alegem primul stil (totul pe beat), cu evenimentele mari pe începuturile de frază.

**Flash-ul de drop din 21 și 27 vine cu 2–4 frame-uri după intrarea basului** (poate intenționat, poate un decalaj audio/video de la recomprimare). În 24, 26 și 28 vine pe lovitură. Pentru kru: tăietura cu 1 frame înainte, vârful flash-ului pe primul frame al cadrului nou.

**Cât ține un cadru.**
- Cadrul normal (fără rafale): **mediana 1,07 beaturi**, quartile 0,77–1,96 (69 de cadre din 24, 26, 28, 30 și 32, cu tempo-urile corectate).
- Pe clip: 28: 0,84; 24: 1,0; 32: 1,3; 26: 1,31; 30: 1,87 beaturi. În groove, 21 ajunge la 0,52 beaturi în medie (160 BPM), iar 27 la 1,48.
- La 120 BPM, 1 beat înseamnă 0,5 s; jumătate din cadre țin între 0,4 și 1 s.

**Rafalele** (cadre de 2–5 frame-uri la rând):

| Clip | Unde | Câte cadre | Frame-uri pe cadru | Legătura cu piesa |
|---|---|---|---|---|
| 21 | 6,00–7,52 | 13 fotografii color diferite | 3, fix | de la drop până cu 4 frame-uri înainte de următorul accent de frază (7,72) |
| 21 | 7,56–8,04 | 6 clipuri video, mono și color alternate | 1–3 | cel mai puternic cadru cu 1 frame înainte de crash-ul de la 7,72 |
| 21 | 13,72–14,00 | 3, apoi un whip din cameră | 3, 2, 1 (tot mai scurte) | ultimul accent de frază |
| 24 | 18,88–19,12 | 2 | 3 | intrarea în breakdown |
| 24 | 14,28–15,04; 25,44–26,04 | 6–8 | 1–8 | jumătatea de beat dinaintea unui flash; intrarea piesei B |
| 28 | 0,80–0,97 | 6 | 1 (negativ, oglindă, caleidoscop) | imediat după primul downbeat |
| 28 | 1,00–1,94 | 9 | 2–4 (medie 3,7) | a doua jumătate a primei măsuri (cârligul) |
| 28 | 9,91–9,98 | 3 | 1 | ultimul downbeat |
| 30 | 0,00–1,04; 2,17–3,50; 8,13–8,97; 12,05–12,72 | 10, 14, 11, 10 (cu clipiri de negru) | 1–6 | începutul fiecărei fraze și bara a doua a primei fraze |
| 32 | 0,76–0,96 | 5 | 1–2 (flash de culoare, apoi dâre de lumină) | primul impact după intro |
| 32 | 3,00–3,80 | 21 (stutter) | 1 (2 cadre în buclă + 1 cadru gri) | 2 beaturi de build, de la beat la beat |

Cel mai des, un cadru de rafală are **3 frame-uri** (~0,1 s), cu variații între 1 și 4. Rafalele de 1 frame sunt variante ale aceluiași cadru (negativ, oglindă, caleidoscop), nu cadre diferite. Rafala nu ține mai mult de ~2 s.

**Ritmul pe secțiuni:**
- **Intro / build:** fie cadre lungi (24: un cadru de 3,8 s; 25: 2,6 s; 27: două cadre de ~2 beaturi, fiecare cu un card de text), fie tăieturi pe fiecare stab, pe material întunecat (21: 14 cadre în 4,9 s; 26: ~1 beat pe cadru).
- **Drop și energie plină:** 1,1–3,2 tăieturi/s.
- **Breakdown:** tăieturile se opresc. În 24, cele 8 s de breakdown sunt 1–2 cadre lungi, întunecate și aproape fără culoare, fără niciun efect.
- **După drop, uneori invers:** în 26, cadrele se lungesc după drop (2,7–3,9 beaturi).
- **Final:** ultima tăietură sau micro-rafala cade pe ultimul downbeat (24: 36,0 s; 28: 9,91 s), ultimele ~5 beaturi accelerează (27: cadre de 5–15 frame-uri; 21: 3, 2, 1 frame-uri) sau ultimul cadru ține lung (32: ~7,5 beaturi, apoi fade).

**Granițele din piesă primesc tăietură.** La schimbările mari măsurate (drop, intrarea în breakdown, revenirea basului, ultimul downbeat), o tăietură cade la cel mult 115 ms de ele, de obicei înainte (−40…−60 ms). Singura excepție: intrarea în breakdown din 24, unde tăietura vine cu 0,54 s înainte.

**Comparat cu kru acum.** `montage.plan_slots` taie la 2, 2, 4, 4, 2, 2, 8 și 4 beaturi (8 cadre în ~14 s, 0,57 tăieturi/s). Referințele taie de **2–5 ori mai des** în secțiunile pline și țin cadre lungi doar în intro, breakdown și final.

## 4. Catalogul de efecte

Fiecare efect are: cum arată, unde apare în referințe (clip: secunde), când se folosește, cum se face (frame-uri și rețeta din `kru-drop-editor.md`) și dacă îl luăm în kru.

### 4.1 Tăieturi

| Efect | Cum arată | Unde | Când | Cum | În kru |
|---|---|---|---|---|---|
| **Tăietura pe lovitură** | tăietură simplă | toate | pe kick, snare sau clap | cu 0–1 frame înainte de lovitură, niciodată după | **da, baza** |
| **Rafala de tăieturi** (rapid cut run) | 4–17 cadre scurte la rând, din clipuri diferite | 21: 6,00–7,52 (13 fotografii × 3 frame-uri), apoi 7,56–8,04; 28: 1,0–1,94; 24: 14,28–15,04; 30 | imediat după drop sau în cârligul de la început | cadre de 3 frame-uri (2–4), cel mult ~2 s | **da, semnătura kru:** același moment real, văzut din 4–8 telefoane |
| **Jump / match cut** | același subiect, în aceeași poziție pe ecran, alt cadraj sau alt moment | 24: 7,76; 10,56 | pe beat-uri neaccentuate | tăietură simplă | **da:** în kru e același moment din alt telefon |
| **Cadrul întunecat dinaintea flash-ului** | cel mai întunecat și static cadru, ținut 0,28–0,6 s | 24: 6,92; 11,40; 27,72; 29,36; 32,68 | jumătatea de beat dinaintea unui accent | alegi după luminozitate (semnalele din `montage.probe`) | **da** |
| **Clipiri de negru** (black blinks) | 1–3 frame-uri negre între cadre, la ~fiecare a doua tăietură; 5–7 frame-uri în pauze | 30: negrul ocupă 15–19% din frazele pline, 10% în cea alb-negru, 53% în fraza de final; 21: 10,72–11,20, 13 frame-uri de negru de la un accent de frază, peste o scădere de bas, apoi intrarea pe jumătatea de beat cu un frame luminos | frazele pline; pauzele mai lungi doar înainte de final | un segment `black` de 1–3 frame-uri | **da, cu măsură** (intră la limita de flash-uri, §7) |
| **Rafală de fotografii** (freeze burst) | 6–7 cadre înghețate, ținute tot mai mult: 1, 1, 2, 3, 4, 5 frame-uri, cu 1 frame negru la mijloc | 30: 2,67–3,46 (de la o bară la snare) | bara a doua a primei fraze | `freeze` pe câte 1 frame din telefoane diferite | **da:** cel mai clar frame din fiecare telefon |
| **Hold lung** | un singur cadru, 2–8 beaturi | intro (24, 25), breakdown (24), după drop (26), final (32) | intro, breakdown, final; uneori imediat după drop, ca contrast | 2–4 beaturi la kru, pe o grilă de beat | **da** |

### 4.2 Lumină

| Efect | Cum arată | Unde | Când | Cum | În kru |
|---|---|---|---|---|---|
| **Flash-cut** | ultimele 1–2 frame-uri ale cadrului care pleacă se luminează, primul frame al celui nou e supraexpus și posterizat (luminanța de 2–3 ori mai mare), apoi 2 frame-uri de decay | 24: pe fiecare al doilea beat (4,96; 6,08; 7,24 …), cel mai tare la 11,68 | pe accente; puterea după lovitură | `flash_ramp` + `flash_cut` (A = 0,5; 0,75 pe cea mai tare lovitură) | **da**, pe drop și pe downbeat-uri; cel mult o dată pe beat-uri alternative |
| **Flash alb** | 1–3 frame-uri albe sau aproape albe | 28: 0,167 (2 frame-uri, ~80% alb); 24: 11,68; 21: 6,00 (1 frame ~70% alb, pe primul frame al rafalei de la drop); 27: 1,80–1,87 (rampă peste tăietură: ~5% și 15% pe ultimele frame-uri ale cadrului vechi, ~40% pe primul frame al celui nou, apoi stins; textul dispare pe vârf) | cea mai tare lovitură, drop-ul | `white_flash` | **da, doar pe drop** |
| **White-out stroboscopic** | zonele luminoase devin albe; alternează alb / imagine spălată la fiecare frame, 5–6 frame-uri; cadrul nou apare din ~50% alb în 2 frame-uri | 28: 2,37–2,57 | în pauza mută dinaintea unui downbeat | `whiteout_strobe` | **da, dacă piesa are o pauză** înainte de drop; altfel `stutter` |
| **Insert luminos de 1 frame** | un frame dintr-un alt cadru, de 2–5 ori mai luminos (sau alb-negru supraexpus) | 30: 1,627; 5,380; 11,178 | pe snare, într-o frază plină | un segment de 1 frame cu `eq=brightness=0.4:saturation=0.3` | **da** |
| **Alb + negru înainte de lovitură** | 2 frame-uri albe plate, 1–2 frame-uri negre, apoi cadrul nou fix pe lovitură | 30: 13,555 → 13,68; la fel la 7,508; 8,800; 19,603 | o schimbare de scenă pe o lovitură tare | segmente `white` 2 + `black` 1–2 | **da, pe drop** |
| **Bandă de bliț din cameră** | 1–2 frame-uri cu o bandă luminoasă rece peste lumina roșie (bliț prins de rolling shutter) | 30: 8,258; 14,890; 17,977 | vin din filmare | le păstrezi la o tăietură, nu le fabrici | da, dacă apar în clipuri |
| **Puls de expunere** | 1 frame mai luminos | 32: 1,24; 1,72 (pe cartonul de titlu) | pe loviturile unui fill de tobe | `eq=brightness` pe 1 frame | da, pe titlu |
| **Light leak** | un frame cald, ars (piersică), care se stinge în cadrul următor | 28: 7,875–8,008 | o dată, într-o secțiune plină | `light_leak` | opțional, cel mult o dată |
| **Lens flare** | dâră orizontală portocalie, 3 frame-uri | 28: 7,775 | — | cere un asset | nu |

### 4.3 Ritm în interiorul cadrului

| Efect | Cum arată | Unde | Când | Cum | În kru |
|---|---|---|---|---|---|
| **Stutter-strobe** | aceleași 2 frame-uri în buclă + 1 frame gri plat (ciclu de 3 frame-uri ≈ o șaisprezecime), ×7 | 32: 3,00–3,80 | 2 beaturi de build, de la beat la beat; iese printr-un dissolve de 1 frame | `stutter` | **da, în build** |
| **Micro-rafală de variante** | 3–6 frame-uri single: negativ, oglindă, caleidoscop, nuanță | 28: 0,80–0,97 și 9,91–9,98 | primul și ultimul downbeat | `negative`, `mirror`, `kaleido` pe câte 1 frame | **da, la drop și la final** |
| **Pe doi** (stepped) | fiecare imagine ținută 2 frame-uri (aspect de 15 fps) | 28: 4,27–4,57 | pe un cadru cu lumini | `on_twos` | rar |
| **Dâre de lumină** | lumini care lasă urme | 28: 0,00–0,13 | deschiderea | `trails` | opțional |
| **Slow motion** | — | nedovedit în nicio referință | — | — | doar pe hold-ul final, dacă rămâne |

### 4.4 Tranziții

| Efect | Cum arată | Unde | Când | Cum | În kru |
|---|---|---|---|---|---|
| **Whip / dâră de mișcare** | 2–4 frame-uri încețoșate pe direcția mișcării | 28: 0,23; 32: 0,80–0,92; 24: același insert de 3 frame-uri o dată pe bară (27,28; 30,60; 33,92) | după un impact sau pe aceeași poziție în fiecare bară | `whip` | **da**, cel mult o dată pe bară |
| **Spin blur de 1 frame** | un vârtej roșu | 30: 23,190 (început de frază) | începutul unei fraze | `zoom_blur` pe 1 frame (aproximare) | da |
| **Light leak spre ultimul cadru** | 2 frame-uri de val roz-roșu, cu dâră diagonală și cadrul vechi slab vizibil | 30: 25,902 (ultimul snare) | intrarea în cadrul final | `light_leak` pe primele 2 frame-uri ale cadrului final | da |
| **Zoom blur + cadru alb** | 2 frame-uri de zoom radial, 1 frame alb, 1 frame de zoom pe cadrul nou | 24: 25,52–25,64 | intrarea unei secțiuni noi, ~2 șaisprezecimi înainte de downbeat | `zoom_blur` + `white_flash` (aproximare) | da, înainte de drop |
| **Glitch-uri** | posterize (3 frame-uri), pixelate (2–3), stretch orizontal (6), datamosh (8) | 28: 5,34; 6,44; 9,38; 6,0 | în secțiunile pline, unul la 1–1,5 s, mereu terminat pe o tăietură pe grilă | `posterize`, `pixelate`; datamosh nu se face simplu în ffmpeg | cu măsură: cel mult unul pe bară, fără datamosh |
| **Split 2-up** | două imagini una lângă alta, 7–8 frame-uri | 24: 14,76; 25,72 (două copii ale aceluiași clip) | jumătatea de beat dinaintea unui accent | `two_up` | **da, adaptat:** două telefoane diferite, același moment, sus și jos |
| **Fade la negru** | imaginea și sunetul se sting împreună într-un beat, apoi ~0,3 s de negru | 32: 13,32–13,76 | finalul | `fade_out` | doar dacă exportul nu se vede în buclă |
| **Decupaj de subiect peste cadrul vechi** | oamenii din clipul următor, decupați, apar peste clipul curent înainte de tăietură | 24: de 7 ori, 3–14 frame-uri | — | cere segmentare de persoane | **nu** (Art. 9.5, regula 3 a agentului) |
| **Split-blend** | jumătate sus clipul nou, jos amestec cu cel vechi | 24: 10,84 | — | — | nu (încredere medie) |

### 4.5 Culoare

| Efect | Cum arată | Unde | Când | Cum | În kru |
|---|---|---|---|---|---|
| **Fără culoare în build, culoare pe drop** | intro întunecat sau mono, drop-ul aduce materialul cel mai colorat | 21: intro de clipuri întunecate și mono, rafala de la drop are saturația cea mai mare (10–20 față de 1–6); 32: fundalul titlului alb-negru până la 1,80 | build-ul, apoi drop-ul | `bw` pe build, `bw_to_color` pe cadrul drop-ului; sau clipurile cele mai colorate puse în rafala de la drop | **da** (nicio referință nu face exact trecerea cu un efect; 21 o face prin alegerea clipurilor) |
| **Clipuri mono și color alternate** | night-vision, alb-negru, sepia și color, clip cu clip | 21: în tot clipul, mai ales micro-rafala 7,56–8,04 | o micro-rafală | `bw` pe fiecare al doilea slot | opțional |
| **Look global rece, desaturat** | tot clipul aproape gri (saturația 1–2), negrul ușor ridicat (luminanța ~29 în loc de 16), culoare doar din lumini | 27 | — | — | nu: telefoanele fanilor dau culoare, iar negrul rămâne negru |
| **O frază întreagă alb-negru** | exact o frază de 2 bare fără culoare, cu tăieturile la jumătate; culoarea revine pe începutul frazei următoare, pe un frame de whip | 30: 4,42–8,13 (fraza cu basul cel mai gros); din nou 9,68–11,97 | o secțiune care trebuie să se distingă | `bw` pe toate cadrele frazei | da, ca alternativă |
| **Colour pop** | același cadru, color, 3 frame-uri, în mijlocul alb-negrului | 30: 11,053 (pe snare) | pe o lovitură din fraza alb-negru | `bw_to_color` pe 3 frame-uri | da |
| **Izolare de culoare** | fundal alb-negru, titlu colorat | 32: 0,96–1,80 | cartonul de titlu, în build | `bw` + titlul ca PNG suprapus | **da, pentru titlul kru** |
| **Nuanță schimbată la fiecare tăietură** | roz ↔ verde, look de cameră veche | 26 | — | — | nu |

### 4.6 Text și grafică

| Efect | Cum arată | Unde | Când | În kru |
|---|---|---|---|---|
| **Carton de titlu** | un singur cuvânt mare, static, centrat, ~60% din lățime, pe fundal alb-negru; pulsuri pe fill, iar pe ultimul frame imaginea se inversează | 32: 0,96–1,80 | în build, dispare înainte de secțiunea principală | **da**, cu titlul kru existent, scurtat (§6) |
| **Titlu pe negru** | text mic, alb, centrat (~15% din lățime), peste negru 31 de frame-uri, apoi se stinge în ~6 frame-uri | 30: 19,437–22,44 | ultimele două fraze | da, ca variantă de final (wordmark-ul kru pe negru) |
| **Carduri de text în intro** | două carduri albe, statice, centrate, de câte ~2 beaturi: întâi o linie mică, apoi un titlu mare; textul se schimbă la 1 frame după tăietură și dispare pe vârful flash-ului de drop | 27: 0–0,90; 0,93–1,83 | intro-ul fără bas | **da**: așa intră titlul kru și așa dispare pe drop |
| **Credit la final** | o linie mică, centrată, peste ultimul cadru sau pe negru | 30: 25,90–26,82; 21: 14,28–14,76 (pe negru, 13 frame-uri, apoi 9 frame-uri de negru) | ultima ~0,9 s | eticheta „AI edit” e deja acolo; nu mai adăugăm nume |
| **Caption peste primul cadru** | text care explică clipul, peste un cadru ținut 2,6 s | 25: 0–2,64 | cârligul unui clip-meme | nu |
| **Mâzgăleli desenate** | linii neon redesenate la 2 frame-uri | 28: 0,37–0,77 | — | nu (cere animație desenată) |
| **Logo animat la final** | logo pe negru, squash 3 frame-uri, overshoot 2, se așază în 8, ținut 1,5 s | 24: 36,0 (logo-ul creatorului) | ultimul downbeat | **ideea, cu wordmark-ul kru** (nu logo-ul din referință) |

## 5. Culoare și textură

Măsurat în CIE Lab, pe partea utilă, la 3 cadre/s:

| Clip | L* mediu | Contrast (std L*) | Pixeli sub L*10 | Croma în tonuri medii (L* 15–55) | Nuanțele dominante |
|---|---|---|---|---|---|
| 21 | 18 | 15 | 50% | 9–12 | portocaliu, roșu |
| 24 | 14 | 17 | 60% | 24–28 | magenta, roșu, mov |
| 25 | 10 | 12 | 60% | 20–41 | mov, violet |
| 26 | 44 | 27 | 0% | 7–12 | roșu, verde |
| 27 | 9 | 11 | 90% | 5–7 (aproape monocrom, albăstrui) | albastru, violet |
| 28 | 21 | 22 | 50% | 25–41 | mov, portocaliu |
| 30 | 7 | 8 | 80% | 18–32 | portocaliu |
| 32 | 19 | 12 | 30% | 49–74 | portocaliu, roșu |

Ce reiese:
- **Negrul rămâne negru.** Umbrele au croma 1–6 (neutre), iar 30–90% din pixeli sunt sub L*10. Nimeni nu ridică negrul în gri; doar 27 îl ridică ușor (luminanța ~29 în loc de 16).
- **Culoarea stă în lumina de scenă, în tonurile medii.** Highlight-urile sunt aproape albe (croma 0–13).
- **Nu există o dominantă globală** (LUT colorat). Culoarea vine din lumini. Excepția e 32, foarte saturat cald: poate grade, poate lumina din sală.
- **Alb-negrul e rar și mereu legat de structură:**
  - 21: clipuri mono (night-vision, alb-negru, sepia) alternate cu clipuri color; rafala de la drop are materialul cel mai colorat;
  - 27 nu are alb-negru ca efect: tot clipul e gri-rece (saturația 1–2), iar culoarea vine doar din lumini. Grade sau camera, nu se poate spune;
  - 32: 0,96–1,80 s, fundalul cartonului de titlu e alb-negru, iar titlul e roșu (izolare de culoare), pe fill-ul de tobe dinaintea secțiunii principale.

  Celelalte porțiuni „gri” din măsurătoarea brută erau cadre foarte întunecate, flash-uri albe sau logo-ul de pe negru de la finalul lui 24.
- **Cadrele întunecate sunt folosite ca unealtă:** în 24, înaintea fiecărui flash mare vine cel mai întunecat și mai static cadru, ținut 0,28–0,6 s, ca saltul întuneric → lumină să lovească mai tare.
- **26 e excepția:** cadre luminoase, cu bliț, look de cameră digitală veche (saturație mică, granulație, focus moale) și nuanța schimbată la fiecare tăietură (roz ↔ verde). Nu se potrivește cu un DROP filmat cu telefonul în sală.

Pentru kru: gradul de acum (`eq=contrast=1.06:saturation=1.18` + vinietă) se potrivește. Nu ridicăm negrul și nu punem LUT colorat.

## 6. Text

- **Textul e puțin.** 5 din 8 clipuri au text adăugat, mereu static:
  - 32: un singur cuvânt mare, static, centrat, roșu pe fundal alb-negru, în build (0,96–1,80 s);
  - 30: un titlu mic, alb, pe negru, aproape de final;
  - 25: un caption de meme peste primul cadru;
  - 27: două carduri în intro, o linie mică și apoi un titlu mare, de câte ~2 beaturi; titlul dispare pe vârful flash-ului de drop;
  - 21: logo-ul și creditul creatorului, pe negru, la început și la final.
- **Niciunul nu animă literele una câte una** (typewriter). Textul apare tăiat pe un eveniment și dispare pe altul.
- **Pentru kru:**
  - titlul (numele evenimentului) cât mai scurt, 1–2 cuvinte, static, doar în build; dispare pe drop, ideal pe vârful flash-ului (ca în 27);
  - pe fundal alb-negru întunecat, cuvântul evidențiat în `punk` merge (contrast 15,5:1 pe negru); fonturi și culori doar din `vault/design/`;
  - dacă typewriter-ul rămâne, se termină în ≤ 0,5 s;
  - eticheta „AI edit” stă pe ecran de la primul la ultimul frame (Art. 9.2);
  - opțional, la final: wordmark-ul kru pe negru, cu pop-ul din 24 (squash 3 frame-uri, overshoot 2, așezare 8), doar dacă exportul nu se vede în buclă.

## 7. Ce nu luăm din referințe și limita de flash-uri

**Limita de flash-uri.** Un montaj kru rulează pe proiector, în fața juriului, și pe telefoanele fanilor.
- Limita e de cel mult **3 flash-uri în orice secundă** (WCAG 2.3.1).
- Am măsurat referințele cu `flashcheck.py` (luminanța medie pe frame, schimbări de ≥ 20 niveluri, cea mai rea fereastră de 1 s):

| Clip | Cea mai rea secundă | Flash-uri/s | Ce o produce |
|---|---|---|---|
| 21 | de la 12,8 s | 7,5 | clipuri luminate de stroboscopul din sală, apoi tăieturi de 3, 2 și 1 frame-uri |
| 24 | de la 16,76 s | 6,0 | lumina roz care pâlpâie în club |
| 26 | de la 0,6 s | 1,0 | ok |
| 28 | de la 1,67 s | 5,0 | rafala din cârlig |
| 30 | de la 1,92 s | 5,5 | clipirile de negru și fotografiile cu bliț |
| 32 | de la 5,84 s | 8,0 | stroboscopul din sală |

- Concluzia: și filmarea brută din club depășește limita. Agentul verifică montajul randat, nu doar efectele puse de el.
- La `FAIL` scoate întâi efectele din fereastra respectivă (negativ, clipiri de negru, flash-uri), apoi schimbă cadrul.
- `flashcheck.py` e un indicator aproximativ (luminanța medie, nu luminanța relativă pe suprafață). Înainte de o difuzare publică se trece printr-un verificator real (PEAT sau Harding).

**Nu luăm din referințe:**
- Watermark-urile și end card-urile de platformă, cu tot cu sunetul lor de final.
- Numele de utilizator, numele de locuri și orice text de pe ecran din clipuri.
- Oamenii, cadrele și muzica din clipuri. kru folosește doar clipurile fanilor și piesa lui.
- Clipping-ul (true peak peste 0 dBTP).

## 8. Rețeta pentru un DROP kru de 15 s

Pe piesa de acum: 123,58 BPM, un beat = 0,486 s, o bară = 1,942 s. 7 bare = 13,59 s (8 bare ar trece de 15 s). Tăieturile cad pe beat, cu cel mult un frame (33 ms) înainte.

| Bara | Timp | Secțiune | Cadre | Efecte |
|---|---|---|---|---|
| 1 | 0–1,94 | **build** | un cadru de 2 beaturi, apoi unul de 1 beat; ultimul beat e `stutter` (sau `whiteout_strobe`, dacă piesa are o pauză înainte de drop) | `bw` pe toată bara; titlul static, scurt |
| 2 (downbeat) | 1,94 | **DROP** | tăietura pe downbeat | `bw_to_color`, `flash_cut` cu A = 0,75 (sau `white` 2 + `black` 1 chiar înainte) |
| 2 | 1,94–3,88 | plin | micro-rafală de 4–6 frame-uri single din telefoane diferite (cel mult un `negative`), apoi cadre de 1 beat | — |
| 3–4 | 3,88–7,77 | plin | cadre de 1 beat; în bara 4, o rafală de 6–8 cadre × 3 frame-uri: același moment, telefoane diferite | `flash_cut` A = 0,5 pe downbeat-ul barei 3 (început de frază); un insert luminos de 1 frame pe un beat 3; cel mult o tranziție pe bară (`whip` sau `pixelate`); cel mai întunecat cadru înaintea fiecărui flash |
| 5 | 7,77–9,71 | plin | cadre de 1 beat; `two_up` (2 telefoane, sus și jos) pe jumătatea de beat dinaintea barei 6 | `flash_cut` pe downbeat (început de frază) |
| 6 | 9,71–11,65 | respiro | 2 cadre de câte 2 beaturi | fără efecte |
| 7 | 11,65–13,59 | final | micro-rafală de 3 frame-uri pe downbeat, apoi un cadru ținut până la capăt; tăietura finală pe linia de bară | fără fade, dacă exportul se vede în buclă |

Cu puține clipuri:
- **2–3 clipuri:** cadre de 2 beaturi în secțiunile pline și fără rafale, doar `stutter`;
- **4–6 clipuri:** ca mai sus, rafalele cu 4 cadre;
- **7 clipuri sau mai multe:** rețeta întreagă.

Același clip nu apare de două ori la rând.

### 8.1 Varianta aleasă: „3·2·1 DROP” (12 dec)

Dan a ales-o dintre 8 montaje de test, făcute pe filmări din club și pe Regina (90 BPM). Ideea: pe ecran apare numărătoarea din aplicație, beat cu beat, iar drop-ul vine pe un flash real din sală.

- **Unde pornește piesa:** cu o bară înainte de un drop (basul crește cu ≥ 6 dB). Drop-ul cade pe beat-ul 4, adică la 2,67 s la 90 BPM.
- **Lungimea:** 5 bare = 13,33 s. La 90 BPM, un beat = 20 de frame-uri, iar o șaisprezecime = 5.
- **La alt tempo** păstrezi beat-urile și recalculezi frame-urile.

| Beat | Timp | Frame-uri | Ce | Efecte |
|---|---|---|---|---|
| 0 | 0,00 | 20 | cadru alb-negru | chip „3”, rotit −4° |
| 1 | 0,67 | 20 | alt cadru alb-negru | chip „2”, rotit +3° |
| 2 | 1,33 | 20 | alt cadru alb-negru | chip „1”, rotit −5° |
| 3 | 2,00 | 17 + 3 | buclă de stutter pe o șaisprezecime (5 frame-uri), apoi 3 frame-uri negre | alb-negru; stickerul DROP, rotit −5° |
| 4 (drop) | 2,67 | 20 | un cadru cu un flash real din sală, unul singur în beat | culoarea revine; `punch` (zoom de 1,14×, care se stinge) |
| 5 | 3,33 | 1 + 1 + 1, apoi 3 × 5 + 2 | micro-rafală (negativ, oglindă, caleidoscop), apoi rafala de telefoane, câte 3 frame-uri | — |
| 6–10 | 4,00–7,33 | câte 20 | cadre de 1 beat: mâini, telefoane, scena | — |
| 11 (snare) | 7,33 | 1 + 19 | un frame luminos din alt telefon, apoi un cadru stabil | `bright_insert` |
| 12 | 8,00 | 1, 1, 2, 3, 1, 4, 8 | rafală de fotografii (cadre înghețate) | luminozități apropiate |
| 13 | 8,67 | 20 | cadru de 1 beat | — |
| 14 | 9,33 | 32 | hold pe un cadru stabil | — |
| 15,6 | 10,40 | 8 | artistul sus, un telefon care filmează jos | `two_up` |
| 16 (final) | 10,67 | 1 + 1 + 1, apoi 57 | micro-rafală (oglindă, caleidoscop, simplu), apoi hold | — |
| 19 | 12,67 | 20 | wordmark-ul „kru.” pe negru | squash 3 frame-uri, overshoot 2 |

**Chip-urile 3·2·1:** fundal `punk`, cifra `ink`, Bricolage, cu radius de pastilă. Au ~330 px lățime pe cadrul de 1080 și sunt centrate. Le randezi ca PNG (ffmpeg-ul de aici nu are `drawtext`) și le pui cu `overlay`, ca stickerul DROP. Nu pui cifra lime direct pe imagine: zonele deschise din cadru o fac ilizibilă (1,2:1, vezi design system).

**Ce am învățat la randare.** Pe testul din 12 dec, toate cele 8 montaje au picat întâi limita de flash-uri (§7). Regulile de mai jos le-au adus sub limită:
- **Stroboscopul din club** schimbă lumina pe fiecare beat. Pentru hold-uri și cadrele de 1 beat alegi bucăți stabile: pe 0,7 s, nicio schimbare de ≥ 12 niveluri de luminanță și o diferență de cel mult 15 între cel mai luminos și cel mai întunecat frame.
- **Pe drop:** un cadru cu un singur flash. Unul cu două flash-uri în același beat dă singur 4 schimbări.
- **Bucla de stutter:** fără frame-ul gri din referință. Cele 5 frame-uri din buclă trebuie să aibă luminanțe apropiate (diferență de cel mult 15): un frame întunecat repetat în buclă devine stroboscop.
- **Rafala de fotografii:** cadre cu luminanța medie apropiată (în ±20). Frame-ul negru din mijloc rămâne doar dacă vecinii lui nu sunt luminoși.
- **Două explozii de lumină** (flash real, insert luminos, un cadru alb) nu stau una lângă alta.
- **White-out-ul:** doar 2 frame-uri, nu alternanța de 6 din §4.2.

Rezultatul final: 3 flash-uri/s în cea mai rea secundă (la limită), −13,5 LUFS, 16 MB. Kick-urile cad la 0–13 ms după tăieturi; doar unul cade cu 27 ms înaintea tăieturii.

### 8.2 Cele mai bune: D4 și D7, și cum s-au făcut (12 dec)

D4 („321 whip”) și D7 („321 accelerat”) sunt cele două montaje alese de Dan în runda a patra. Amândouă pornesc de la D2 (§8.1). Mai jos e tot procesul, ca să poată fi refăcut.

**1. Cerința.** Primele 4 montaje (tăiate dintr-un montaj public) au fost respinse ca „meaningless”. De atunci, fiecare montaj trebuie:
- să aibă o idee sau să fie pe beat;
- să folosească efectele din referințe (§4);
- să fie tăiat din filmările lui Dan de la concert.

**2. Materialul.**
- **Filmările:** două clipuri verticale de la concertul Noua Unspe, 1080×1920, 30 fps: unul de 86,6 s și unul de 26,5 s. Ce se vede: telefoane ridicate, scena cu ecranul „NOUA UNSPE”, mâini, un selfie de grup (filmat cu telefonul întors, îndreptat cu `transpose=2`).
- **Harta cadrelor:** foi de cadre la 3 fps pentru conținut și luminanța medie a fiecărui frame (`signalstats`) pentru lumină.
- **Evenimentele de imagine,** fixate pe frame:
  - luminile din club schimbă culoarea o dată pe beat, la ~90 BPM;
  - flash-uri reale: unul singur sau două la rând;
  - explozii de lumină de pe ecranele telefoanelor;
  - mișcările bruște ale camerei (whip).
- **Filmările nu intră în repo:** apar oameni reali.

**3. Muzica.**
- Piese de la artistul din filmări: Regina (90,0 BPM) și Zodiac (89,9 BPM). Luminile din club bat pe același tempo, deci tăieturile pe beat cad și pe schimbările de lumină.
- La 90 BPM, un beat are exact 20 de frame-uri, o bară 80, iar 5 bare fac 13,33 s.
- Harta piesei, bară cu bară (basul sub 150 Hz, pauzele):
  - drop-uri în Regina la 2,704 s, 56,04 s, 88,04 s și 109,37 s;
  - o pauză aproape mută la 98,45–98,70 s;
  - Zodiac e plată, fără drop.
- Kick-ul cade pe beat-urile 1, 3 și pe „și”-ul lui 3, iar snare-ul pe 2 și 4.
- Fiecare montaj pornește cu o bară înaintea unui drop, deci drop-ul cade la 2,67 s.

**4. Rundele.**

| Runda | Montaje | Ales |
|---|---|---|
| 2 | A telefoanele din sală, B selfie-ul, C luminile pe beat, D efectele de drop | A și D |
| 3 | A2 zoom în telefon, A3 grila de telefoane, D2 3·2·1, D3 whip-urile camerei | D2 |
| 4 | D4 = D2 + D3, D5 3·2·1 pe breakdown, D6 3·2·1 în telefon, D7 3·2·1 accelerat | **D4 și D7** |

**5. D4 – 321 whip** (Regina de la 106,70 s, drop-ul la 109,37 s). Ideea: numărătoarea din aplicație, apoi energia drop-ului ținută pe începutul măsurilor.

| Beat | Frame-uri | Ce | De ce |
|---|---|---|---|
| 0–2 | 3 × 20 | chip-urile „3”, „2”, „1” peste scena alb-negru | numărătoarea din aplicație; chip-ul apare cu un pop (squash 3 frame-uri, overshoot 2), fix pe kick |
| 3 | 17 + 3 | bucla de stutter pe o șaisprezecime, cu stickerul DROP, apoi 3 frame-uri negre | tensiunea dinaintea drop-ului; negrul face flash-ul să lovească mai tare |
| 4 (drop) | 20 | flash-ul real din sală, cu `punch` | drop-ul e un eveniment real, nu un efect |
| 5 | 3 + 15 + 2 | negativ, oglindă, caleidoscop (câte 1 frame), apoi 5 telefoane × 3 frame-uri | micro-rafala din referințe, apoi „același moment, alte telefoane” |
| 6–7 | 20 + 17 + 3 | mâini sus, apoi un whip real al camerei | whip-ul intră pe începutul măsurii 3 |
| 8–9 | 18 + 2 + 20 | 2 frame-uri negre, apoi o explozie reală de lumină | cadrul întunecat dinaintea flash-ului (§4.1) |
| 10–11 | 17 + 3, 1 + 19 | glitch pixelat de 3 frame-uri, un frame luminos pe snare | un singur glitch pe măsură |
| 12 | 1, 1, 2, 3, 1, 4, 8 | rafala de fotografii înghețate | pe începutul măsurii 4 |
| 13–15 | 20, 17 + 3, 12 + 8 | al doilea whip real, apoi artistul sus și un telefon jos | split-ul pe jumătatea de beat dinaintea măsurii 5 |
| 16–19 | 3 + 57, 20 | micro-rafală, hold, apoi „kru.” | finalul |

**6. D7 – 321 accelerat** (Regina de la început, drop-ul la 2,70 s). Ideea: numărătoarea se grăbește ca un build: fiecare cifră ține jumătate cât cea dinainte.

| Beat | Frame-uri | Ce | De ce |
|---|---|---|---|
| 0–1 | 40 | „3” peste telefoane, alb-negru | 2 beat-uri |
| 2 | 20 | „2” | 1 beat |
| 3 | 10 + 10 | „1”, apoi DROP, peste aceeași buclă de 5 frame-uri | o jumătate și un sfert de beat; bucla rulează continuu, fără negru |
| 4 (drop) | 20 | lumina care se face galbenă, cu flash 0,75 și `punch` | drop-ul cade pe schimbarea reală de lumină |
| 5 | 3 + 15 + 2 | micro-rafală și rafala de telefoane | ca în D4 |
| 6–15 | | aceeași schemă ca D4: whip, negru și explozie de lumină, pixel, fotografii înghețate, al doilea whip, split | — |
| 16–19 | 3 + 57, 20 | micro-rafală, hold pe ecranul unui telefon, „kru.” | finalul rămâne pe telefon, ideea kru |

**7. Cum se randează.**
- Fiecare cadru e un segment ffmpeg separat:
  - 1080×1920, 30 fps;
  - grade `eq=contrast=1.06:saturation=1.18` și `vignette=PI/5`;
  - alb-negru `hue=s=0,eq=contrast=1.12`;
  - lungimea în frame-uri: `round(poziție_în_beats × 20)`, ca să nu se adune erori de rotunjire.
- Segmentele se lipesc cu concat. Eticheta „AI edit” e la (90, 280) de la primul la ultimul frame.
- Piesa începe cu o jumătate de frame mai devreme, ca tăietura să cadă chiar înaintea loviturii. Are fade de 20 ms la intrare și 80 ms la ieșire, `loudnorm=I=-14:TP=-1.5`, apoi H.264 CRF 18 și AAC 192 kb/s.
- Textul (chip-urile, DROP, „kru.”) e randat ca PNG: ffmpeg-ul de aici nu are `drawtext`.
- Lângă fiecare video se scrie EDL-ul (JSON): fiecare cadru cu timpul, numărul de frame-uri, beat-ul și efectele.

**8. Verificarea și ce a picat.**
- La fiecare montaj: `flashcheck.py`, kick-urile față de tăieturi, `ebur128`, durata video = durata audio și foi de cadre la 6 fps, plus frame cu frame pe drop.
- Ce a picat pe drum (D4 a trecut din prima):
  - în D5, drop-ul era pe o explozie care pâlpâie, cu negativul imediat după;
  - în D7, cifra „1” sărea înapoi la începutul buclei, iar negrul dinaintea flash-ului adăuga 2 schimbări.
- Reparațiile:
  - drop-ul mutat pe un flash simplu;
  - „1” și DROP pe aceeași buclă de 5 frame-uri (10 frame-uri = 2 bucle), fără negru.
- Rezultat:
  - D4: 3 flash-uri/s în cea mai rea secundă, −13,5 LUFS, 16 MB;
  - D7: 3 flash-uri/s, −14,3 LUFS, 16,7 MB;
  - la amândouă, kick-urile cad la 0–13 ms după tăieturi, cu o singură excepție, la −27 ms.
- **Neverificat:** nimeni nu le-a ascultat cu atenție cap-coadă. Flash-urile nu au trecut printr-un test PEAT. În D7, cadrul cu „3” se întunecă la mijloc (așa e filmarea).

### 8.3 Stilul ales din runda a cincea: E4 „Kinetic” (12 dec)

**Runda.** Dan a cerut 4 stiluri noi, la aceeași calitate ca D4 și D7: E1 Velocity (încetinitor pe lovituri), E2 Shake (cadrul tremură pe kick, culorile se despart pe snare), E3 Amintire (cadre ca poze printate, aruncate pe un teanc) și E4 Kinetic. Dan a ales **E4**.

**Ideea.** Textul spune ce face kru: „ONE MOMENT. EVERY ANGLE.”, câte un cuvânt pe beat, pe build. Pe drop, montajul arată exact asta: același moment, filmat de toate telefoanele din sală. Cuvintele sunt în engleză, ca restul aplicației, și nu sunt din piesă: versurile nu se copiază.

**Pe beat-uri** (Regina de la început, drop-ul la 2,70 s; cadrul cu nume ca „L13.0” = clipul lung, de la secunda 13,0, iar „S” = clipul scurt):

| Beat | Frame-uri | Ce | De ce |
|---|---|---|---|
| 0 | 20 | „ONE”, peste L13.0 alb-negru (telefon ridicat în fața scenei) | primul cuvânt, pe primul kick |
| 1 | 20 | „MOMENT.”, peste S2.4 (mâini și telefoane) | — |
| 2 | 20 | „EVERY”, peste S9.0 (scena) | — |
| 3 | 17 + 3 | „ANGLE.” roșu, peste bucla de stutter L3.5 (5 frame-uri), apoi 3 frame-uri negre | singurul cuvânt colorat e ultimul, fix înainte de drop |
| 4 (drop) | 20 | L11.7: lumina se face galbenă, cu flash 0,75 și `punch` | „every angle” începe pe o lovitură reală de lumină |
| 5 | 3 × 6 + 2 | 7 unghiuri diferite, câte 3 frame-uri | textul de pe build, arătat |
| 6–7 | 20, 20 | L12.333, apoi explozia de lumină de pe ecranul unui telefon (S13.333) | — |
| 8–11 | 20 fiecare | grilă 2×2 de telefoane, L13.6, grilă de 3 telefoane una sub alta, L17.5 cu whiteout de 2 frame-uri la final | toate unghiurile odată |
| 12 | 1, 1, 2, 3, 1, 4, 8 | rafala de fotografii înghețate (`frz_phones`) | pe începutul măsurii 4 |
| 13–15 | 20, 20, 12 + 8 | L23.7, L20.3, L19.7, apoi split pe două (S4.0 sus, L15.6 jos) | — |
| 16–18 | 1 + 1 + 1 + 57 | oglindă, caleidoscop, un frame simplu, apoi hold pe ecranul unui telefon (S19.0) | finalul rămâne pe telefon |
| 19 | 20 | „kru.” | — |

**Cum arată cuvintele.**
- Fiecare cuvânt e un PNG cu Bricolage Bold în `snow`; „ANGLE.” e în `red`.
- Mărimea pe ecran e fixă, aleasă după cel mai lung cuvânt: „MOMENT.” are 820 px din 1080, iar celelalte au aceeași înălțime a literelor.
- Cuvântul apare cu un pop: pornește de la 0,55 din mărime, crește la 0,85 în 3 frame-uri, trece de mărimea finală (1,12, apoi 1,08) și se așază, după care crește încet până la sfârșitul beat-ului (+0,4% pe frame), ca să nu stea înghețat.
- Pe beat-urile cu text, filmarea e alb-negru, iar peste mijlocul cadrului e o bandă `black` (#0E0E0E) de 300 px, la 60%. Fără ea, cuvintele albe nu se citesc pe ecranul alb al scenei.

**Ce a picat la prima randare și cum s-a reparat.**
- Literele de la margini erau tăiate: „MOMENT.” apărea ca „VIOMENT”, iar „O” din „ONE” era tăiat pe jumătate. Cauza era un bug în builder, nu mărimea cuvintelor: la `rotate`, cutia se calcula cu `ow=rotw(iw):oh=roth(ih)`, adică lățimea imaginii era citită ca unghi în radiani. Corect e `ow=rotw(UNGHI):oh=roth(UNGHI)`, cu același unghi ca la rotire. Bug-ul a apărut după runda a cincea, la „FILMED BY”, din care se vedea doar „LMED B”. După reparație, E4 a fost randat din nou.
- Pe lângă asta, cuvintele au fost micșorate cu același factor (0,836), ca „MOMENT.” să rămână sub ~830 px. Cu overshoot-ul (1,12) și creșterea (până la 1,06), un cuvânt mai lat ajunge la marginea cadrului.
- „EVERY” nu se citea pe ecranul alb al scenei, iar o simplă întunecare a imaginii (−0,16) n-a ajuns. Soluția a fost banda.
- Primul cadru (L0.3) se întuneca până la negru la jumătatea beat-ului (aceeași problemă ca la „3” din D7). A fost înlocuit cu L13.0, care e stabil.

**Rezultat.**
- 6 schimbări de luminozitate în cea mai rea fereastră (la limită).
- Kick-urile cad la 0–13 ms după tăieturi, cu două excepții: −27 ms și −7 ms.
- −14,3 LUFS, 16,5 MB, 13,33 s.

**Neverificat:** nu l-a ascultat nimeni cap-coadă, iar contrastul textului roșu pe bandă e măsurat doar cu ochiul.

### 8.4 Varianta aleasă acum: E8 „Poveste” (13 dec)

**Runda a șasea.** Patru variante din E4:
- E5 Stivă: cuvintele rămân pe ecran, rând sub rând.
- E6 Zoom: ultimul cuvânt se repede spre cameră, până în punct, și ecranul se face roșu înainte de drop.
- E7 Accelerat: cuvintele au ritmul din D7.
- E8 Poveste: fraza continuă și după drop.

Dan a lăsat alegerea la Claude. **Am ales E8.** E rețeta implicită pentru agent, în locul lui „3·2·1 DROP” (§8.1), care rămâne a doua variantă.

**De ce E8.**
- Are cel mai mult sens: montajul spune ce face kru, de la început până la sfârșit. „ONE MOMENT. EVERY ANGLE.”, drop-ul arată toate telefoanele, apoi „FILMED BY” și „THE CROWD.”, pe începutul măsurilor 3 și 4.
- Textul e adevărat pentru orice DROP, cu orice filmări, deci agentul îl poate folosi fără să-l schimbe. Caption-ul de postat rămâne separat.
- Păstrează stilul E4, pe care l-a ales Dan.
- E6 (zoom-ul) are cel mai puternic moment de drop. Rămâne varianta pentru o piesă cu drop foarte tare.

**Pe beat-uri** (Regina de la 53,37 s, drop-ul la 56,04 s; cadrele ca în §8.3):

| Beat | Frame-uri | Ce |
|---|---|---|
| 0–3 | 20, 20, 20, 17 + 3 | build-ul din E4: „ONE”, „MOMENT.”, „EVERY”, „ANGLE.” (roșu, pe bucla de stutter), apoi 3 frame-uri negre |
| 4 (drop) | 20 | L11.7, lumina se face galbenă, cu flash 0,75 și `punch` |
| 5 | 3 × 6 + 2 | 7 unghiuri diferite |
| 6–7 | 20, 20 | L12.333, apoi explozia de lumină de pe ecranul unui telefon (S13.333) |
| 8 (măsura 3) | 20 | **„FILMED BY”**, peste L13.6 color (telefon ridicat), cu pop |
| 9–11 | 20 fiecare | grilă 2×2 de telefoane, grilă de 3 telefoane, L17.5 cu whiteout de 2 frame-uri |
| 12 (măsura 4) | 1, 1, 2, 3, 1, 4, 8 | **„THE CROWD.”** stă fix, fără pop, cât se schimbă dedesubt cele 7 poze înghețate |
| 13–15 | 20, 20, 12 + 8 | L23.7, L20.3, L19.7, apoi split pe două |
| 16–18 | 1 + 1 + 1 + 57 | oglindă, caleidoscop, un frame simplu, apoi hold pe ecranul unui telefon |
| 19 | 20 | „kru.” |

**Textul după drop.**
- „FILMED BY” și „THE CROWD.” au câte 800 px, în `snow`, pe aceeași bandă `black` de 300 px, la 60%.
- „THE CROWD.” nu are pop, pentru că primul cadru de sub el durează un singur frame. Cuvântul fix, cu pozele care se schimbă dedesubt, e chiar efectul.

**Rezultat** (după reparația `rotw` din §8.3):
- 6 schimbări de luminozitate în cea mai rea fereastră, la 11,70 s (la limită).
- Kick-urile cad la 0–20 ms după tăieturi.
- −13,3 LUFS, 16,5 MB, 13,33 s.

**Neverificat:**
- nu l-a ascultat nimeni cap-coadă;
- „THE CROWD.” apare peste fețe din sală. Într-un DROP real, acolo sunt fanii care au acceptat „Your clip may appear in this drop's public video”;
- montajul e făcut din filmările lui Dan, nu din clipuri de DROP filmate în același timp de mai multe telefoane.

**Exemplele, la calitate maximă:** `drop-editor/examples/E8-poveste-hq.mp4` (stilul ales) și `E6-zoom-hq.mp4` (locul 2), făcute cu `python3 drop-editor/reference/build.py --hq`. În ele apar oameni reali din sală; Dan a decis pe 13 dec să le urce în repo-ul public. Rămân în istoricul git chiar dacă fișierele se șterg mai târziu.

## 9. Ce propunem pentru pipeline-ul AI (`scripts/ai/`)

Zona e a owner-ului AI: Dan îi trimite propunerea în chatul echipei, iar AI decide ce intră.

| Acum | Propunere | De ce |
|---|---|---|
| `montage.plan_slots` și `styles`: stilul vechi, fără text | **Kinetic E8 „Poveste”** (§8.4): tabelul pe beat-uri din `kru-drop-editor.md`, cu regula pentru puține telefoane; 3·2·1 DROP (§8.1) ca alternativă. Builder-ul de referință, cu imaginile cuvintelor, e în `drop-editor/reference/` | stilul ales pe 13 dec; rândurile de mai jos rămân valabile și în el |
| `montage.plan_slots`: o singură unitate (la 123,58 BPM, o bară), cadre de 2–8 beaturi, 0,57 tăieturi/s | planul pe secțiuni din §8: cadre de 1 beat în secțiunile pline, hold-uri de 2–4 beaturi în build, respiro și final | referințele taie de 2–5 ori mai des în secțiunile pline (§3) |
| tăietura pe beat | tăietura pe beat − 1 frame | mediana referințelor e −16 ms |
| `styles`: flash alb `fade` de 0,22 s (~7 frame-uri) | `flash_cut`: vârf supraexpus și posterizat, 2–3 frame-uri de decay; alb plin doar pe drop | flash-urile din referințe au 2–5 frame-uri (§4.2) |
| `styles`: burst cu 3 telefoane pe sloturile scurte din a doua jumătate | rafală de cadre de 3 frame-uri, același moment real, 4–8 telefoane, pe drop și o dată la 2 bare | 21, 24, 28, 30 (§3) |
| `styles`: punch-in pe downbeat-uri | doar pe drop sau deloc | niciuna dintre referințele analizate nu are punch-in sintetic |
| `styles`: slow-mo pe cel mai lung cadru | doar pe hold-ul final sau deloc | slow-mo nedovedit în referințe |
| — | build alb-negru, culoarea vine pe drop | 21, 30, 32 (§4.5) |
| — | `two_up`: 2 telefoane, sus și jos, pe jumătatea de beat dinaintea unui accent | adaptarea kru a split-ului din 24 |
| — | `flashcheck.py` după randare; la `FAIL`, scoate efecte | limita de 3 flash-uri/s (§7) |
| piesa: plată | o piesă cu build și drop (sau o pauză scurtă înainte de drop), 120–130 BPM | structura vine azi doar din imagine (§2) |
| grade: `eq=contrast=1.06:saturation=1.18` + vinietă | rămâne | se potrivește cu măsurătorile (§5) |
