-- =====================================================================
-- fan_points: punctele personale ale fanului, peste toate concertele
-- (cerut de Andrei, 13 dec, 02:00).
--
-- Squad-ul aparține unui singur eveniment, deci punctele de squad țin o
-- seară. Punctele personale îl urmează pe fan:
--   clip_points = 10 pentru fiecare clip din drop_clips (orice eveniment,
--                 cu squad sau solo);
--   win_points  = 50 pentru fiecare eveniment la care un squad în care
--                 fanul e membru acum e pe primul loc în squad_points, cu
--                 puncte > 0 (la egalitate pe primul loc, primesc toți);
--   points      = suma.
--
-- Doar un view: fără tabel nou, iar squad_points, solo_points și
-- drop_stats nu se schimbă. security_invoker: respectă RLS-ul și
-- grant-urile celui care citește (din profiles citește doar id, coloană
-- publică).
-- =====================================================================

create view public.fan_points
with (security_invoker = true) as
with clip_counts as (
  select c.profile_id, count(*) as clips
  from public.drop_clips c
  group by c.profile_id
),
event_top as (
  select sp.event_id, max(sp.points) as top
  from public.squad_points sp
  group by sp.event_id
),
top_squads as (
  select sp.squad_id, sp.event_id
  from public.squad_points sp
  join event_top t on t.event_id = sp.event_id and sp.points = t.top
  where t.top > 0
),
wins as (
  select m.profile_id, count(distinct ts.event_id) as wins
  from public.squad_members m
  join top_squads ts on ts.squad_id = m.squad_id
  group by m.profile_id
)
select
  p.id                                                  as profile_id,
  (10 * coalesce(c.clips, 0))::integer                  as clip_points,
  (50 * coalesce(w.wins, 0))::integer                   as win_points,
  (10 * coalesce(c.clips, 0) + 50 * coalesce(w.wins, 0))::integer as points
from public.profiles p
left join clip_counts c on c.profile_id = p.id
left join wins w on w.profile_id = p.id;

grant select on public.fan_points to anon, authenticated, service_role;
