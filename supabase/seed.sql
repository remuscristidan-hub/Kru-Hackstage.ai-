-- kru: date demo (fictive), cu ID-urile fixe din vault/produs/contracte.md.
-- Aceleași ID-uri sunt constante în lib/db/demo.ts.
-- Fără profiles și messages: le creează fanii la join.
--
-- 10 evenimente inventate în feed. Primele 4 (featured) au afiș, line-up (ca pe
-- afiș) și câte 3 squad-uri. Celelalte 6 au line-up (pentru Match), dar nu au
-- afiș și nici squad-uri. Evenimentul …004 e concert. 8 artiști inventați, plus
-- INNA pe …011. La final: un eveniment real (…020, Noua Unspe la Beach, Please!),
-- cu OK, featured, fără squad-uri, apoi 7 seri reale cu afiș (…053–…059, artiștii
-- …033–…039), cu OK, fără squad-uri, cu datele care lipsesc de pe afiș fictive.
--
-- NUMELE ȘI IMAGINILE SUNT PROVIZORII. Le dau alții (nu Backend), nu știm
-- când. Sunt inventate (Art. 9.1). Când vin cele finale:
--   1. se schimbă DOAR aici (name, handle, venue, cover_path...), ID-urile rămân;
--   2. supabase db query --remote -f supabase/seed.sql --yes
-- ATENȚIE: `db push --include-seed` NU rulează din nou un seed deja aplicat,
-- doar îi actualizează hash-ul. De aceea pasul 2 e `db query`.
-- Seed-ul face upsert pe id, deci rândurile existente se actualizează.
-- Codul nu scrie nume de mână: citește din DB după ID.
-- cover_path: calea din public/ (ex. /brand/events/driftline.jpg) sau null.
-- cover_credit (și photo_credit la artiști) e obligatoriu când cover_path (photo_path)
-- nu e null, și null altfel: un check din migrația image_credits le cere împreună.

