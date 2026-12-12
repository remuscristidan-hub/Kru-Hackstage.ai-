-- Fișier nou, creat cu: supabase migration new accounts_memories
-- Al 6-lea; pe remote sunt deja 5: schema_v0, events_feed,
-- events_concert_billing, drop_extras, rewards.
-- =====================================================================
-- accounts_memories: contul de după DROP (poză + 14+) și Memories
-- backend.md, „După fluxul de aur”, punctele 5 și 6, plus cerințele lui
-- Andrei de la 13:45–13:55 (decizii.md, 12 dec).
--
-- 1. profiles: patru coloane ale contului. Le scrie și le citește doar
--    serverul, cu cheia secretă (rutele din app/api/me/**). Data nașterii
--    nu se salvează nicăieri: serverul calculează vârsta și păstrează doar
--    ora confirmării.
-- 2. profiles: grant-uri pe coloane. Până acum authenticated avea insert
--    și update pe tot tabelul, deci un fan își putea pune singur vârsta,
--    acordul sau poza din Data API. Iar parental_consent_at ar fi arătat
--    oricui cine are 14–15 ani. select('*') pe profiles dă de acum 42501.
-- 3. Bucket-ul privat avatars: {profile_id}.jpg. Fără politici pe
--    storage.objects, ca la drop-clips: urcarea și citirea merg doar prin
--    linkuri semnate de server.
-- 4. memories: clipul fanului dintr-un drop, deblocat la 21 de zile după
--    DROP. Le creează create_memories(drop_id), chemată din /end și din
--    ruta de demo. Fără pg_cron și fără realtime: RLS compară unlock_at
--    cu now() la citire.
-- 5. email_taken(email): are emailul deja cont? Admin API-ul nu verifică
--    duplicatele la update, iar service_role nu poate citi auth.users.
--
-- Pe proiectul ăsta tabelele noi primesc implicit doar TRUNCATE, REFERENCES,
-- TRIGGER și MAINTAIN (pg_default_acl), iar funcțiile noi din public primesc
-- EXECUTE pentru PUBLIC: fiecare obiect de mai jos are grant-uri și revoke-uri
-- explicite.
-- =====================================================================

-- Dacă profiles e ocupat (de exemplu în timpul unui DROP), migrația pică în
-- 5 s, în loc să țină pe loc join-ul și preview-ul cât așteaptă lock-ul.
-- Se rulează din nou.
set lock_timeout = '5s';


-- ---------------------------------------------------------------------
-- 1. profiles: coloanele contului
--    consent_at:          acordul (cele două bife: termenii și afișarea
--                         pozei), pus de POST /api/me/photo
--    age_confirmed_at:    vârsta de 14+ verificată pe server
--    parental_consent_at: bifa „Părintele meu e de acord”, doar la 14–15 ani
--    avatar_path:         {id}.jpg în avatars; îl pune POST /api/me/account
-- ---------------------------------------------------------------------

alter table public.profiles
  add column consent_at          timestamptz,
  add column age_confirmed_at    timestamptz,
  add column parental_consent_at timestamptz,
  add column avatar_path         text;

alter table public.profiles
  -- vârsta se confirmă doar împreună cu acordul
  add constraint profiles_age_consent_check
    check (age_confirmed_at is null or consent_at is not null),
  -- bifa părintelui are sens doar cu vârsta confirmată
  add constraint profiles_parental_consent_check
    check (parental_consent_at is null or age_confirmed_at is not null),
  -- poza e mereu a ta și apare doar cu vârstă și acord
  add constraint profiles_avatar_path_check
    check (
      avatar_path is null
      or (    avatar_path = id::text || '.jpg'
          and age_confirmed_at is not null
          and consent_at is not null)
    );


-- ---------------------------------------------------------------------
-- 2. profiles: grant-uri pe coloane, în locul celor pe tot tabelul
--    Upsert-ul de la join (hooks/use-join-squad.ts) pune în
--    ON CONFLICT DO UPDATE SET toate coloanele din payload, inclusiv id,
--    deci id intră și în grant-ul de update. Politicile „profiles: read”,
--    „insert own” și „update own” rămân neschimbate (id = auth.uid()).
--    service_role își păstrează `all`.
-- ---------------------------------------------------------------------

revoke select, insert, update on public.profiles from anon, authenticated;

grant select (id, handle, display_name, city, avatar_color, created_at)
  on public.profiles to anon, authenticated;

grant insert (id, handle, display_name, city, avatar_color),
      update (id, handle, display_name, city, avatar_color)
  on public.profiles to authenticated;


-- ---------------------------------------------------------------------
-- 3. Storage: avatars (privat, 2 MB, imagini; aplicația trimite JPEG)
--    Pozele nu ajung niciodată la un model AI (Art. 9.5).
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;


-- ---------------------------------------------------------------------
-- 4. memories
--    unique (profile_id, drop_id): o amintire pe fan pe drop; acoperă și
--    FK-ul pe profile_id și predicatul din RLS.
--    unique (clip_id): un clip are o singură amintire; e și indexul FK-ului.
--    unlock_at nu are default: îl pune create_memories() din drops.starts_at.
-- ---------------------------------------------------------------------

create table public.memories (
  id         uuid        primary key default gen_random_uuid(),
  profile_id uuid        not null references public.profiles (id)   on delete cascade,
  event_id   uuid        not null references public.events (id)     on delete cascade,
  drop_id    uuid        not null references public.drops (id)      on delete cascade,
  clip_id    uuid        not null references public.drop_clips (id) on delete cascade,
  unlock_at  timestamptz not null,
  seen_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, drop_id),
  unique (clip_id)
);

create index memories_drop_id_idx  on public.memories (drop_id);
create index memories_event_id_idx on public.memories (event_id);

-- Scoatem ce dă implicit pg_default_acl (TRUNCATE, REFERENCES, TRIGGER,
-- MAINTAIN), apoi dăm explicit doar ce trebuie.
revoke all on public.memories from anon, authenticated;

-- anon: nimic. authenticated: citire (filtrată de RLS) și doar seen_at.
grant select           on public.memories to authenticated;
grant update (seen_at) on public.memories to authenticated;
grant all              on public.memories to service_role;

alter table public.memories enable row level security;

create policy "memories: read own unlocked" on public.memories
  for select to authenticated
  using (profile_id = (select auth.uid()) and unlock_at <= now());

create policy "memories: mark own seen" on public.memories
  for update to authenticated
  using      (profile_id = (select auth.uid()) and unlock_at <= now())
  with check (profile_id = (select auth.uid()) and unlock_at <= now());

-- memories nu intră în supabase_realtime: o amintire se deschide odată cu
-- trecerea timpului, fără nicio scriere, deci n-ar veni niciun eveniment.


-- ---------------------------------------------------------------------
-- create_memories(drop_id): câte o amintire pentru fiecare clip al unui
-- drop terminat, cu unlock_at = drops.starts_at + 21 de zile (aceeași
-- valoare la /end, la un /end repetat și la completarea din ruta de demo).
-- Nu events.ends_at: evenimentele demo sunt în 2027.
-- Idempotentă: un al doilea apel adaugă doar ce lipsește și întoarce câte
-- a adăugat. security invoker; EXECUTE doar pentru service_role.
-- ---------------------------------------------------------------------

create function public.create_memories(p_drop_id uuid)
returns integer
language sql
security invoker
set search_path = ''
as $$
  with inserted as (
    insert into public.memories (profile_id, event_id, drop_id, clip_id, unlock_at)
    select c.profile_id, d.event_id, d.id, c.id, d.starts_at + interval '21 days'
    from public.drops d
    join public.drop_clips c on c.drop_id = d.id
    where d.id = p_drop_id
      and d.status = 'ended'
      and d.starts_at is not null
    on conflict do nothing
    returning 1
  )
  select count(*)::integer from inserted;
$$;

revoke execute on function public.create_memories(uuid) from public, anon, authenticated;
grant  execute on function public.create_memories(uuid) to service_role;


-- ---------------------------------------------------------------------
-- 5. email_taken(email): are emailul deja cont? O cheamă doar
--    POST /api/me/account, cu cheia secretă, înainte de updateUserById
--    (Admin API-ul nu verifică duplicatele; indexul unic
--    users_email_partial_key ar da un 500 generic).
--    security definer: service_role nu are select pe auth.users, postgres
--    are. Fără EXECUTE pentru anon și authenticated (advisor 0028/0029).
-- ---------------------------------------------------------------------

create function public.email_taken(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where lower(u.email) = lower(trim(p_email))
  );
$$;

revoke execute on function public.email_taken(text) from public, anon, authenticated;
grant  execute on function public.email_taken(text) to service_role;