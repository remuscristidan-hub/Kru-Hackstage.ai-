-- =====================================================================
-- full_name: numele real al fanului, separat de @username (handle)
-- (cerut de Andrei, 12 dec, 18:00).
--
-- - handle = @username, unic, pentru căutare, prieteni, chat și clasamente.
-- - full_name = „Numele tău” (ex. „Ana Popescu”): 1–40 de caractere, cu
--   diacritice, neunic. E dat personal, deci îl citește și îl scrie doar
--   serverul (cheia secretă): nu primește niciun grant pentru anon sau
--   authenticated. Rutele îl dau doar fanilor cu cont (membri de squad,
--   prieteni, căutare), niciodată pe proiector sau în clasamente.
-- - display_name rămâne cum e (join-ul de acum îl scrie), dar nu mai e folosit
--   pentru numele real.
-- Grant-urile pe profiles sunt pe coloane (migrația accounts_memories), deci o
-- coloană nouă nu e citibilă din browser până nu primește grant explicit.
-- service_role are grant pe tot tabelul, deci și pe coloana nouă.
-- =====================================================================

set lock_timeout = '5s';

alter table public.profiles
  add column full_name text
    constraint profiles_full_name_len check (full_name is null or char_length(btrim(full_name)) between 1 and 40);
