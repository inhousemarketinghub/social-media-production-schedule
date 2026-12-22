-- Access tests for the phone reminders.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  ad constant text := '00000000-0000-0000-0000-0000000000a4'; ad_mail constant text := 'rmt-admin@example.test';
  ed constant text := '00000000-0000-0000-0000-0000000000e4'; ed_mail constant text := 'rmt-editor@example.test';
  who text[]; q text; n int;
begin
  insert into public.sm_allowed_users(email, role) values (ad_mail, 'admin'), (ed_mail, 'editor');
  insert into public.sm_push_keys(id, public_key, private_key) values (1, 'a', 'b') on conflict (id) do nothing;
  insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values (ed_mail, 'iPhone', 'https://web.push.apple.com/rmt', 'x', 'y');

  -- T1: nobody reaches the tables or the timer's key from the page, the admin and the owner of the phone included
  foreach who slice 1 in array array[array[ad, ad_mail], array[ed, ed_mail]] loop
    perform set_config('request.jwt.claims', json_build_object('sub', who[1], 'email', who[2], 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    foreach q in array array[
      'select * from public.sm_push_keys', 'select * from public.sm_push_phones', 'delete from public.sm_push_phones', 'update public.sm_push_phones set email = ''x''',
      'insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values (''a'', ''b'', ''https://c'', ''d'', ''e'')', 'update public.sm_push_keys set private_key = ''x''',
      'select public.sm_push_cron_ok(''x'')'] loop
      begin
        execute q; raise exception 'FAIL T1: % could run: %', who[2], q;
      exception when insufficient_privilege then null;
      end;
    end loop;
    execute 'reset role';
  end loop;
  execute 'set local role anon';
  foreach q in array array['select * from public.sm_push_keys', 'select * from public.sm_push_phones', 'select public.sm_push_cron_ok(''x'')'] loop
    begin
      execute q; raise exception 'FAIL T2: a stranger could run: %', q;
    exception when insufficient_privilege then null;
    end;
  end loop;
  execute 'reset role';

  -- T3: the function itself can do all of it
  execute 'set local role service_role';
  update public.sm_push_phones set last_error = 'x' where email = ed_mail; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T3: update'; end if;
  perform 1 from public.sm_push_keys; if not found then raise exception 'FAIL T3: keys'; end if;
  if public.sm_push_cron_ok('') or public.sm_push_cron_ok(null) or public.sm_push_cron_ok('nonsense') then raise exception 'FAIL T3: a wrong key was accepted'; end if;
  execute 'reset role';

  -- T4: one row per phone, one key, and no odd addresses
  foreach q in array array[
    'insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values (''z@example.test'', ''b'', ''https://web.push.apple.com/rmt'', ''d'', ''e'')',
    'insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values (''Z@example.test'', ''b'', ''https://c'', ''d'', ''e'')',
    'insert into public.sm_push_phones(email, label, endpoint, p256dh, auth) values (''z@example.test'', ''b'', ''http://c'', ''d'', ''e'')',
    'insert into public.sm_push_keys(id, public_key, private_key) values (2, ''a'', ''b'')'] loop
    begin
      execute q; raise exception 'FAIL T4: was accepted: %', q;
    exception when unique_violation or check_violation then null;
    end;
  end loop;

  -- T5: someone who may only send feedback can still send it, with the note to the phones behind it
  perform set_config('request.jwt.claims', json_build_object('sub', ed, 'email', ed_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.sm_feedback(submitted_by, kind, message) values ('', 'bug', 'rmt');
  execute 'reset role';
  select count(*) into n from public.sm_feedback where message = 'rmt' and submitted_by = ed_mail; if n <> 1 then raise exception 'FAIL T5: the feedback was not saved'; end if;
  raise exception 'ALL PASS';
end $$;
