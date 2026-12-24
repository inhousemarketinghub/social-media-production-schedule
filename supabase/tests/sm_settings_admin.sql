-- Access tests for what the whole team shares: brands and planning are the admin's, the ticks for a planned month are everybody's who may edit.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  ad constant text := 'sa-admin@example.test'; ed constant text := 'sa-editor@example.test'; vw constant text := 'sa-viewer@example.test'; v jsonb; n int; who text;
begin
  insert into public.sm_allowed_users(email, role) values (ad, 'admin'), (ed, 'editor'), (vw, 'viewer');
  insert into public.sm_meta(key, value) values ('settings', '{"brands": [{"id": "dc", "name": "One"}], "workDays": 5}') on conflict (key) do update set value = excluded.value;
  insert into public.sm_meta(key, value) values ('template', '{"tasks": []}') on conflict (key) do update set value = excluded.value;

  -- T1: an editor ticks a month as planned, and nothing else of what they send along is taken
  perform set_config('request.jwt.claims', json_build_object('email', ed, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.sm_meta set value = '{"brands": [], "workDays": 1, "specialistId": "x", "planned": {"2027-01": ["dc"]}}', updated_at = now() where key = 'settings'; get diagnostics n = row_count; if n <> 1 then raise exception 'FAIL T1: could not tick'; end if;
  select value into v from public.sm_meta where key = 'settings'; if v <> '{"brands": [{"id": "dc", "name": "One"}], "workDays": 5, "planned": {"2027-01": ["dc"]}}' then raise exception 'FAIL T1: %', v; end if;
  update public.sm_meta set value = '{"brands": []}' where key = 'settings'; select value into v from public.sm_meta where key = 'settings'; if v <> '{"brands": [{"id": "dc", "name": "One"}], "workDays": 5}' then raise exception 'FAIL T1: the last tick off: %', v; end if;

  -- T2: an editor cannot get around it: not by another name, not by deleting, not by adding. The template stays theirs to change
  begin update public.sm_meta set key = 'old' where key = 'settings'; raise exception 'FAIL T2: renamed'; exception when insufficient_privilege then null; end;
  begin update public.sm_meta set key = 'settings' where key = 'template'; raise exception 'FAIL T2: renamed into it'; exception when insufficient_privilege or unique_violation then null; end;
  delete from public.sm_meta where key = 'settings'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T2: deleted'; end if;
  begin insert into public.sm_meta(key, value) values ('settings', '{"brands": []}') on conflict (key) do update set value = excluded.value; exception when insufficient_privilege then null; end;
  select value into v from public.sm_meta where key = 'settings'; if v->'brands' <> '[{"id": "dc", "name": "One"}]' then raise exception 'FAIL T2: %', v; end if;
  update public.sm_meta set value = '{"tasks": [{"id": "a"}]}' where key = 'template'; select value into v from public.sm_meta where key = 'template'; if v <> '{"tasks": [{"id": "a"}]}' then raise exception 'FAIL T2: the template is locked'; end if;
  execute 'reset role';

  -- T3: a viewer changes nothing, an admin and the cloud everything
  perform set_config('request.jwt.claims', json_build_object('email', vw, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.sm_meta set value = '{}' where key = 'settings'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL T3: viewer'; end if; execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('email', ad, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.sm_meta set value = '{"brands": [], "workDays": 3}' where key = 'settings'; select value into v from public.sm_meta where key = 'settings'; if v <> '{"brands": [], "workDays": 3}' then raise exception 'FAIL T3: admin: %', v; end if; execute 'reset role';
  perform set_config('request.jwt.claims', '', true); update public.sm_meta set value = '{"workDays": 4}' where key = 'settings'; select value into v from public.sm_meta where key = 'settings'; if v <> '{"workDays": 4}' then raise exception 'FAIL T3: the cloud: %', v; end if;
  raise exception 'ALL PASS';
end $$;
