-- =====================================================================
-- point_rewards: fanii își schimbă punctele pe recompense (cerut de Andrei, 13 dec, 07:00):
-- reduceri, merch, o băutură, fast lane, backstage.
--
-- - point_rewards: catalogul. Îl citește oricine; îl scrie doar serverul (seed).
--   Titlurile sunt generice, fără mărci sau artiști reali (Art. 9.1).
-- - point_redemptions: ce a revendicat fiecare fan, cu un cod de arătat la stand
--   (KRU-XXXX-XXXX). Fanul își vede doar rândurile lui; scrie doar serverul.
-- - fan_wallet(profile): câștigat = fan_points.points (10 pe clip, 50 pe seară câștigată)
--   + 20 bonus de bun venit la contul complet (acord, vârstă, poză); cheltuit = suma
--   revendicărilor; sold = câștigat − cheltuit. Doar serverul.
-- - redeem_reward(profile, reward): într-o tranzacție, cu lock pe fan: recompensa e
--   activă, are stoc, fanul are puncte, cel mult 5 revendicări în 24 de ore; scade
--   stocul și întoarce codul. Doar serverul.
-- - use_redemption(code): la stand, codul trece pe `used` o singură dată. Doar serverul
--   (ruta cere un cont de artist sau PIN-ul).
-- Revendicările pleacă odată cu contul fanului (cascade pe profiles).
-- =====================================================================

set lock_timeout = '5s';

create table public.point_rewards (
  id          uuid        primary key default gen_random_uuid(),
  title       text        not null check (char_length(btrim(title)) between 3 and 60),
  description text        check (description is null or char_length(btrim(description)) between 1 and 120),
  kind        text        not null check (kind in ('drink', 'discount', 'merch', 'upgrade', 'backstage')),
  cost        integer     not null check (cost between 1 and 10000),
  stock       integer     check (stock is null or stock >= 0),
  active      boolean     not null default true,
  sort        integer     not null default 0,
  created_at  timestamptz not null default now()
);

revoke all on public.point_rewards from anon, authenticated;
grant select on public.point_rewards to anon, authenticated;
grant all on public.point_rewards to service_role;

alter table public.point_rewards enable row level security;

create policy "point_rewards: read" on public.point_rewards
  for select to anon, authenticated
  using (true);

create table public.point_redemptions (
  id         uuid        primary key default gen_random_uuid(),
  profile_id uuid        not null references public.profiles (id) on delete cascade,
  reward_id  uuid        not null references public.point_rewards (id) on delete restrict,
  cost       integer     not null check (cost > 0),
  code       text        not null unique check (code ~ '^KRU-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  status     text        not null default 'active' check (status in ('active', 'used')),
  created_at timestamptz not null default now(),
  used_at    timestamptz,
  constraint point_redemptions_used_at check ((status = 'used') = (used_at is not null))
);

create index point_redemptions_profile_idx on public.point_redemptions (profile_id, created_at desc);
create index point_redemptions_reward_idx on public.point_redemptions (reward_id);

revoke all on public.point_redemptions from anon, authenticated;
grant select on public.point_redemptions to authenticated;
grant all on public.point_redemptions to service_role;

alter table public.point_redemptions enable row level security;

create policy "point_redemptions: read own" on public.point_redemptions
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------
create function public.fan_wallet(p_profile_id uuid)
returns table (earned integer, spent integer, balance integer, welcome integer)
language sql
stable
set search_path = ''
as $$
  with w as (
    select case when p.consent_at is not null and p.age_confirmed_at is not null and p.avatar_path is not null
                then 20 else 0 end as bonus
    from public.profiles p
    where p.id = p_profile_id
  ), e as (
    select coalesce((select fp.points from public.fan_points fp where fp.profile_id = p_profile_id), 0)::integer as pts
  ), s as (
    select coalesce(sum(r.cost), 0)::integer as total from public.point_redemptions r where r.profile_id = p_profile_id
  )
  select (e.pts + coalesce(w.bonus, 0))::integer,
         s.total,
         (e.pts + coalesce(w.bonus, 0) - s.total)::integer,
         coalesce(w.bonus, 0)::integer
  from e cross join s left join w on true;
$$;

revoke all on function public.fan_wallet(uuid) from public, anon, authenticated;
grant execute on function public.fan_wallet(uuid) to service_role;

create function public.redeem_reward(p_profile_id uuid, p_reward_id uuid)
returns table (redemption_id uuid, redemption_code text, points_left integer)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_reward  public.point_rewards%rowtype;
  v_balance integer;
  v_recent  integer;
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
    v_code := 'KRU-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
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

revoke all on function public.redeem_reward(uuid, uuid) from public, anon, authenticated;
grant execute on function public.redeem_reward(uuid, uuid) to service_role;

create function public.use_redemption(p_code text)
returns table (redemption_code text, reward_title text, used_at timestamptz)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_row  public.point_redemptions%rowtype;
begin
  update public.point_redemptions r
  set status = 'used', used_at = now()
  where r.code = v_code and r.status = 'active'
  returning * into v_row;
  if not found then
    if exists (select 1 from public.point_redemptions r where r.code = v_code) then
      raise exception 'already_used' using errcode = '23514';
    end if;
    raise exception 'code_not_found' using errcode = 'P0002';
  end if;
  return query
    select v_row.code, (select pr.title from public.point_rewards pr where pr.id = v_row.reward_id), v_row.used_at;
end;
$$;

revoke all on function public.use_redemption(text) from public, anon, authenticated;
grant execute on function public.use_redemption(text) to service_role;
