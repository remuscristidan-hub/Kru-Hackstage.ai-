---
tags: [design]
owner: Design+Pitch
sursa: mock-up-ul groupify (dec 2026), adaptat pentru kru
---
# Design system kru

> [!important] Regula de bază
> Folosești doar ce scrie pe pagina asta. Nicio culoare hex, font, mărime de text, radius sau umbră inventate în componente. Dacă îți lipsește ceva, îl ceri la Design+Pitch, iar el îl adaugă **întâi aici**, apoi în cod.

## Personalitate
Îndrăzneț și energic, „festival la 2 noaptea”, dar curat. Fundal deschis, aproape alb, carduri pline de culoare, titluri foarte groase, pastile peste tot, zero umbre. Ecranele de cameră (DROP) sunt negre.

## Culori
| Token | Hex | Rol |
|---|---|---|
| `snow` | `#FDFDFF` | fundalul aplicației; textul de pe roșu și negru |
| `ink` | `#292929` | textul principal, cardurile închise, chip-ul selectat |
| `black` | `#0E0E0E` | ecranele de cameră și DROP, cardurile foarte închise |
| `paper` | `#F1F1F3` | suprafețele secundare, fundalul dashboard-ului, bulele de chat |
| `line` | `#E6E6EA` | borduri, separatoare, input-uri |
| `mute` | `#8C8C92` | doar iconițe, elemente decorative, stări disabled. **Nu pentru text** |
| `mute-text` | `#6B6B72` | textul secundar (adăugat pentru contrast, vezi mai jos) |
| `red` | `#F42902` | „fierbinte”: LIVE, like, urgență, momentele artistului, butonul de record, focus ring |
| `punk` | `#C7F803` | „go”: CTA-ul principal, tab-ul activ, sticker-ul de match, progres, tot ce e pozitiv |
| `white` | `#FFFFFF` | carduri albe pe fundal `paper` (dashboard), input-uri |

Fundalul paginii de prezentare, în jurul telefoanelor, e `#E7E7EB`. Se folosește doar în pitch și pe landing, nu în aplicație.

### Cum folosești culorile
- Pe un ecran e **un singur card „erou” colorat** (roșu SAU lime). Restul sunt `ink`, `paper` sau cu contur.
- Pe `punk` pui mereu text `ink`. **Niciodată text lime pe fundal deschis** (contrast 1,2:1). Lime ca text merge doar pe `ink` sau `black`.
- Pe `red`, textul `snow` e pentru titluri (≥ 24 px, sau ≥ 19 px bold). Textul mic pe roșu: `snow` opac 100%, weight ≥ 600, ≥ 14 px, cât mai puțin.
- Variante de card: roșu (`red` cu text `snow`), închis (`ink` cu alb), lime (`punk` cu `ink`), hârtie (`paper` cu `ink`), negru (`black` cu alb), alb (`white`, doar pe `paper`).
- Transparențe permise: alb 12% (chip „glass” pe fundal închis), `snow` 30% (pista barei de progres pe colorat), `snow` 18% (inelul butonului DROP), alb 5% (lumini decorative pe ecranul de cameră).

### Contrast (WCAG, măsurat)
| Text pe fundal | Raport | Merge pentru |
|---|---|---|
| ink pe snow | 14,3 | orice text |
| ink pe punk | 11,7 | orice text |
| punk pe ink / black | 11,7 / 15,5 | orice text |
| snow pe red | 4,0 | doar text mare |
| ink pe red | 3,6 | doar text mare, deci preferă `snow` |
| mute `#8C8C92` pe snow | 3,3 | doar text mare; de-asta există `mute-text` |
| mute-text `#6B6B72` pe snow / paper | 5,2 / 4,7 | orice text |
| punk pe snow | 1,2 | **niciodată** |
| label ink 55% pe snow | 3,5 | nu trece, deci labels la 70% (5,4) |
| label snow 55% pe red | 2,0 | nu trece, deci pe roșu labels opace 100% |

## Tipografie
Două fonturi din Google Fonts, încărcate cu `next/font/google`:
- **Bricolage Grotesque 800** pentru display: titluri, numere mari, nume de squad, DROP, wordmark. Tracking −1% (−2% de la 64 px în sus).
- **Schibsted Grotesk**: 500 pentru text, 600 pentru chip-uri și meta, 700 pentru butoane, labels și avatare.

