-- =====================================================================
-- artist_accounts_hardening_2: a doua rundă din verificarea adversă a conturilor de
-- artist (13 dec, 04:35). Doar funcții și extensia fuzzystrmatch; fără tabele sau date.
--
-- 1. Scheletul pentru comparare prinde mai multe sosii: ! și | ca l, 6/7/8/9 ca g/t/b/g,
--    „cl” ca d. kru_name_key scoate și un „the”, „dj” sau „mc” din față.
-- 2. artist_name_problem: cuvintele rezervate se compară tot pe schelet (înainte,
--    „Global Records” și „Official” treceau), orice nume care începe cu „kru” e rezervat;
--    pe lângă „conține un artist existent”: „e conținut într-un artist existent”
--    („Carla Dreams”, „Motans”) și „diferă cu cel mult 2 litere” („Nicole Chery”);
--    handle-ul unui artist nou are cel puțin 5 caractere (unul scurt, ca „ana”, ar
--    bloca prea mulți fani); handle-ul nu poate avea același schelet cu al unui fan.
-- 3. text_mentions_other_artist: numele serii, locul, descrierea și bio-ul unui artist
--    nu pot pomeni un alt artist („INNA: Live” pus de altcineva). create_artist_event
--    verifică textul și setul de caractere și ține un lock pe cont, ca limita de 10
--    seri să nu se poată ocoli cu cereri în paralel.
-- 4. Triggerul de handle de la profiles: un handle cu același schelet ca un artist
--    („lnna”, „1nna”, „i.nna”) e rezervat; un handle care nu se schimbă (update sau
--    upsert-ul de la join) nu se mai verifică, deci niciun fan de azi nu rămâne blocat. kru_fold, kru_skeleton și kru_name_key le pot chema toți: triggerul
--    rulează cu rolul fanului.
-- =====================================================================

set lock_timeout = '5s';

create extension if not exists fuzzystrmatch with schema extensions;

-- 1. ------------------------------------------------------------------
create or replace function public.kru_skeleton(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(
    translate(public.kru_fold(translate(coalesce(p, ''), '!|', 'll')), '013456789l', 'oieasgtbgi'),
    'rn', 'm'), 'vv', 'w'), 'cl', 'd');
$$;

