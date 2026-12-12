-- =====================================================================
-- friends: prieteni în afara squad-urilor și un feed de poze pentru prieteni,
-- în stilul BeReal (cerut de Andrei, 12 dec, 17:45).
--
-- 1. Nickname unic: profiles.handle devine unic, fără să țină cont de literele
--    mari și mici, ca prietenii să se găsească după nickname. Duplicatele de
--    azi (doar useri de test: „mod” ×3, „dan” ×2) își păstrează numele la cel
--    mai vechi profil; celelalte primesc un sufix scurt din id (ex. mod-0ff4).
--    handle_available(nickname) spune dacă un nickname e liber.
-- 2. friendships: cererea de prietenie (pending), apoi prietenia (accepted).
--    O singură relație pe pereche, oricare ar fi direcția. O citesc doar cei
--    doi, cu cont; o scrie doar serverul (rutele /api/friends).
-- 3. friend_snaps: poza din spate și selfie-ul opțional, văzute de autor și de
--    prietenii lui acceptați, cu cont. Fișierele stau în bucket-ul privat
--    friend-snaps, la {profile_id}/{snap_id}-back.jpg și -front.jpg (căi făcute
--    de server, fixate de un check). Scrie doar serverul.
-- Ambele tabele sunt în supabase_realtime (RLS decide cine primește).
-- DELETE /api/me șterge pozele fanului; rândurile pleacă în cascadă.
-- =====================================================================

set lock_timeout = '5s';

-- ---------------------------------------------------------------------
-- 1. nickname unic
-- ---------------------------------------------------------------------

with ranked as (
  select id, row_number() over (partition by lower(handle) order by created_at, id) as rn
  from public.profiles
)
update public.profiles as p
set handle = left(p.handle, 19) || '-' || left(p.id::text, 4)
from ranked as r
where r.id = p.id and r.rn > 1;

create unique index profiles_handle_lower_key on public.profiles (lower(handle));

-- true dacă nickname-ul e liber (sau e deja al tău)
create function public.handle_available(p_handle text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles
    where lower(handle) = lower(btrim(p_handle))
      and id is distinct from (select auth.uid())
  );
$$;

revoke all on function public.handle_available(text) from public;
grant execute on function public.handle_available(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. friendships
-- ---------------------------------------------------------------------

create table public.friendships (
  requester_id uuid        not null references public.profiles (id) on delete cascade,
  addressee_id uuid        not null references public.profiles (id) on delete cascade,
  status       text        not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  primary key (requester_id, addressee_id),
  constraint friendships_not_self check (requester_id <> addressee_id),
  constraint friendships_accepted_at check ((status = 'accepted') = (accepted_at is not null))
);

-- o singură relație pe pereche, oricare ar fi direcția
create unique index friendships_pair_key
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_id_idx on public.friendships (addressee_id);

revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;
grant all on public.friendships to service_role;

alter table public.friendships enable row level security;

create policy "friendships: own, with account" on public.friendships
  for select to authenticated
  using (
    ((select auth.jwt()) ->> 'is_anonymous') = 'false'
    and (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------
-- 3. friend_snaps
-- ---------------------------------------------------------------------

create table public.friend_snaps (
  id         uuid        primary key,
  profile_id uuid        not null references public.profiles (id) on delete cascade,
  back_path  text        not null unique,
  front_path text        unique,
  caption    text        check (caption is null or char_length(btrim(caption)) between 1 and 80),
  created_at timestamptz not null default now(),
  constraint friend_snaps_back_path_own
    check (back_path = profile_id::text || '/' || id::text || '-back.jpg'),
  constraint friend_snaps_front_path_own
    check (front_path is null or front_path = profile_id::text || '/' || id::text || '-front.jpg')
);

create index friend_snaps_profile_created_idx on public.friend_snaps (profile_id, created_at desc);

revoke all on public.friend_snaps from anon, authenticated;
grant select on public.friend_snaps to authenticated;
grant all on public.friend_snaps to service_role;

alter table public.friend_snaps enable row level security;

-- autorul și prietenii lui acceptați, cu cont
create policy "friend_snaps: author and friends, with account" on public.friend_snaps
  for select to authenticated
  using (
    ((select auth.jwt()) ->> 'is_anonymous') = 'false'
    and (
      profile_id = (select auth.uid())
      or exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.requester_id = (select auth.uid()) and f.addressee_id = friend_snaps.profile_id)
            or (f.addressee_id = (select auth.uid()) and f.requester_id = friend_snaps.profile_id)
          )
      )
    )
  );

alter publication supabase_realtime add table public.friendships, public.friend_snaps;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('friend-snaps', 'friend-snaps', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
