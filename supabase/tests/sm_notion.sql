-- Access and lock tests for the Notion sync tables.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  ad constant text := '00000000-0000-0000-0000-0000000000a3'; ad_mail constant text := 'ntt-admin@example.test';
  ed constant text := '00000000-0000-0000-0000-0000000000e3'; ed_mail constant text := 'ntt-editor@example.test';
  vw constant text := '00000000-0000-0000-0000-0000000000f3'; vw_mail constant text := 'ntt-viewer@example.test';
  st constant text := '00000000-0000-0000-0000-000000000053'; st_mail constant text := 'ntt-stranger@example.test';
  tables constant text[] := array['sm_notion_people', 'sm_notion_links', 'sm_notion_state', 'sm_notion_log'];
  who text[]; t text; q text; n int; ok boolean; df text;
begin
  insert into public.sm_allowed_users(email, role) values (ad_mail, 'admin'), (ed_mail, 'editor'), (vw_mail, 'viewer');
  insert into public.sm_notion_people(id, name, uses) values ('ntt-p', 'Test', 1);
  insert into public.sm_notion_links(content_id, page_id, state) values ('ntt-c', 'ntt-page', 'ok');
  insert into public.sm_notion_log(content_id, field, side, was, now) values ('ntt-c', 'title', 'notion', '"a"', '"b"');

  -- T1, T3: everyone on the list reads all four tables, and nobody writes to them, the admin included
  foreach who slice 1 in array array[array[ad, ad_mail], array[ed, ed_mail], array[vw, vw_mail]] loop
    perform set_config('request.jwt.claims', json_build_object('sub', who[1], 'email', who[2], 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    foreach t in array tables loop
      execute format('select count(*) from public.%I', t) into n;
      if n < 1 then raise exception 'FAIL T1: % sees nothing in %', who[2], t; end if;
    end loop;
    foreach q in array array[
      'insert into public.sm_notion_people(id, name) values (''ntt-x'', ''x'')', 'update public.sm_notion_people set name = ''x''',
      'delete from public.sm_notion_links', 'update public.sm_notion_links set page_id = ''x'' where content_id = ''ntt-c''',
      'update public.sm_notion_state set enabled = true', 'delete from public.sm_notion_state',
      'insert into public.sm_notion_log(content_id, field, side) values (''ntt-c'', ''x'', ''notion'')', 'truncate public.sm_notion_log'] loop
      begin
        execute q; raise exception 'FAIL T3: % could run: %', who[2], q;
      exception when insufficient_privilege then null;
      end;
    end loop;
    -- T4a: the lock and the timer's key are not for people
    foreach q in array array['select public.sm_notion_lock()', 'select public.sm_notion_unlock()', 'select public.sm_notion_cron_ok(''x'')'] loop
      begin
        execute q; raise exception 'FAIL T4: % could run: %', who[2], q;
      exception when insufficient_privilege then null;
      end;
    end loop;
    execute 'reset role';
  end loop;

  -- T2: someone signed in but not on the list sees no rows
  perform set_config('request.jwt.claims', json_build_object('sub', st, 'email', st_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  foreach t in array tables loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> 0 then raise exception 'FAIL T2: stranger sees % row(s) in %', n, t; end if;
  end loop;
  execute 'reset role';
  -- T2b: someone not signed in cannot even ask
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  foreach t in array tables loop
    begin
      execute format('select count(*) from public.%I', t) into n; raise exception 'FAIL T2: anon read %', t;
    exception when insufficient_privilege then null;
    end;
  end loop;
  execute 'reset role';

  -- T4: one run at a time, and a run that died lets go after three minutes
  execute 'set local role service_role';
  perform public.sm_notion_unlock();
  select public.sm_notion_lock() into ok; if ok is distinct from true then raise exception 'FAIL T4: first lock is %', ok; end if;
  select public.sm_notion_lock() into ok; if ok is distinct from false then raise exception 'FAIL T4: second lock is %', ok; end if;
  update public.sm_notion_state set running_since = now() - interval '2 minutes 50 seconds';
  select public.sm_notion_lock() into ok; if ok is distinct from false then raise exception 'FAIL T4: lock after 2:50 is %', ok; end if;
  update public.sm_notion_state set running_since = now() - interval '3 minutes 1 second';
  select public.sm_notion_lock() into ok; if ok is distinct from true then raise exception 'FAIL T4: lock after 3:01 is %', ok; end if;
  perform public.sm_notion_unlock();
  select public.sm_notion_lock() into ok; if ok is distinct from true then raise exception 'FAIL T4: lock after unlock is %', ok; end if;

  -- T4b: letting go also tidies up: the log after 90 days, deleted tasks after 30, but the pair itself stays known
  insert into public.sm_notion_log(at, content_id, field, side) values (now() - interval '91 days', 'ntt-old', 'x', 'notion'), (now() - interval '89 days', 'ntt-old', 'y', 'notion');
  insert into public.sm_notion_links(content_id, page_id, state, saved_rows, trashed_by, trashed_at) values
    ('ntt-31', 'ntt-31', 'trashed', '[{"id":1}]', 'notion', now() - interval '31 days'), ('ntt-29', 'ntt-29', 'trashed', '[{"id":1}]', 'schedule', now() - interval '29 days');
  perform public.sm_notion_unlock();
  select count(*) into n from public.sm_notion_log where content_id = 'ntt-old'; if n <> 1 then raise exception 'FAIL T4: % old log lines left, expected 1', n; end if;
  select count(*) into n from public.sm_notion_links where content_id in ('ntt-31', 'ntt-29'); if n <> 2 then raise exception 'FAIL T4: % pairs left, expected 2', n; end if;
  select count(*) into n from public.sm_notion_links where content_id in ('ntt-31', 'ntt-29') and saved_rows is not null; if n <> 1 then raise exception 'FAIL T4: % kept to restore, expected 1', n; end if;

  -- T6: a wrong, empty or missing key is refused
  foreach t in array array['wrong', '', null] loop
    select public.sm_notion_cron_ok(t) into ok; if ok is distinct from false then raise exception 'FAIL T6: key % gives %', t, ok; end if;
  end loop;
  execute 'reset role';

  -- T5: the sync is off until someone turns it on, and there is only one state row
  select column_default into df from information_schema.columns where table_schema = 'public' and table_name = 'sm_notion_state' and column_name = 'enabled';
  if df is distinct from 'false' then raise exception 'FAIL T5: enabled starts as %', df; end if;
  begin
    insert into public.sm_notion_state(id) values (2); raise exception 'FAIL T5: a second state row was accepted';
  exception when check_violation then null;
  end;
  -- T8: one page belongs to one content
  begin
    insert into public.sm_notion_links(content_id, page_id, state) values ('ntt-c2', 'ntt-page', 'ok'); raise exception 'FAIL T8: one page paired twice';
  exception when unique_violation then null;
  end;

  -- T9: the last version of a deleted card is kept, whoever deletes it, for the sync alone, and for 30 days
  insert into public.sm_tasks(id, content_id, month, week, stage, item, note) values ('ntt-g1', 'ntt-g', '2026-12', 1, 'edit', 'Reels 1', 'last words'), ('ntt-g2', null, '2026-12', 1, 'edit', 'Reels 2', '');
  perform set_config('request.jwt.claims', json_build_object('sub', ed, 'email', ed_mail, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  delete from public.sm_tasks where id in ('ntt-g1', 'ntt-g2'); get diagnostics n = row_count; if n <> 2 then raise exception 'FAIL T9: % deleted, expected 2', n; end if;
  begin select count(*) into n from public.sm_notion_gone; raise exception 'FAIL T9: people read it'; exception when insufficient_privilege then null; end;
  begin insert into public.sm_notion_gone(id, content_id, row) values ('ntt-g3', 'x', '{}'); raise exception 'FAIL T9: people write it'; exception when insufficient_privilege then null; end;
  execute 'reset role'; execute 'set local role service_role';
  select count(*) into n from public.sm_notion_gone g where (g.id = 'ntt-g1' and g.content_id = 'ntt-g' and g.row->>'note' = 'last words' and g.row->>'stage' = 'edit') or (g.id = 'ntt-g2' and g.content_id = 'c_ntt-g2');
  if n <> 2 then raise exception 'FAIL T9: % kept, expected 2', n; end if;
  insert into public.sm_tasks(id, content_id, month, week, stage, item, note) values ('ntt-g1', 'ntt-g', '2026-12', 1, 'edit', 'Reels 1', 'later words'); delete from public.sm_tasks where id = 'ntt-g1';
  select count(*) into n from public.sm_notion_gone g where g.id = 'ntt-g1' and g.row->>'note' = 'later words'; if n <> 1 then raise exception 'FAIL T9: not the last version'; end if;
  execute 'reset role'; update public.sm_notion_gone set gone_at = now() - interval '31 days' where id = 'ntt-g2'; execute 'set local role service_role';
  perform public.sm_notion_unlock(); select count(*) into n from public.sm_notion_gone where id in ('ntt-g1', 'ntt-g2'); if n <> 1 then raise exception 'FAIL T9: % left after 30 days, expected 1', n; end if;
  execute 'reset role';

  raise exception 'ALL PASS';
end $$;
