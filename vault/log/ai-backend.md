---
tags: [log]
owner: Backend
---
# Jurnal AI: Backend

Regulamentul (Art. 5.2) cere să notăm ce tool-uri AI am folosit și ce părți sunt generate sau asistate de AI. Claude adaugă un rând la fiecare bucată terminată. Din jurnalele astea se scrie secțiunea „AI” din README.

| Ora | Tool | Ce a generat sau asistat | Fișiere |
|---|---|---|---|
| 11.12 10:58 | Claude Code (Claude Opus 5.5) | propunerea `GET /api/time` și secțiunea „Ceasul comun” din contracte (documentație, fără cod) | `vault/produs/contracte.md`, `vault/decizii.md` |
| 12.12 10:38 | Claude Code (Claude Opus 5.5) + Supabase MCP | migrațiile `schema_v0` (tabele, RLS, grant-uri, realtime, bucket-uri, view `squad_points`) și `events_feed` (kind, genres, featured, cover_path, line-up); seed-ul demo cu nume fictive verificate să nu fie reale; teste pe roluri cu rollback; actualizarea contractului | `supabase/**`, `vault/produs/contracte.md`, `vault/echipa/backend.md` |
| 12.12 10:41 | Supabase CLI (`gen types`), rulat de Claude Code (Claude Opus 5.5) | tipurile TypeScript generate din schema remote (nu sunt scrise de mână) | `lib/supabase/types.ts` |
| 12.12 10:46 | Claude Code (Claude Opus 5.5) | clienții Supabase (browser, server cu cookie-uri, admin cu cheia secretă și `server-only`), după docs Supabase SSR și Next 16; constantele cu ID-urile demo | `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/admin.ts`, `lib/db/demo.ts` |
| 12.12 11:35 | Claude Code (Claude Opus 5.5) | ruta `POST /api/drops` (drop live + broadcast `countdown` prin REST, protecție la dublu-click), testată local cu un abonat pe canal; contractul actualizat | `app/api/drops/route.ts`, `vault/produs/contracte.md` |
| 12.12 11:45 | Claude Code (Claude Opus 5.5) | ruta `POST /api/drops/[id]/clips` (fanul din sesiune, verificare de membership, upsert pe drop+fan, signed upload URL cu upsert), testată cap-coadă cu un fan anonim real și upload în Storage; contractul actualizat | `app/api/drops/[id]/clips/route.ts`, `vault/produs/contracte.md` |
| 12.12 11:48 | Claude Code (Claude Opus 5.5) | ruta `POST /api/drops/[id]/end` (status ended, broadcast `ended`, drop_edits queued, idempotentă), testată local cu abonat pe canal și pe realtime-ul din drop_edits; contractul actualizat | `app/api/drops/[id]/end/route.ts`, `vault/produs/contracte.md` |
| 12.12 11:53 | Claude Code (Claude Opus 5.5) | ruta `GET /api/time` (fără cache, `connection()`) și helper-ul `measureServerOffset()` / `serverNow()` pentru ceasul comun, testate inclusiv cu un ceas decalat; contractul actualizat | `app/api/time/route.ts`, `lib/db/server-clock.ts`, `vault/produs/contracte.md` |
| 12.12 12:17 | Claude Code (Claude Opus 5.5) | ghidul pentru Frontend în contracte (legarea `/drop`, dashboard-ul, feed-ul, INNA și imaginile); documentație, fără cod | `vault/produs/contracte.md`, `vault/echipa/backend.md` |
| 12.12 12:50 | Claude Code (Claude Opus 5.5) + Supabase CLI | migrația `events_concert_billing` (kind `concert`, `event_artists.billing`), seed-ul aliniat cu afișele, testate cu rollback și aplicate după OK; tipurile regenerate; contractul actualizat | `supabase/migrations/20261212104645_events_concert_billing.sql`, `supabase/seed.sql`, `lib/supabase/types.ts`, `vault/produs/contracte.md` |
| 12.12 13:30 | Claude Code (Claude Opus 5.5) + Supabase CLI | migrația `drop_extras` (`drop_edits.hashtags`, `drop_edits.ready_at` cu trigger, `drop_clips.used_in_edit`, view-ul `drop_stats`), testată cu rollback și aplicată după OK; tipurile regenerate; contractul și Status live actualizate | `supabase/migrations/20261212112044_drop_extras.sql`, `lib/supabase/types.ts`, `vault/produs/contracte.md`, `vault/echipa/backend.md` |
| 12.12 13:41 | Claude Code (Claude Opus 5.5) | testul cu un telefon pe producție, cu un ascultător realtime pe laptop ca al doilea client (presence, countdown, clip, `ended`, simularea AI și creditul filtrat pe `profile_id`); contractul actualizat cu timpii măsurați, așteptarea fișierelor la AI și clipul mai mic la Frontend | `vault/produs/contracte.md`, `vault/echipa/backend.md` |
| 12.12 13:52 | Claude Code (Claude Opus 5.5) | ghidul pentru Frontend: lista „Ce e nou pentru Frontend”, preview-ul la squad (select verificat ca anon) și secțiunea despre contul cu poză și 14+ (în lucru); documentație, fără cod | `vault/produs/contracte.md`, `vault/echipa/backend.md` |
| 12.12 14:05 | Claude Code (Claude Opus 5.5), workflow de review cu 4 agenți | review adversarial pentru `drop_extras`: fără bug-uri în SQL; contractul precizat pentru AI (ordinea, `video_path`, `hashtags` niciodată null), pentru creditul fanului (canal separat, citire la `ready`) și pentru dashboard (`cities`, `seconds_to_ready`) | `vault/produs/contracte.md` |
