-- Access tests for "My view": everyone reads and changes their own row only.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  a_mail constant text := 'ust-a@example.test'; b_mail constant text := 'ust-b@example.test'; ad_mail constant text := 'ust-admin@example.test'; out_mail constant text := 'ust-nobody@example.test';
  who text; q text; n int;
begin
  insert into public.sm_allowed_users(email, role) values (a_mail, 'editor'), (b_mail, 'viewer'), (ad_mail, 'admin');
  insert into public.sm_user_settings(email, value) values (b_mail, '{"weeks": 2}');

  -- T1: your own row: made, read and changed. The address in the sign-in may be written with capitals
  perform set_config('request.jwt.claims', json_build_object('email', 'UST-A@example.test', 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.sm_user_settings(email, value) values (a_mail, '{"weeks": 3}');
  insert into public.sm_user_settings(email, value) values (a_mail, '{"weeks": 4}') on conflict (email) do update set value = excluded.value, updated_at = now();
  select count(*) into n from public.sm_user_settings where value->>'weeks' = '4'; if n <> 1 then raise exception 'FAIL T1: own row'; end if;
  execute 'reset role';

  -- T2: nobody else's, the admin included
  foreach who in array array[a_mail, ad_mail] loop
    perform set_config('request.jwt.claims', json_build_object('email', who, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.sm_user_settings where email = b_mail; if n <> 0 then raise exception 'FAIL T2: % reads another row', who; end if;
    update public.sm_user_settings set value = '{}' where email = b_mail; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T2: % changes another row', who; end if;
    begin insert into public.sm_user_settings(email, value) values (b_mail, '{}') on conflict (email) do update set value = excluded.value; raise exception 'FAIL T2: % writes over another row', who; exception when insufficient_privilege then null; end;
    execute 'reset role';
  end loop;
  begin
    perform set_config('request.jwt.claims', json_build_object('email', a_mail, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    update public.sm_user_settings set email = ad_mail where email = a_mail; raise exception 'FAIL T2: a row was given to someone else';
  exception when insufficient_privilege then null; end;
  execute 'reset role';

  -- T3: a viewer has a view too
  perform set_config('request.jwt.claims', json_build_object('email', b_mail, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.sm_user_settings set value = '{"weeks": 5}' where email = b_mail; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T3: a viewer'; end if;
  execute 'reset role';

  -- T4: signed in but not on the access list, or not signed in: nothing
  perform set_config('request.jwt.claims', json_build_object('email', out_mail, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select count(*) into n from public.sm_user_settings; if n <> 0 then raise exception 'FAIL T4: a stranger reads'; end if;
  begin insert into public.sm_user_settings(email, value) values (out_mail, '{}'); raise exception 'FAIL T4: a stranger writes'; exception when insufficient_privilege or foreign_key_violation then null; end;
  execute 'reset role'; execute 'set local role anon';
  foreach q in array array['select * from public.sm_user_settings', 'insert into public.sm_user_settings(email, value) values (''x'', ''{}'')', 'delete from public.sm_user_settings'] loop
    begin execute q; raise exception 'FAIL T4: without signing in: %', q; exception when insufficient_privilege then null; end;
  end loop;
  execute 'reset role';

  -- T5: only a small set of choices fits in
  foreach q in array array['''[]''', '''"x"''', 'jsonb_build_object(''x'', repeat(''a'', 600000))'] loop
    begin execute 'update public.sm_user_settings set value = ' || q; raise exception 'FAIL T5: was accepted: %', q; exception when check_violation then null; end;
  end loop;

  -- T6: taken off the access list: the row goes along
  delete from public.sm_allowed_users where email = b_mail; select count(*) into n from public.sm_user_settings where email = b_mail; if n <> 0 then raise exception 'FAIL T6: the row stayed'; end if;
  raise exception 'ALL PASS';
end $$;
