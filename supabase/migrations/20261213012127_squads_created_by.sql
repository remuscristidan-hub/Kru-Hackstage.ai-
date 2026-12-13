-- =====================================================================
-- squads_created_by: fanii își pot face singuri un squad (cerut de Andrei, 13 dec, 03:15).
--
-- Squad-ul îl scrie tot serverul (POST /api/squads, cu cheia secretă), ca până acum;
-- fanul doar îl cere. Coloana nouă ține minte cine l-a făcut:
--   - un fan face cel mult un squad pe eveniment (index unic parțial), ca să nu
--     umple Discover cu squad-uri goale;
--   - două squad-uri de la același eveniment nu pot avea același nume (fără să țină
--     cont de literele mari);
--   - la ștergerea contului, squad-ul rămâne (membrii lui), iar created_by devine null.
-- Squad-urile din seed au created_by null.
-- =====================================================================

-- Dacă squads e ocupat, migrația pică în 5 s în loc să țină pe loc join-urile. Se rulează din nou.
set lock_timeout = '5s';

alter table public.squads
  add column created_by uuid references public.profiles (id) on delete set null;

create index squads_created_by_idx on public.squads (created_by);

create unique index squads_one_per_creator_idx
  on public.squads (event_id, created_by)
  where created_by is not null;

create unique index squads_event_name_idx
  on public.squads (event_id, lower(name));
