-- Access tests for the Feedback table and file bucket.
-- Run the whole file as one query (Supabase MCP execute_sql). It ends by raising
-- 'ALL PASS', which also undoes every row it wrote. Any 'FAIL Tn' is a failure.
do $$
declare
  ad constant text := '00000000-0000-0000-0000-0000000000a1'; ad_mail constant text := 'fbt-admin@example.test';
  ed constant text := '00000000-0000-0000-0000-0000000000e1'; ed_mail constant text := 'fbt-editor@example.test';
  vw constant text := '00000000-0000-0000-0000-0000000000f1'; vw_mail constant text := 'fbt-viewer@example.test';
  st constant text := '00000000-0000-0000-0000-000000000051'; st_mail constant text := 'fbt-stranger@example.test';
  v_id uuid; v_by text; v_st text; v_msg text; v_at timestamptz; n int; files jsonb;
  bkt constant text := 'sm-feedback';
begin
  insert into public.sm_allowed_users(email, role) values (ad_mail, 'admin'), (ed_mail, 'editor'), (vw_mail, 'viewer');

  -- ---------- editor ----------
  perform set_config('request.jwt.claims', json_build_object('sub', ed, 'email', ed_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  -- T1: who sent it and the starting status are forced; the message is trimmed
  insert into public.sm_feedback(kind, message, submitted_by, status)
    values ('bug', '  hi  ', 'x@y.z', 'done')
    returning id, submitted_by, status, message into v_id, v_by, v_st, v_msg;
  if v_by is distinct from ed_mail then raise exception 'FAIL T1: submitted_by = %', v_by; end if;
  if v_st is distinct from 'new' then raise exception 'FAIL T1: status = %', v_st; end if;
  if v_msg is distinct from 'hi' then raise exception 'FAIL T1: message = %', v_msg; end if;

  -- T2: a file in someone else's folder
  begin
    insert into public.sm_feedback(kind, message, attachments)
      values ('bug', 'x', jsonb_build_array(jsonb_build_object('path', vw || '/a/x.png', 'name', 'x.png', 'type', 'image/png', 'size', 1)));
    raise exception 'FAIL T2: other folder accepted';
  exception when sqlstate '22023' then null;
  end;

  -- T3: too many files, too large, '..' segment, too few segments; 5 files at the limit is fine
  files := (select jsonb_agg(jsonb_build_object('path', ed || '/r' || i || '/f.png', 'name', 'f.png', 'type', 'image/png', 'size', 1)) from generate_series(1, 6) i);
  begin
    insert into public.sm_feedback(kind, message, attachments) values ('bug', 'x', files);
    raise exception 'FAIL T3: 6 files accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    insert into public.sm_feedback(kind, message, attachments)
      values ('bug', 'x', jsonb_build_array(jsonb_build_object('path', ed || '/a/big.mov', 'name', 'big.mov', 'type', 'video/mp4', 'size', 52428801)));
    raise exception 'FAIL T3: 52428801 bytes accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    insert into public.sm_feedback(kind, message, attachments)
      values ('bug', 'x', jsonb_build_array(jsonb_build_object('path', ed || '/../x.png', 'name', 'x.png', 'type', 'image/png', 'size', 1)));
    raise exception 'FAIL T3: .. segment accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    insert into public.sm_feedback(kind, message, attachments)
      values ('bug', 'x', jsonb_build_array(jsonb_build_object('path', ed || '/x.png', 'name', 'x.png', 'type', 'image/png', 'size', 1)));
    raise exception 'FAIL T3: two-segment path accepted';
  exception when sqlstate '22023' then null;
  end;
  files := (select jsonb_agg(jsonb_build_object('path', ed || '/r' || i || '/f.png', 'name', 'f.png', 'type', 'image/png', 'size', case when i = 1 then 52428800 else 1 end)) from generate_series(1, 5) i);
  insert into public.sm_feedback(kind, message, attachments) values ('idea', 'five files', files);

  -- T4: empty message, message over 5000, unknown kind
  begin
    insert into public.sm_feedback(kind, message) values ('bug', '   ');
    raise exception 'FAIL T4: empty message accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sm_feedback(kind, message) values ('bug', repeat('x', 5001));
    raise exception 'FAIL T4: 5001 characters accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.sm_feedback(kind, message) values ('other', 'x');
    raise exception 'FAIL T4: kind other accepted';
  exception when check_violation then null;
  end;

  -- ---------- viewer ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', vw, 'email', vw_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- T5: view-only people can still send feedback, and read it back
  insert into public.sm_feedback(kind, message) values ('idea', 'from viewer');
  select count(*) into n from public.sm_feedback where submitted_by = vw_mail;
  if n <> 1 then raise exception 'FAIL T5: viewer sees % own rows, expected 1', n; end if;
  select count(*) into n from public.sm_feedback where submitted_by <> vw_mail;
  if n <> 0 then raise exception 'FAIL T5: viewer sees % rows of others', n; end if;
  -- T13: files go only into one's own folder; the viewer stores one for the read checks below
  begin
    insert into storage.objects(bucket_id, name) values (bkt, vw || '/x2/v.png');
  exception when insufficient_privilege then raise exception 'FAIL T13: viewer upload to own folder denied';
  end;

  -- ---------- stranger (not on the list) ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', st, 'email', st_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- T6
  begin
    insert into public.sm_feedback(kind, message) values ('bug', 'x');
    raise exception 'FAIL T6: stranger accepted';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.sm_feedback;
  if n <> 0 then raise exception 'FAIL T6: stranger sees % rows', n; end if;
  begin
    insert into storage.objects(bucket_id, name) values (bkt, st || '/x3/s.png');
    raise exception 'FAIL T13: stranger upload accepted';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from storage.objects where bucket_id = bkt and name = vw || '/x2/v.png';
  if n <> 0 then raise exception 'FAIL T14: stranger sees the viewer''s file'; end if;

  -- ---------- editor again ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', ed, 'email', ed_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- T7: editor sees only their own
  select count(*) into n from public.sm_feedback where submitted_by <> ed_mail;
  if n <> 0 then raise exception 'FAIL T7: editor sees % rows of others', n; end if;
  select count(*) into n from public.sm_feedback where submitted_by = ed_mail;
  if n <> 2 then raise exception 'FAIL T7: editor sees % own rows, expected 2', n; end if;
  -- T8: editor cannot change status
  update public.sm_feedback set status = 'done' where id = v_id;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL T8: editor changed % rows', n; end if;
  select status into v_st from public.sm_feedback where id = v_id;
  if v_st is distinct from 'new' then raise exception 'FAIL T8: status = %', v_st; end if;
  -- T13: editor uploads into own folder, never into the viewer's
  begin
    insert into storage.objects(bucket_id, name) values (bkt, ed || '/x1/own.png');
  exception when insufficient_privilege then raise exception 'FAIL T13: editor upload to own folder denied';
  end;
  begin
    insert into storage.objects(bucket_id, name) values (bkt, vw || '/x1/other.png');
    raise exception 'FAIL T13: editor upload into the viewer''s folder accepted';
  exception when insufficient_privilege then null;
  end;
  -- T14: editor reads own file, not the viewer's
  select count(*) into n from storage.objects where bucket_id = bkt and name = ed || '/x1/own.png';
  if n <> 1 then raise exception 'FAIL T14: editor sees % of own files, expected 1', n; end if;
  select count(*) into n from storage.objects where bucket_id = bkt and name = vw || '/x2/v.png';
  if n <> 0 then raise exception 'FAIL T14: editor sees the viewer''s file'; end if;

  -- ---------- admin ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'email', ad_mail, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- T7: admin sees everyone's
  select count(*) into n from public.sm_feedback where submitted_by like 'fbt-%';
  if n < 3 then raise exception 'FAIL T7: admin sees % test rows, expected >= 3', n; end if;
  -- T9: admin changes status; who and when are recorded
  update public.sm_feedback set status = 'done' where id = v_id;
  select status, status_by, status_at into v_st, v_by, v_at from public.sm_feedback where id = v_id;
  if v_st is distinct from 'done' then raise exception 'FAIL T9: status = %', v_st; end if;
  if v_by is distinct from ad_mail then raise exception 'FAIL T9: status_by = %', v_by; end if;
  if v_at is null then raise exception 'FAIL T9: status_at is null'; end if;
  -- T10: nobody edits the message
  begin
    update public.sm_feedback set message = 'changed' where id = v_id;
    raise exception 'FAIL T10: admin changed the message';
  exception when insufficient_privilege then null;
  end;
  -- T11: nobody deletes
  begin
    delete from public.sm_feedback where id = v_id;
    raise exception 'FAIL T11: admin deleted a row';
  exception when insufficient_privilege then null;
  end;
  -- T14: admin reads everyone's files
  select count(*) into n from storage.objects where bucket_id = bkt and name in (vw || '/x2/v.png', ed || '/x1/own.png');
  if n <> 2 then raise exception 'FAIL T14: admin sees % of 2 test files', n; end if;

  -- ---------- not signed in ----------
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  -- T15: someone not signed in gets nothing
  begin
    perform 1 from public.sm_feedback limit 1;
    raise exception 'FAIL T15: anon read feedback';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id, name) values (bkt, 'anon/x/a.png');
    raise exception 'FAIL T15: anon upload accepted';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from storage.objects where bucket_id = bkt;
  if n <> 0 then raise exception 'FAIL T15: anon sees % files', n; end if;

  -- ---------- back to postgres ----------
  execute 'reset role';
  -- T12: file bucket and its two rules
  select count(*) into n from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and policyname in ('sm_feedback_upload', 'sm_feedback_files_read');
  if n <> 2 then raise exception 'FAIL T12: % storage rules found, expected 2', n; end if;
  select count(*) into n from storage.buckets where id = 'sm-feedback' and public = false and file_size_limit = 52428800;
  if n <> 1 then raise exception 'FAIL T12: bucket sm-feedback missing or wrong'; end if;

  raise exception 'ALL PASS';
end $$;
