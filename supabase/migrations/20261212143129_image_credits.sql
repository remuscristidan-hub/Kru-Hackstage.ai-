-- =====================================================================
-- image_credits: afișele evenimentelor și pozele artiștilor, cu credit
-- (contracte.md, Ghid §2–§4).
--
-- 1. events.cover_credit: creditul afișului (ex. „Imagine generată AI”).
-- 2. artists.photo_path și artists.photo_credit: poza artistului din public/
--    și creditul ei.
--
-- Imaginile le pune Design în public/brand/events/ și public/brand/artists/;
-- Backend le leagă în seed. Căile sunt doar locale (încep cu /brand/...), ca
-- să nu ajungă în DB linkuri externe (next/image ar cere remotePatterns, iar
-- Art. 9.1 cere materiale cu acord).
-- Imaginea și creditul vin împreună: o imagine fără credit nu se poate salva,
-- pentru că Frontend arată mereu creditul lângă imagine (conținutul generat
-- cu AI se etichetează, Art. 9.2). În seed, cine pune cover_path pune și
-- cover_credit în același upsert.
--
-- Grant-urile pe events și artists sunt la nivel de tabel, deci acoperă și
-- coloanele noi: oricine le citește, doar serverul le scrie (RLS de acum).
-- Toate valorile de azi sunt null, deci check-urile trec pe datele existente.
-- =====================================================================

-- Dacă events sau artists sunt ocupate, migrația pică în 5 s în loc să
-- blocheze feed-ul și dashboard-ul.
set lock_timeout = '5s';

alter table public.events
  add column cover_credit text,
  add constraint events_cover_path_local
    check (cover_path is null or cover_path ~ '^/brand/events/[a-z0-9][a-z0-9._-]*\.(jpg|jpeg|png|webp)$'),
  add constraint events_cover_credit_len
    check (cover_credit is null or char_length(btrim(cover_credit)) between 1 and 80),
  add constraint events_cover_with_credit
    check ((cover_path is null) = (cover_credit is null));

alter table public.artists
  add column photo_path   text,
  add column photo_credit text,
  add constraint artists_photo_path_local
    check (photo_path is null or photo_path ~ '^/brand/artists/[a-z0-9][a-z0-9._-]*\.(jpg|jpeg|png|webp)$'),
  add constraint artists_photo_credit_len
    check (photo_credit is null or char_length(btrim(photo_credit)) between 1 and 80),
  add constraint artists_photo_with_credit
    check ((photo_path is null) = (photo_credit is null));
