-- =====================================================================
-- squad_meetups: punctul de întâlnire al squad-ului, pe harta festivalului
-- (lista amânată din backend.md, punctul 7, adaptat la harta 3D; cerut de
-- Andrei, 12 dec, 17:15).
--
-- - Un singur punct pe squad (cheia primară e squad_id): îl pune sau îl mută
--   orice membru, cu upsert pe squad_id.
-- - zone = cheia zonei de pe harta festivalului (ex. 'main_stage',
--   'food_court'). Lista de zone e a hărții, în Frontend; aici se verifică
--   doar forma cheii, ca tabelul să meargă pentru orice festival.
-- - lat, lng: pentru harta reală de mai târziu (opționale acum). Un punct are
--   zona sau coordonatele, sau pe amândouă.
-- - label (ex. „lângă racheta mare”) și meet_at (ora) sunt opționale.
-- - set_by = cine l-a pus; trebuie să fie fanul însuși.
-- - Locația fanilor NU se salvează aici: e doar locul ales pentru întâlnire.
--
-- RLS: oricine citește (ca mesajele și squad-urile); doar membrii squad-ului
-- pun, mută sau șterg punctul. Tabelul e în supabase_realtime, ca toți membrii
-- să vadă mutarea pe loc.
-- Pe proiectul ăsta tabelele noi primesc implicit TRUNCATE, REFERENCES,
-- TRIGGER și MAINTAIN, deci grant-urile sunt explicite, pe coloane.
-- =====================================================================

create table public.squad_meetups (
  squad_id   uuid        primary key references public.squads (id) on delete cascade,
  zone       text        check (zone ~ '^[a-z][a-z0-9_]{1,31}$'),
  label      text        check (label is null or char_length(btrim(label)) between 1 and 60),
  lat        double precision,
  lng        double precision,
  meet_at    timestamptz,
  set_by     uuid        references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint squad_meetups_place      check (zone is not null or lat is not null),
  constraint squad_meetups_geo_pair   check ((lat is null) = (lng is null)),
  constraint squad_meetups_geo_romania
    check (lat is null or (lat between 43.5 and 48.4 and lng between 20.1 and 29.9))
);

create index squad_meetups_set_by_idx on public.squad_meetups (set_by);

-- updated_at se pune singur la fiecare mutare (aceeași funcție ca la drop_edits).
create trigger squad_meetups_set_updated_at
  before update on public.squad_meetups
  for each row execute function public.set_updated_at();

revoke all on public.squad_meetups from anon, authenticated;
grant select on public.squad_meetups to anon, authenticated;
-- squad_id e și în UPDATE: upsert-ul din supabase-js îl pune în SET.
grant insert (squad_id, zone, label, lat, lng, meet_at, set_by) on public.squad_meetups to authenticated;
grant update (squad_id, zone, label, lat, lng, meet_at, set_by) on public.squad_meetups to authenticated;
grant delete on public.squad_meetups to authenticated;
grant all on public.squad_meetups to service_role;

alter table public.squad_meetups enable row level security;

create policy "squad_meetups: read" on public.squad_meetups
  for select to anon, authenticated
  using (true);

-- doar membrii squad-ului, și set_by e chiar fanul
create policy "squad_meetups: members set" on public.squad_meetups
  for insert to authenticated
  with check (
    set_by = (select auth.uid())
    and exists (
      select 1 from public.squad_members m
      where m.squad_id = squad_meetups.squad_id and m.profile_id = (select auth.uid())
    )
  );

create policy "squad_meetups: members move" on public.squad_meetups
  for update to authenticated
  using (
    exists (
      select 1 from public.squad_members m
      where m.squad_id = squad_meetups.squad_id and m.profile_id = (select auth.uid())
    )
  )
  with check (
    set_by = (select auth.uid())
    and exists (
      select 1 from public.squad_members m
      where m.squad_id = squad_meetups.squad_id and m.profile_id = (select auth.uid())
    )
  );

create policy "squad_meetups: members clear" on public.squad_meetups
  for delete to authenticated
  using (
    exists (
      select 1 from public.squad_members m
      where m.squad_id = squad_meetups.squad_id and m.profile_id = (select auth.uid())
    )
  );

alter publication supabase_realtime add table public.squad_meetups;