create function public.kru_name_key(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select public.kru_skeleton(regexp_replace(lower(btrim(coalesce(p, ''))), '^(the|dj|mc)\s+', ''));
$$;

grant execute on function public.kru_fold(text) to anon, authenticated, service_role;
grant execute on function public.kru_skeleton(text) to anon, authenticated, service_role;
revoke all on function public.kru_name_key(text) from public;
grant execute on function public.kru_name_key(text) to anon, authenticated, service_role;

-- 2. ------------------------------------------------------------------
create or replace function public.artist_name_problem(p_name text, p_handle text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_handle text := lower(btrim(coalesce(p_handle, '')));
  n        text := public.kru_name_key(p_name);
  h        text := public.kru_skeleton(p_handle);
begin
  if char_length(v_name) not between 2 and 40 or char_length(n) < 2
     or v_name !~ '^[A-Za-z0-9ĂÂÎȘȚŞŢăâîșțşţ .&''’!-]+$' then
    return 'name_invalid';
  end if;
  if v_handle !~ '^[a-z0-9][a-z0-9._]{3,22}[a-z0-9]$' or v_handle ~ '\.\.' then
    return 'handle_invalid';
  end if;
  if starts_with(n, 'kru') or starts_with(h, 'kru')
     or exists (
       select 1
       from unnest(array['admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team', 'artist', 'globalrecords']) w
       where public.kru_skeleton(w) in (n, h)
     )
     or exists (
       select 1
       from unnest(array['admin', 'support', 'official', 'moderator', 'staff', 'globalrecords']) w
       where strpos(n, public.kru_skeleton(w)) > 0 or strpos(h, public.kru_skeleton(w)) > 0
     ) then
    return 'name_reserved';
  end if;
  if exists (
    select 1
    from public.artists a
    cross join lateral (select public.kru_name_key(a.name) as an, public.kru_skeleton(a.handle) as ah) f
    where n in (f.an, f.ah) or h in (f.an, f.ah)
       or (char_length(f.ah) >= 4 and (strpos(n, f.ah) > 0 or strpos(h, f.ah) > 0))
       or (char_length(f.an) >= 4 and (strpos(n, f.an) > 0 or strpos(h, f.an) > 0))
       or (char_length(n) >= 4 and (strpos(f.an, n) > 0 or strpos(f.ah, n) > 0))
       or (char_length(h) >= 4 and (strpos(f.an, h) > 0 or strpos(f.ah, h) > 0))
       or (char_length(n) >= 5 and char_length(f.an) >= 5 and extensions.levenshtein(n, f.an) <= 2)
       or (char_length(n) >= 5 and char_length(f.ah) >= 5 and extensions.levenshtein(n, f.ah) <= 2)
       or (char_length(h) >= 5 and char_length(f.an) >= 5 and extensions.levenshtein(h, f.an) <= 2)
       or (char_length(h) >= 5 and char_length(f.ah) >= 5 and extensions.levenshtein(h, f.ah) <= 2)
  ) then
    return 'name_taken';
  end if;
  if exists (
    select 1 from public.profiles p
    where lower(p.handle) = v_handle
       or (left(lower(p.handle), char_length(v_handle)) = v_handle
           and substr(lower(p.handle), char_length(v_handle) + 1, 1) ~ '[._0-9]')
       or public.kru_skeleton(p.handle) = h
  ) then
    return 'handle_taken';
  end if;
  return null;
end;
$$;

-- 3. ------------------------------------------------------------------
create function public.text_mentions_other_artist(p_text text, p_artist_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.artists a
    cross join lateral (select public.kru_name_key(a.name) as an, public.kru_skeleton(a.handle) as ah) f
    where a.id is distinct from p_artist_id
      and ((char_length(f.an) >= 4 and strpos(public.kru_skeleton(p_text), f.an) > 0)
        or (char_length(f.ah) >= 4 and strpos(public.kru_skeleton(p_text), f.ah) > 0))
  );
$$;

revoke all on function public.text_mentions_other_artist(text, uuid) from public, anon, authenticated;
grant execute on function public.text_mentions_other_artist(text, uuid) to service_role;

create or replace function public.create_artist_event(
  p_user_id   uuid,
  p_artist_id uuid,
  p_name      text,
  p_venue     text,
  p_city      text,
  p_lat       double precision,
  p_lng       double precision,
  p_starts_at timestamptz,
  p_ends_at   timestamptz,
  p_kind      text,
  p_genres    text[],
  p_blurb     text
)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id    uuid;
  v_blurb text := nullif(btrim(coalesce(p_blurb, '')), '');
  v_chars text := '^[A-Za-z0-9ĂÂÎȘȚŞŢăâîșțşţ .,&''’!?:;()/#+@-]+$';
begin
  -- un singur create_artist_event odată pe cont: numărătoarea de mai jos nu se poate ocoli în paralel
  perform pg_advisory_xact_lock(hashtextextended('create_artist_event:' || p_user_id::text, 0));
  if not exists (
    select 1 from public.artist_members m where m.user_id = p_user_id and m.artist_id = p_artist_id
  ) then
    raise exception 'not_artist' using errcode = '42501';
  end if;
  if p_starts_at <= now() or p_starts_at > now() + interval '2 years' then
    raise exception 'invalid_date' using errcode = '23514';
  end if;
  if btrim(p_name) !~ v_chars or btrim(p_venue) !~ v_chars or (v_blurb is not null and v_blurb !~ v_chars) then
    raise exception 'text_invalid' using errcode = '23514';
  end if;
  if public.text_mentions_other_artist(p_name, p_artist_id)
     or public.text_mentions_other_artist(p_venue, p_artist_id)
     or public.text_mentions_other_artist(v_blurb, p_artist_id) then
    raise exception 'mentions_artist' using errcode = '23514';
  end if;
  if (select count(*) from public.events e where e.created_by = p_user_id and e.ends_at > now()) >= 10 then
    raise exception 'too_many_nights' using errcode = '23514';
  end if;
  insert into public.events (name, venue, city, lat, lng, starts_at, ends_at, kind, genres, featured, blurb, created_by)
  values (btrim(p_name), btrim(p_venue), p_city, p_lat, p_lng, p_starts_at, p_ends_at, p_kind,
          coalesce(p_genres, '{}'), false, v_blurb, p_user_id)
  returning id into v_id;
  insert into public.event_artists (event_id, artist_id, billing) values (v_id, p_artist_id, 1);
  return v_id;
end;
$$;

-- 4. ------------------------------------------------------------------
create or replace function public.check_handle_reserved()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
begin
  -- un handle care nu se schimbă nu se verifică din nou: un update fără handle nou și upsert-ul de la join
  -- (insert on conflict, unde triggerul de insert rulează înaintea conflictului) nu blochează fanii de azi
  if tg_op = 'UPDATE' and new.handle is not distinct from old.handle then
    return new;
  end if;
  if tg_op = 'INSERT' and exists (select 1 from public.profiles p where p.id = new.id and p.handle = new.handle) then
    return new;
  end if;
  k := public.kru_skeleton(new.handle);
  if lower(new.handle) in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team')
     or exists (
       select 1 from public.artists a
       where lower(new.handle) = lower(a.handle)
          or (left(lower(new.handle), char_length(a.handle)) = lower(a.handle)
              and substr(lower(new.handle), char_length(a.handle) + 1, 1) ~ '[._0-9]')
          or (char_length(k) >= 4 and k in (public.kru_skeleton(a.handle), public.kru_name_key(a.name)))
     ) then
    raise exception 'handle_reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;
