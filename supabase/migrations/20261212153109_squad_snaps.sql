-- =====================================================================
-- squad_snaps: pozele din squad, în stilul BeReal (cerut de Andrei,
-- 12 dec, 17:20): o poză cu camera din spate și, opțional, un selfie, puse
-- oricând (fără timer), văzute doar de membrii squad-ului.
--
-- - Doar cu cont: un fan cu sesiune anonimă nu postează și nu vede.
-- - Fișierele stau în bucket-ul privat squad-snaps, la
--   {squad_id}/{profile_id}/{snap_id}-back.jpg și -front.jpg. Căile le face
--   serverul, niciodată clientul.
-- - Se urcă prin linkuri semnate de la POST /api/squads/[id]/snaps; rândul
--   se scrie abia la publicare (POST /api/squads/[id]/snaps/[snapId]), după
--   ce serverul a văzut fișierul, ca realtime-ul să nu anunțe o poză care n-a
--   ajuns.
-- - Pozele se văd doar prin linkuri semnate de 10 minute de la
--   GET /api/squads/[id]/snaps, doar pentru membrii cu cont. Fără politici pe
--   storage.objects. Pozele nu ajung la niciun model AI (Art. 9.5).
-- - RLS pe rânduri: le citesc doar membrii squad-ului, cu cont (și pentru
--   realtime). Scrie doar serverul.
-- - DELETE /api/me șterge și pozele fanului; rândurile pleacă în cascadă.
-- =====================================================================

create table public.squad_snaps (
  id         uuid        primary key,
  squad_id   uuid        not null references public.squads (id)   on delete cascade,
  profile_id uuid        not null references public.profiles (id) on delete cascade,
  back_path  text        not null unique,
  front_path text        unique,
  caption    text        check (caption is null or char_length(btrim(caption)) between 1 and 80),
  created_at timestamptz not null default now(),
  -- calea e mereu în folderul squad-ului și al fanului
  constraint squad_snaps_back_path_own
    check (back_path = squad_id::text || '/' || profile_id::text || '/' || id::text || '-back.jpg'),
  constraint squad_snaps_front_path_own
    check (front_path is null or front_path = squad_id::text || '/' || profile_id::text || '/' || id::text || '-front.jpg')
);

create index squad_snaps_squad_created_idx on public.squad_snaps (squad_id, created_at desc);
create index squad_snaps_profile_id_idx on public.squad_snaps (profile_id);

revoke all on public.squad_snaps from anon, authenticated;
grant select on public.squad_snaps to authenticated;
grant all on public.squad_snaps to service_role;

alter table public.squad_snaps enable row level security;

-- doar membrii squad-ului, cu cont (claim-ul is_anonymous = false)
create policy "squad_snaps: members with account read" on public.squad_snaps
  for select to authenticated
  using (
    ((select auth.jwt()) ->> 'is_anonymous') = 'false'
    and exists (
      select 1 from public.squad_members m
      where m.squad_id = squad_snaps.squad_id and m.profile_id = (select auth.uid())
    )
  );

alter publication supabase_realtime add table public.squad_snaps;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('squad-snaps', 'squad-snaps', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
