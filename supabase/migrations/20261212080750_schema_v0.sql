-- kru: schema v0
-- Sursa: vault/produs/contracte.md (tabele, view, realtime, storage).
--
-- Pe proiectul ăsta tabelele noi NU primesc automat select/insert/update
-- pentru anon, authenticated sau service_role. Fiecare tabel și view are
-- mai jos grant-uri explicite. Fără ele: 42501, iar Realtime tace.
--
-- Fanii cu sesiune anonimă au rolul `authenticated`, deci politicile lor
-- se scriu pe `authenticated`. drops, drop_clips și drop_edits le scrie
-- doar serverul, cu cheia secretă (service_role, care ocolește RLS).


-- ---------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  handle       text not null check (char_length(handle) between 2 and 24),
  display_name text,
  city         text,
  avatar_color text,
  created_at   timestamptz not null default now()
);

create table public.artists (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  handle     text not null,
  created_at timestamptz not null default now()
);

create table public.events (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  venue      text not null,
  city       text not null,
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.squads (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  artist_id   uuid references public.artists (id) on delete set null,
  name        text not null,
  max_members integer not null default 8 check (max_members > 0),
  vibe_tags   text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create table public.squad_members (
  squad_id   uuid not null references public.squads (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (squad_id, profile_id)
);

create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  squad_id   uuid not null references public.squads (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.drops (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  artist_id  uuid not null references public.artists (id) on delete cascade,
  status     text not null default 'armed'
             check (status in ('armed', 'live', 'ended')),
  starts_at  timestamptz,
  created_at timestamptz not null default now(),
  -- un drop pornit are mereu ora de start
  check (status = 'armed' or starts_at is not null)
);

-- Un clip per fan per drop: retry-ul de upload e upsert pe (drop_id, profile_id).
create table public.drop_clips (
  id           uuid primary key default gen_random_uuid(),
  drop_id      uuid not null references public.drops (id) on delete cascade,
  squad_id     uuid not null references public.squads (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null,
  duration_ms  integer check (duration_ms > 0),
  ai_score     real,
  created_at   timestamptz not null default now(),
  unique (drop_id, profile_id)
);

-- Rezultatul AI („Drop clip” în UI). Unul singur per drop.
create table public.drop_edits (
  id         uuid primary key default gen_random_uuid(),
  drop_id    uuid not null unique references public.drops (id) on delete cascade,
  status     text not null default 'queued'
             check (status in ('queued', 'processing', 'ready', 'failed')),
  video_path text,
  caption    text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- Indexuri pe FK-uri
-- drop_clips(drop_id) e acoperit de unique (drop_id, profile_id),
-- squad_members(squad_id) de cheia primară, drop_edits(drop_id) de unique.
-- ---------------------------------------------------------------------

create index squads_event_id_idx           on public.squads (event_id);
create index squads_artist_id_idx          on public.squads (artist_id);
create index squad_members_profile_id_idx  on public.squad_members (profile_id);
create index messages_squad_id_created_idx on public.messages (squad_id, created_at);
create index messages_profile_id_idx       on public.messages (profile_id);
create index drops_event_id_idx            on public.drops (event_id);
create index drops_artist_id_idx           on public.drops (artist_id);
create index drop_clips_squad_id_idx       on public.drop_clips (squad_id);
create index drop_clips_profile_id_idx     on public.drop_clips (profile_id);


-- ---------------------------------------------------------------------
-- updated_at pe drop_edits
-- ---------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger drop_edits_set_updated_at
  before update on public.drop_edits
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- View: squad_points (10 puncte pentru fiecare clip din drop_clips)
-- security_invoker: view-ul respectă RLS-ul celui care îl citește.
-- ---------------------------------------------------------------------

create view public.squad_points
with (security_invoker = true) as
select
  s.id                      as squad_id,
  s.event_id,
  (10 * count(c.id))::integer as points
from public.squads s
left join public.drop_clips c on c.squad_id = s.id
group by s.id, s.event_id;


-- ---------------------------------------------------------------------
-- Grant-uri (obligatorii pe proiectul ăsta)
-- ---------------------------------------------------------------------

grant select on
  public.profiles, public.artists, public.events, public.squads,
  public.squad_members, public.messages, public.drops,
  public.drop_clips, public.drop_edits, public.squad_points
to anon, authenticated;

grant insert, update on public.profiles      to authenticated;
grant insert, delete on public.squad_members to authenticated;
grant insert         on public.messages      to authenticated;

grant all on
  public.profiles, public.artists, public.events, public.squads,
  public.squad_members, public.messages, public.drops,
  public.drop_clips, public.drop_edits
to service_role;

grant select on public.squad_points to service_role;


-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.artists       enable row level security;
alter table public.events        enable row level security;
alter table public.squads        enable row level security;
alter table public.squad_members enable row level security;
alter table public.messages      enable row level security;
alter table public.drops         enable row level security;
alter table public.drop_clips    enable row level security;
alter table public.drop_edits    enable row level security;

-- Citire: tot e public în demo.
create policy "profiles: read"      on public.profiles      for select to anon, authenticated using (true);
create policy "artists: read"       on public.artists       for select to anon, authenticated using (true);
create policy "events: read"        on public.events        for select to anon, authenticated using (true);
create policy "squads: read"        on public.squads        for select to anon, authenticated using (true);
create policy "squad_members: read" on public.squad_members for select to anon, authenticated using (true);
create policy "messages: read"      on public.messages      for select to anon, authenticated using (true);
create policy "drops: read"         on public.drops         for select to anon, authenticated using (true);
create policy "drop_clips: read"    on public.drop_clips    for select to anon, authenticated using (true);
create policy "drop_edits: read"    on public.drop_edits    for select to anon, authenticated using (true);

-- profiles: fiecare își creează și își schimbă doar profilul lui.
create policy "profiles: insert own" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- squad_members: intri și ieși doar tu.
create policy "squad_members: join self" on public.squad_members
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

create policy "squad_members: leave self" on public.squad_members
  for delete to authenticated
  using (profile_id = (select auth.uid()));

-- messages: scrii doar în numele tău și doar într-un squad în care ești.
create policy "messages: insert as member" on public.messages
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1
      from public.squad_members m
      where m.squad_id = messages.squad_id
        and m.profile_id = (select auth.uid())
    )
  );

-- drops, drop_clips, drop_edits: fără politici de scriere.


-- ---------------------------------------------------------------------
-- Realtime (Postgres changes). Canalul drop:{event_id} rămâne public,
-- deci fără politici pe realtime.messages.
-- ---------------------------------------------------------------------

alter publication supabase_realtime
  add table public.drop_clips, public.drop_edits, public.messages;

alter table public.drop_edits replica identity full;


-- ---------------------------------------------------------------------
-- Storage
-- drop-clips: privat; fanii urcă doar prin signed upload URL creat de server.
-- drop-edits: public, ca dashboard-ul să poată reda video-ul final.
-- drop-assets: privat; piesa o urcă AI.
-- Planul Free are limita globală de 50 MB pe fișier; o limită mai mare pe
-- bucket nu are efect, așa că drop-edits are tot 50 MB.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('drop-clips',  'drop-clips',  false, 52428800, array['video/webm', 'video/mp4']),
  ('drop-edits',  'drop-edits',  true,  52428800, array['video/mp4']),
  ('drop-assets', 'drop-assets', false, 20971520, array['audio/mpeg'])
on conflict (id) do nothing;
