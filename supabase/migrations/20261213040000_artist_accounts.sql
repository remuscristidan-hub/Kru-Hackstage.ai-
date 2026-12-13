-- =====================================================================
-- artist_accounts: artiștii își fac cont, au pagina lor și își pun singuri serile
-- (cerut de Andrei, 13 dec, 03:50: „tot vreau”).
--
-- 1. Contul de artist: un cont nou (email și parolă, făcut de server cu cheia
--    secretă, cu un cod de invitație) creează un artist NOU și îl leagă de cont
--    în artist_members. Nimeni nu revendică un artist existent: artiștii din seed
--    (INNA, artiștii reali, cei inventați) n-au niciun rând în artist_members.
--    Numele și handle-ul nu pot fi ale unui artist existent sau o variantă a lor
--    (artist_name_problem), iar handle-ul nu poate fi @username-ul unui fan.
-- 2. artists: bio (1–160), gen (din lista de genuri a serilor), handle unic și în
--    formatul @username-ului. Le scrie doar serverul, ca până acum.
-- 3. artist_follows: fanul cu cont urmărește un artist. Fiecare își vede doar
--    rândurile lui; numărul de fani îl dă o rută, cu cheia secretă.
-- 4. events.created_by: seara pusă de un artist (badge-ul „New” din Discover).
--    create_artist_event o face, cu artistul ca headliner (billing 1), într-o
--    singură tranzacție. O cheamă doar serverul.
-- =====================================================================

-- Dacă artists sau events sunt ocupate, migrația pică în 5 s în loc să țină pe loc Discover. Se rulează din nou.
set lock_timeout = '5s';

-- ---------------------------------------------------------------------
-- artists: bio, gen, handle unic
-- ---------------------------------------------------------------------
alter table public.artists
  add column bio   text,
  add column genre text;

