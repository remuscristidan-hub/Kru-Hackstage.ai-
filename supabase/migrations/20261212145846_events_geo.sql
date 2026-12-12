-- =====================================================================
-- events_geo: coordonatele evenimentelor, pentru harta României din Discover
-- (cerut de Andrei, 12 dec, 17:00).
--
-- events.lat și events.lng: punctul evenimentului (WGS84, grade zecimale).
-- - Amândouă sau niciuna: un eveniment fără coordonate nu apare pe hartă.
-- - Doar în România (dreptunghiul care o cuprinde, cu puțină margine), ca o
--   greșeală de semn sau de ordine (lng în loc de lat) să nu treacă.
-- - Locurile din demo sunt inventate, deci coordonatele sunt ale orașului,
--   cu o mică distanță între două evenimente din același oraș.
--
-- Valorile le pune seed-ul. Grant-urile pe events sunt la nivel de tabel, deci
-- acoperă și coloanele noi: oricine le citește, doar serverul le scrie.
-- Locația fanilor NU se salvează nicăieri; coloanele sunt doar pentru evenimente.
-- =====================================================================

-- Dacă events e ocupat, migrația pică în 5 s în loc să blocheze feed-ul.
set lock_timeout = '5s';

alter table public.events
  add column lat double precision,
  add column lng double precision,
  add constraint events_geo_pair
    check ((lat is null) = (lng is null)),
  add constraint events_geo_romania
    check (lat is null or (lat between 43.5 and 48.4 and lng between 20.1 and 29.9));