| Stil | Font | Mărime / line-height | Unde |
|---|---|---|---|
| `display-2xl` | Bricolage 800 | 220 / 1 | countdown-ul DROP (3·2·1) |
| `display-xl` | Bricolage 800 | 96 / 0.96 | cifra-erou (87%) |
| `display-lg` | Bricolage 800 | 64 / 1 | KPI-uri, numele squad-ului pe card (uppercase) |
| `display-md` | Bricolage 800 | 42 / 0.96 | titlul de onboarding |
| `display-sm` | Bricolage 800 | 34 / 1.1 | titlul ecranului (Discover, Hype, Live) |
| `title` | Bricolage 800 | 26 / 1.15 | titlul cardului |
| `title-sm` | Bricolage 800 | 22 / 1.3 | subtitluri de card, nume în liste, puncte |
| `body-lg` | Schibsted 600 | 17 / 1.3 | text de accent |
| `body` | Schibsted 500 | 15 / 1.35 | textul normal |
| `body-sm` | Schibsted 500 | 13 / 1.3 | meta (dată, loc) |
| `chip` | Schibsted 600 | 13 / 1.3 | chip-uri, tag-uri |
| `button` | Schibsted 700 | 16 / 1 | butoane |
| `label` | Schibsted 700 | 11 / 1.3, UPPERCASE, +0.06em | etichete de secțiune („YOUR TOP ARTISTS”) |
| `tab` | Schibsted 500 (activ 700) | 11 / 1.3 | tab bar |

Accentul din titluri: un singur cuvânt în `red` („Find your **squad** before the drop.”), cel mult unul pe titlu.

## Spațiere
Scara: **4 · 8 · 12 · 16 · 20 · 24 · 28 · 40 · 56** px. Nimic între ele.
- Ecran mobil: 24 px padding lateral, 16 între secțiuni, 12 în interiorul cardului, 8 între chip-uri.
- Padding de card: 20 pe mobil, 24 pe dashboard. Dashboard: padding 28 / 40, gap 24.

## Radius
| Token | px | Unde |
|---|---|---|
| `sticker` | 8 | stickere („92% MATCH”) |
| `zone` | 12 | zonele de pe harta Live |
| `input` | 14 | input-uri |
| `tile` | 16 | rânduri de listă, pastila tab-ului activ, bule de chat |
| `card` | 22 | carduri |
| `sheet` | 28 | viewfinder-ul camerei, containerul dashboard-ului |
| `pill` | 999 | butoane, chip-uri, avatare (cerc) |

## Umbre și borduri
- **Fără umbre.** Ierarhia vine din culoarea cardurilor.
- Bordura e de 1 px `line` și apare doar pe input-uri, chip-uri outline, carduri albe pe `paper` și deasupra tab bar-ului.

## Iconițe
Lucide (vine cu shadcn): stroke 2, capete rotunde, `currentColor`. Mărimi: 24 implicit, apoi 14 / 16 / 18 / 20 / 22 / 26. Fără alte seturi de iconițe și fără emoji folosite ca iconițe.

## Mișcare
| Token | Valoare | Unde |
|---|---|---|
| `ease-enter` | `cubic-bezier(.16,1,.3,1)` | elemente care apar, cardul de swipe care revine |
| `ease-exit` | `cubic-bezier(.7,0,.84,0)` | elemente care pleacă, cardul aruncat la swipe |
| `duration-fast` | 150 ms | hover, tap |
| `duration-base` | 250 ms | schimbare de ecran, sheet |
| `duration-slow` | 400 ms | swipe |
| pulse DROP | 2,4 s, ease-in-out, infinit, doar pe inel | butonul DROP |

Totul se oprește la `prefers-reduced-motion: reduce`.

## Layout
- Mobile-first: se desenează pe 390 × 844. Pe ecrane mari, aplicația de fan rămâne o coloană centrată de maximum **560 px**.
- Tab bar-ul de jos are 84 px (inclusiv safe area), header-ul de navigare 64 px. Respectați `env(safe-area-inset-*)`.
- Dashboard-ul artistului: desktop 1440, fundal `paper`, grilă de 3 coloane (410 / 539 / restul), gap 24. În finală rulează pe proiector, deci trebuie să meargă și la 1280 × 720, cu DropStage vizibil fără scroll.
- Ecranele de DROP și cameră: fundal `black`, text alb, fără tab bar.