-- …005–…010: afișele desenate din cod (13 dec, 03:41; nu sunt generate AI), credit „Afiș: kru”, fără featured.
insert into public.events (id, name, venue, city, starts_at, ends_at, kind, genres, featured, cover_path, cover_credit)
values
  -- NIBIRU (Costinești) e un loc real: numele e folosit cu OK-ul organizatorului
  -- (transmis de Andrei, 12 dec, 17:13), doar pentru eveniment (Art. 9.1). Festivalul rămâne inventat.
  -- 13 dec, 03:05: seara poartă direct numele NIBIRU (Andrei: îi putem folosi numele și o imagine de-a lor),
  -- cu fotografia lor de noapte de pe nibiru.net, fără artiști (Art. 9.1). Datele și line-up-ul rămân inventate.
  ('00000000-0000-0000-0000-000000000001', 'NIBIRU 2027', 'NIBIRU', 'Costinești',
   '2027-07-16 15:00:00+00', '2027-07-18 23:00:00+00', 'festival', array['pop', 'house', 'hip-hop'], true,
   '/brand/events/nibiru-2027.webp', 'Foto: NIBIRU'),
  ('00000000-0000-0000-0000-000000000002', 'Copperline Fest 2027', 'Copperline Park Stage', 'Cluj-Napoca',
   '2027-08-06 14:00:00+00', '2027-08-08 22:00:00+00', 'festival', array['indie', 'pop', 'hip-hop'], true,
   '/brand/events/copperline-fest-2027.webp', 'Imagine generată AI'),
  -- porți 23:00 ora României (UTC+2 iarna)
  ('00000000-0000-0000-0000-000000000003', 'Subgrid Night', 'Subgrid', 'București',
   '2027-01-22 21:00:00+00', '2027-01-23 04:00:00+00', 'club', array['house', 'techno'], true,
   '/brand/events/subgrid-night.webp', 'Imagine generată AI'),
  -- concert: porți 20:00 ora României (UTC+2 iarna)
  ('00000000-0000-0000-0000-000000000004', 'KAI SOLEN: Live', 'Echo Vault', 'Timișoara',
   '2027-02-12 18:00:00+00', '2027-02-12 21:00:00+00', 'concert', array['hip-hop', 'trap'], true,
   '/brand/events/kai-solen-live.webp', 'Imagine generată AI'),
  ('00000000-0000-0000-0000-000000000005', 'Pixel Bloom Club Night', 'Atelier 21', 'Cluj-Napoca',
   '2027-03-05 20:00:00+00', '2027-03-06 03:00:00+00', 'club', array['indie', 'electronic'], false,
   '/brand/events/pixel-bloom-club-night.webp', 'Afiș: kru'),
  ('00000000-0000-0000-0000-000000000006', 'Greenvale Weekender 2027', 'Câmpul Greenvale', 'Sibiu',
   '2027-06-11 14:00:00+00', '2027-06-13 23:00:00+00', 'festival', array['indie', 'rock', 'pop'], false,
   '/brand/events/greenvale-weekender-2027.webp', 'Afiș: kru'),
  ('00000000-0000-0000-0000-000000000007', 'Glowmark District', 'Depozitul Est', 'Iași',
   '2027-04-16 20:00:00+00', '2027-04-17 04:00:00+00', 'club', array['house', 'disco'], false,
   '/brand/events/glowmark-district.webp', 'Afiș: kru'),
  ('00000000-0000-0000-0000-000000000008', 'Neon Criș Fest 2027', 'Malul Crișului Stage', 'Oradea',
   '2027-08-27 15:00:00+00', '2027-08-29 23:00:00+00', 'festival', array['pop', 'dance'], false,
   '/brand/events/neon-cris-fest-2027.webp', 'Afiș: kru'),
  ('00000000-0000-0000-0000-000000000009', 'Lowlight Sessions', 'Sala Lowlight', 'Brașov',
   '2027-02-26 21:00:00+00', '2027-02-27 05:00:00+00', 'club', array['techno'], false,
   '/brand/events/lowlight-sessions.webp', 'Afiș: kru'),
  ('00000000-0000-0000-0000-000000000010', 'Driftline Winter Session', 'Driftline Loft', 'București',
   '2027-12-10 20:00:00+00', '2027-12-11 03:00:00+00', 'club', array['pop', 'house'], false,
   '/brand/events/driftline-winter-session.webp', 'Afiș: kru')
on conflict (id) do update set
  name       = excluded.name,
  venue      = excluded.venue,
  city       = excluded.city,
  starts_at  = excluded.starts_at,
  ends_at    = excluded.ends_at,
  kind       = excluded.kind,
  genres     = excluded.genres,
  featured   = excluded.featured,
  cover_path = excluded.cover_path,
  cover_credit = excluded.cover_credit;

-- Coordonatele evenimentelor, pentru harta României (migrația events_geo).
-- Locurile sunt inventate, deci punctele sunt în orașul evenimentului; două
-- evenimente din același oraș au o mică distanță între ele, ca pin-urile să nu
-- se suprapună. Separat de upsert-ul de mai sus, care nu atinge lat și lng.
update public.events as e
set lat = v.lat, lng = v.lng
from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 43.9470, 28.6330), -- Costinești
  ('00000000-0000-0000-0000-000000000002'::uuid, 46.7690, 23.5790), -- Cluj-Napoca
  ('00000000-0000-0000-0000-000000000003'::uuid, 44.4355, 26.1025), -- București
  ('00000000-0000-0000-0000-000000000004'::uuid, 45.7537, 21.2257), -- Timișoara
  ('00000000-0000-0000-0000-000000000005'::uuid, 46.7784, 23.6050), -- Cluj-Napoca
  ('00000000-0000-0000-0000-000000000006'::uuid, 45.7983, 24.1256), -- Sibiu
  ('00000000-0000-0000-0000-000000000007'::uuid, 47.1585, 27.6014), -- Iași
  ('00000000-0000-0000-0000-000000000008'::uuid, 47.0546, 21.9285), -- Oradea
  ('00000000-0000-0000-0000-000000000009'::uuid, 45.6427, 25.5887), -- Brașov
  ('00000000-0000-0000-0000-000000000010'::uuid, 44.4480, 26.0850)  -- București
) as v (id, lat, lng)
where e.id = v.id;

