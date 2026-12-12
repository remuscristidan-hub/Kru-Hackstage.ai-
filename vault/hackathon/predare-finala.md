---
tags: [hackathon, predare]
---

# Predarea finală (emailul organizatorilor, 13 dec, ~01:10)

Adus în vault de Andrei la 01:20, ca să-l vadă toată echipa. Are prioritate față de [[hackstage-2026]] acolo unde diferă (ora: **10:05**, iar repo-ul **trebuie să fie public**).

## Emailul
> krew, your captain hands in the project by 10:05.
>
> HACKSTAGE · 12–13 December · Bucharest
>
> The final submission form is now open. Only your team captain can hand in: they open the team's page, the same link as their QR code, and press Hand in your project. Hand-in closes at Stop Code, Sunday at 10:05. Your captain can hand in now and edit it later from the same link.
>
> A link to your GitHub repository is required, and the repository must be public: the jury opens it without an account. Your presentation as a PDF is required too. Your captain should also add a short description of what you built, and a demo, a video or slides if you have them.
>
> For extra points, we'd like to see an export of your AI conversation history from the build, as a .md file uploaded with the hand-in. It helps the jury see how you worked. Remove any passwords or API keys from it before you share it.
>
> Please make sure your captain hands in on time. A team without a public repository and a PDF at 10:05 cannot be judged.
>
> The jury will deliberate until 12:00, when the finalists will be revealed on the screens at HALO and here by e-mail. Only the finalists will be invited, one by one, to present in front of the jury.

## Ce înseamnă pentru noi
- **Fără repo public și fără PDF la 10:05, nu suntem jurizați.** Căpitanul predă o primă variantă cât mai devreme (repo + PDF-ul de acum) și o completează până la 10:05, de pe același link.
- **Repo-ul rămâne public.** Juriul îl deschide fără cont. Scanat la 01:20: fără chei sau parole, nici în fișiere, nici în istoric.
- **Juriul alege finaliștii din ce predăm** (până la 12:00). Prezentarea, video-ul și README-ul trebuie să se înțeleagă fără noi în sală.
- **Puncte în plus: exportul conversațiilor AI** din build, ca `.md`, fără parole, chei sau date personale.

## Checklist pentru punctaj maxim
Criteriile: Impact 30%, Funcționalitate 25%, Originalitate 20%, Aplicabilitate 15%, Prezentare 10% (vezi [[hackstage-2026]]).

| Ce | Cine | Până la | Stare |
|---|---|---|---|
| Linkul GitHub (public) în formular | căpitanul | acum | repo public, scanat pentru chei la 01:20 |
| PDF-ul prezentării | Design+Pitch | prima variantă acum, finala 09:45 | `pitch/kru-pitch-hackstage.pdf` e cel de la prejurizare (12 dec, 21:23); de actualizat: fără DROP live (decizia de la 00:47), cu cifrele DROP-ului de la 09:00 |
| Descrierea scurtă în formular | căpitanul | acum | propunerea e mai jos |
| Video demo (30 s, 16:9) | Backend montează, echipa filmează MacBook-ul | 09:45 | pregătit; după DROP-ul de la 09:00 |
| Linkul aplicației: https://kru-xi.vercel.app | căpitanul | acum | Discover și dashboard-ul (`/artist`) merg fără cont; squad-urile, chatul și pozele cer cont |
| Cont demo pentru juriu (email + parolă doar în formular, **niciodată în repo**) | de decis | 09:30 | fără el, juriul vede doar Discover și dashboard-ul |
| README pentru juriu: ce e kru, ce merge, cum îl încerci, ce e real și ce e date demo, tehnologii, ce AI am folosit, echipa | Design+Pitch | 09:30 | acum are 8 rânduri; există un draft complet în notele Backend (`README-draft.md`) |
| Exportul conversațiilor AI (`.md`), fără secrete | fiecare om, din Claude-ul lui | 09:30 | de făcut; Backend poate da un script care transformă conversațiile în `.md` și scoate cheile |
| Jurnalul AI din vault (Art. 5.2) | fiecare rol | 09:30 | `vault/log/ai-design-pitch.md` e gol din 11 dec |
| Creditele: muzica generată cu AI, imaginile generate cu AI, afișele reale cu OK | Design+Pitch (README, slide-uri) | 09:30 | |

## Descrierea scurtă (propunere, în engleză)
> kru turns the crowd into the artist's camera crew. The artist hits DROP on a dashboard, every fan films the same 15 seconds on their phone, and an AI editor syncs the clips and cuts them on the beat into one vertical video, ready to post with a caption and hashtags. Around the DROP: event discovery with a map, squads you join with a swipe, squad chat, a festival map with meeting points, BeReal-style photos for squads and friends, squad battles, and memories that unlock 21 days later. Built in 24 hours with Next.js 16, Supabase (Postgres, RLS, Realtime, Storage) and a Python + ffmpeg AI worker.
