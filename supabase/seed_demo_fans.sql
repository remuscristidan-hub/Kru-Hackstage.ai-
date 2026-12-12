-- =====================================================================
-- Fani demo: 34 de fani inventați în cele 12 squad-uri, plus câteva mesaje
-- de chat, ca Discover, preview-ul și squad-urile să nu fie goale la demo.
--
-- - Totul e inventat (Art. 9.1): nume, orașe, mesaje. Fără nume de artiști
--   reali în mesaje.
-- - ID-uri fixe: fanii …000000000101–…000000000134, mesajele
--   …000000000201–…000000000215. Fanii nu se pot loga (fără email, fără
--   identitate), exact ca un user anonim fără sesiune.
-- - Fără puncte: fanii demo nu au clipuri, deci leaderboard-ul pornește de la
--   0 și crește doar din DROP-urile reale.
-- - Fiecare squad rămâne cu locuri libere pentru jurați.
-- - La întrebarea „ce e real”: membrii din squad-uri sunt date demo; DROP-ul,
--   punctele și chatul live sunt reale.
--
-- Rulare (idempotent, se poate rula de mai multe ori):
--   supabase db query --remote -f supabase/seed_demo_fans.sql --yes
-- Ștergere (după eveniment; cascada ia profilurile, membership-urile și mesajele):
--   delete from auth.users
--   where id between '00000000-0000-0000-0000-000000000101'
--                and '00000000-0000-0000-0000-000000000199';
-- =====================================================================

create temporary table kru_demo_fans (n int, handle text, city text, squad int, hours_ago int);

insert into kru_demo_fans (n, handle, city, squad, hours_ago) values
  -- Driftline 2027 (…001)
  (1,  'luna.rave',     'Constanța',   21, 30),
  (2,  'tavi_techno',   'București',   21, 26),
  (3,  'ioana.bass',    'Constanța',   22, 41),
  (4,  'radu_drops',    'Brașov',      22, 33),
  (5,  'mira.k',        'București',   22, 20),
  (6,  'sergiu.dnb',    'Iași',        22, 12),
  (7,  'andra_waves',   'Constanța',   23, 38),
  (8,  'vlad.on.tour',  'Ploiești',    23, 22),
  (9,  'bianca_sun',    'Galați',      23, 9),
  -- Copperline Fest 2027 (…002)
  (10, 'clujkid_ali',   'Cluj-Napoca', 24, 35),
  (11, 'denisa.indie',  'Cluj-Napoca', 24, 28),
  (12, 'mihnea_r',      'Oradea',      24, 11),
  (13, 'owl_teo',       'Cluj-Napoca', 25, 44),
  (14, 'carla.vinyl',   'Sibiu',       25, 19),
  (15, 'paul_strings',  'Alba Iulia',  25, 7),
  (16, 'rares.cj',      'Cluj-Napoca', 26, 31),
  (17, 'ilinca_fest',   'Bistrița',    26, 24),
  (18, 'sebi.live',     'Cluj-Napoca', 26, 6),
  -- Subgrid Night (…003)
  (19, 'strobe_mara',   'București',   27, 16),
  (20, 'glitter.ana',   'București',   28, 29),
  (21, 'cosmin_bpm',    'București',   28, 18),
  (22, 'roxi.night',    'Ploiești',    28, 8),
  (23, 'buc_dragos',    'București',   29, 40),
  (24, 'eliza.club',    'București',   29, 27),
  (25, 'matei_404',     'București',   29, 15),
  (26, 'irina.dj',      'Pitești',     29, 5),
  -- KAI SOLEN: Live (…004)
  (27, 'trap_tudor',    'Timișoara',   30, 36),
  (28, 'alexia.bars',   'Arad',        30, 21),
  (29, 'dani_808',      'Timișoara',   30, 10),
  (30, 'stars_ema',     'Timișoara',   31, 25),
  (31, 'bogdan.flow',   'Reșița',      31, 13),
  (32, 'tm_george',     'Timișoara',   32, 39),
  (33, 'patri.live',    'Timișoara',   32, 23),
  (34, 'adi_beats',     'Lugoj',       32, 4);