-- …011 e INNA (Global Records): numele e folosit cu OK-ul organizatorului
-- (confirmat de Andrei, 12 dec, 17:00), doar pentru eveniment (Art. 9.1).
insert into public.artists (id, name, handle)
values
  ('00000000-0000-0000-0000-000000000011', 'INNA',       'inna'),
  ('00000000-0000-0000-0000-000000000012', 'Bass Mamas', 'bassmamas'),
  ('00000000-0000-0000-0000-000000000013', 'KAI SOLEN',  'kaisolen')
on conflict (id) do update set
  name   = excluded.name,
  handle = excluded.handle;

-- Line-up-urile celor 4 evenimente featured, exact ca pe afișe.
-- billing = poziția pe afiș: 1 = headliner, apoi 2, 3 în ordinea de pe afiș.
-- Artistul …011 (INNA) e headliner-ul festivalurilor.
insert into public.event_artists (event_id, artist_id, billing)
values
  -- Driftline 2027: …011 · Bass Mamas · KAI SOLEN
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 1),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000012', 2),
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 3),
  -- Copperline Fest 2027: …011 · KAI SOLEN · Bass Mamas
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000011', 1),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000013', 2),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000012', 3),
  -- Subgrid Night: Bass Mamas (all night long) · KAI SOLEN (live)
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000012', 1),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000013', 2),
  -- KAI SOLEN: Live · special guest Bass Mamas
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000013', 1),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000012', 2)
on conflict (event_id, artist_id) do update set
  billing = excluded.billing;

-- Artistul …011 nu mai e în line-up-ul de la Subgrid și de la concertul KAI SOLEN.
delete from public.event_artists
where (event_id, artist_id) in (
  ('00000000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000011'::uuid),
  ('00000000-0000-0000-0000-000000000004'::uuid, '00000000-0000-0000-0000-000000000011'::uuid)
);

-- Încă 5 artiști și line-up pentru celelalte 6 evenimente, ca Match (/match) să aibă
-- ce potrivi. Numele sunt inventate și verificate pe 12 dec cu o căutare web: niciunul
-- nu există și niciunul nu e aproape de un artist real din același gen (Art. 9.1).
-- …011 (va fi INNA) nu intră în line-up-uri noi: un artist real nu apare la
-- evenimente inventate. Line-up-urile urmează genurile evenimentelor.
insert into public.artists (id, name, handle)
values
  ('00000000-0000-0000-0000-000000000014', 'Velvet Quarry',      'velvetquarry'),     -- duo disco/house
  ('00000000-0000-0000-0000-000000000015', 'Tin Lantern Parade', 'tinlanternparade'), -- trupă indie rock
  ('00000000-0000-0000-0000-000000000016', 'Glass Heron Club',   'glassheronclub'),   -- duo synth-pop
  ('00000000-0000-0000-0000-000000000017', 'NIGHT LEDGER',       'nightledger'),      -- DJ techno/house
  ('00000000-0000-0000-0000-000000000018', 'IRON LATTICE',       'ironlattice')       -- producător techno
on conflict (id) do update set
  name   = excluded.name,
  handle = excluded.handle;

insert into public.event_artists (event_id, artist_id, billing)
values
  -- Pixel Bloom Club Night (indie, electronic): Glass Heron Club · Tin Lantern Parade · IRON LATTICE
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000016', 1),
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000015', 2),
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000018', 3),
  -- Greenvale Weekender 2027 (indie, rock, pop): Tin Lantern Parade · Glass Heron Club
  ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000015', 1),
  ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000016', 2),
  -- Glowmark District (house, disco): Velvet Quarry · NIGHT LEDGER · Bass Mamas
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000014', 1),
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000017', 2),
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000012', 3),
  -- Neon Criș Fest 2027 (pop, dance): Velvet Quarry · Glass Heron Club · KAI SOLEN
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000014', 1),
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000016', 2),
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000013', 3),
  -- Lowlight Sessions (techno): IRON LATTICE · NIGHT LEDGER
  ('00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000018', 1),
  ('00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000017', 2),
  -- Driftline Winter Session (pop, house): Bass Mamas · Velvet Quarry · NIGHT LEDGER
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000012', 1),
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000014', 2),
  ('00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000017', 3)
