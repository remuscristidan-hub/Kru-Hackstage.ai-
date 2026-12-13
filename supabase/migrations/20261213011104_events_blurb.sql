-- =====================================================================
-- events_blurb: o descriere scurtă a serii (cerută de Andrei, 13 dec, 03:05).
--
-- Apare sub afiș, în Discover, și pe pagina serii, în locul creditului imaginii
-- („Afiș: …”). Creditul rămâne în cover_credit, pentru evidență; eticheta AI
-- (Art. 9.2) o pune UI-ul ca un chip pe imagine, după cover_credit.
-- 1–80 de caractere, opțională. O scrie doar serverul (seed), ca restul din events;
-- se citește ca orice coloană din events (grant-ul de SELECT e pe tabel).
-- =====================================================================

alter table public.events add column blurb text;

alter table public.events
  add constraint events_blurb_length check (blurb is null or char_length(blurb) between 1 and 80);
