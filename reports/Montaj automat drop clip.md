# Tăiem drop clip-ul pe beat, în buclă

Montajul automat al unui drop clip trebuie să fie **un singur clip vertical de 13–15 s, cu lungimea egală cu un număr întreg de bare din piesă** (8 bare la 128 BPM înseamnă exact 15,0 s). Are **6–9 cadre tăiate numai pe beat-urile precalculate ale piesei**, se deschide cu cel mai bun cadru din drop și se închide pe o graniță de bar, ca reluarea să pară încă o tăietură pe beat. Fiecare slot se umple la fel: întâi un filtru dur scoate cadrele prea întunecate, arse sau tremurate, apoi un scor robust de claritate, luminozitate și stabilitate alege dintre ce rămâne. Același clip nu apare niciodată de două ori la rând, nici la cusătura buclei. Totul se calculează local, din ffmpeg și numpy, fără niciun model de viziune în cloud. Cercetarea arată că nici nu e nevoie de unul: oamenii abia disting alegerile unui model învățat de cele ale unui editor profesionist. Pe video se arde doar eticheta „AI edit”, persistentă și în zona sigură. Caption-ul e scurt și fără hashtag-uri, iar hashtag-urile sunt cel mult 5, limita impusă de Instagram din decembrie 2025. Randarea a 10 cadre a durat 9,8 s pe un laptop, iar fișierul de ~15 MB stă mult sub limita de 50 MB a bucket-ului. Partea nesigură: aproape toate cifrele despre platforme vin de la vendori sau din comunitate, iar ponderile formulei de mai jos sunt valori de pornire, de calibrat pe primul drop de repetiție.

## Cincisprezece secunde ajung, dacă primul cadru e cel mai bun

