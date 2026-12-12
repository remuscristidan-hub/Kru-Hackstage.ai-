---
tags: [echipa]
---
# Ownership

Fiecare fișier are un singur owner. Owner-ul îl editează liber, iar ceilalți nu-l ating fără să-l întrebe. Așa nu vă suprascrieți munca și nu aveți conflicte la merge. Singura excepție e scaffold-ul de sâmbătă dimineață: în repo-ul de frontend, Frontend creează toate fișierele inițiale, iar după push fiecare preia ce e al lui.

## Cele trei repo-uri
| Repo | Pe laptop | Ce e în el | Cine lucrează în el |
|---|---|---|---|
| `Kru-Hackstage.ai-` (mare) | `kru/` | vault-ul, `CLAUDE.md`, `setup/`, pitch-ul, README-ul | toți |
| `Kru-Hackstage.ai-frontend` | `kru/frontend/` | aplicația Next.js, inclusiv rutele API. Vercel publică din el | Frontend, Design+Pitch, Backend și AI (rutele și clienții lor) |
| `kru-hasckstage.ai-backend` | `kru/backend/` | Supabase (migrații, seed) și worker-ul AI | Backend, AI |

Căile din tabelul de mai jos sunt relative la repo-ul lor. Văzute din `kru/`, unde pornești Claude, au în față `frontend/` sau `backend/`.

| Zonă | Owner | Repo | Căi |
|---|---|---|---|
| Aplicația de fan (ecrane mobile) | Frontend | frontend | `app/(fan)/**`, `components/fan/**`, `hooks/**` |
| Dashboard-ul artistului | Design+Pitch | frontend | `app/(artist)/**`, `components/artist/**` |
| Primitive UI, tokens, brand | Design+Pitch | frontend | `app/globals.css`, `components/ui/**`, `components/brand/**`, `public/brand/**` |
| API, clienții Supabase, date demo | Backend | frontend | `lib/supabase/**`, `lib/db/**`, `app/api/**` (în afară de `app/api/ai/**`) |
| DB, auth, realtime, storage: migrații, seed, RLS | Backend | backend | `supabase/**` |
| AI în aplicație: rute, scoruri, caption-uri | AI | frontend | `lib/ai/**`, `app/api/ai/**` |
| Worker-ul AI (tăierea video, dacă rulează local) | AI | backend | `scripts/ai/**` |
| Pitch, README, demo | Design+Pitch | mare | `pitch/**`, `README.md` |

## Vault
| Fișier | Owner |
|---|---|
| `vault/echipa/<rol>.md`, `vault/log/ai-<rol>.md` | omul cu rolul respectiv |
| `vault/design/**` | Design+Pitch |
| `vault/produs/contracte.md` | Backend |
| `vault/decizii.md` | oricine, dar doar adaugă rânduri la final |
| restul vault-ului | se schimbă doar după ce echipa e de acord, în chat |

## Fișiere comune: se editează doar după „claim”
- **frontend:** `package.json`, `package-lock.json`, `app/layout.tsx`, `app/page.tsx`, `next.config.*`, `middleware.ts` / `proxy.ts`, `tsconfig.json`, `components.json`, `lib/utils.ts`, `.env.example`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`
- **backend:** `package.json`, `package-lock.json`, `.env.example`, `.gitignore`
- **mare:** `.gitignore`, `.gitattributes`, `LICENSE`, `CLAUDE.md`

1. Scrii în chat: `[AI] claim package.json: adaug ffmpeg-static`.
2. Faci schimbarea minimă, dai commit și push imediat, în sub 10 minute.
3. Scrii `[AI] gata package.json`, iar ceilalți fac `git pull` și `npm install`.

Dependențele știute se instalează toate odată, la scaffold (lista e în [[frontend]]). Lockfile-ul e cea mai frecventă sursă de conflicte.

## Fișiere noi
Le creezi tot în zonele tale. Un helper de UI stă în `components/fan/` sau `components/artist/`, nu în `lib/`. Nu pui `page.tsx` direct în `app/(fan)/` sau `app/(artist)/`: ar răspunde tot la `/` și build-ul pică.

## Când ai nevoie de ceva din zona altcuiva
Nu edita fișierul. Cere-i owner-ului în chat ce îți trebuie (Claude îți scrie mesajul), lucrează între timp pe un mock local, în zona ta, și înlocuiește-l când vine varianta reală.

## Gardul tehnic
Fiecare om are în `.claude/settings.local.json` (personal, ne-versionat) reguli `deny` care îi împiedică pe Claude-ul lui să editeze zonele celorlalți. Regulile sunt în `setup/<rol>.settings.json` și acoperă toate trei repo-urile (căile din `frontend/` și `backend/` au prefixul respectiv). Gardul prinde orice editare făcută de Claude, inclusiv `>` sau `sed` din terminal, dar nu și un script care scrie singur fișiere, deci regula de ownership rămâne cea care contează. Funcționează doar dacă pornești Claude din `kru/`, rădăcina repo-ului mare. Regulile nu se scot: dacă îți trebuie o schimbare în zona altcuiva, o face owner-ul. Claude nu are voie să-și editeze `.claude/`.
