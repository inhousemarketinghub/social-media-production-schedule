-- Access tests for People: who may use the schedule, and whose Claude may.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
-- A sign-in with client_id is one that Claude holds for a person.
do $$
declare
  ad constant text := 'pt-admin@example.test'; ed constant text := 'pt-editor@example.test'; vw constant text := 'pt-viewer@example.test'; off constant text := 'pt-off@example.test'; out_mail constant text := 'pt-nobody@example.test';
  me constant text := '00000000-0000-4000-8000-0000000000e1'; s1 constant text := '00000000-0000-4000-8000-0000000000f1'; s2 constant text := '00000000-0000-4000-8000-0000000000f2'; q text; n int; r text; who text;
begin
  insert into public.sm_allowed_users(email, role) values (ad, 'admin'), (ed, 'editor'), (vw, 'viewer'), (off, 'off');
  insert into public.sm_tasks(id, content_id, month, week, stage, item) values ('pt-1', 'pt-c', '2026-12', 1, 'edit', 'Reels 1');
  insert into public.sm_meta(key, value) values ('pt', '{}'); insert into auth.users(id, email) values (me::uuid, 'pt-sign-in@example.test'); insert into auth.sessions(id, user_id, created_at) values (s1::uuid, me::uuid, now() + interval '1 minute');

  -- T1: off means not on the list, for the page, the email link and Claude; the row and what hangs on it stay
  insert into public.sm_user_settings(email, value) values (off, '{"weeks": 2}'); insert into public.sm_claude_access(email, access) values (off, 'edit');
  if public.sm_can_login(off) or not public.sm_can_login(upper(ed)) or public.sm_can_login(out_mail) then raise exception 'FAIL T1: email link'; end if;
  foreach q in array array['', 'claude-1'] loop
    perform set_config('request.jwt.claims', json_build_object('email', off, 'role', 'authenticated', 'client_id', q, 'session_id', s1)::text, true); execute 'set local role authenticated';
    if public.sm_current_role() is not null then raise exception 'FAIL T1: off still has a role'; end if;
    select count(*) into n from public.sm_tasks; if n <> 0 then raise exception 'FAIL T1: off still reads'; end if;
    execute 'reset role';
  end loop;
  select count(*) into n from public.sm_user_settings where email = off; if n <> 1 then raise exception 'FAIL T1: their view is gone'; end if;

  -- T2: the admin adds, changes and takes off others, and sees everybody. Not their own row: nobody locks themselves out
  insert into auth.users(id, email, raw_user_meta_data, last_sign_in_at) values (gen_random_uuid(), ed, '{"full_name": "Ed Itor"}', now()), (gen_random_uuid(), vw, '{"name": "Vi"}', null);
  perform set_config('request.jwt.claims', json_build_object('email', ad, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  insert into public.sm_allowed_users(email, role) values ('pt-new@example.test', 'viewer') on conflict (email) do update set role = excluded.role;
  update public.sm_allowed_users set role = 'editor' where email = 'pt-new@example.test'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T2: change'; end if;
  update public.sm_allowed_users set role = 'off' where email = 'pt-new@example.test'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T2: take off'; end if;
  update public.sm_allowed_users set role = 'viewer' where email = ad; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T2: changed their own row'; end if;
  delete from public.sm_allowed_users where email = ad; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T2: deleted their own row'; end if;
  begin insert into public.sm_allowed_users(email, role) values (ad, 'viewer') on conflict (email) do update set role = excluded.role; raise exception 'FAIL T2: wrote over their own row'; exception when insufficient_privilege then null; end;
  begin insert into public.sm_allowed_users(email, role) values ('pt-x@example.test', 'owner'); raise exception 'FAIL T2: a role nobody knows'; exception when check_violation then null; end;
  select string_agg(p.email || '|' || p.role || '|' || p.name || '|' || p.signed_in || '|' || p.claude, ', ' order by p.email) into r from public.sm_people() p where p.email in (ad, ed, vw, off);
  if r <> ad || '|admin||false|no, ' || ed || '|editor|Ed Itor|true|no, ' || vw || '|viewer|Vi|false|no' then raise exception 'FAIL T2: people are %', r; end if;
  execute 'reset role';

  -- T3: everybody else: not the list, not a change
  foreach who in array array[ed, vw, out_mail] loop
    perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    begin perform public.sm_people(); raise exception 'FAIL T3: % sees people', who; exception when insufficient_privilege then null; end;
    update public.sm_allowed_users set role = 'admin'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T3: % changes roles', who; end if;
    begin insert into public.sm_allowed_users(email, role) values ('pt-y@example.test', 'editor'); raise exception 'FAIL T3: % adds', who; exception when insufficient_privilege then null; end;
    begin insert into public.sm_claude_access(email, access) values (who, 'edit'); raise exception 'FAIL T3: % lets their own Claude in', who; exception when insufficient_privilege then null; end;
    execute 'reset role';
  end loop;

  -- T4: linking Claude: a colleague asks, the admin is in at once, a stranger cannot ask; asking again changes nothing that was decided
  perform set_config('request.jwt.claims', json_build_object('email', upper(ed), 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if public.sm_claude_ask() <> 'ask' then raise exception 'FAIL T4: a colleague'; end if;
  update public.sm_claude_access set access = 'edit' where email = ed; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T4: approved themselves'; end if;
  select count(*) into n from public.sm_claude_access; if n <> 1 then raise exception 'FAIL T4: sees % rows', n; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('email', ad, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if public.sm_claude_ask() <> 'edit' then raise exception 'FAIL T4: the admin'; end if; execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('email', out_mail, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.sm_claude_ask(); raise exception 'FAIL T4: a stranger'; exception when insufficient_privilege then null; end; execute 'reset role';

  -- T5: Claude without approval has nothing, not even by asking the database itself, and cannot approve itself
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s1)::text, true); execute 'set local role authenticated';
  if public.sm_current_role() is not null then raise exception 'FAIL T5: a role'; end if;
  select count(*) into n from public.sm_tasks; if n <> 0 then raise exception 'FAIL T5: reads'; end if;
  begin perform public.sm_claude_ask(); raise exception 'FAIL T5: asks'; exception when insufficient_privilege then null; end;
  begin perform public.sm_claude_leave(); raise exception 'FAIL T5: leaves'; exception when insufficient_privilege then null; end;
  execute 'reset role';

  -- T6: approved by the admin: looks, or looks and changes. Never deletes, never the settings, the people, a view or the feedback
  perform set_config('request.jwt.claims', json_build_object('email', ad, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.sm_claude_access set access = 'view' where email = ed; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T6: approve'; end if; execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s1)::text, true); execute 'set local role authenticated';
  if public.sm_current_role() <> 'viewer' then raise exception 'FAIL T6: view'; end if;
  update public.sm_tasks set note = 'x' where id = 'pt-1'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T6: view only, yet it changed a card'; end if; execute 'reset role';
  update public.sm_claude_access set access = 'edit' where email in (ed, vw, ad); insert into public.sm_claude_access(email, access) values (vw, 'edit') on conflict (email) do nothing;
  insert into public.sm_user_settings(email, value) values (ed, '{}'), (ad, '{}'); insert into public.sm_feedback(submitted_by, kind, message) values ('x', 'idea', 'Hello');
  foreach who in array array[ed, ad] loop
    perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s1, 'sub', me)::text, true); execute 'set local role authenticated';
    if public.sm_current_role() <> 'editor' then raise exception 'FAIL T6: % is %', who, public.sm_current_role(); end if;
    update public.sm_tasks set note = who where id = 'pt-1'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T6: % cannot change a card', who; end if;
    insert into public.sm_tasks(id, content_id, month, week, stage, item) values ('pt-' || who, 'pt-d', '2026-12', 1, 'edit', 'Reels 2');
    foreach q in array array['delete from public.sm_tasks', 'update public.sm_meta set value = ''{"a":1}''', 'delete from public.sm_meta', 'update public.sm_user_settings set value = ''{}''', 'update public.sm_allowed_users set role = ''admin''', 'update public.sm_claude_access set access = ''edit''', 'update public.sm_feedback set status = ''done'''] loop
      execute q; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T6: % could: %', who, q; end if;
    end loop;
    foreach q in array array['insert into public.sm_meta(key, value) values (''pt2'', ''{}'')', 'insert into public.sm_feedback(kind, message) values (''idea'', ''x'')', 'select public.sm_people()', 'insert into storage.objects(bucket_id, name) values (''sm-feedback'', ''' || me || '/a/b'')'] loop
      begin execute q; raise exception 'FAIL T6: % could: %', who, q; exception when insufficient_privilege then null; end;
    end loop;
    select (select count(*) from public.sm_user_settings) + (select count(*) from public.sm_feedback) into n; if n <> 0 then raise exception 'FAIL T6: % reads a view or the feedback', who; end if;
    execute 'reset role';
  end loop;

  -- T7: never more than the person: a viewer's Claude looks, whatever was given
  perform set_config('request.jwt.claims', json_build_object('email', vw, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s1)::text, true); execute 'set local role authenticated';
  if public.sm_current_role() <> 'viewer' then raise exception 'FAIL T7: a viewer''s Claude is %', public.sm_current_role(); end if; execute 'reset role';

  -- T8: leaving ends it at once, and asking again starts over; taken out of the list for good, the row goes along
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if public.sm_claude_ask() <> 'edit' then raise exception 'FAIL T8: asking again took the approval away'; end if;
  perform public.sm_claude_leave(); execute 'reset role'; select access into r from public.sm_claude_access where email = ed; if r <> 'no' then raise exception 'FAIL T8: leave'; end if;
  execute 'set local role authenticated'; if public.sm_claude_ask() <> 'ask' then raise exception 'FAIL T8: start over'; end if; execute 'reset role';
  delete from public.sm_allowed_users where email = ed; select count(*) into n from public.sm_claude_access where email = ed; if n <> 0 then raise exception 'FAIL T8: the row stayed'; end if;

  -- T10: a connection from before somebody unlinked stays dead, also after they are approved again; a new one works
  insert into public.sm_allowed_users(email, role) values (ed, 'editor'); insert into public.sm_claude_access(email, access, asked_at) values (ed, 'edit', now() - interval '2 days'); insert into auth.sessions(id, user_id, created_at) values (s2::uuid, me::uuid, now() - interval '1 day');
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s2)::text, true); if public.sm_current_role() is distinct from 'editor' then raise exception 'FAIL T10: before'; end if;
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated')::text, true); execute 'set local role authenticated'; perform public.sm_claude_leave(); perform public.sm_claude_ask(); execute 'reset role'; update public.sm_claude_access set access = 'edit' where email = ed;
  foreach q in array array[s2, '', 'nonsense', '00000000-0000-4000-8000-0000000000f9'] loop
    perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', q)::text, true); if public.sm_current_role() is not null then raise exception 'FAIL T10: the old connection % is back', q; end if;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated', 'client_id', 'claude-1', 'session_id', s1)::text, true); if public.sm_current_role() is distinct from 'editor' then raise exception 'FAIL T10: the new connection'; end if;

  -- T11: Claude cannot give a card to another content, or another name: that would be a way to delete
  execute 'set local role authenticated'; insert into public.sm_tasks(id, content_id, month, week, stage, item) values ('pt-n', null, '2026-12', 1, 'edit', 'Reels 3');
  foreach q in array array['update public.sm_tasks set content_id = ''pt-other'' where id = ''pt-1''', 'update public.sm_tasks set id = ''pt-9'' where id = ''pt-1''', 'update public.sm_tasks set content_id = ''pt-other'' where id = ''pt-n'''] loop
    begin execute q; raise exception 'FAIL T11: Claude could: %', q; exception when insufficient_privilege then null; end;
  end loop;
  update public.sm_tasks set content_id = 'c_pt-n', note = 'x' where id = 'pt-n'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T11: the same content under its own name'; end if; execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated')::text, true); execute 'set local role authenticated'; update public.sm_tasks set content_id = 'pt-d' where id = 'pt-1'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T11: people may'; end if; execute 'reset role';

  -- T9: without signing in: nothing
  perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  foreach q in array array['select * from public.sm_claude_access', 'select public.sm_people()', 'select public.sm_claude_ask()', 'select public.sm_claude_leave()'] loop
    begin execute q; raise exception 'FAIL T9: without signing in: %', q; exception when insufficient_privilege then null; end;
  end loop;
  execute 'reset role';
  raise exception 'ALL PASS';
end $$;
