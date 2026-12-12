-- Test pentru migrația accounts_memories (cerințele A–G + Memories), T1–T12.
-- Un singur DO care se termină cu raise exception 'ROLLBACK_OK ...': nimic nu rămâne în bază.
-- Rulare: supabase db query --remote -f supabase/tests/accounts_memories.sql --yes
-- Rezultat bun: eroarea P0001 'ROLLBACK_OK T1 ok; ... T12 ok'. Orice 'FAIL Tn' = problemă.
-- Fixtures: useri aaaaaaaa-… (anonim) și bbbbbbbb-… (cu cont), drop-uri dddddddd-… pe evenimentul …002.
-- Rulează-l departe de un DROP live: scrie (și anulează) în profiles, drops și drop_clips.
do $test$
declare
  v_n integer;
  v_out text := '';
begin
  -- ===================== migrația, neschimbată =====================
-- după aplicare: migrația e deja în bază; T12 verifică doar ACL-ul (lock_timeout setat aici ca să nu pice verificarea lui)
set lock_timeout = '5s';

  -- ===================== fixtures (postgres): A anonim, B cu cont =====================
  insert into auth.users (id, aud, role, is_anonymous, email) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','authenticated','authenticated',true,null),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','authenticated','authenticated',false,'fan-b@kru.test');
  insert into public.profiles (id, handle, display_name) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','bea','bea');

  -- ===================== T1-T2: upsert-ul de la join, forma PostgREST (CTE, id în SET, RETURNING 1) =====================
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','role','authenticated','is_anonymous',true)::text, true);
  -- T1: rând nou
  with pgrst_source as (
    insert into public.profiles (display_name, handle, id)
    select b.display_name, b.handle, b.id
    from json_to_record('{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","handle":"ana","display_name":"ana"}'::json) as b(display_name text, handle text, id uuid)
    on conflict (id) do update set display_name = excluded.display_name, handle = excluded.handle, id = excluded.id
    returning 1)
  select count(*) into v_n from pgrst_source;
  if v_n <> 1 then raise exception 'FAIL T1 upsert nou %', v_n; end if;
  if (select handle from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is distinct from 'ana' then raise exception 'FAIL T1 handle'; end if;
  v_out := v_out || 'T1 ok; ';
  -- T2: rând existent (același upsert, alt nickname)
  with pgrst_source as (
    insert into public.profiles (display_name, handle, id)
    select b.display_name, b.handle, b.id
    from json_to_record('{"id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","handle":"ana2","display_name":"ana2"}'::json) as b(display_name text, handle text, id uuid)
    on conflict (id) do update set display_name = excluded.display_name, handle = excluded.handle, id = excluded.id
    returning 1)
  select count(*) into v_n from pgrst_source;
  if v_n <> 1 then raise exception 'FAIL T2 upsert existent %', v_n; end if;
  insert into public.squad_members (squad_id, profile_id) values ('00000000-0000-0000-0000-000000000024','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') on conflict do nothing;
  if (select handle from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is distinct from 'ana2' then raise exception 'FAIL T2 upsert'; end if;
  update public.profiles set city = 'Cluj-Napoca', avatar_color = 'lime' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if not found then raise exception 'FAIL T2 city'; end if;
  v_out := v_out || 'T2 ok; ';

  -- ===================== T3: coloanele contului nu se scriu din Data API (gaura F) =====================
  begin update public.profiles set consent_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; raise exception 'FAIL T3 consent_at'; exception when insufficient_privilege then null; end;
  begin update public.profiles set age_confirmed_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; raise exception 'FAIL T3 age_confirmed_at'; exception when insufficient_privilege then null; end;
  begin update public.profiles set parental_consent_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; raise exception 'FAIL T3 parental_consent_at'; exception when insufficient_privilege then null; end;
  begin update public.profiles set avatar_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; raise exception 'FAIL T3 avatar_path'; exception when insufficient_privilege then null; end;
  begin update public.profiles set created_at = now() where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; raise exception 'FAIL T3 created_at'; exception when insufficient_privilege then null; end;
  begin insert into public.profiles (id, handle, consent_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','x',now()) on conflict (id) do update set consent_at = excluded.consent_at; raise exception 'FAIL T3 insert'; exception when insufficient_privilege then null; end;
  v_out := v_out || 'T3 ok; ';

  -- ===================== T4: citire doar pe coloanele publice; RLS pe profilul altcuiva =====================
  perform id, handle, display_name, city, avatar_color, created_at from public.profiles;
  begin perform age_confirmed_at from public.profiles; raise exception 'FAIL T4 age_confirmed_at readable'; exception when insufficient_privilege then null; end;
  begin perform * from public.profiles; raise exception 'FAIL T4 select star'; exception when insufficient_privilege then null; end;
  update public.profiles set handle = 'hack' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'FAIL T4 rls'; end if;
  -- citirile din aplicație (squads/[id], squad-preview, live-map) și drop_stats, ca fan
  perform s.name, sm.joined_at, p.id, p.handle from public.squads s join public.squad_members sm on sm.squad_id = s.id join public.profiles p on p.id = sm.profile_id;
  perform * from public.drop_stats;
  v_out := v_out || 'T4 ok; ';

  -- ===================== fixtures pentru memories (postgres), pe evenimentul 002 =====================
  reset role;
  insert into public.squad_members (squad_id, profile_id) values ('00000000-0000-0000-0000-000000000024','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  insert into public.drops (id, event_id, artist_id, status, starts_at) values
    ('dddddddd-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000011','ended', now() - interval '1 hour'),
    ('dddddddd-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000011','live', now());
  insert into public.drop_clips (id, drop_id, squad_id, profile_id, storage_path, duration_ms) values
    ('cccccccc-0000-4000-8000-00000000000a','dddddddd-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000024','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','dddddddd-0000-4000-8000-000000000001/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webm',15000),
    ('cccccccc-0000-4000-8000-00000000000b','dddddddd-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000024','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','dddddddd-0000-4000-8000-000000000001/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.mp4',15000),
    ('cccccccc-0000-4000-8000-0000000000a2','dddddddd-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000024','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','dddddddd-0000-4000-8000-000000000002/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webm',15000);

  -- ===================== T5: create_memories și email_taken, ca rutele (service_role) =====================
  set local role service_role;
  v_n := public.create_memories('dddddddd-0000-4000-8000-000000000001'); if v_n <> 2 then raise exception 'FAIL T5 created %', v_n; end if;
  v_n := public.create_memories('dddddddd-0000-4000-8000-000000000001'); if v_n <> 0 then raise exception 'FAIL T5 not idempotent'; end if;
  v_n := public.create_memories('dddddddd-0000-4000-8000-000000000002'); if v_n <> 0 then raise exception 'FAIL T5 live drop'; end if;
  if exists (select 1 from public.memories m join public.drops d on d.id = m.drop_id where m.drop_id in ('dddddddd-0000-4000-8000-000000000001','dddddddd-0000-4000-8000-000000000002') and m.unlock_at <> d.starts_at + interval '21 days') then raise exception 'FAIL T5 unlock_at'; end if;
  if not public.email_taken('  FAN-B@kru.test ') or public.email_taken('nobody@kru.test') then raise exception 'FAIL T5 email_taken'; end if;
  -- ruta de deblocare și /api/me/photo scriu cu service_role
  update public.profiles set consent_at = now(), age_confirmed_at = now(), parental_consent_at = null where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if not found then raise exception 'FAIL T5 service_role update profiles'; end if;
  update public.profiles set consent_at = null, age_confirmed_at = null where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_out := v_out || 'T5 ok; ';

  -- ===================== T6: memory-ul blocat e invizibil, chiar și pentru proprietar =====================
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','role','authenticated','is_anonymous',true)::text, true);
  select count(*) into v_n from public.memories; if v_n <> 0 then raise exception 'FAIL T6 locked visible %', v_n; end if;
  update public.memories set seen_at = now(); get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'FAIL T6 locked updated'; end if;
  reset role;
  update public.memories set unlock_at = now() - interval '1 minute' where clip_id = 'cccccccc-0000-4000-8000-00000000000a';
  v_out := v_out || 'T6 ok; ';

  -- ===================== T7: după deblocare A își vede doar memory-ul lui și poate pune doar seen_at =====================
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','role','authenticated','is_anonymous',true)::text, true);
  select count(*) into v_n from public.memories; if v_n <> 1 then raise exception 'FAIL T7 A sees %', v_n; end if;
  update public.memories set seen_at = now() where clip_id = 'cccccccc-0000-4000-8000-00000000000a'; get diagnostics v_n = row_count; if v_n <> 1 then raise exception 'FAIL T7 seen_at'; end if;
  begin update public.memories set unlock_at = now() where clip_id = 'cccccccc-0000-4000-8000-00000000000a'; raise exception 'FAIL T7 unlock_at writable'; exception when insufficient_privilege then null; end;
  begin delete from public.memories; raise exception 'FAIL T7 delete'; exception when insufficient_privilege then null; end;
  begin insert into public.memories (profile_id, event_id, drop_id, clip_id, unlock_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-0000-0000-000000000002','dddddddd-0000-4000-8000-000000000002','cccccccc-0000-4000-8000-0000000000a2', now()); raise exception 'FAIL T7 insert'; exception when insufficient_privilege then null; end;
  begin perform public.create_memories('dddddddd-0000-4000-8000-000000000001'); raise exception 'FAIL T7 create_memories callable'; exception when insufficient_privilege then null; end;
  begin perform public.email_taken('fan-b@kru.test'); raise exception 'FAIL T7 email_taken callable'; exception when insufficient_privilege then null; end;
  v_out := v_out || 'T7 ok; ';

  -- ===================== T8: B (cu cont) nu citește și nu atinge memory-ul lui A =====================
  perform set_config('request.jwt.claims', json_build_object('sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','role','authenticated','is_anonymous',false)::text, true);
  select count(*) into v_n from public.memories; if v_n <> 0 then raise exception 'FAIL T8 B sees %', v_n; end if;
  update public.memories set seen_at = now() where clip_id in ('cccccccc-0000-4000-8000-00000000000a','cccccccc-0000-4000-8000-00000000000b'); get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'FAIL T8 B touched %', v_n; end if;
  v_out := v_out || 'T8 ok; ';

  -- ===================== T9: anon: nimic din memories și din coloanele contului; preview, view-uri, rewards merg =====================
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
  begin perform 1 from public.memories; raise exception 'FAIL T9 anon memories'; exception when insufficient_privilege then null; end;
  begin perform consent_at from public.profiles; raise exception 'FAIL T9 anon consent_at'; exception when insufficient_privilege then null; end;
  begin perform parental_consent_at from public.profiles; raise exception 'FAIL T9 anon parental_consent_at'; exception when insufficient_privilege then null; end;
  begin perform avatar_path from public.profiles; raise exception 'FAIL T9 anon avatar_path'; exception when insufficient_privilege then null; end;
  begin insert into public.profiles (id, handle) values (gen_random_uuid(), 'x'); raise exception 'FAIL T9 anon insert'; exception when insufficient_privilege then null; end;
  perform s.name, sm.joined_at, p.id, p.handle, p.avatar_color from public.squads s join public.squad_members sm on sm.squad_id = s.id join public.profiles p on p.id = sm.profile_id where s.id = '00000000-0000-0000-0000-000000000024';
  perform * from public.drop_stats; perform * from public.squad_points; perform rank, kind, title from public.rewards;
  v_out := v_out || 'T9 ok; ';

  -- ===================== T10: check-urile contului (ca serverul) =====================
  reset role;
  begin update public.profiles set avatar_path = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; raise exception 'FAIL T10 photo without age'; exception when check_violation then null; end;
  begin update public.profiles set age_confirmed_at = now() where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; raise exception 'FAIL T10 age without consent'; exception when check_violation then null; end;
  begin update public.profiles set parental_consent_at = now() where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; raise exception 'FAIL T10 parental without age'; exception when check_violation then null; end;
  begin update public.profiles set consent_at = now(), age_confirmed_at = now(), avatar_path = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; raise exception 'FAIL T10 foreign photo'; exception when check_violation then null; end;
  update public.profiles set consent_at = now(), age_confirmed_at = now(), avatar_path = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if not found then raise exception 'FAIL T10 full account'; end if;
  v_out := v_out || 'T10 ok; ';

  -- ===================== T11: ștergerea userului (ca auth.admin.deleteUser) curăță în cascadă; B rămâne =====================
  delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if exists (select 1 from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') or exists (select 1 from public.squad_members where profile_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') or exists (select 1 from public.drop_clips where profile_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') or exists (select 1 from public.memories where profile_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then raise exception 'FAIL T11 cascade'; end if;
  if not exists (select 1 from public.memories where profile_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') then raise exception 'FAIL T11 B lost its memory'; end if;
  v_out := v_out || 'T11 ok';

  -- ===================== T12: memories fără TRUNCATE/TRIGGER/REFERENCES pentru anon și authenticated; lock_timeout =====================
  if has_table_privilege('anon','public.memories','TRUNCATE') or has_table_privilege('authenticated','public.memories','TRUNCATE')
     or has_table_privilege('anon','public.memories','TRIGGER') or has_table_privilege('authenticated','public.memories','TRIGGER')
     or has_table_privilege('anon','public.memories','REFERENCES') or has_table_privilege('authenticated','public.memories','REFERENCES')
     or has_table_privilege('anon','public.memories','SELECT') or has_table_privilege('authenticated','public.memories','INSERT')
     or has_table_privilege('authenticated','public.memories','DELETE') then raise exception 'FAIL T12 memories acl'; end if;
  if not has_table_privilege('authenticated','public.memories','SELECT') or not has_table_privilege('service_role','public.memories','INSERT') then raise exception 'FAIL T12 memories grants'; end if;
  if current_setting('lock_timeout') <> '5s' then raise exception 'FAIL T12 lock_timeout %', current_setting('lock_timeout'); end if;
  v_out := v_out || '; T12 ok';

  raise exception 'ROLLBACK_OK %', v_out;
end
$test$;