Datele despre lungime sunt slabe, dar arată în aceeași direcție. Un studiu pe 32.000 de TikTok-uri a găsit că **videoclipurile de 0–10 s au de departe cea mai mare rată de completare** și cel mai mare reach per follower, iar completarea scade liniar cu lungimea. Like-urile și comentariile ating maximul abia la 30–90 s ([Fanpage Karma](https://www.fanpagekarma.com/insights/optimal-tiktok-video-length/)). Un vendor susține contrariul, cu un „sweet spot” de completare la 21–34 s, dar metoda lui nu e publică ([Opus Pro](https://www.opus.pro/blog/tiktok-length-format-retention-data)). Pentru kru argumentul decisiv e altul: filmarea are 15 s. Un montaj de 20–30 s ar repeta același moment sau l-ar încetini, deci n-ar aduce conținut nou. Pe Shorts, **din 31 martie 2025 fiecare pornire sau reluare se numără ca vizualizare, fără timp minim de vizionare** ([YouTube Help](https://support.google.com/youtube/answer/10059070?hl=en)). Un clip scurt care se reia singur își umflă vizibil numărul public de vizualizări, chiar dacă nicio platformă nu spune că buclele cresc distribuția ([CapCut](https://www.capcut.com/create/short-form-video-loop-count)).

Hook-ul urmează ghidul oficial TikTok: propunerea se arată în primele 3 s, iar hook-ul are prioritate în primele 6 s ([TikTok Ads Help](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)). La un concert, asta înseamnă că primul cadru e deja momentul de vârf, nu o introducere. Se deschide cu **clipul cu scorul cel mai mare, nu cu primul clip în ordine cronologică**. Fereastra din piesă se alege astfel încât un downbeat puternic să cadă în primele ~0,5 s, fără fade-in din liniște. Prima tăietură vine devreme, la ~1 s, pentru că a vedea din prima că e un montaj din mai multe unghiuri e chiar semnătura formatului. Ultimul punct e o deducție din ghidul despre hook și din lungimile de cadru de mai jos, nu o cifră publicată.

## Un bar pe cadru: 6–9 tăieturi, toate pe beat

Singura măsurătoare pe montaje profesionale de spectacol live vine de la MoViMash. În cinci montaje difuzate la TV, **cadrele de dans au avut în medie 2,2–2,4 s, iar cele de solo vocal ~3,5 s** ([MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)). La 120–128 BPM, un bar în 4/4 are 1,9–2,0 s. „Un bar pe cadru” e deci exact ritmul măsurat, iar 15 s înseamnă 7,5–8 bare și **6–9 cadre**. Mai puțin de 5 cadre arată ca filmarea unui singur telefon. Peste ~12 cadre, montajul alunecă spre ritmul de videoclip, pe care editorii de concerte îl resping explicit ([Creative Cow](https://creativecow.net/forums/thread/music-editing-2/)). În videoclipurile muzicale, tăieturile cad pe beat în aproximativ două treimi din cazuri ([arXiv:2108.00970](https://arxiv.org/abs/2108.00970)). Regula practică din montajul pe muzică 4/4 e să tai mai ales pe beat și să strecori din când în când cadre de 2 beat-uri sau de 2 bare, ca să nu devină monoton ([Sound On Sound](https://www.soundonsound.com/node/4905278)).

Un sistem de montaj multicam pentru concerte, publicat în 2026, folosește ținte de 3–6 s per cadru peste 130 BPM și taie la fiecare al patrulea beat ([Schiweck et al.](https://arxiv.org/abs/2610.35816)). Cifrele lui sunt însă pentru concerte întregi, unde montajul uman a avut în medie 12,99 s per cadru. Pentru un clip scurt sunt prea lente, deci nu se aplică aici. De aici vine curba de ritm propusă, care e o alegere de design: **două cadre de câte 2 beat-uri pentru hook, un bar per cadru în build, două cadre de 2 beat-uri în secțiunea rapidă, apoi cel mai bun cadru ținut 2 bare și un bar de final care pregătește bucla**. Ideea de a ține mai mult cadrul de calitate mai mare vine tot din MoViMash ([MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)). Grila de beat-uri se calculează o singură dată, offline, pe piesa finală, nu pe sunetul zgomotos din telefoane. Beat This! rulează pe CPU, are licență MIT și dă și beat-uri, și downbeat-uri ([beat_this](https://github.com/CPJKU/beat_this)). Rezultatul e un JSON salvat lângă cod, așa că worker-ul nu mai are nevoie de PyTorch la rulare.

## Calitatea filtrează, diversitatea alege, niciun clip nu se repetă la rând

Matricea de tranziții învățată de MoViMash din montaje profesionale are **zero pe diagonală: niciodată aceeași clasă de unghi de două ori la rând**. Cadrul central-apropiat funcționează ca „acasă”, iar montajul se întoarce mereu la el după cadre scurte din lateral sau de departe ([MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)). Același studiu dă și contraponderea. Când doar 2–3 clipuri sunt bune, utilizatorii au preferat montajul făcut numai după calitate celui care căuta diversitate. Diversitatea câștigă doar când multe clipuri au calitate apropiată. Cel mai util rezultat pentru kru: **pe filmări de telefon tremurate și întunecate, montajul făcut de un om a ieșit pe ultimul loc**. Editorul a spus că tehnicile lui presupun material de calitate bună ([MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)).

Două rezultate recente coboară așteptările de la selecție. La VISAPP 2022, **lucrătorii AMT au preferat cadrul ales de model celui ales de profesionist în 47,4% din cazuri**, iar profesioniștii în 38,89% ([Jiménez et al.](https://www.scitepress.org/Papers/2022/108476/108476.pdf)). Sistemul din 2026 exclude camera anterioară și, pe înregistrarea lui, selecția după scor nu a avut un avantaj general față de cea aleatorie ([Schiweck et al.](https://arxiv.org/abs/2610.35816)). Concluzia practică: un greedy simplu cu penalizare de repetare e suficient. Efortul merge în filtre, în grilă și în calibrare, nu într-un selector sofisticat. Pentru kru se adaugă un motiv de produs. Fanii văd „Clipul tău e în montajul final” din `used_in_edit`, deci o penalizare pe utilizări repetate, care răspândește cadrele pe cât mai mulți fani, are valoare proprie.

Fără să știi unghiul real dintre telefoane, regula celor 30° ([Wikipedia](https://en.wikipedia.org/wiki/30-degree_rule)) devine un test de similaritate. Dacă primul cadru al candidatului seamănă prea mult cu ultimul cadru al clipului anterior, tăietura s-ar citi ca jump cut, deci candidatul se respinge. Nicio sursă nu dă un prag numeric pentru telefoane. Distanța Hamming pe un dHash de 64 de biți, cu pragul 10, e deci o valoare de calibrat. Cadrele cu publicul, pe care experții le acceptă doar ca reacție motivată după un vârf ([Schiweck et al.](https://arxiv.org/abs/2610.35816)), cer înțelegerea scenei. Aici nu le tratăm separat. Singurul proxy local e fracția de pixeli foarte luminoși din partea de sus a cadrului (luminile scenei), folosită ca bonus mic la hook.

## Semnalele locale ajung: ffmpeg, numpy și ceasul serverului

MoViMash nu folosește nicio rețea neuronală. Mai întâi elimină vederile inutilizabile, apoi le ordonează după blur, blockiness, contrast și iluminare. Pragurile lui sunt concrete: ocluzia peste 0,2 e „foarte proastă”, iar scorul pentru pixeli arși ajunge la zero când **25% din pixeli sunt saturați**. Vederea curentă se re-verifică în fiecare secundă, pentru că tremurul și ocluzia deranjează mai mult decât o calitate de imagine mai slabă ([MoViMash](https://www.comp.nus.edu.sg/~ooiwt/papers/mm12-movimash.pdf)). Pragurile absolute de claritate nu se transferă de la o filmare la alta. Clasificatorul de blur din sistemul din 2026 a avut **F1 0,00 pe camera din public** ([Schiweck et al.](https://arxiv.org/abs/2610.35816)). De aceea fiecare semnal se normalizează pe drop, cu mediană și MAD. Praguri dure rămân doar pentru extreme: un cadru aproape negru, unul ars sau unul cu tremur ieșit din comun.

Toate semnalele se pot scoate dintr-o singură decodare pe clip. ffmpeg trimite cadre gri la 5 fps și 180x320 printr-un pipe, iar numpy calculează pe fiecare cadru luminozitatea medie, fracția de pixeli arși, varianța Laplacianului, diferența față de cadrul anterior (proxy pentru tremur) și un dHash. O analiză echivalentă cu filtrele `signalstats` și `blurdetect` ([ffmpeg filters](https://ffmpeg.org/ffmpeg-filters.html#blurdetect)) a durat **1,54 s pe un clip de 15 s** în măsurătoarea locală din notițe (Apple M5, conținut sintetic). Pe laptop, 20 de clipuri în paralel înseamnă câteva secunde. Pe un vCPU Vercel, rulate serial, ar depăși 30 s, deci acolo se coboară la 2–3 fps. Limita onestă a acestui proxy: diferența globală dintre cadre amestecă tremurul camerei cu mișcarea luminilor de scenă. O penalizare puternică pe „mișcare” va defavoriza și momentele cu strobe.

Sincronizarea vine deja din ceasul serverului: telefoanele pornesc la `starts_at` corectat cu `measureServerOffset()`. Corelația încrucișată a audio-ului ambiental poate rafina offset-ul până la ~0,01 s. Rafinarea se acceptă numai dacă scorul standard trece de ~10 ([audio-offset-finder](https://github.com/bbc/audio-offset-finder)). Pentru kru are puțină miză. Sub imagine merge piesa, nu sunetul din telefoane, iar 100–200 ms de decalaj între unghiuri nu se văd la o tăietură pe beat. Așa că pornim cu `o_c = 0` și adăugăm rafinarea doar dacă rămâne timp. Audio-ul clipurilor nu intră deloc în output. Așa se evită și vocile reale ale fanilor, pe care regulamentul le interzice (Art. 9).

## Bucla, textul și caption-ul se proiectează împreună

Nu există surse primare cu reguli numerice pentru bucle, deci regulile de aici sunt deducții coerente. Montajul nu se termină cu fade, negru sau end card. Muzica se taie pe o graniță de bar, ca sfârșitul să se lege de început. Nivelul audio rămâne constant până la ultimul cadru: doar un fade de 10 ms împotriva click-ului. Ultimul cadru seamănă ca luminozitate cu hook-ul, dar vine din alt clip, ca reluarea să pară o tăietură obișnuită și nu un jump cut. Orice text ars pe video trebuie să fie identic la început și la sfârșit, sau să lipsească de tot. Eticheta persistentă ajută chiar la mascarea cusăturii. Din această cauză, singurul text ars e **eticheta „AI edit”, pe toată durata**. Un hook text ar trebui să stea și pe ultimul cadru și ar consuma zona sigură. Rolul lui îl preia caption-ul postării.

Platformele nu publică safe zones oficiale în pixeli. Specificațiile din comunitate pentru TikTok la 1080x1920 țin textul între x 60–960 și y 108–1600 ([Ignite Social Media](https://www.ignitesocialmedia.com/content-creation/what-are-the-safe-zones-for-tiktoks-and-instagram-reels/)). O casetă comună celor trei platforme are ~900x1400, centrată ([Adaptlypost](https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide)). Intersecția lor, **x 90–960 și y 260–1600**, e zona folosită aici. Eticheta stă în colțul stânga-sus al acestei zone (x 90, y 260). TikTok recomandă 5–10 cuvinte pe secundă când există text ([TikTok Ads Help](https://ads.tiktok.com/help/article/creative-best-practices?lang=en)), deci textele lungi n-au ce căuta pe video.

Pentru caption, **Instagram a redus limita de la 30 la 5 hashtag-uri per Reel, din decembrie 2025** ([Business Today](https://www.businesstoday.in/technology/news/story/no-more-hashtag-stuffing-instagram-limits-hashtag-usage-to-just-5-per-reel-and-post-507444-2025-12-19)). Cele cinci locuri se împart între caption și comentarii ([Later](https://later.com/blog/instagram-hashtags/amp)). Pe TikTok, hashtag-urile de nișă bat tag-urile generice ca #fyp ([Sprout Social](https://sproutsocial.com/insights/tiktok-hashtags)). Caption-ul funcționează ca un cuvânt-cheie de căutare, cu fraza principală la început ([Hootsuite](https://blog.hootsuite.com/tiktok-seo/)). Rezultă formula: hook și cuvântul-cheie (artistul, evenimentul) în primul rând, apoi creditul („N fani, 15 s · AI edit”), sub ~150 de caractere. Pragul de 150 e o deducție. Hashtag-urile, maximum 5: 1–2 genuri, 1–2 pentru eveniment sau oraș și `kru`, toate fără „#”, cum cere contractul. Generarea textului folosește doar date nepersonale din DB.

Eticheta e cerută de regulament, dar juridic e o precauție. YouTube nu cere dezvăluire pentru editări minore ([YouTube Help](https://support.google.com/youtube/answer/14328491?hl=en)). Articolul 50(2) din AI Act exceptează sistemele care au o „funcție de asistență pentru editare standard” ([AI Act Service Desk](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50)). Un montaj din filmări reale nu e un deepfake. De evitat sunt **metadatele C2PA: TikTok și YouTube pun din ele automat etichete AI, pe care creatorul nu le mai poate scoate** ([TikTok Newsroom](https://newsroom.tiktok.com/partnering-with-our-industry-to-advance-ai-transparency-and-literacy?lang=en)). Piesa trebuie să aibă o licență care exclude Content ID, pentru că „royalty-free” nu înseamnă automat fără claim-uri ([Foxi](https://www.foximusic.com/blog/content-id-music-guide-monetization/)).

## Un singur master 1080x1920 încape de trei ori în buget

Doar YouTube publică un spec complet de encodare. Cere MP4 cu moov la început (faststart), H.264 High, progresiv, 2 B-frames consecutive, GOP închis, 4:2:0, BT.709, **8 Mbps la 1080p și 24–30 fps**, AAC-LC stereo la 48 kHz și frame rate-ul de la înregistrare ([YouTube Help](https://support.google.com/youtube/answer/1722171?hl=en)). TikTok cere în specificațiile de reclame cel puțin 540x960 și ≤ 500 MB ([TikTok Ads Help](https://ads.tiktok.com/help/article/video-ads-specifications?lang=en)). Instagram cere minimum 30 fps și 720 px, dar doar după snippet-ul paginii, care nu s-a putut citi integral ([Instagram Help](https://help.instagram.com/1038071743007909)). Un master **1080x1920, 30 fps CFR, H.264 High, yuv420p** le satisface pe toate trei. Upscale-ul de la 720p nu adaugă detalii, dar e formatul nativ al celor trei aplicații. Nivelul audio: **−14 LUFS integrat și −1 dBTP**, valoarea implicită din surse terțe, pentru că nicio platformă nu publică o țintă ([Fora Soft](https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026)). Plafonul de true-peak contează, pentru că după decodarea AAC vârfurile inter-sample pot urca cu 2–3 dB ([Opus Clip](https://opus.pro/blog/best-loudness-normalizers)). Piesa fiind fixă, loudnorm în două treceri se face o singură dată, offline.

Clipurile amestecă webm VP8/VP9 cu frame rate variabil și mp4 H.264, deci se folosește **filtrul `concat`, nu demuxer-ul**, cu `fps=30`, `setsar=1` și același `format` pe fiecare segment ([ffmpeg filters](https://ffmpeg.org/ffmpeg-filters.html#concat)). Rețeta testată local în notițe a avut 10 intrări cu `-ss`/`-t`, crop la 9:16, fundal blurat pentru clipurile landscape, `concat`, libx264 `veryfast` CRF 21 și `+faststart`. A produs exact 1080x1920, 30 fps, 15,000 s în **9,82 s cu thread-urile implicite și 15,2 s pe un singur thread** (Apple M5, conținut sintetic). La ~8 Mbps, 15 s înseamnă ~15 MB, sub o treime din limita de 50 MB. Pe Vercel, Hobby dă 300 s, 2 GB și 1 vCPU ([Vercel](https://vercel.com/docs/functions/limitations)). Estimarea extrapolată e de 20–45 s doar pentru randare, plus download și upload. Încape, dar cu margine mai mică, deci acolo se folosește `superfast` cu CRF 23. **Worker-ul pe laptop rămâne varianta sigură pentru demo.**

## Concluzie

Durata nu e o setare separată. Odată ce ai fixat lungimea la un număr întreg de bare și cadrele la multipli de jumătate de bar, sunt rezolvate dintr-o singură decizie bucla, sincronizarea pe beat și ritmul de ~2 s per cadru măsurat la TV. Selecția clipurilor, pe care intuitiv ai pune cel mai mult efort, contează cel mai puțin. Trei studii la rând arată că oamenii abia disting un selector bun de unul banal. Calitatea finală e dată de ce filtrezi (negru, ars, tremurat) și de precizia grilei. De aceea primul drop de repetiție trebuie tratat ca o sesiune de calibrare. Se salvează semnalele brute per clip, se privesc respingerile și se ajustează pragurile, nu arhitectura.

Rămâne un risc de produs pe care cercetarea nu-l acoperă. Piesa de sub video nu e cea cântată pe scenă, așa că un vocalist filmat de aproape va părea desincronizat. La un set de DJ sau pe cadre cu lumini și public riscul e mic, pe un prim-plan cu vocalistul e vizibil. Proxy-ul de „scenă” din formulă favorizează luminile, nu fețele, și merge în direcția bună. Dacă la repetiție decalajul deranjează, soluția e un mix cu sunetul din sală la nivel mic, dar asta redeschide problema vocilor reale ale fanilor și trebuie decisă cu echipa.

## Formula generalizată

Fiecare valoare e marcată **[S]** dacă vine dintr-o sursă de mai sus sau **[D]** dacă e o alegere de design, o valoare de pornire de calibrat pe primul drop de repetiție.

| Parametru | Valoare | Tip | Bază |
|---|---|---|---|
| Durata unui cadru de concert energic | 2,2–2,4 s | S | MoViMash |
| Unitatea `u` | dintre {bar/2, bar, 2·bar}, cea mai apropiată de 2,0 s | D | derivată din S de mai sus |
| Durata `D` | `k·u`, `k = floor(min(15, C)/u)` | D | 15 s = lungimea filmării; 0–10 s are completarea maximă (S, Fanpage Karma) |
| Număr de cadre | 6–9 | D | 15 s / ~2 s |
| Prag de pixeli arși (respingere) | > 25% | S | MoViMash (scorul ajunge la 0 la 25%) |
| Prag de întuneric (respingere) | Y < 0,08 | D | nesursat |
| Prag de tremur (respingere) | z(motion) > 2,5 | D | nesursat |
| Ponderile din Q | sharp 1,0; Y 0,7; motion −1,0; clipped −0,5; stage 0,3 | D | punct de plecare din notițe |
| Penalizare pe utilizări (ν) | 0,8 | D | |
| Penalizare „în ultimele 3” (ρ) | 0,5 | D | |
| Prag anti-jump-cut | Hamming dHash ≥ 10/64 | D | nicio sursă nu dă un prag |
| Mod quality-first | sub 3 clipuri utilizabile | S/D | MoViMash (calitatea bate diversitatea când doar 2–3 sunt bune); pragul 3 e D |
| Video | 1080x1920, 30 fps, H.264 High, yuv420p, BT.709, 2 B-frames, ~8 Mbps | S | YouTube |
| Audio | AAC-LC 48 kHz stereo | S | YouTube |
| Bitrate audio | 192 kbps | D | YouTube recomandă 384 |
| Loudness | −14 LUFS, −1 dBTP | S (terță parte) | Fora Soft, iZotope |
| Encoder | `veryfast` CRF 21, maxrate 10M (laptop); `superfast` CRF 23 (Vercel) | D | benchmark local |
| Safe zone pentru etichetă | x 90–960, y 260–1600 | D | intersecția a două surse comunitare |
| Hashtag-uri | ≤ 5 | S | Instagram, dec 2025 |
| Caption | ≤ 150 caractere, fără „#” | D/contract | |

Algoritmul, în ordine:

1. **Intrări.** `drop_id`; rândurile din `drop_clips` (`id`, `profile_id`, `storage_path`, `duration_ms`); `drops.starts_at`; evenimentul (`name`, `city`, `genres`) și artistul, din DB. Piesa `drop-assets/track.mp3`, deja normalizată offline, și `lib/ai/track-beats.json` `{ bpm, beats[], downbeats[], start_downbeat }`, generat offline cu Beat This!. JSON-ul stă în repo pentru că bucket-ul `drop-assets` acceptă doar `audio/mpeg`.
2. **Așteptarea fișierelor.** Pui `status = 'processing'` printr-un update condiționat `.eq('status','queued')`, ca să nu proceseze doi workeri același drop. La ~2 s verifici ce `storage_path`-uri există, cel mult 60 s de la `drop_edits.created_at`. Apoi lucrezi doar cu ce există. `ffprobe` pe fiecare fișier: clipurile care nu se decodează sau au sub 2 s ies.
3. **Grila de beat-uri.** `bar = 240/bpm`; `u` ca în tabel; `C` = percentila 75 a duratelor clipurilor rămase; `k = floor(min(15, C)/u)`; `D = k·u`; `m0 = downbeats[start_downbeat]`.
4. **Planul de sloturi**, în unități `u`. Pentru `k ≥ 5`: `[0.5, 0.5] + [1]·(k−5) + [0.5, 0.5] + [2] + [1]` (hook, build, secțiunea rapidă, hold, cadrul care închide bucla). Pentru `k < 5`: `[0.5, 0.5] + [1]·(k−1)`. Fiecare graniță se mută pe cel mai apropiat beat detectat, apoi se rotunjește cumulativ la 1/30 s.
5. **Semnalele.** Pe fiecare clip, gri, 5 fps, 180x320, printr-un pipe din ffmpeg. Pe fiecare cadru: `Y`, `clipped`, `sharp`, `motion`, `stage`, `dhash`.
6. **Scorul per slot.** Sursa e același moment absolut în fiecare clip. Un clip cade dacă nu acoperă slotul sau dacă atinge un prag dur. Pe restul se calculează `Q`, cu z robust (mediană și MAD) pe tot drop-ul.
7. **Selecția.** Greedy de la stânga la dreapta, cu constrângerile dure: nu același clip ca slotul anterior, nici un cadru prea asemănător cu el, iar ultimul slot nu folosește clipul din hook. Ordonarea se face după `J`.
8. **Graful de randare.** O intrare pe slot, normalizare, `concat`, apoi overlay-ul etichetei.
9. **Audio.** Fereastra `[m0, m0 + D]` din piesa normalizată, cu fade de 10 ms la capete și fără fade-out lung.
10. **Export** cu setările de mai jos, apoi verificarea cu `ffprobe`.
11. **Scrierile din contract**, în ordinea de mai jos.

```text
# 3–4. Grila și sloturile
bar = 240 / bpm
u   = argmin_{x ∈ {bar/2, bar, 2·bar}} |x − 2.0|
C   = percentile75(dur_c pentru clipurile rămase)
k   = floor(min(15, C) / u);  D = k·u;  m0 = downbeats[start_downbeat]
tpl = [.5,.5] + [1]*(k-5) + [.5,.5] + [2] + [1]      # k ≥ 5
tau = [0] + cumsum(tpl)·u                            # granițele, timpul din output
tau = [round(30·(nearest_beat(m0 + x) − m0)) / 30 for x in tau]
d_j = tau[j+1] − tau[j]                              # diferența rotunjirilor cumulative: fără drift

# 5. Semnalele (o singură decodare pe clip)
ffmpeg -i clip -an -vf "fps=5,scale=180:320" -pix_fmt gray -f rawvideo pipe:1
pe fiecare cadru f (uint8, 320x180):
  Y       = mean(f)/255
  clipped = mean(f >= 250)
  sharp   = var(laplacian3x3(f))
  motion  = mean(|f − f_prev|)/255
  stage   = mean(f[:213] > 200)                      # 2/3 de sus, lumini
  dhash   = 64 biți (resize 9x8, comparație pe orizontală)

# 6. Scorul
o_c = 0                                              # ceasul serverului; rafinare xcorr opțională
src(c,j) = [tau[j] − o_c, tau[j+1] − o_c]            # același moment absolut
valid(c,j) = src în [0, dur_c]
agg(c,j)   = media semnalelor pe cadrele din src
reject(c,j)= Y < 0.08  or  clipped > 0.25  or  z(motion) > 2.5
z(x)       = (x − median) / (1.4826·MAD + 1e-6)      # pe toate (c,j) valide din drop
Q(c,j) = 1.0·z(sharp) + 0.7·z(Y) − 1.0·z(motion) − 0.5·z(clipped) + 0.3·z(stage)

# 7. Selecția
U = clipurile valide și nerespinse în ≥ 50% din sloturi
if |U| == 0: fail
if |U| == 1: un singur cadru pe toată durata D
if |U| <  3: tpl = sloturi de 2u, ν = 0              # quality-first
plan = []; uses = {}
for j in sloturi:
  cand = { c : valid, nerespins, c ≠ prev,
               hamming(dhash_start(c,j), dhash_end(prev,j−1)) ≥ 10 }
  if j == ultimul: cand −= { plan[0].clip }          # cusătura buclei
  if cand gol: ignori reject; dacă tot e gol, prelungești cadrul anterior; continue
  J(c) = Q(c,j) − 0.8·uses[c] − 0.5·[c în ultimele 3]
         + (j==0      ? 0.5·z(stage(c,0))         : 0)
         − (j==ultimul? 0.5·|Y(c,j) − Y(hook)|/σ_Y : 0)
  best = argmax J; plan.append((j, best, src)); uses[best] += 1; prev = best
used_ids = { clip_id din plan }
```

Graful ffmpeg (8–10), în forma testată local: o intrare pe slot, cu `-ss`/`-t`. Dacă seek-ul pe webm se dovedește imprecis, varianta e o intrare pe clip, cu `trim=start:end,setpts=PTS-STARTPTS` și `split` când același clip apare în mai multe sloturi.

```bash
# offline, o dată: loudnorm în două treceri (prima măsoară, a doua aplică measured_*)
ffmpeg -i src.mp3 -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null -
ffmpeg -i src.mp3 -af loudnorm=I=-14:TP=-1:LRA=11:measured_I=..:measured_TP=..:measured_LRA=..:measured_thresh=..:linear=true -ar 48000 track.mp3
beat_this track.mp3 -o track.beats      # → lib/ai/track-beats.json

# la fiecare drop (K sloturi; intrările 0..K-1 sunt sloturile, K = piesa, K+1 = eticheta)
ffmpeg -y \
  -ss <src_start_0> -t <d_0 + 0.1> -i clip_a.webm \
  ...                                                   \
  -ss <m0> -t <D> -i track.mp3 \
  -loop 1 -t <D> -i ai-edit.png \
  -filter_complex "
   [0:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,format=yuv420p,trim=duration=<d_0>,setpts=PTS-STARTPTS[v0];
   ...
   [v0][v1]...[vK-1]concat=n=K:v=1:a=0[vc];
   [vc][K+1:v]overlay=90:260,format=yuv420p[vout];
   [K:a]asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=<D-0.01>:d=0.01[aout]" \
  -map "[vout]" -map "[aout]" -t <D> \
  -c:v libx264 -preset veryfast -crf 21 -maxrate 10M -bufsize 16M \
  -profile:v high -pix_fmt yuv420p -r 30 -bf 2 -g 60 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart out.mp4

# clip landscape, în locul lanțului scale/crop pentru acel slot:
#  split[bg][fg];[bg]scale=270:480,boxblur=10,scale=1080:1920[b];
#  [fg]scale=1080:-2[f];[b][f]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p,...
# Vercel: -preset superfast -crf 23, analiza la 2–3 fps și 120x214
```

Scrierile din contract (11), în ordinea fixă:

```text
upload  drop-edits/{drop_id}.mp4   contentType 'video/mp4', upsert true   → video_path = data.path
update  drop_clips  set used_in_edit = true  where id in used_ids
update  drop_edits  set status='ready', video_path, caption, hashtags      # un singur update, fără ready_at
la eroare înainte de upload/update: drop_edits.status = 'failed'; used_in_edit neatins
dacă pică doar caption-ul: 'ready' cu caption de rezervă și hashtags = []
```

## Prompt pentru Claude-ul AI

```text
Ești Claude-ul rolului AI din echipa kru (Hackstage 2026) și construiești worker-ul de montaj automat al unui „drop clip”. Lucrezi doar în lib/ai/**, app/api/ai/**, scripts/ai/**. Codul se scrie acum, de la zero (Art. 5.2). Secretele stau doar în .env.local.

SCOP
Pentru fiecare rând drop_edits 'queued' produci drop-edits/{drop_id}.mp4: un clip vertical de ~15 s din 10–20 clipuri de fani (720p, 15 s, webm Android și mp4 iPhone, pornite toate la starts_at, ora serverului), tăiat pe beat-urile piesei drop-assets/track.mp3, pentru TikTok, Reels și Shorts.

RULARE
Principal: worker pe laptop, abonat la drop_edits, plus o citire a rândurilor queued la pornire. Rezervă: POST /api/ai/drop-edit { drop_id } pe Vercel, cu ffmpeg-static (300 s, 2 GB, 1 vCPU). Iei rândul cu un update condiționat queued→processing.

CONSTRÂNGERI
- Fără modele de viziune în cloud, fără detecție de fețe, nicio imagine și nicio voce trimise la vreun model. Doar semnale locale: ffmpeg + numpy (sau typed arrays în JS).
- Audio-ul clipurilor nu intră în output: sub video e doar piesa.
- Ordinea: (1) status='processing'; (2) la ~2 s verifici că fiecare drop_clips.storage_path există în bucket-ul drop-clips, cel mult 60 s de la drop_edits.created_at, apoi folosești doar ce există; (3) montajul; (4) upload drop-edits/{drop_id}.mp4 (contentType video/mp4, upsert); (5) used_in_edit=true doar pe clipurile folosite; (6) un singur update: status='ready', video_path='{drop_id}.mp4' (data.path, fără numele bucket-ului), caption fără '#', hashtags (cuvinte fără '#', maxim 5, [] dacă nu sunt, niciodată null). Nu trimiți ready_at.
- Dacă pică montajul: status='failed', iar used_in_edit nu se atinge. Dacă pică doar textul: tot 'ready', cu un caption de rezervă și hashtags [].
- Pe video arzi eticheta „AI edit” pe toată durata (PNG cerut la Design+Pitch; până atunci un mock marcat: chip ink, text snow).

PREGĂTIRE OFFLINE (o dată)
Piesa: loudnorm în două treceri, I=-14, TP=-1, LRA=11, urcată ca drop-assets/track.mp3. Beat-urile: Beat This! (beat_this track.mp3 -o track.beats, pe CPU) → lib/ai/track-beats.json { bpm, beats[], downbeats[], start_downbeat }. start_downbeat e downbeat-ul cu cel mai puternic accent; îl verifici cu un click track.

FORMULA (ponderile și pragurile sunt valori de pornire, le calibrezi pe primul drop de repetiție)
1. bar=240/bpm. u = dintre {bar/2, bar, 2·bar} valoarea cea mai apropiată de 2,0 s. C = percentila 75 a duratelor clipurilor utilizabile. k=floor(min(15,C)/u), D=k·u, m0=downbeats[start_downbeat].
2. Sloturi, în unități u, pentru k≥5: [.5,.5] + [1]×(k−5) + [.5,.5] + [2] + [1]. Pentru k<5: [.5,.5] + [1]×(k−1). Fiecare graniță se mută pe cel mai apropiat beat detectat, apoi se rotunjește cumulativ la 1/30 s.
3. Semnale: ffmpeg -i clip -an -vf fps=5,scale=180:320 -pix_fmt gray -f rawvideo pipe:1. Pe fiecare cadru: Y=medie/255, clipped=fracția de pixeli ≥250, sharp=varianța Laplacianului 3x3, motion=media |f−f_anterior|/255, stage=fracția de pixeli >200 în cele 2/3 de sus, dHash pe 64 de biți.
4. Pentru clipul c și slotul j, sursa e același moment absolut: [τ_j, τ_{j+1}] (o_c=0, ceasul serverului). Combinația e invalidă dacă clipul nu acoperă slotul și respinsă dacă Y<0,08, clipped>0,25 sau z(motion)>2,5. z=(x−mediană)/(1,4826·MAD), pe tot drop-ul.
   Q = 1,0·z(sharp) + 0,7·z(Y) − 1,0·z(motion) − 0,5·z(clipped) + 0,3·z(stage)
5. Greedy, de la stânga la dreapta. Obligatoriu: c ≠ clipul anterior; Hamming(dHash la începutul lui c, dHash la finalul clipului anterior) ≥ 10; ultimul slot nu folosește clipul din primul slot.
   J = Q − 0,8·utilizări(c) − 0,5·[c e în ultimele 3] + 0,5·z(stage) doar la primul slot − 0,5·|Y_c−Y_hook|/σ_Y doar la ultimul slot.
   Sub 3 clipuri utilizabile: sloturi de 2u și fără penalizarea pe utilizări. Un singur clip: un singur cadru. Zero clipuri: failed. Slot fără candidat: relaxezi respingerile, apoi prelungești cadrul anterior.

REȚETA FFMPEG
O intrare pe slot (-ss start -t d+0.1 -i clip), apoi -ss m0 -t D -i track.mp3 și -loop 1 -t D -i ai-edit.png. Pe fiecare slot: fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,format=yuv420p,trim=duration=d,setpts=PTS-STARTPTS. Clip landscape: split; fundal scale=270:480,boxblur=10,scale=1080:1920; prim-plan scale=1080:-2, cu overlay centrat. Urmează concat=n=K:v=1:a=0 și overlay=90:260 pentru etichetă. Audio: asetpts=PTS-STARTPTS, fade de 10 ms la ambele capete. Dacă seek-ul pe webm e imprecis: o intrare pe clip, cu trim+split.
Export: -c:v libx264 -preset veryfast -crf 21 -maxrate 10M -bufsize 16M -profile:v high -pix_fmt yuv420p -r 30 -bf 2 -g 60 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -ar 48000 -ac 2 -t D -movflags +faststart. Pe Vercel: superfast, CRF 23, analiza la 2–3 fps.

CAPTION ȘI HASHTAG-URI
Doar date nepersonale din DB: evenimentul, orașul, genurile, artistul, numărul de clipuri. Caption de cel mult 150 de caractere, cu hook-ul primul, ex. „{artist} la {event}: {N} fani, un singur drop · AI edit”. Hashtag-uri: 1–2 genuri, 1–2 pentru eveniment sau oraș, plus kru; litere mici ASCII, fără duplicate.

CRITERII DE ACCEPTARE
1080x1920, 30 fps constant, H.264 High yuv420p, AAC 48 kHz stereo, moov înainte de mdat; durata D ± 1 cadru (13–15 s); sub 50 MB (cam 10–20 MB); job complet sub 60 s pe laptop cu 20 de clipuri; fiecare tăietură la ±1 cadru de un beat; niciun clip de două ori la rând, nici la cusătura buclei; caption fără '#'; hashtags ≤5, niciodată null; used_in_edit pe exact clipurile din plan.

TESTE
Clipuri sintetice (testsrc2, webm VP8 + mp4 H.264): negru, supraexpus, tremurat, de 8 s, landscape. Verifici respingerile, planul (test unitar determinist), grila (click track peste output), ordinea scrierilor, un fișier sosit la +40 s, unul corupt (se sare), toate corupte (failed, used_in_edit neatins) și rerularea (upsert, același rezultat). Măsori timpul fiecărei etape.

CE NU FACI
Fără viziune în cloud, detecție de fețe sau LLM pe cadre; fără audio de la fani; fără xfade, dizolvări, slow motion, fade la negru sau end card; fără C2PA; fără hashtag-uri în caption. Nu atingi used_in_edit la eșec, nu trimiți ready_at, nu pui numele bucket-ului în video_path, nu ștergi din Storage.
```
