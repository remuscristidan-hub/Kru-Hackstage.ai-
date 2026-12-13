-- =====================================================================
-- pre_submission_hardening: din auditul lui Dan pe Backend (13 dec, 06:45),
-- punctele care contează înainte de predare. Fără date noi.
--
-- 1. max_members se respectă și în bază (#9): un fan nu intră prin REST într-un
--    squad plin. Triggerul ține un lock pe squad, ca două intrări în paralel să nu
--    treacă amândouă; un fan care e deja membru (upsert-ul de la join) trece.
-- 2. Insert doar pe coloanele pe care le trimite aplicația (#10, #14): messages
--    (squad_id, profile_id, body), squad_members (squad_id, profile_id), event_fans
--    (event_id, profile_id). created_at și joined_at le pune baza, nu fanul.
-- 3. Lungimi în profiles (#13): display_name cel mult 40, city 60, avatar_color 32.
-- 4. create_artist ține un lock (#16): două conturi în paralel cu nume aproape
--    identice nu mai trec amândouă de artist_name_problem.
-- 5. anon și authenticated pierd TRUNCATE, REFERENCES și TRIGGER pe tabelele din
--    public (rămase din grant-urile implicite; nu se folosesc din API).
-- =====================================================================

set lock_timeout = '5s';

-- 1. ------------------------------------------------------------------
create function public.check_squad_capacity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_max integer;
  v_n   integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('squad_capacity:' || new.squad_id::text, 0));
  select s.max_members into v_max from public.squads s where s.id = new.squad_id;
  if v_max is null then
    return new;
  end if;
  select count(*) into v_n from public.squad_members m
  where m.squad_id = new.squad_id and m.profile_id <> new.profile_id;
  if v_n >= v_max then
    raise exception 'squad_full' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger squad_members_check_capacity
  before insert on public.squad_members
  for each row execute function public.check_squad_capacity();

-- 2. ------------------------------------------------------------------
revoke insert on public.messages from authenticated;
grant insert (squad_id, profile_id, body) on public.messages to authenticated;

revoke insert on public.squad_members from authenticated;
grant insert (squad_id, profile_id) on public.squad_members to authenticated;

revoke insert on public.event_fans from authenticated;
grant insert (event_id, profile_id) on public.event_fans to authenticated;

-- 3. ------------------------------------------------------------------
alter table public.profiles
  add constraint profiles_display_name_length check (display_name is null or char_length(display_name) <= 40),
  add constraint profiles_city_length check (city is null or char_length(city) <= 60),
  add constraint profiles_avatar_color_length check (avatar_color is null or char_length(avatar_color) <= 32);

-- 4. ------------------------------------------------------------------
create or replace function public.create_artist(p_user_id uuid, p_name text, p_handle text, p_genre text)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_problem text;
  v_id      uuid;
begin
  -- un singur artist nou odată: verificarea numelui și insert-ul nu se pot intercala cu alt cont
  perform pg_advisory_xact_lock(hashtextextended('create_artist', 0));
  v_problem := public.artist_name_problem(p_name, p_handle);
  if v_problem is not null then
    raise exception '%', v_problem using errcode = '23514';
  end if;
  insert into public.artists (name, handle, genre)
  values (btrim(p_name), lower(btrim(p_handle)), p_genre)
  returning id into v_id;
  insert into public.artist_members (artist_id, user_id) values (v_id, p_user_id);
  return v_id;
end;
$$;

-- 5. ------------------------------------------------------------------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
