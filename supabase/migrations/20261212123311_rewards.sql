-- =====================================================================
-- rewards: premiile din Battles (ecranul 07 din vault/produs/kru.md).
-- Câte 3 premii pe eveniment, după locul squad-ului în squad_points
-- (rank 1 = primul loc). Le scrie doar serverul (seed-ul), cu cheia
-- secretă; toată lumea le citește, cu sau fără sesiune.
-- Titlurile nu conțin nume de artiști: un premiu nu promite nimic din
-- partea unei persoane reale (Art. 9.1). Datele demo sunt în seed.sql.
-- =====================================================================

create table public.rewards (
  id         uuid        primary key default gen_random_uuid(),
  event_id   uuid        not null references public.events (id) on delete cascade,
  rank       smallint    not null check (rank between 1 and 3),
  kind       text        not null check (kind in ('meet_greet', 'backstage', 'merch', 'shoutout')),
  title      text        not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  -- un singur premiu pe loc; acoperă și indexul pe FK-ul event_id
  unique (event_id, rank)
);

grant select on public.rewards to anon, authenticated;
grant all    on public.rewards to service_role;

alter table public.rewards enable row level security;

create policy "rewards: read" on public.rewards
  for select to anon, authenticated using (true);