## Accesibilitate (minimul)
- Focus vizibil: contur 3 px `red`, offset 2 px. Nu-l scoateți.
- Țintele de atingere au minimum 44 px (butoanele au 56).
- Iconițele fără text au `aria-label`.
- Contrastul respectă tabelul de mai sus.
- Conținutul generat de AI are eticheta „AI edit” (o cere și regulamentul, Art. 9.2).

## Maparea pe shadcn/ui
shadcn folosește variabile CSS. La kickoff, Design+Pitch le setează în `app/globals.css` după tabelul ăsta:

| Variabilă shadcn | Token kru |
|---|---|
| `--background` | snow |
| `--foreground` | ink |
| `--card` / `--card-foreground` | paper / ink |
| `--popover` / `--popover-foreground` | white / ink |
| `--primary` / `--primary-foreground` | punk / ink |
| `--secondary` / `--secondary-foreground` | ink / white |
| `--muted` / `--muted-foreground` | paper / mute-text |
| `--accent` / `--accent-foreground` | paper / ink |
| `--destructive` | red |
| `--border` / `--input` | line |
| `--ring` | red |
| `--radius` | 14px (radius-ul de input). shadcn calculează din el `--radius-sm/md/lg/xl` (8,4 / 11,2 / 14 / 19,6), care nu sunt pe scara kru, deci le suprascrii explicit cu 8 / 12 / 14 / 22 |

Tot atunci, într-un `@theme` pus **înaintea** blocului `@theme inline` generat de shadcn, se **resetează paleta implicită** (`--color-*: initial`) și se definesc doar culorile kru. Dacă resetarea vine după blocul shadcn, șterge și `bg-background`, `bg-primary`, `ring-ring` etc., iar componentele shadcn rămân fără culori. Culorile kru sunt `snow`, `ink`, `black`, `white`, `paper`, `line`, `mute`, `mute-text`, `red`, `punk`. Așa `bg-red-500` sau `text-gray-400` nu mai există, deci nimeni nu poate folosi din greșeală o culoare din afara sistemului. La fel și cu fonturile: `font-display` (Bricolage) și `font-sans` (Schibsted).

### Numele claselor
Ca să le poată folosi oricine din prima oră, chiar înainte să fie gata `globals.css`:
- culori: `bg-ink`, `text-snow`, `border-line`, `text-mute-text` etc.
- radius: `rounded-sticker`, `rounded-zone`, `rounded-input`, `rounded-tile`, `rounded-card`, `rounded-sheet`, `rounded-full` (pill)
- fonturi: `font-display` (Bricolage), `font-sans` (Schibsted)
- text: câte o clasă pentru fiecare stil din tabelul de tipografie (`text-display-2xl` … `text-tab`), cu mărimea, line-height-ul și weight-ul incluse (`--text-display-sm: 34px`, `--text-display-sm--line-height: 1.1`, `--text-display-sm--font-weight: 800`)

## Checklist pentru Claude înainte de commit pe UI
- [ ] doar clase din tokens: fără `#hex`, fără valori arbitrare (`text-[17px]`, `rounded-[13px]`, `p-[18px]`). Excepție: dimensiunile fixe din [[componente]] (ex. DropButton 204, RecordButton 84), doar în componenta respectivă
- [ ] componentele vin din `components/ui` sau `components/brand`; nu există două butoane diferite. Un mock local e permis doar marcat `// mock: înlocuiește cu components/ui/<x>`
- [ ] maximum un card erou colorat pe ecran
- [ ] niciun text lime pe fundal deschis, niciun text mic transparent pe roșu
- [ ] arată bine la 390 px lățime (dashboard-ul la 1440 și la 1280 × 720, pentru proiector)
- [ ] focus vizibil, `aria-label` pe iconițe
- [ ] textele sunt scurte, în engleză și folosesc vocabularul din [[kru]]

## Theme work: de decis cu echipa
- `mute-text` (#6B6B72) și labels la 70% sunt **propuneri** făcute pentru contrast. În mock-up erau #8C8C92 și 55%.
- Textul mic de pe cardurile roșii: îl păstrăm (4,0:1) sau mutăm detaliile pe un chip `ink`?
- Limba interfeței: engleză (ca în mock-up) sau română? Până decide Design+Pitch, totul e în engleză.
