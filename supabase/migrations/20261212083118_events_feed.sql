-- kru: feed de evenimente
-- Filtre pe oraș (city), dată (starts_at), tip (kind) și gen (genres).
-- featured marchează cele 4 evenimente cu design; cover_path rămâne null
-- până pune Design imaginile în public/ (ex. /brand/events/driftline.jpg).
-- event_artists e line-up-ul unui eveniment.
--
-- Grant-urile pe events (la nivel de tabel) acoperă și coloanele noi.

alter table public.events
  add column kind       text    not null default 'festival'
                        check (kind in ('festival', 'club')),
  add column genres     text[]  not null default '{}',
  add column featured   boolean not null default false,
  add column cover_path text;

create table public.event_artists (
  event_id  uuid not null references public.events (id) on delete cascade,
  artist_id uuid not null references public.artists (id) on delete cascade,
  primary key (event_id, artist_id)
);

create index event_artists_artist_id_idx on public.event_artists (artist_id);

grant select on public.event_artists to anon, authenticated;
grant all    on public.event_artists to service_role;

alter table public.event_artists enable row level security;

create policy "event_artists: read" on public.event_artists
  for select to anon, authenticated using (true);
