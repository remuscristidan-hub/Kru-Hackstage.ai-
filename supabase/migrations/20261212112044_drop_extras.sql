-- =====================================================================
-- drop_extras: ce se vede după DROP, din lista amânată (backend.md)
--   1. Ready to post: drop_edits.hashtags, lângă caption.
--   3. Creditul fanului: drop_clips.used_in_edit.
--   4. Rezumatul pentru artist: drop_edits.ready_at și view-ul drop_stats.
-- Coloanele noi le scriu doar serverul și worker-ul AI, cu cheia secretă
-- (service_role are deja `all` pe ambele tabele). Fanii și dashboard-ul
-- doar citesc, prin politicile „read” existente.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Ready to post: hashtag-urile pentru caption, fără „#” (UI-ul îl pune).
--    Le scrie AI odată cu caption-ul, ca la POST /api/ai/caption.
-- ---------------------------------------------------------------------

alter table public.drop_edits
  add column hashtags text[] not null default '{}';


-- ---------------------------------------------------------------------
-- 3. Creditul fanului: clipul a intrat în montajul final. Îl pune AI.
--    Telefonul fanului îl prinde prin realtime (UPDATE pe drop_clips,
--    filtrat pe profile_id); drop_clips e deja în supabase_realtime.
-- ---------------------------------------------------------------------

alter table public.drop_clips
  add column used_in_edit boolean not null default false;


-- ---------------------------------------------------------------------
-- 4. Rezumatul: momentul în care montajul a devenit ready.
--    Îl pune trigger-ul la prima trecere pe 'ready'; AI nu-l scrie.
-- ---------------------------------------------------------------------

alter table public.drop_edits
  add column ready_at timestamptz;

create function public.set_ready_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'ready'
     and (tg_op = 'INSERT' or old.status is distinct from 'ready') then
    new.ready_at := now();
  end if;
  return new;
end;
$$;

create trigger drop_edits_set_ready_at
  before insert or update of status on public.drop_edits
  for each row execute function public.set_ready_at();


-- ---------------------------------------------------------------------
-- View: drop_stats (rezumatul unui drop pentru dashboard)
-- Un fan are cel mult un clip pe drop, deci fans = clips; rămân separate
-- ca să se citească ușor. cities numără doar profilurile cu city completat.
-- seconds_to_ready: de la starts_at (DROP) până la ready_at.
-- security_invoker: view-ul respectă RLS-ul celui care îl citește.
-- Realtime nu merge pe view: dashboard-ul îl recitește la INSERT în
-- drop_clips și la UPDATE în drop_edits.
-- ---------------------------------------------------------------------

create view public.drop_stats
with (security_invoker = true) as
select
  d.id                                   as drop_id,
  d.event_id,
  count(c.id)::integer                   as clips,
  count(distinct c.profile_id)::integer  as fans,
  count(distinct c.squad_id)::integer    as squads,
  count(distinct p.city)::integer        as cities,
  e.status                               as edit_status,
  e.ready_at,
  round(extract(epoch from (e.ready_at - d.starts_at)))::integer as seconds_to_ready
from public.drops d
left join public.drop_clips c on c.drop_id = d.id
left join public.profiles   p on p.id = c.profile_id
left join public.drop_edits e on e.drop_id = d.id
group by d.id, e.id;

grant select on public.drop_stats to anon, authenticated, service_role;
