-- Posterul montajului (cerut de Frontend, 13 dec, 07:25): un cadru JPEG de la ~1 s din video-ul final,
-- urcat lângă el în bucket-ul public `drop-edits`, ca `{drop_id}.jpg`. Feed-ul DROPs de pe Hype și
-- dashboard-ul îl pun în `<video poster>`, ca să nu ceară metadata fiecărui video pe Wi-Fi-ul sălii.
--
-- Îl scrie doar worker-ul AI (service_role), în același update cu `ready`, după ce fișierul a urcat.
-- Null = fără poster (montajele vechi până la completare, sau un poster care n-a urcat): UI-ul arată
-- video-ul ca până acum. Citirea vine din grant-ul pe tabel (`select` pentru anon și authenticated).

alter table public.drop_edits add column poster_path text;

alter table public.drop_edits add constraint drop_edits_poster_path_check
  check (poster_path is null or poster_path = drop_id::text || '.jpg');

comment on column public.drop_edits.poster_path is
  'Cheia posterului în bucket-ul drop-edits ({drop_id}.jpg, fără numele bucket-ului), sau null. O scrie doar worker-ul AI.';

-- bucket-ul acceptă acum și posterul JPEG, pe lângă video
update storage.buckets
   set allowed_mime_types = array['video/mp4', 'image/jpeg']
 where id = 'drop-edits';
