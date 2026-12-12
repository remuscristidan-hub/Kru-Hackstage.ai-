---
tags: [index]
---
# kru: vault-ul echipei

> [!info] Ce e asta
> Sursa unică de adevăr pentru echipa kru la Hackstage 2026 (12–13 dec, București). Vault-ul stă în repo-ul mare, așa că se sincronizează la `git pull`. Claude-ul fiecăruia îl citește prin `CLAUDE.md`.

## De citit, în ordinea asta
1. [[hackstage-2026]]: regulile concursului, programul, jurizarea
2. [[kru]]: ce construim, ecranele, vocabularul
3. [[mvp-si-demo]]: ce intră în demo și programul zilei
4. [[ownership]]: cine deține ce fișiere
5. [[git-si-colaborare]]: cum lucrăm în paralel fără conflicte
6. [[design-system]] și [[componente]]: cum arată kru
7. [[contracte]]: datele și evenimentele comune
8. [[pitch]]: cum prezentăm kru în finală (mai ales pentru Design+Pitch)

## Echipa
| Rol | Fișier |
|---|---|
| Frontend | [[frontend]] |
| Backend | [[backend]] |
| AI | [[ai]] |
| Design+Pitch | [[design-pitch]] |

Numele fiecăruia stă în fișierul lui de rol, nu aici: patru oameni care editează același tabel în același timp ar da conflicte la `git pull`.

## Jurnale
- [[decizii]]: ce am hotărât și de ce
- `log/`: jurnalul de folosire AI al fiecăruia. E obligatoriu prin regulament (Art. 5.2) și din el scriem README-ul.

## Claude și skill-urile
La fiecare cerere, Claude se uită întâi prin lista de skill-uri disponibile și le folosește pe cele potrivite (regula e în `CLAUDE.md`). Fiecare om are alte skill-uri instalate, deci Claude le folosește pe ale lui. Regulile echipei rămân mai presus: dacă un skill propune branch-uri, worktree-uri sau push pe cont propriu, câștigă `CLAUDE.md`, iar noi lucrăm pe `main`.

## Setup (o singură dată, fiecare, înainte de eveniment)
Codul stă în două repo-uri separate, clonate în interiorul `kru/`: `frontend/` (aplicația Next.js, inclusiv rutele API) și `backend/` (Supabase și worker-ul AI). Vault-ul rămâne în repo-ul mare, care primește tot codul duminică ([[ownership]], [[git-si-colaborare]]).

1. Clonezi repo-ul mare, apoi, în el, pe cele două de cod (proprietarul vă invită ca colaboratori pe toate trei, ca să puteți da push):
   - `git clone https://github.com/remuscristidan-hub/Kru-Hackstage.ai-.git kru && cd kru`
   - `git clone https://github.com/remuscristidan-hub/Kru-Hackstage.ai-frontend.git frontend`
   - `git clone https://github.com/remuscristidan-hub/kru-hasckstage.ai-backend.git backend`
2. Îți alegi rolul (`frontend`, `backend`, `ai` sau `design-pitch`) și copiezi cele două fișiere personale. Exemplu pentru Frontend:
   - `cp setup/frontend.claude.md CLAUDE.local.md`
   - `mkdir -p .claude && cp setup/frontend.settings.json .claude/settings.local.json`
3. Îți scrii numele în fișierul tău din `vault/echipa/` (în `nume:` și în locul lui `___`).
4. Deschizi folderul `vault/` în Obsidian (Open folder as vault).
5. Pornești Claude Code în `kru/`, rădăcina repo-ului mare, nu în `frontend/` sau `backend/` (mereu de acolo, altfel gardul de la pasul 6 nu mai prinde) și îl întrebi: „Ce rol am și ce fac în prima oră?”. Trebuie să-ți răspundă cu rolul tău.
6. Verifici gardul: în Claude Code din terminal rulezi `/permissions`. La Deny trebuie să apară regulile `Edit(...)` din fișierul tău, inclusiv `Edit(/.claude/**)` și reguli care încep cu `/frontend/`. Dacă lista e goală, fișierul nu e în `.claude/settings.local.json` sau JSON-ul e stricat. (Nu-l testa cerându-i lui Claude să editeze fișierul altcuiva: refuză din cauza `CLAUDE.md` înainte să ajungă la permisiuni, deci testul trece oricum.)

`CLAUDE.local.md`, `.claude/settings.local.json` și `.obsidian/` sunt personale și nu intră în git.

**Ai făcut setup-ul înainte de 12 dec?** În `kru/` dai `git pull`, clonezi cele două repo-uri de cod (pasul 1) și copiezi din nou fișierul de gard (pasul 2, a doua comandă): regulile s-au schimbat.

## Înainte de sâmbătă
Fără cod (Art. 5.2), doar conturi și unelte:
- **Toți:** acces de push la cele trei repo-uri de GitHub, Node 20.9 sau mai nou (`node -v`), Claude Code logat, Obsidian, Setup-ul de mai sus făcut și verificat.
- **Backend:** organizația Supabase a echipei, cu ceilalți trei invitați, și Supabase CLI (`brew install supabase/tap/supabase`).
- **Frontend:** contul Vercel în care va sta proiectul, plus o probă a comenzilor de scaffold din [[frontend]] în `/tmp` (rezultatul îl ștergi; așa afli din timp dacă vreo comandă pune întrebări).
- **Repo privat + Vercel Pro trial** (decis pe 10 dec). Frontend pornește trial-ul **vineri**, nu mai devreme: ține 14 zile, deci acoperă evenimentul și încă vreo 10 zile. Creează echipa Vercel și îi invită pe ceilalți trei; fără card, nu se plătește nimic. Pe planul gratuit, cu repo privat, Vercel ar fi publicat doar commit-urile lui.
- **Toți:** cont Vercel legat de același cont GitHub cu care dați commit, și același email în `git config user.email`. Vercel publică doar commit-urile membrilor echipei.
- **AI:** `brew install ffmpeg`, cheia API a modelului pe care îl folosiți în produs, piesa liberă de drepturi pentru demo.
- **Design+Pitch:** fonturile pentru Figma și slide-uri: `brew install --cask font-bricolage-grotesque font-schibsted-grotesk`. Apoi fraza de deschidere, punctul slab și răspunsurile la întrebări din [[pitch]]: e research, permis înainte de eveniment. Slide-urile se fac la eveniment, cu capturi din aplicația reală.
- **Echipa:** cel puțin un iPhone și un Android pentru testul de cameră, încărcătoare, un hotspot de rezervă pentru demo.
- Organizatorul a promis programul pe ore până pe 10 dec. Când vine, îl treceți în [[hackstage-2026]].