-- Ca un user anonim creat de Auth: token-urile sunt '' (nu null), fără identitate.
insert into auth.users (
  instance_id, id, aud, role, is_anonymous, is_sso_user,
  raw_app_meta_data, raw_user_meta_data,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token,
  created_at, updated_at
)
select
  '00000000-0000-0000-0000-000000000000',
  ('00000000-0000-0000-0000-0000000001' || lpad(f.n::text, 2, '0'))::uuid,
  'authenticated', 'authenticated', true, false,
  '{}'::jsonb, '{}'::jsonb,
  '', '', '', '', '', '', '', '',
  now() - make_interval(hours => f.hours_ago + 1),
  now() - make_interval(hours => f.hours_ago + 1)
from kru_demo_fans f
on conflict (id) do nothing;

insert into public.profiles (id, handle, display_name, city, created_at)
select
  ('00000000-0000-0000-0000-0000000001' || lpad(f.n::text, 2, '0'))::uuid,
  f.handle, f.handle, f.city,
  now() - make_interval(hours => f.hours_ago + 1)
from kru_demo_fans f
on conflict (id) do update
  set handle = excluded.handle, display_name = excluded.display_name, city = excluded.city;

insert into public.squad_members (squad_id, profile_id, joined_at)
select
  ('00000000-0000-0000-0000-0000000000' || lpad(f.squad::text, 2, '0'))::uuid,
  ('00000000-0000-0000-0000-0000000001' || lpad(f.n::text, 2, '0'))::uuid,
  now() - make_interval(hours => f.hours_ago)
from kru_demo_fans f
on conflict do nothing;

insert into public.messages (id, squad_id, profile_id, body, created_at)
select
  ('00000000-0000-0000-0000-0000000002' || lpad(m.n::text, 2, '0'))::uuid,
  ('00000000-0000-0000-0000-0000000000' || lpad(m.squad::text, 2, '0'))::uuid,
  ('00000000-0000-0000-0000-0000000001' || lpad(m.fan::text, 2, '0'))::uuid,
  m.body,
  now() - make_interval(mins => m.mins_ago)
from (values
  (1,  21, 1,  'Cine mai vine vineri? Eu ajung în Costinești pe la 18.', 1500),
  (2,  21, 2,  'Eu! Ne strângem la intrare înainte de headliner?', 1440),
  (3,  21, 1,  'Da, la intrare la 21:30. Țineți telefonul încărcat pentru DROP.', 1400),
  (4,  22, 3,  'Bass Mamas pe scena mare, nu ratez asta.', 600),
  (5,  22, 5,  'Facem o poză de grup după set?', 560),
  (6,  22, 6,  'Sigur. Eu stau în față, căutați-mă lângă bar.', 500),
  (7,  24, 10, 'Prima oară la Copperline, are cineva experiență?', 900),
  (8,  24, 11, 'Am fost anul trecut, vă arăt eu locurile bune.', 840),
  (9,  25, 13, 'Cine vine la setul acustic de după-amiază?', 700),
  (10, 27, 19, 'Subgrid sâmbătă, cine stă până dimineață?', 360),
  (11, 29, 23, 'Ne vedem la metrou la Unirii?', 300),
  (12, 29, 25, 'Ok, la 22:00 la ieșirea spre fântâni.', 280),
  (13, 30, 27, 'KAI SOLEN live, prima linie sau nimic.', 480),
  (14, 30, 29, 'Vin direct de la muncă, păstrați-mi un loc.', 420),
  (15, 32, 32, 'Cine are bilet și pentru a doua seară?', 380)
) as m (n, squad, fan, body, mins_ago)
on conflict (id) do nothing;

drop table kru_demo_fans;
