---
tags: [design]
owner: Design+Pitch
---
# Componente kru

Se construiesc peste shadcn/ui: primitivele în `components/ui/`, cele specifice kru în `components/brand/`, iar cele de ecran în `components/fan/` și `components/artist/`. Toate folosesc doar tokens din [[design-system]]. **Înainte să faci o componentă nouă, caut-o aici.**

## Primitive (`components/ui`, owner Design+Pitch)
| Componentă | Variante | Specificații |
|---|---|---|
| **Button** | `primary` (punk / ink), `dark` (ink / alb), `outline` (contur line), `ghost` | pastilă; înălțime 56 (`lg`) sau 44 (`md`); padding 0 24; stil `button`; iconiță 20 în stânga |
| **IconButton** | `outline`, `dark`, `red` | cerc de 44–64. În Discover: ✕ (outline), ⚡ (dark, iconiță lime), ♥ (red) |
| **Chip** | `default` (paper), `selected` (ink / alb), `outline`, `glass` (alb 12% pe închis), `punk`; mărimea `sm` | pastilă; padding 8×14 (`sm` 6×12); stil `chip`; gap 6 |
| **Card** | `red`, `ink`, `punk`, `paper`, `black`, `white` | radius `card` (22), padding 20, gap 12, fără umbră |
| **Avatar** | `sm` 32, `md` 44, `lg` 64 | cerc cu inițiale (700), fundal din paletă (red / ink / punk / paper) |
| **Input** | — | înălțime 48, radius `input` (14), contur line, fundal white, text 16 |
| **ProgressBar** | — | 8 px, radius 4; pista `snow` 30% pe colorat sau `line` pe deschis; umplerea `punk` |

## Brand (`components/brand`, owner Design+Pitch)
| Componentă | Specificații |
|---|---|
| **Wordmark** | `full`: „kru.” cu punctul `red`; `app`: „kru”. Bricolage 800, tracking −2% |
| **Sticker** | colțul cardului, poziționat absolut; fundal punk, radius `sticker` (8), padding 6×12, 13 / 700; ușor rotit (−4° … −6°). Ex. „92% MATCH”, „412 FANS”, „TOP 1” |
| **Label** | stil `label`, `ink` 70% (sau opac 100% pe roșu) |
| **AvatarStack** | avatare suprapuse cu −10 px, inel `snow` de 2 px, plus chip-ul „+2 spots open” |
| **TabBar** | 84 px, bordură sus `line`, 5 tab-uri. Activ: pastilă punk 56×32 (radius 16) + text 700 ink. Inactiv: ink 60% |
| **ScreenHeader** | label (festival · loc) + titlu `display-sm` + buton rotund outline (ex. clopoțel) |
| **LiveBadge** | chip `red` cu text `snow`, punct alb + „LIVE · 22:47” |

## Aplicația de fan (`components/fan`, owner Frontend)
| Componentă | Specificații |
|---|---|
| **SquadCard** (swipe) | card `black`: numele squad-ului `display-lg` uppercase, cu un cuvânt `red`; sticker de match; jos o zonă `ink` cu titlul, meta, avatarele și tag-urile (chip outline). În spate, un card `red` puțin rotit, ca stivă |
| **ChatBubble / Composer** | bule `paper` cu radius `tile`; composer = input pastilă + buton rotund punk cu săgeată |
| **ListRow** | 56 înălțime, radius `tile`; avatar + titlu 700 + meta `mute-text` + acțiunea în dreapta |
| **LeaderboardRow** | loc, avatar, nume 700, meta, puncte `title-sm` |
| **CountdownOverlay** | cifra în `display-2xl` punk pe `black`, mesajul 17 / 600 alb |
| **Viewfinder** | radius `sheet` (28), fundal `ink`, cadru punctat 2 px punk, la 16 px de margine, radius 20 |
| **RecordButton** | cerc de 84 cu inel alb de 4 px, interior de 64 `red` |

## Dashboard-ul artistului (`components/artist`, owner Design+Pitch)
| Componentă | Specificații |
|---|---|
| **DropButton** | cerc de 204, fundal punk, inel de 18 px `snow` 18% (pulsează până la 32%), „DROP” în Bricolage 800 50 px ink |
| **KpiCard** | variante `red`, `ink`, `punk`, `white`; radius `card` (22), padding 24; titlu 13 / 700 uppercase +0.04em; subtitlu 11 la 60%; cifra `display-lg` |
| **DropStage** | ce vede juriul pe proiector în timpul DROP-ului: cardul erou `black`, text alb. Pe rând: countdown-ul în `display-2xl` (aceeași secundă ca pe telefoane, calculată din `starts_at`), contorul „clips in” în `display-xl`, „AI edit in progress”, apoi clipul „Ready to post”. Se citește de la 10 m |
| **BarChart / LineChart** | bare `red` cu radius 8 pe `ink`; linie `red` de 2 px pe `white`; fără gridlines grele, doar etichete de 11 px |

## Pattern-uri
- **Ecran mobil:** status bar → header (label + titlu + acțiune) → chip-uri de filtru → conținut (gap 16) → tab bar.
- **Card erou:** label sus, titlu Bricolage, 1–2 rânduri de meta, acțiunea jos (buton punk sau chip).
- **Stare goală:** label + un titlu scurt + un buton `primary`. Fără ilustrații.
- **Loading:** skeleton `paper`, cu același radius ca elementul final. Fără spinner pe tot ecranul.
- **Eroare:** text `red` 15 / 600 sub elementul afectat + acțiunea „Try again”.

## Când îți trebuie o componentă care nu e aici
1. Verifici că nu se poate face din ce există (de obicei se poate: Card + Label + Button).
2. Dacă nu se poate, o ceri la Design+Pitch. Spui ce problemă rezolvă și pe ce ecran.
3. Design+Pitch o face în cod și o trece în tabelul de aici la următorul checkpoint. Până atunci folosești un mock local, marcat ca mock.
