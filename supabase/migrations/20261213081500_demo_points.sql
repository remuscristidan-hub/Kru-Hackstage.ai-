-- =====================================================================
-- demo_points: punctele de start ale conturilor demo (cerut de Andrei, 13 dec, 08:12).
-- Juriul intră cu un cont demo (POST /api/demo/fan, contracte.md §18) și trebuie să poată
-- revendica o recompensă fără să filmeze întâi (§16).
--
-- - profiles.demo_points: 0 pentru orice fan, 100 pentru un cont demo. O scrie doar serverul
--   (ruta demo, cu cheia secretă): fanii au grant-uri doar pe coloanele lor, deci nici n-o văd,
--   nici n-o schimbă. Un handle `guest.…` ales de un fan obișnuit nu primește nimic.
-- - fan_wallet: punctele de start intră în `earned` și în `balance`. Restul calculului rămâne
--   neschimbat (10 pe seară filmată, 50 pe seară câștigată, 20 de bun venit după primul clip).
-- - Conturile demo deja făcute (app_metadata.kru_demo) primesc acum cele 100 de puncte.
-- 100 ajung pentru băutură (20), stickere (30) și reducere (50); recompensele cu stoc mic
-- (tote bag 120, backstage 300) rămân peste ele.
-- =====================================================================

alter table public.profiles add column demo_points integer not null default 0;

alter table public.profiles add constraint profiles_demo_points_check
  check (demo_points between 0 and 500);

comment on column public.profiles.demo_points is
  'Punctele de start ale unui cont demo (POST /api/demo/fan): 100, altfel 0. O scrie doar serverul; intră în fan_wallet.';

update public.profiles p
   set demo_points = 100
  from auth.users u
 where u.id = p.id
   and u.raw_app_meta_data ->> 'kru_demo' = 'true';

create or replace function public.fan_wallet(p_profile_id uuid)
returns table (earned integer, spent integer, balance integer, welcome integer)
language sql
stable
set search_path = ''
as $$
  with clips as (
    select count(distinct d.event_id)::integer as n
    from public.drop_clips c
    join public.drops d on d.id = c.drop_id
    where c.profile_id = p_profile_id
      and exists (
        select 1 from storage.objects o where o.bucket_id = 'drop-clips' and o.name = c.storage_path
      )
  ), wins as (
    select count(distinct sp.event_id)::integer as n
    from public.squad_points sp
    join public.events e on e.id = sp.event_id
    where e.ends_at < now()
      and sp.points > 0
      and sp.points = (select max(x.points) from public.squad_points x where x.event_id = sp.event_id)
      and exists (
        select 1 from public.drop_clips c
        join public.drops d on d.id = c.drop_id
        where c.profile_id = p_profile_id and c.squad_id = sp.squad_id and d.event_id = sp.event_id
      )
  ), w as (
    select case when p.consent_at is not null and p.age_confirmed_at is not null and p.avatar_path is not null
                then 20 else 0 end as bonus,
           p.demo_points as demo
    from public.profiles p
    where p.id = p_profile_id
  ), s as (
    select coalesce(sum(r.cost), 0)::integer as total from public.point_redemptions r where r.profile_id = p_profile_id
  ), t as (
    select c.n as clip_nights, wn.n as win_nights,
           case when c.n > 0 then coalesce(w.bonus, 0) else 0 end as bonus,
           coalesce(w.demo, 0) as demo,
           s.total as total
    from clips c cross join wins wn cross join s left join w on true
  )
  select (10 * t.clip_nights + 50 * t.win_nights + t.bonus + t.demo)::integer,
         t.total,
         (10 * t.clip_nights + 50 * t.win_nights + t.bonus + t.demo - t.total)::integer,
         t.bonus::integer
  from t;
$$;
