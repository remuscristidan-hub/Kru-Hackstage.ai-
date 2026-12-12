-- friendships: cheie primară surogat (review de securitate, rls-2).
--
-- Problema: Realtime nu poate verifica RLS la DELETE (rândul nu mai există), așa că
-- trimite evenimentul oricărei sesiuni abonate la tabel, inclusiv uneia anonime, cu
-- cheia primară în `old`. Cu cheia (requester_id, addressee_id), asta spunea cine pe
-- cine a refuzat, retras sau scos din prieteni, adică graful de prietenii.
--
-- Fix: cheia primară devine un `id` opac. Replica identity rămâne default, deci la
-- DELETE în `old` vine doar `id`. Unicitatea pe pereche (în orice direcție) rămâne pe
-- indexul friendships_pair_key, pe care se bazează rutele (23505 la cereri simultane).
-- Rutele nu folosesc cheia primară: inserează, actualizează și șterg după coloane.
-- Fără cheia compusă, requester_id are nevoie de indexul lui (RLS, cascada din profiles).
-- Efect pentru Frontend: un abonament filtrat pe requester_id/addressee_id nu mai
-- primește DELETE-uri; lista se recitește la deschidere și la visibilitychange.

alter table public.friendships
  add column id uuid not null default gen_random_uuid();

alter table public.friendships drop constraint friendships_pkey;
alter table public.friendships add constraint friendships_pkey primary key (id);

create index friendships_requester_id_idx on public.friendships (requester_id);

-- id-ul nu e secret, dar nici util fanului: aceleași grant-uri ca restul tabelului
-- (authenticated are deja select pe tabel; scrie doar serverul).
