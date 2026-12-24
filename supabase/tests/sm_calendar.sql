-- Access tests for Google Calendar: nobody signed in gets near the two tables, and whoever is taken off the list is unlinked.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  a_mail constant text := 'cal-a@example.test'; ad_mail constant text := 'cal-admin@example.test'; who text; q text; n int;
begin
  insert into public.sm_allowed_users(email, role) values (a_mail, 'editor'), (ad_mail, 'admin');
  -- T1: the function writes and reads
  execute 'set local role service_role';
  insert into public.sm_calendar_links(email, google, refresh) values (a_mail, 'a@gmail.test', 'r1'), (ad_mail, 'b@gmail.test', 'r2');
  insert into public.sm_calendar_events(id, email, google, day, tasks) values ('abcde1', a_mail, 'a@gmail.test', '2026-12-24', array['t1', 't2']);
  select count(*) into n from public.sm_calendar_events where 't2' = any(tasks); if n <> 1 then raise exception 'FAIL T1: the function'; end if;
  execute 'reset role';

  -- T2: nobody else, not even for their own row
  foreach who in array array[a_mail, ad_mail, ''] loop
    foreach q in array array['select * from public.sm_calendar_links', 'select * from public.sm_calendar_events', 'update public.sm_calendar_links set refresh = ''x''', 'delete from public.sm_calendar_events', 'insert into public.sm_calendar_links(email, google, refresh) values (''x'', ''x'', ''x'')'] loop
      begin
        if who = '' then execute 'set local role anon'; else perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated')::text, true); execute 'set local role authenticated'; end if;
        execute q; raise exception 'FAIL T2: % may: %', who, q;
      exception when insufficient_privilege then null; end;
      execute 'reset role';
    end loop;
  end loop;

  -- T3: an id Google would not take is not kept
  begin insert into public.sm_calendar_events(id, email, google, day, tasks) values ('ABC-xyz', a_mail, 'a', '2026-12-24', array['t']); raise exception 'FAIL T3'; exception when check_violation then null; end;

  -- T4: a new role that may still edit keeps the link; off or only looking takes it away
  update public.sm_allowed_users set role = 'admin' where email = a_mail; select count(*) into n from public.sm_calendar_links where email = a_mail; if n <> 1 then raise exception 'FAIL T4: lost'; end if;
  update public.sm_allowed_users set role = 'viewer' where email = a_mail; select count(*) into n from public.sm_calendar_links where email = a_mail; if n <> 0 then raise exception 'FAIL T4: a viewer'; end if;
  update public.sm_allowed_users set role = 'off' where email = ad_mail; select count(*) into n from public.sm_calendar_links where email = ad_mail; if n <> 0 then raise exception 'FAIL T4: off'; end if;
  -- T5: the row on the list goes, everything of theirs goes along
  delete from public.sm_allowed_users where email = a_mail; select count(*) into n from public.sm_calendar_events where email = a_mail; if n <> 0 then raise exception 'FAIL T5'; end if;
  raise exception 'ALL PASS';
end $$;