alter table public.artists
  add constraint artists_bio_length
    check (bio is null or char_length(btrim(bio)) between 1 and 160),
  add constraint artists_genre_known
    check (genre is null or genre in ('pop', 'dance', 'electronic', 'house', 'techno', 'hip-hop', 'trap', 'rock', 'indie', 'disco')),
  add constraint artists_name_length
    check (char_length(btrim(name)) between 2 and 40),
  add constraint artists_handle_format
    check (handle ~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$' and handle !~ '\.\.');

create unique index artists_handle_lower_key on public.artists (lower(handle));

-- ---------------------------------------------------------------------
-- artist_members: contul care conduce un artist. Un cont, un artist.
-- user_id e din auth.users: artistul n-are profil de fan.
-- ---------------------------------------------------------------------
create table public.artist_members (
  artist_id  uuid        not null references public.artists (id) on delete cascade,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  role       text        not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (artist_id, user_id)
);

create unique index artist_members_user_key on public.artist_members (user_id);

revoke all on public.artist_members from anon, authenticated;
grant select on public.artist_members to authenticated;
grant all on public.artist_members to service_role;

alter table public.artist_members enable row level security;

create policy "artist_members: read own" on public.artist_members
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- artist_follows: fanul urmărește un artist
-- ---------------------------------------------------------------------
create table public.artist_follows (
  artist_id  uuid        not null references public.artists (id) on delete cascade,
  profile_id uuid        not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (artist_id, profile_id)
);

create index artist_follows_profile_id_idx on public.artist_follows (profile_id);

revoke all on public.artist_follows from anon, authenticated;
grant select, delete on public.artist_follows to authenticated;
grant insert (artist_id, profile_id) on public.artist_follows to authenticated;
grant all on public.artist_follows to service_role;

alter table public.artist_follows enable row level security;

create policy "artist_follows: read own" on public.artist_follows
  for select to authenticated
  using (profile_id = (select auth.uid()));

create policy "artist_follows: follow, with account" on public.artist_follows
  for insert to authenticated
  with check (profile_id = (select auth.uid()) and (select public.jwt_is_account()));

create policy "artist_follows: unfollow" on public.artist_follows
  for delete to authenticated
  using (profile_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- events.created_by: seara pusă de un artist
-- ---------------------------------------------------------------------
alter table public.events
  add column created_by uuid references auth.users (id) on delete set null;

create index events_created_by_idx on public.events (created_by) where created_by is not null;

-- ---------------------------------------------------------------------
-- Numele și handle-ul unui artist nou
-- ---------------------------------------------------------------------

-- litere mici, fără diacritice, doar litere și cifre: „I.N.N.A”, „Inna” și „inna” dau același lucru
create function public.kru_fold(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    translate(lower(coalesce(p, '')), 'ăâîșşțţéèëêáàäöőüűóòíì', 'aaisstteeeeaaaoouuooii'),
    '[^a-z0-9]', '', 'g');
$$;

revoke all on function public.kru_fold(text) from public;
grant execute on function public.kru_fold(text) to service_role;

-- null dacă numele și handle-ul sunt libere; altfel motivul:
-- name_invalid, handle_invalid, name_reserved, name_taken (un artist existent sau o
-- variantă a lui: „INNA Official”, „dj.inna”), handle_taken (@username-ul unui fan
-- sau o variantă a lui, regula triggerului de la profiles, invers).
create function public.artist_name_problem(p_name text, p_handle text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_handle text := lower(btrim(coalesce(p_handle, '')));
  n        text := public.kru_fold(p_name);
  h        text := public.kru_fold(p_handle);
begin
  if char_length(v_name) not between 2 and 40 or char_length(n) < 2 then
    return 'name_invalid';
  end if;
  if v_handle !~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$' or v_handle ~ '\.\.' then
    return 'handle_invalid';
  end if;
  if n in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team', 'artist', 'globalrecords')
     or h in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team', 'artist', 'globalrecords') then
    return 'name_reserved';
  end if;
  if exists (
    select 1
    from public.artists a
    cross join lateral (select public.kru_fold(a.name) as an, public.kru_fold(a.handle) as ah) f
    where n in (f.an, f.ah) or h in (f.an, f.ah)
       or (char_length(f.ah) >= 4 and (strpos(n, f.ah) > 0 or strpos(h, f.ah) > 0))
       or (char_length(f.an) >= 4 and (strpos(n, f.an) > 0 or strpos(h, f.an) > 0))
  ) then
    return 'name_taken';
  end if;
  if exists (
    select 1 from public.profiles p
    where lower(p.handle) = v_handle
       or (left(lower(p.handle), char_length(v_handle)) = v_handle
           and substr(lower(p.handle), char_length(v_handle) + 1, 1) ~ '[._0-9]')
  ) then
    return 'handle_taken';
  end if;
  return null;
end;
$$;

revoke all on function public.artist_name_problem(text, text) from public;
grant execute on function public.artist_name_problem(text, text) to service_role;

-- Artistul nou și legătura cu contul, într-o tranzacție. Verifică din nou numele
-- (două conturi în paralel cu același nume: al doilea primește 23505 pe handle sau
-- name_taken). Erorile: 23514 cu mesajul = motivul de la artist_name_problem,
-- 23505 dacă handle-ul sau contul sunt deja folosite.
create function public.create_artist(p_user_id uuid, p_name text, p_handle text, p_genre text)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_problem text := public.artist_name_problem(p_name, p_handle);
  v_id      uuid;
begin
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

revoke all on function public.create_artist(uuid, text, text, text) from public;
grant execute on function public.create_artist(uuid, text, text, text) to service_role;

-- Seara unui artist cu cont, cu el ca headliner, într-o tranzacție. Erorile:
-- 42501 not_artist (contul nu conduce artistul), 23514 invalid_date (în trecut
-- sau peste 2 ani), 23514 too_many_nights (10 seri viitoare puse de același cont).
create function public.create_artist_event(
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
  v_id uuid;
begin
  if not exists (
    select 1 from public.artist_members m where m.user_id = p_user_id and m.artist_id = p_artist_id
  ) then
    raise exception 'not_artist' using errcode = '42501';
  end if;
  if p_starts_at <= now() or p_starts_at > now() + interval '2 years' then
    raise exception 'invalid_date' using errcode = '23514';
  end if;
  if (select count(*) from public.events e where e.created_by = p_user_id and e.ends_at > now()) >= 10 then
    raise exception 'too_many_nights' using errcode = '23514';
  end if;
  insert into public.events (name, venue, city, lat, lng, starts_at, ends_at, kind, genres, featured, blurb, created_by)
  values (btrim(p_name), btrim(p_venue), p_city, p_lat, p_lng, p_starts_at, p_ends_at, p_kind,
          coalesce(p_genres, '{}'), false, nullif(btrim(coalesce(p_blurb, '')), ''), p_user_id)
  returning id into v_id;
  insert into public.event_artists (event_id, artist_id, billing) values (v_id, p_artist_id, 1);
  return v_id;
end;
$$;

revoke all on function public.create_artist_event(uuid, uuid, text, text, text, double precision, double precision, timestamptz, timestamptz, text, text[], text) from public;
grant execute on function public.create_artist_event(uuid, uuid, text, text, text, double precision, double precision, timestamptz, timestamptz, text, text[], text) to service_role;
