-- =====================================================================
-- accounts_required: aplicația merge doar cu cont (decis de Andrei,
-- 12 dec, 17:30).
--
-- Sesiunea anonimă rămâne doar ca pas temporar cât fanul își face contul:
-- profiles (nickname), POST /api/me/photo și POST /api/me/account merg și
-- anonim. Orice altă scriere a fanului cere cont: claim-ul is_anonymous din
-- JWT trebuie să fie false.
--
-- Politicile sunt RESTRICTIVE: se adaugă (AND) peste cele de acum, care rămân
-- neschimbate (doar tu, doar ca membru etc.).
-- - squad_members și event_fans: intri doar cu cont. Ieșirea rămâne liberă.
-- - messages: scrii doar cu cont.
-- - squad_meetups: pui, muți și ștergi punctul doar cu cont.
-- - memories: seen_at doar cu cont.
-- Citirile nu se schimbă: dashboard-ul de pe proiector citește fără login.
-- Un cont adevărat (is_anonymous false) se face doar prin POST /api/me/account
-- (Confirm email e ON), care cere acordul, vârsta de 14+ și poza.
-- =====================================================================

-- true doar pentru un JWT de cont (is_anonymous = false). Fără JWT sau cu
-- sesiune anonimă: false.
create function public.jwt_is_account()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous') = 'false', false);
$$;

revoke all on function public.jwt_is_account() from public;
grant execute on function public.jwt_is_account() to anon, authenticated, service_role;

create policy "squad_members: account required" on public.squad_members
  as restrictive for insert to authenticated
  with check ((select public.jwt_is_account()));

create policy "event_fans: account required" on public.event_fans
  as restrictive for insert to authenticated
  with check ((select public.jwt_is_account()));

create policy "messages: account required" on public.messages
  as restrictive for insert to authenticated
  with check ((select public.jwt_is_account()));

create policy "squad_meetups: account required to set" on public.squad_meetups
  as restrictive for insert to authenticated
  with check ((select public.jwt_is_account()));

create policy "squad_meetups: account required to move" on public.squad_meetups
  as restrictive for update to authenticated
  using ((select public.jwt_is_account()))
  with check ((select public.jwt_is_account()));

create policy "squad_meetups: account required to clear" on public.squad_meetups
  as restrictive for delete to authenticated
  using ((select public.jwt_is_account()));

create policy "memories: account required" on public.memories
  as restrictive for update to authenticated
  using ((select public.jwt_is_account()))
  with check ((select public.jwt_is_account()));

-- ---------------------------------------------------------------------
-- @username: format strict și nume rezervate (cerut de Andrei, 12 dec, 18:00;
-- vine odată cu intrarea cu cont, pentru că join-ul vechi trimite nickname-uri
-- libere, ex. „Andrei”).
-- - 3–24 caractere: litere mici, cifre, punct și underscore; începe și se
--   termină cu literă sau cifră; fără două puncte la rând.
-- - nu poate fi un nume rezervat, handle-ul unui artist sau o variantă a lui
--   (inna.ro, inna_1, inna2): eroare 23514, mesajul 'handle_reserved'.
-- Username-urile de azi care nu respectă formatul (doar useri de test, ex.
-- fe-test, mod-0ff4) se normalizează: litere mici, caracterele nepermise
-- devin punct; unul prea scurt, rezervat sau dublat primește un sufix din id.
-- ---------------------------------------------------------------------

with norm as (
  select id, created_at,
    regexp_replace(
      regexp_replace(regexp_replace(lower(handle), '[^a-z0-9._]+', '.', 'g'), '\.{2,}', '.', 'g'),
      '^[._]+|[._]+$', '', 'g') as n
  from public.profiles
), fixed as (
  select id, created_at,
    case
      when char_length(n) < 3
        or n in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team')
        or exists (select 1 from public.artists a where lower(a.handle) = n)
        then left(coalesce(nullif(n, ''), 'fan'), 19) || '.' || left(id::text, 4)
      else regexp_replace(left(n, 24), '[._]+$', '')
    end as h
  from norm
), ranked as (
  select id, h, row_number() over (partition by h order by created_at, id) as rn from fixed
), target as (
  select id, case when rn = 1 then h else left(h, 19) || '.' || left(id::text, 4) end as handle from ranked
)
update public.profiles as p
set handle = t.handle
from target as t
where t.id = p.id and p.handle is distinct from t.handle;

alter table public.profiles
  add constraint profiles_handle_format
    check (handle ~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$' and handle !~ '\.\.');

create function public.check_handle_reserved()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if lower(new.handle) in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team')
     or exists (
       select 1 from public.artists a
       where lower(new.handle) = lower(a.handle)
          or lower(new.handle) ~ ('^' || lower(a.handle) || '[._0-9]')
     ) then
    raise exception 'handle_reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profiles_check_handle_reserved
  before insert or update of handle on public.profiles
  for each row execute function public.check_handle_reserved();
