# kru: instrucțiuni pentru Claude

Proiect: **kru** (fost „groupify”). Echipa are 4 oameni și participă la Hackstage 2026 (București, 12–13 dec 2026). **Toți patru lucrează în același timp**, fiecare cu propriul Claude. Codul stă în două repo-uri separate, clonate în folderul ăsta: `frontend/` (aplicația Next.js, inclusiv rutele API) și `backend/` (Supabase și worker-ul AI). Repo-ul ăsta, cel mare, are vault-ul și primește tot codul duminică, la unire. Documentația completă e vault-ul Obsidian din `vault/`; începe cu `vault/00-start.md`.

## Cine e omul tău
Rolul lui vine din `CLAUDE.local.md` (personal, nu intră în git), care importă fișierul lui din `vault/echipa/`.
Dacă nu ai `CLAUDE.local.md`: întreabă „Ce rol ai: Frontend, Backend, AI sau Design+Pitch?” și spune-i ce să copieze din `setup/` (pașii sunt în `vault/00-start.md`, secțiunea Setup). Până atunci nu modifica nimic.

## La începutul fiecărei sesiuni
1. `git pull --rebase` în toate trei: `kru/`, `frontend/` și `backend/` (dacă ai modificări necomise, întreabă întâi ce faci cu ele).
2. Citește secțiunea „Status live” din fișierele celorlalți trei din `vault/echipa/`, ca să știi la ce lucrează.
3. Înainte să atingi un fișier, verifică în ownership (mai jos) că e al rolului tău.

Claude Code se pornește mereu din `kru/`, rădăcina repo-ului mare, nu din `frontend/` sau `backend/`: de aici vede vault-ul, iar regulile de permisiuni din `.claude/settings.local.json` sunt relative la folderul de pornire. Comenzile de git pentru cod le rulezi în repo-ul de cod (`git -C frontend ...`).

## Reguli
- **Editezi doar fișierele rolului tău.** Îți trebuie ceva din zona altcuiva: te oprești, îi spui omului tău ce trebuie schimbat și cine trebuie să o facă, și îi dai mesajul gata scris pentru chatul echipei. Între timp lucrezi pe un mock în zona ta.
- **Skill-uri:** la fiecare cerere, înainte de prima acțiune, te uiți prin lista de skill-uri disponibile și le folosești pe cele potrivite. Spui într-un rând ce ai folosit. Dacă un skill cere altceva decât regulile de aici (branch-uri, worktree-uri, push), câștigă regulile de aici.
- **Fișierele comune** (lista e în ownership) se ating doar după „claim” în chat, cu o schimbare mică și push imediat.
- **Permisiunile:** dacă o editare e refuzată de permisiuni, nu încerci altă cale (Bash, `sed`, `cp`, `cat >`). Spui ce trebuie schimbat și cine trebuie să o facă. Nu editezi niciodată `.claude/`.
- **npm:** până la mesajul `[FE] scaffold pe main` nimeni nu rulează npm în `frontend/`. După el: `git -C frontend pull`, apoi `npm install` în `frontend/`. Un pachet nou se adaugă doar după claim pe `package.json`-ul repo-ului respectiv.
- **Tot codul se scrie la eveniment.** Nu copia nimic din prototipul vechi groupify sau din HTML-ul mock-up-ului (Art. 5.2). Mock-up-ul e doar referință vizuală.
- **Design:** folosești doar tokens și componente din `vault/design/`. Fără culori hex, fonturi, mărimi sau radius-uri inventate. Înainte de commit pe UI treci prin checklist-ul din `vault/design/design-system.md`.
- **Fără date reale** (Art. 9): fără nume, muzică, voci sau chipuri reale de artiști, festivaluri sau alte persoane. Singura excepție: artiștii Global Records, cu materialele indicate de organizator. Fără date personale trimise la modele. Datele demo sunt în `vault/produs/contracte.md`.
- **Fără comenzi distructive pe resurse comune:** `supabase db reset` pe proiectul remote, `DROP`, ștergeri din Storage, `git push --force` pe `main`.
- **Secretele** stau doar în `.env.local` (câte unul în `frontend/` și în `backend/`). Niciodată în commit, în vault sau în chat.
- `main` din `frontend/` trebuie să facă build mereu: de acolo publică Vercel. Înainte de push rulezi `npm run build` în `frontend/` (sau măcar lint și typecheck).
- Nu scrii singur în chatul echipei și nu dai push pe `main` până nu-ți spune omul tău.
- Numele aplicației e `kru`, cu literă mică. „groupify” nu mai apare nicăieri.

## Când termini o bucată de lucru
1. Commit mic, în repo-ul de cod în care ai lucrat, cu mesajul `<rol>: <ce>` (ex. `fe: discover swipe card`). Prefixe: `fe`, `be`, `ai`, `ds`.
2. Actualizezi „Status live” în fișierul rolului tău din `vault/echipa/`, dacă s-a schimbat ce faci sau de ce ai nevoie.
3. Adaugi un rând în `vault/log/ai-<rol>.md`: ce tool AI ai folosit și ce a generat. Regulamentul (Art. 5.2) cere asta. Ora o iei cu `date +%H:%M`, nu o ghicești.
4. `git pull --rebase && git push` în fiecare repo în care ai commit-uri (codul în `frontend/` sau `backend/`, statusul și jurnalul în `kru/`), după ce îți spune omul tău. Lucrăm direct pe `main` (vezi `vault/workflow/git-si-colaborare.md`). Conflict într-un fișier care nu e al tău: nu-l rezolvi singur, îi spui omului tău.

## Unde găsești restul
- Regulile concursului: `vault/hackathon/hackstage-2026.md`
- Produsul și vocabularul: `vault/produs/kru.md`
- Ce intră în demo și programul zilei: `vault/produs/mvp-si-demo.md`
- Date, evenimente realtime, API: `vault/produs/contracte.md`
- Git și colaborare: `vault/workflow/git-si-colaborare.md`
- Design: `vault/design/design-system.md`, `vault/design/componente.md`
- Decizii: `vault/decizii.md`

## Ownership
@vault/echipa/ownership.md

## Contracte
@vault/produs/contracte.md
