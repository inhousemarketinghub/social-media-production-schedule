-- Tests for the foundation columns on sm_tasks: work day, outsourced name, shoot group.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
-- To try the migration without keeping it, send the migration and this file in one
-- query: the final exception rolls the new columns back too.
do $$
declare
  ed constant text := '00000000-0000-0000-0000-0000000000e2'; ed_mail constant text := 'fdt-editor@example.test';
  vw constant text := '00000000-0000-0000-0000-0000000000f2'; vw_mail constant text := 'fdt-viewer@example.test';
  st constant text := '00000000-0000-0000-0000-000000000052'; st_mail constant text := 'fdt-stranger@example.test';
  dt text; nl text; df text; v_wd date; v_as text; v_sg text; n int;
begin
  -- T1: the three columns, their types, whether they can be empty, and the name's default
  select data_type, is_nullable into dt, nl from information_schema.columns
    where table_schema = 'public' and table_name = 'sm_tasks' and column_name = 'work_date';
  if dt is distinct from 'date' or nl is distinct from 'YES' then raise exception 'FAIL T1: work_date is % (nullable %)', dt, nl; end if;
  dt := null; nl := null;
  select data_type, is_nullable, column_default into dt, nl, df from information_schema.columns
    where table_schema = 'public' and table_name = 'sm_tasks' and column_name = 'assignee';
  if dt is distinct from 'text' or nl is distinct from 'NO' or coalesce(df, '') not like '%''''%' then
    raise exception 'FAIL T1: assignee is % (nullable %, default %)', dt, nl, df; end if;
  dt := null; nl := null;
  select data_type, is_nullable into dt, nl from information_schema.columns
    where table_schema = 'public' and table_name = 'sm_tasks' and column_name = 'shoot_group';
  if dt is distinct from 'text' or nl is distinct from 'YES' then raise exception 'FAIL T1: shoot_group is % (nullable %)', dt, nl; end if;

  insert into public.sm_allowed_users(email, role) values (ed_mail, 'editor'), (vw_mail, 'viewer');

  -- ---------- editor ----------
  perform set_config('request.jwt.claims', json_build_object('sub', ed, 'email', ed_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  -- T2: an editor writes the three values and reads them back
  insert into public.sm_tasks(id, month, week, stage, item, work_date, assignee, shoot_group)
    values ('fdt-1', '2026-12', 3, 'shoot', 'Reels 1', '2026-12-23', 'Ali', 'g_test');
  select work_date, assignee, shoot_group into v_wd, v_as, v_sg from public.sm_tasks where id = 'fdt-1';
  if v_wd is distinct from date '2026-12-23' or v_as is distinct from 'Ali' or v_sg is distinct from 'g_test' then
    raise exception 'FAIL T2: read back % / % / %', v_wd, v_as, v_sg; end if;

  -- T3: a name over 100 characters is refused
  begin
    update public.sm_tasks set assignee = repeat('x', 101) where id = 'fdt-1';
    raise exception 'FAIL T3: a 101-character name was accepted';
  exception when check_violation then null;
  end;

  -- ---------- viewer ----------
  perform set_config('request.jwt.claims', json_build_object('sub', vw, 'email', vw_mail, 'role', 'authenticated')::text, true);

  -- T4: a viewer cannot change the new columns
  update public.sm_tasks set work_date = '2027-01-01' where id = 'fdt-1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL T4: viewer changed % row(s)', n; end if;
  select work_date into v_wd from public.sm_tasks where id = 'fdt-1';
  if v_wd is distinct from date '2026-12-23' then raise exception 'FAIL T4: work_date is now %', v_wd; end if;

  -- ---------- not on the list ----------
  perform set_config('request.jwt.claims', json_build_object('sub', st, 'email', st_mail, 'role', 'authenticated')::text, true);

  -- T5: someone not on the access list sees nothing
  select count(*) into n from public.sm_tasks where id = 'fdt-1';
  if n <> 0 then raise exception 'FAIL T5: stranger sees % row(s)', n; end if;

  execute 'reset role';
  raise exception 'ALL PASS';
end $$;
