-- Feedback: bugs and ideas from people on the access list, with files.
-- Additive only. The page has no server, so the database itself guards every
-- write: who sent it, the starting status and where files live are forced by
-- the trigger below, and the rules decide who reads and who changes status.

create table if not exists public.sm_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  submitted_by text not null,                          -- lower-case email
  page text check (page is null or char_length(page) <= 500),
  kind text not null check (kind in ('bug', 'idea')),
  message text not null check (char_length(message) between 1 and 5000),
  attachments jsonb not null default '[]'::jsonb,      -- [{ path, name, type, size }]
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'wont_do')),
  status_by text,
  status_at timestamptz
);
create index if not exists sm_feedback_created on public.sm_feedback (created_at desc);

-- On insert: force the sender, the starting status and a clean message, and
-- only accept files inside the sender's own folder ({auth uid}/{id}/{name}).
-- On update (only status can change): record who changed it and when.
create or replace function public.sm_feedback_guard() returns trigger
language plpgsql set search_path = public as $$
declare f jsonb; parts text[]; me text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if tg_op = 'UPDATE' then new.status_by := me; new.status_at := now(); return new; end if;
  new.submitted_by := me; new.created_at := now();
  new.status := 'new'; new.status_by := null; new.status_at := null;
  new.message := btrim(new.message);
  if jsonb_typeof(new.attachments) is distinct from 'array' or jsonb_array_length(new.attachments) > 5 then
    raise exception 'sm_feedback: attachments' using errcode = '22023';
  end if;
  for f in select * from jsonb_array_elements(new.attachments) loop
    parts := string_to_array(f->>'path', '/');
    if coalesce(
         jsonb_typeof(f) is distinct from 'object'
      or jsonb_typeof(f->'path') is distinct from 'string' or jsonb_typeof(f->'name') is distinct from 'string'
      or jsonb_typeof(f->'type') is distinct from 'string' or jsonb_typeof(f->'size') is distinct from 'number'
      or coalesce(array_length(parts, 1), 0) <> 3 or parts[1] is distinct from auth.uid()::text
      or '' = any(parts) or '.' = any(parts) or '..' = any(parts)
      or (f->>'size')::numeric not between 0 and 52428800
      or char_length(f->>'name') > 200 or char_length(f->>'type') > 200, true) then
      raise exception 'sm_feedback: attachments' using errcode = '22023';
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists sm_feedback_guard on public.sm_feedback;
create trigger sm_feedback_guard before insert or update on public.sm_feedback
  for each row execute function public.sm_feedback_guard();

-- Anyone on the access list may send; people read their own, the admin reads
-- everything and is the only one who can change status. Nobody deletes.
alter table public.sm_feedback enable row level security;
create policy sm_feedback_insert on public.sm_feedback for insert to authenticated
  with check (public.sm_current_role() is not null);
create policy sm_feedback_read on public.sm_feedback for select to authenticated
  using (submitted_by = lower(coalesce(auth.jwt()->>'email','')) or public.sm_current_role() = 'admin');
create policy sm_feedback_update on public.sm_feedback for update to authenticated
  using (public.sm_current_role() = 'admin') with check (public.sm_current_role() = 'admin');
revoke all on public.sm_feedback from anon;
revoke update, delete, truncate, references, trigger on public.sm_feedback from authenticated;
grant update (status) on public.sm_feedback to authenticated;

-- Private bucket for the files, 50 MB each. People upload into their own
-- folder; they read their own files, and the admin reads all of them.
insert into storage.buckets (id, name, public, file_size_limit)
values ('sm-feedback', 'sm-feedback', false, 52428800) on conflict (id) do nothing;
create policy sm_feedback_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'sm-feedback' and (storage.foldername(name))[1] = auth.uid()::text
              and public.sm_current_role() is not null);
create policy sm_feedback_files_read on storage.objects for select to authenticated
  using (bucket_id = 'sm-feedback' and ((storage.foldername(name))[1] = auth.uid()::text
         or public.sm_current_role() = 'admin'));

-- The admin's unread count updates live.
alter publication supabase_realtime add table public.sm_feedback;
