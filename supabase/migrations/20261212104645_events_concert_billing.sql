-- kru: concerte și headliner în line-up (ca pe afișele din feed)
--
-- 1. events.kind primește și 'concert' (pe lângă 'festival' și 'club').
--    Check-ul nu se poate modifica pe loc: îl înlocuim, în aceeași tranzacție.
-- 2. event_artists.billing: poziția pe afiș. 1 = headliner, apoi 2, 3...
--    Line-up-ul se citește ordonat după billing.
--
-- Grant-urile și RLS-ul existente pe events și event_artists (la nivel de
-- tabel) acoperă și coloana nouă.

alter table public.events drop constraint events_kind_check;
alter table public.events
  add constraint events_kind_check check (kind in ('festival', 'club', 'concert'));

alter table public.event_artists
  add column billing smallint not null default 2 check (billing >= 1);
