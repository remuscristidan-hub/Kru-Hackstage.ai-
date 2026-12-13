-- =====================================================================
-- artist_accounts_hardening: reparațiile din review-ul de securitate al conturilor de
-- artist (13 dec, 04:20). Doar funcții; fără tabele sau date noi.
--
-- 1. Un cont de artist nu e cont de fan. POST /api/artists face userul cu
--    app_metadata.kru_artist = true (îl poate pune doar serverul), iar
--    jwt_is_account() îl tratează ca pe un fan fără cont: fără acord, vârstă și
--    poză nu intră în squad-uri, nu scrie în chat, nu pune punct de întâlnire și nu
--    urmărește artiști (politicile restrictive din accounts_required).
-- 2. Numele unui artist nou: doar litere latine (cu diacriticele românești), cifre,
--    spațiu și . & ' ’ ! -, ca un „ІNNA” cu I chirilic să nu treacă drept INNA. La
--    comparare, cifrele și literele care seamănă (l/1/i, 0/o, rn/m) contează la fel.
-- 3. Triggerul de la profiles compară handle-ul artistului ca text, nu ca regex:
--    un artist cu handle-ul „a.a” nu mai blochează fanii „ana.popescu”.
-- 4. Funcțiile artiștilor: execute luat explicit și de la anon și authenticated,
--    ca în migrațiile vechi.
-- =====================================================================

-- 1. ------------------------------------------------------------------
create or replace function public.jwt_is_account()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous') = 'false', false)
     and coalesce(auth.jwt() -> 'app_metadata' ->> 'kru_artist', '') <> 'true';
$$;

-- 2. ------------------------------------------------------------------
-- scheletul pentru comparare: kru_fold, apoi literele și cifrele care seamănă
create function public.kru_skeleton(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(translate(public.kru_fold(p), '01345l', 'oieasi'), 'rn', 'm'), 'vv', 'w');
$$;

revoke all on function public.kru_skeleton(text) from public, anon, authenticated;
grant execute on function public.kru_skeleton(text) to service_role;

create or replace function public.artist_name_problem(p_name text, p_handle text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_handle text := lower(btrim(coalesce(p_handle, '')));
  n        text := public.kru_skeleton(p_name);
  h        text := public.kru_skeleton(p_handle);
begin
  if char_length(v_name) not between 2 and 40 or char_length(n) < 2
     or v_name !~ '^[A-Za-z0-9ĂÂÎȘȚŞŢăâîșțşţ .&''’!-]+$' then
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
    cross join lateral (select public.kru_skeleton(a.name) as an, public.kru_skeleton(a.handle) as ah) f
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

-- 3. ------------------------------------------------------------------
create or replace function public.check_handle_reserved()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if lower(new.handle) in ('kru', 'admin', 'administrator', 'support', 'help', 'official', 'moderator', 'staff', 'team')
     or exists (
       select 1 from public.artists a
       where lower(new.handle) = lower(a.handle)
          or (left(lower(new.handle), char_length(a.handle)) = lower(a.handle)
              and substr(lower(new.handle), char_length(a.handle) + 1, 1) ~ '[._0-9]')
     ) then
    raise exception 'handle_reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- 4. ------------------------------------------------------------------
revoke all on function public.kru_fold(text) from anon, authenticated;
revoke all on function public.artist_name_problem(text, text) from anon, authenticated;
revoke all on function public.create_artist(uuid, text, text, text) from anon, authenticated;
revoke all on function public.create_artist_event(uuid, uuid, text, text, text, double precision, double precision, timestamptz, timestamptz, text, text[], text) from anon, authenticated;
