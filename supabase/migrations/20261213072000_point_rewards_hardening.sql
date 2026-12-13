-- =====================================================================
-- point_rewards_hardening: din review-ul advers al recompenselor (13 dec, 07:15).
-- Punctele de cheltuit nu se mai pot fabrica:
--
-- - clipuri: 10 pe seară la care fanul chiar a urcat un clip (fișierul există în
--   drop-clips), o singură dată pe seară. Un rând din drop_clips fără fișier (doar
--   înregistrat) nu mai contează, iar zece DROP-uri false pe aceeași seară dau tot 10;
-- - victorii: 50 pe seară terminată (events.ends_at trecut) în care squad-ul cu care
--   fanul a filmat e pe primul loc în squad_points. Nu mai contează squad-ul în care
--   e acum, deci nu se cumpără intrând în squad-ul câștigător și nu dispar la ieșire;
-- - bun venit: cele 20 de puncte vin abia după primul clip, ca un cont nou, aruncat,
--   să nu ia o băutură gratis.
-- Soldul (câștigat − cheltuit) nu mai poate scădea decât prin cheltuieli.
-- Codurile au 40 de biți (8 caractere din 32), în loc de 32 de biți hex.
-- fan_points (ecranul Me de până acum) rămâne neschimbat.
-- =====================================================================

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
                then 20 else 0 end as bonus
    from public.profiles p
    where p.id = p_profile_id
  ), s as (
    select coalesce(sum(r.cost), 0)::integer as total from public.point_redemptions r where r.profile_id = p_profile_id
  ), t as (
    select c.n as clip_nights, wn.n as win_nights,
           case when c.n > 0 then coalesce(w.bonus, 0) else 0 end as bonus,
           s.total as total
    from clips c cross join wins wn cross join s left join w on true
  )
  select (10 * t.clip_nights + 50 * t.win_nights + t.bonus)::integer,
         t.total,
         (10 * t.clip_nights + 50 * t.win_nights + t.bonus - t.total)::integer,
         t.bonus::integer
  from t;
$$;

create or replace function public.redeem_reward(p_profile_id uuid, p_reward_id uuid)
returns table (redemption_id uuid, redemption_code text, points_left integer)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_reward  public.point_rewards%rowtype;
  v_balance integer;
  v_recent  integer;
  v_chars   text;
  v_code    text;
  v_id      uuid;
begin
  -- o revendicare odată pe fan: soldul nu se poate cheltui de două ori în paralel
  perform pg_advisory_xact_lock(hashtextextended('redeem_reward:' || p_profile_id::text, 0));
  select * into v_reward from public.point_rewards r where r.id = p_reward_id for update;
  if not found or not v_reward.active then
    raise exception 'reward_not_found' using errcode = 'P0002';
  end if;
  if v_reward.stock is not null and v_reward.stock <= 0 then
    raise exception 'out_of_stock' using errcode = '23514';
  end if;
  select w.balance into v_balance from public.fan_wallet(p_profile_id) w;
  if coalesce(v_balance, 0) < v_reward.cost then
    raise exception 'not_enough_points' using errcode = '23514';
  end if;
  select count(*) into v_recent from public.point_redemptions r
  where r.profile_id = p_profile_id and r.created_at > now() - interval '1 day';
  if v_recent >= 5 then
    raise exception 'daily_limit' using errcode = '23514';
  end if;
  loop
    -- 8 caractere din 32 (fără 0/O și 1/I/L), din octeții complet aleatori ai unui uuid v4
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789X', get_byte(x.b, i) % 32 + 1, 1), '' order by k)
    into v_chars
    from (select uuid_send(gen_random_uuid()) as b) x,
         unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) with ordinality as g(i, k);
    v_code := 'KRU-' || left(v_chars, 4) || '-' || right(v_chars, 4);
    begin
      insert into public.point_redemptions (profile_id, reward_id, cost, code)
      values (p_profile_id, p_reward_id, v_reward.cost, v_code)
      returning id into v_id;
      exit;
    exception when unique_violation then
      -- același cod, din întâmplare: încă o dată
    end;
  end loop;
  if v_reward.stock is not null then
    update public.point_rewards set stock = stock - 1 where id = p_reward_id;
  end if;
  return query select v_id, v_code, (v_balance - v_reward.cost)::integer;
end;
$$;
