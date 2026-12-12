-- =====================================================================
-- solo_fans: la un DROP participi și fără squad, cu puncte și clasament
-- separat (cerut de Andrei, 12 dec, 15:45).
--
-- 1. drop_clips.squad_id devine opțional: un clip fără squad e al unui fan
--    care filmează singur. Punctele lui nu merg la niciun squad.
-- 2. event_fans: fanii care participă singuri la un eveniment. Fanul intră
--    și iese doar el, ca la squad_members. POST /api/drops/[id]/clips cere
--    rândul ăsta pentru un clip fără squad.
-- 3. solo_points: clasamentul fanilor solo pe eveniment, 10 puncte pentru
--    fiecare clip fără squad (ca squad_points pentru squad-uri). Apare și
--    fanul înscris care n-a filmat încă (0 puncte).
-- 4. drop_stats primește la final solo_fans: câți fani au filmat singuri.
--
-- squad_points nu se schimbă: numără doar clipurile cu squad_id.
-- Pe proiectul ăsta tabelele noi primesc implicit doar TRUNCATE, REFERENCES,
-- TRIGGER și MAINTAIN, deci grant-urile sunt explicite.
-- =====================================================================

-- Dacă drop_clips e ocupat (un DROP în curs), migrația pică în 5 s în loc
-- să țină pe loc upload-urile. Se rulează din nou.
set lock_timeout = '5s';


-- ---------------------------------------------------------------------
-- 1. drop_clips: squad_id opțional
-- ---------------------------------------------------------------------

alter table public.drop_clips alter column squad_id drop not null;


-- ---------------------------------------------------------------------
-- 2. event_fans
-- ---------------------------------------------------------------------

create table public.event_fans (
  event_id   uuid        not null references public.events (id)   on delete cascade,
  profile_id uuid        not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (event_id, profile_id)
);

-- event_id e acoperit de cheia primară.
create index event_fans_profile_id_idx on public.event_fans (profile_id);

revoke all on public.event_fans from anon, authenticated;
grant select         on public.event_fans to anon, authenticated;
grant insert, delete on public.event_fans to authenticated;
grant all            on public.event_fans to service_role;

alter table public.event_fans enable row level security;

create policy "event_fans: read" on public.event_fans
  for select to anon, authenticated
  using (true);

-- intri și ieși doar tu
create policy "event_fans: join self" on public.event_fans
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

create policy "event_fans: leave self" on public.event_fans
  for delete to authenticated
  using (profile_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 3. solo_points: clasamentul solo, pe eveniment
--    Evenimentul unui clip e cel al drop-ului. Fanii sunt cei din event_fans
--    plus cei care au deja clipuri solo (și dacă între timp au ieșit), ca
--    punctele câștigate să nu dispară din clasament.
--    security_invoker: respectă RLS-ul și grant-urile celui care citește
--    (din profiles citește doar handle și avatar_color, coloane publice).
-- ---------------------------------------------------------------------

create view public.solo_points
with (security_invoker = true) as
with solo_clips as (
  select d.event_id, c.profile_id, count(*) as clips
  from public.drop_clips c
  join public.drops d on d.id = c.drop_id
  where c.squad_id is null
  group by d.event_id, c.profile_id
),
solo_fans as (
  select event_id, profile_id from public.event_fans
  union
  select event_id, profile_id from solo_clips
)
select
  f.event_id,
  f.profile_id,
  p.handle,
  p.avatar_color,
  (10 * coalesce(s.clips, 0))::integer as points
from solo_fans f
join public.profiles p on p.id = f.profile_id
left join solo_clips s on s.event_id = f.event_id and s.profile_id = f.profile_id;

grant select on public.solo_points to anon, authenticated, service_role;


-- ---------------------------------------------------------------------
-- 4. drop_stats: + solo_fans (la final, ca citirile de acum să nu se schimbe)
-- ---------------------------------------------------------------------

create or replace view public.drop_stats
with (security_invoker = true) as
select
  d.id                                   as drop_id,
  d.event_id,
  count(c.id)::integer                   as clips,
  count(distinct c.profile_id)::integer  as fans,
  count(distinct c.squad_id)::integer    as squads,
  count(distinct p.city)::integer        as cities,
  e.status                               as edit_status,
  e.ready_at,
  round(extract(epoch from (e.ready_at - d.starts_at)))::integer as seconds_to_ready,
  (count(distinct c.profile_id) filter (where c.squad_id is null))::integer as solo_fans
from public.drops d
left join public.drop_clips c on c.drop_id = d.id
left join public.profiles   p on p.id = c.profile_id
left join public.drop_edits e on e.drop_id = d.id
group by d.id, e.id;
