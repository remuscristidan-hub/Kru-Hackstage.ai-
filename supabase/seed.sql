-- kru: date demo (fictive), cu ID-urile fixe din vault/produs/contracte.md.
-- Aceleași ID-uri sunt constante în lib/db/demo.ts.
-- Fără profiles și messages: le creează fanii la join.
--
-- 10 evenimente în feed. Primele 4 (featured) au design, line-up cu cei
-- 3 artiști și câte 3 squad-uri. Celelalte 6 apar doar în feed.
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

insert into public.events (id, name, venue, city, starts_at, ends_at, kind, genres, featured, cover_path)
values
  ('00000000-0000-0000-0000-000000000001', 'Driftline 2027', 'Driftline Main Stage', 'Costinești',
   '2027-07-16 15:00:00+00', '2027-07-18 23:00:00+00', 'festival', array['pop', 'house', 'hip-hop'], true, null),
  ('00000000-0000-0000-0000-000000000002', 'Copperline Fest 2027', 'Copperline Park Stage', 'Cluj-Napoca',
   '2027-08-06 14:00:00+00', '2027-08-08 22:00:00+00', 'festival', array['indie', 'pop', 'hip-hop'], true, null),
  ('00000000-0000-0000-0000-000000000003', 'Subgrid Night', 'Subgrid', 'București',
   '2027-01-22 20:00:00+00', '2027-01-23 04:00:00+00', 'club', array['house', 'techno'], true, null),
  ('00000000-0000-0000-0000-000000000004', 'Echo Vault Night', 'Echo Vault', 'Timișoara',
   '2027-02-12 20:00:00+00', '2027-02-13 03:00:00+00', 'club', array['hip-hop', 'trap'], true, null),
  ('00000000-0000-0000-0000-000000000005', 'Pixel Bloom Club Night', 'Atelier 21', 'Cluj-Napoca',
   '2027-03-05 20:00:00+00', '2027-03-06 03:00:00+00', 'club', array['indie', 'electronic'], false, null),
  ('00000000-0000-0000-0000-000000000006', 'Greenvale Weekender 2027', 'Câmpul Greenvale', 'Sibiu',
   '2027-06-11 14:00:00+00', '2027-06-13 23:00:00+00', 'festival', array['indie', 'rock', 'pop'], false, null),
  ('00000000-0000-0000-0000-000000000007', 'Glowmark District', 'Depozitul Est', 'Iași',
   '2027-04-16 20:00:00+00', '2027-04-17 04:00:00+00', 'club', array['house', 'disco'], false, null),
  ('00000000-0000-0000-0000-000000000008', 'Neon Criș Fest 2027', 'Malul Crișului Stage', 'Oradea',
   '2027-08-27 15:00:00+00', '2027-08-29 23:00:00+00', 'festival', array['pop', 'dance'], false, null),
  ('00000000-0000-0000-0000-000000000009', 'Lowlight Sessions', 'Sala Lowlight', 'Brașov',
   '2027-02-26 21:00:00+00', '2027-02-27 05:00:00+00', 'club', array['techno'], false, null),
  ('00000000-0000-0000-0000-000000000010', 'Driftline Winter Session', 'Driftline Loft', 'București',
   '2027-12-10 20:00:00+00', '2027-12-11 03:00:00+00', 'club', array['pop', 'house'], false, null)
on conflict (id) do update set
  name       = excluded.name,
  venue      = excluded.venue,
  city       = excluded.city,
  starts_at  = excluded.starts_at,
  ends_at    = excluded.ends_at,
  kind       = excluded.kind,
  genres     = excluded.genres,
  featured   = excluded.featured,
  cover_path = excluded.cover_path;

insert into public.artists (id, name, handle)
values
  ('00000000-0000-0000-0000-000000000011', 'LYSA VORN',  'lysavorn'),
  ('00000000-0000-0000-0000-000000000012', 'Bass Mamas', 'bassmamas'),
  ('00000000-0000-0000-0000-000000000013', 'KAI SOLEN',  'kaisolen')
on conflict (id) do update set
  name   = excluded.name,
  handle = excluded.handle;

-- Line-up: cei 3 artiști cântă la toate cele 4 evenimente cu design.
insert into public.event_artists (event_id, artist_id)
select e.id, a.id
from public.events e
cross join public.artists a
where e.id in ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002',
               '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')
  and a.id in ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000012',
               '00000000-0000-0000-0000-000000000013')
on conflict (event_id, artist_id) do nothing;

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
   '00000000-0000-0000-0000-000000000011', 'Glitter Unit', 6, array['house', 'dance', 'glitter']),
  ('00000000-0000-0000-0000-000000000029', '00000000-0000-0000-0000-000000000003',
   '00000000-0000-0000-0000-000000000013', 'București Crew', 8, array['locals', 'afterparty', 'bass']),
  -- Echo Vault Night · Timișoara
  ('00000000-0000-0000-0000-000000000030', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000013', 'Trap Pack', 6, array['hip-hop', 'trap', 'front row']),
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000011', 'Bars & Stars', 6, array['hip-hop', 'singalong', 'pop']),
  ('00000000-0000-0000-0000-000000000032', '00000000-0000-0000-0000-000000000004',
   '00000000-0000-0000-0000-000000000012', 'Timișoara Crew', 8, array['locals', 'bass', 'all night'])
on conflict (id) do update set
  event_id    = excluded.event_id,
  artist_id   = excluded.artist_id,
  name        = excluded.name,
  max_members = excluded.max_members,
  vibe_tags   = excluded.vibe_tags;