on conflict (event_id, artist_id) do update set
  billing = excluded.billing;

-- Câte 3 squad-uri pe fiecare eveniment cu design.
insert into public.squads (id, event_id, artist_id, name, max_members, vibe_tags)
values
  -- Driftline 2027 · Costinești
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000011', 'Neon Wolves', 8, array['pop', 'front row', 'glitter']),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000012', 'Bass Mamas Crew', 8, array['house', 'all night', 'bass']),
  ('00000000-0000-0000-0000-000000000023', '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000011', 'Costinești Crew', 8, array['beach', 'sunset', 'chill']),
  -- Copperline Fest 2027 · Cluj-Napoca
  ('00000000-0000-0000-0000-000000000024', '00000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000011', 'Copper Kids', 8, array['pop', 'singalong', 'front row']),
  ('00000000-0000-0000-0000-000000000025', '00000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000013', 'Indie Owls', 6, array['indie', 'late night', 'chill']),
  ('00000000-0000-0000-0000-000000000026', '00000000-0000-0000-0000-000000000002',
   '00000000-0000-0000-0000-000000000012', 'Cluj Crew', 8, array['locals', 'house', 'all weekend']),
  -- Subgrid Night · București
  ('00000000-0000-0000-0000-000000000027', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-000000000012', 'Strobe Squad', 6, array['techno', 'dark room', 'all night']),
  ('00000000-0000-0000-0000-000000000028', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-000000000012', 'Glitter Unit', 6, array['house', 'dance', 'glitter']),
  ('00000000-0000-0000-0000-000000000029', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-000000000013', 'București Crew', 8, array['locals', 'afterparty', 'bass']),
  -- KAI SOLEN: Live · Echo Vault, Timișoara
  ('00000000-0000-0000-0000-000000000030', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000013', 'Trap Pack', 6, array['hip-hop', 'trap', 'front row']),
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000013', 'Bars & Stars', 6, array['hip-hop', 'singalong', 'pop']),
  ('00000000-0000-0000-0000-000000000032', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000012', 'Timișoara Crew', 8, array['locals', 'bass', 'all night'])
on conflict (id) do update set
  event_id    = excluded.event_id,
  artist_id   = excluded.artist_id,
  name        = excluded.name,
  max_members = excluded.max_members,
  vibe_tags   = excluded.vibe_tags;

-- Premiile din Battles: câte 3 pe fiecare eveniment cu design (rank 1 = primul loc).
-- Fără nume de artiști în titluri (Art. 9.1). Meet & greet doar unde headliner-ul
-- e inventat (Subgrid: Bass Mamas, KAI SOLEN: Live: KAI SOLEN); la Driftline și
-- Copperline headliner-ul e …011 (va fi INNA), deci acolo premiul 1 e backstage.
insert into public.rewards (id, event_id, rank, kind, title)
values
  -- Driftline 2027
  ('00000000-0000-0000-0000-000000000041', '00000000-0000-0000-0000-000000000001', 1, 'backstage', 'Backstage access for the whole squad'),
  ('00000000-0000-0000-0000-000000000042', '00000000-0000-0000-0000-000000000001', 2, 'merch',     'kru merch for the whole squad'),
  ('00000000-0000-0000-0000-000000000043', '00000000-0000-0000-0000-000000000001', 3, 'shoutout',  'Shoutout on the big screen at the next DROP'),
  -- Copperline Fest 2027
  ('00000000-0000-0000-0000-000000000044', '00000000-0000-0000-0000-000000000002', 1, 'backstage', 'Backstage access for the whole squad'),
  ('00000000-0000-0000-0000-000000000045', '00000000-0000-0000-0000-000000000002', 2, 'merch',     'kru merch for the whole squad'),
  ('00000000-0000-0000-0000-000000000046', '00000000-0000-0000-0000-000000000002', 3, 'shoutout',  'Shoutout on the big screen at the next DROP'),
  -- Subgrid Night
  ('00000000-0000-0000-0000-000000000047', '00000000-0000-0000-0000-000000000003', 1, 'meet_greet', 'Meet & greet with the headliner'),
  ('00000000-0000-0000-0000-000000000048', '00000000-0000-0000-0000-000000000003', 2, 'merch',      'kru merch for the whole squad'),
  ('00000000-0000-0000-0000-000000000049', '00000000-0000-0000-0000-000000000003', 3, 'shoutout',   'Shoutout on the big screen at the next DROP'),
  -- KAI SOLEN: Live
  ('00000000-0000-0000-0000-000000000050', '00000000-0000-0000-0000-000000000004', 1, 'meet_greet', 'Meet & greet with the headliner'),
  ('00000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-000000000004', 2, 'merch',      'kru merch for the whole squad'),
  ('00000000-0000-0000-0000-000000000052', '00000000-0000-0000-0000-000000000004', 3, 'shoutout',   'Shoutout on the big screen at the next DROP')
on conflict (id) do update set
  event_id = excluded.event_id,
  rank     = excluded.rank,
  kind     = excluded.kind,
  title    = excluded.title;

-- Noua Unspe: Live, la Beach, Please! (Costinești): eveniment real, cerut de
-- Frontend pe 12 dec, 19:10 (vault/decizii.md). Afișul original și numele sunt
-- folosite cu OK-ul de la Beach, Please!, doar pentru eveniment (Art. 9.1), ca
-- la INNA și NIBIRU. Datele sunt cele de pe afiș (8–12 iulie 2026), fără o
-- ediție 2027 inventată. Artistul …019 nu intră în alte line-up-uri. Andrei a
-- confirmat la 19:16 că OK-ul acoperă și numele trupei.
-- Punctul e în Costinești, puțin lângă …001, ca pin-urile să nu se suprapună.
insert into public.artists (id, name, handle)
values
  ('00000000-0000-0000-0000-000000000019', 'Noua Unspe', 'nouaunspe')
on conflict (id) do update set
  name   = excluded.name,
  handle = excluded.handle;

insert into public.events (id, name, venue, city, starts_at, ends_at, kind, genres, featured,
                           cover_path, cover_credit, lat, lng)
values
  -- 8 iulie, 18:00 ora României (UTC+3 vara) → 12 iulie, 23:00
  ('00000000-0000-0000-0000-000000000020', 'Noua Unspe: Live', 'Beach, Please!', 'Costinești',
   '2026-07-08 15:00:00+00', '2026-07-12 20:00:00+00', 'concert', array['pop', 'rock', 'indie'], true,
   -- afișul original, pe main din 19:22 (67649ee)
   '/brand/events/noua-unspe-live.webp', 'Afiș: Beach, Please!', 43.9520, 28.6385)
on conflict (id) do update set
  name         = excluded.name,
  venue        = excluded.venue,
  city         = excluded.city,
  starts_at    = excluded.starts_at,
  ends_at      = excluded.ends_at,
  kind         = excluded.kind,
  genres       = excluded.genres,
  featured     = excluded.featured,
  cover_path   = excluded.cover_path,
  cover_credit = excluded.cover_credit,
  lat          = excluded.lat,
  lng          = excluded.lng;

insert into public.event_artists (event_id, artist_id, billing)
values
  ('00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000019', 1)
on conflict (event_id, artist_id) do update set
  billing = excluded.billing;

-- 7 seri reale cu afiș, cerute de Frontend (13 dec, 00:19). Andrei a confirmat la 00:29
-- OK-ul organizatorilor pentru toate cele 7 afișe (Art. 9.1), iar la 00:30 că ce lipsește
-- de pe afiș poate fi fictiv. Fiecare artist apare doar în seara afișului lui (billing 1).
-- Fără squad-uri și fără premii, ca la …020.
-- De pe afiș: numele, locul, ziua și luna (plus anul la …053 și …056, ora la …053 și …059).
-- FICTIVE (lipsesc de pe afiș): anul 2027 la …054, …055, …057, …058, …059; orașul la …053
-- (Caransebeș); ora 20:00 la concertele fără oră, ca la …004; orele festivalurilor, ca la …020.
-- Fus orar: România și Moldova UTC+2 iarna, UTC+3 vara.
-- lat/lng: locul serii, ca pin-urile să nu se suprapună cu cele vechi. Chișinău e în afara
-- României (check-ul events_geo_romania), deci null: apare în grilă, nu pe hartă.
-- cover_path și cover_credit: afișele sunt pe main din 13 dec, 02:59 (puse de Dan, cu acordul Design).
-- featured doar la serile care urmează: Discover pune featured-urile primele, după dată, deci o seară
-- trecută (…053, …056) ar ajunge țigla mare. Afișul apare oricum, și fără featured.
insert into public.artists (id, name, handle)
values
  ('00000000-0000-0000-0000-000000000033', 'Eva Timush', 'evatimush'),
  ('00000000-0000-0000-0000-000000000034', 'Alina Eremia', 'alinaeremia'),
  ('00000000-0000-0000-0000-000000000035', 'Carla''s Dreams', 'carlasdreams'),
  ('00000000-0000-0000-0000-000000000036', 'Irina Rimes', 'irinarimes'),
  ('00000000-0000-0000-0000-000000000037', 'Nicole Cherry', 'nicolecherry'),
  ('00000000-0000-0000-0000-000000000038', 'Erika Isac', 'erikaisac'),
  ('00000000-0000-0000-0000-000000000039', 'The Motans', 'themotans')
on conflict (id) do update set
  name   = excluded.name,
  handle = excluded.handle;

insert into public.events (id, name, venue, city, starts_at, ends_at, kind, genres, featured,
                           cover_path, cover_credit, lat, lng)
values
  -- 7 nov 2025, 16:00 (UTC+2) → 19:00
  ('00000000-0000-0000-0000-000000000053', 'Balul Bobocilor CNTD 2025', 'Sala Polivalentă', 'Caransebeș',
   '2025-11-07 14:00:00+00', '2025-11-07 17:00:00+00', 'concert', array['pop'], false,
   '/brand/events/balul-bobocilor-cntd-2025.webp', 'Afiș: Balul Bobocilor CNTD 2025', 45.4146, 22.2197),
  -- 8 dec 2027, 20:00 (UTC+2) → 23:00
  ('00000000-0000-0000-0000-000000000054', 'Alina Eremia: Antifragil', 'Palatul Bragadiru', 'București',
   '2027-12-08 18:00:00+00', '2027-12-08 21:00:00+00', 'concert', array['pop'], true,
   '/brand/events/alina-eremia-antifragil.webp', 'Afiș: Multi Sensorial Specials', 44.4167, 26.0889),
  -- 20 feb 2027, 20:00 (UTC+2) → 23:00
  ('00000000-0000-0000-0000-000000000055', 'Carla''s Dreams Simfonic', 'Sala Palatului', 'București',
   '2027-02-20 18:00:00+00', '2027-02-20 21:00:00+00', 'concert', array['pop'], true,
   '/brand/events/carlas-dreams-simfonic.webp', 'Afiș: Carla''s Dreams Simfonic', 44.4391, 26.0962),
  -- 13 nov 2026, 20:00 (UTC+2) → 23:00
  ('00000000-0000-0000-0000-000000000056', 'Irina Rimes', 'Palatul Național „Nicolae Sulac”', 'Chișinău',
   '2026-11-13 18:00:00+00', '2026-11-13 21:00:00+00', 'concert', array['pop'], false,
   '/brand/events/irina-rimes.webp', 'Afiș: GNB Agency', null, null),
  -- 14 aug 2027, 18:00 (UTC+3) → 02:00
  ('00000000-0000-0000-0000-000000000057', 'NORD Festival', 'Mamaia Nord', 'Mamaia',
   '2027-08-14 15:00:00+00', '2027-08-14 23:00:00+00', 'festival', array['pop', 'dance'], true,
   '/brand/events/nord-festival.webp', 'Afiș: NORD Festival', 44.2705, 28.6195),
  -- 11 iul 2027, 18:00 (UTC+3) → 13 iul, 23:00
  ('00000000-0000-0000-0000-000000000058', 'Erika Isac la Beach, Please!', 'Beach, Please!', 'Costinești',
   '2027-07-11 15:00:00+00', '2027-07-13 20:00:00+00', 'festival', array['pop', 'hip-hop'], true,
   '/brand/events/erika-isac-beach-please.webp', 'Afiș: Beach, Please!', 43.9500, 28.6372),
  -- 16 aug 2027, 21:00 (UTC+3) → 00:00
  ('00000000-0000-0000-0000-000000000059', 'The Motans: Concert extraordinar', 'Piața Unirii', 'Focșani',
   '2027-08-16 18:00:00+00', '2027-08-16 21:00:00+00', 'concert', array['pop'], true,
   '/brand/events/the-motans-concert-extraordinar.webp', 'Afiș: The Motans, Concert extraordinar', 45.6966, 27.1838)
on conflict (id) do update set
  name         = excluded.name,
  venue        = excluded.venue,
  city         = excluded.city,
  starts_at    = excluded.starts_at,
  ends_at      = excluded.ends_at,
  kind         = excluded.kind,
  genres       = excluded.genres,
  featured     = excluded.featured,
  cover_path   = excluded.cover_path,
  cover_credit = excluded.cover_credit,
  lat          = excluded.lat,
  lng          = excluded.lng;

insert into public.event_artists (event_id, artist_id, billing)
values
  ('00000000-0000-0000-0000-000000000053', '00000000-0000-0000-0000-000000000033', 1),
  ('00000000-0000-0000-0000-000000000054', '00000000-0000-0000-0000-000000000034', 1),
  ('00000000-0000-0000-0000-000000000055', '00000000-0000-0000-0000-000000000035', 1),
  ('00000000-0000-0000-0000-000000000056', '00000000-0000-0000-0000-000000000036', 1),
  ('00000000-0000-0000-0000-000000000057', '00000000-0000-0000-0000-000000000037', 1),
  ('00000000-0000-0000-0000-000000000058', '00000000-0000-0000-0000-000000000038', 1),
  ('00000000-0000-0000-0000-000000000059', '00000000-0000-0000-0000-000000000039', 1)
on conflict (event_id, artist_id) do update set
  billing = excluded.billing;

-- ---------------------------------------------------------------------
-- Descrierile scurte (events.blurb, din 13 dec, 03:05): sub afiș și pe pagina serii, în locul
-- creditului. La artiștii reali, doar ce scrie pe afiș (Art. 9.1); restul e inventat.
-- ---------------------------------------------------------------------
update public.events e
set blurb = v.blurb
from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, 'Three summer nights by the sea at NIBIRU'),
  ('00000000-0000-0000-0000-000000000002'::uuid, 'Indie, pop and hip-hop under the Cluj summer sky'),
  ('00000000-0000-0000-0000-000000000003'::uuid, 'House and techno until sunrise'),
  ('00000000-0000-0000-0000-000000000004'::uuid, 'KAI SOLEN''s hip-hop show, live in Timișoara'),
  ('00000000-0000-0000-0000-000000000005'::uuid, 'Indie and electronic all night at Atelier 21'),
  ('00000000-0000-0000-0000-000000000006'::uuid, 'A weekend of indie and rock outside Sibiu'),
  ('00000000-0000-0000-0000-000000000007'::uuid, 'Disco and house in an old warehouse'),
  ('00000000-0000-0000-0000-000000000008'::uuid, 'Pop and dance on the banks of the Criș'),
  ('00000000-0000-0000-0000-000000000009'::uuid, 'Techno in the dark, deep into the night'),
  ('00000000-0000-0000-0000-000000000010'::uuid, 'Driftline''s winter club night'),
  ('00000000-0000-0000-0000-000000000020'::uuid, 'Noua Unspe live at Beach, Please!'),
  ('00000000-0000-0000-0000-000000000053'::uuid, 'Freshers'' ball with Eva Timush'),
  ('00000000-0000-0000-0000-000000000054'::uuid, 'An evening with Alina Eremia, lit by a thousand candles'),
  ('00000000-0000-0000-0000-000000000055'::uuid, 'Carla''s Dreams, symphonic, at Sala Palatului'),
  ('00000000-0000-0000-0000-000000000056'::uuid, 'Irina Rimes live at Palatul Național'),
  ('00000000-0000-0000-0000-000000000057'::uuid, 'Nicole Cherry live at NORD Festival'),
  ('00000000-0000-0000-0000-000000000058'::uuid, 'Erika Isac on the Beach, Please! stage'),
  ('00000000-0000-0000-0000-000000000059'::uuid, 'The Motans open-air in Piața Unirii')
) as v(id, blurb)
where e.id = v.id;

-- ---------------------------------------------------------------------
-- Genul artiștilor inventați (artists.genre, din 13 dec, 04:10): chip-ul de pe pagina artistului
-- (/a/[handle]). Doar artiștii inventați (…012–…018), după descrierile lor din contracte.md;
-- la artiștii reali nu scriem nimic în plus (Art. 9.1).
-- ---------------------------------------------------------------------
update public.artists a
set genre = v.genre
from (values
  ('00000000-0000-0000-0000-000000000012'::uuid, 'house'),
  ('00000000-0000-0000-0000-000000000013'::uuid, 'hip-hop'),
  ('00000000-0000-0000-0000-000000000014'::uuid, 'disco'),
  ('00000000-0000-0000-0000-000000000015'::uuid, 'indie'),
  ('00000000-0000-0000-0000-000000000016'::uuid, 'pop'),
  ('00000000-0000-0000-0000-000000000017'::uuid, 'techno'),
  ('00000000-0000-0000-0000-000000000018'::uuid, 'techno')
) as v(id, genre)
where a.id = v.id;

-- ---------------------------------------------------------------------
-- Recompensele pe puncte (point_rewards, din 13 dec, 07:10): catalogul din aplicație. Titluri generice,
-- fără mărci sau artiști reali (Art. 9.1). Stocul null = nelimitat.
-- ---------------------------------------------------------------------
insert into public.point_rewards (id, title, description, kind, cost, stock, sort) values
  ('00000000-0000-0000-0000-000000000301', 'Free soft drink at the bar', 'Show the code at any bar at the venue.', 'drink', 20, null, 1),
  ('00000000-0000-0000-0000-000000000302', 'kru sticker pack', 'Five stickers from the kru stand.', 'merch', 30, null, 2),
  ('00000000-0000-0000-0000-000000000303', '15% off at the merch stand', 'One purchase, any item.', 'discount', 50, null, 3),
  ('00000000-0000-0000-0000-000000000304', 'Fast lane at the entrance', 'Skip the queue once, for you.', 'upgrade', 80, null, 4),
  ('00000000-0000-0000-0000-000000000305', 'kru tote bag', 'While stocks last.', 'merch', 120, 50, 5),
  ('00000000-0000-0000-0000-000000000306', 'Backstage tour for two', 'Fifteen minutes behind the stage, with the crew.', 'backstage', 300, 5, 6)
on conflict (id) do update set
  title = excluded.title, description = excluded.description, kind = excluded.kind,
  cost = excluded.cost, sort = excluded.sort;
-- stock nu se rescrie la o rerulare a seed-ului: revendicările de până atunci rămân scăzute
