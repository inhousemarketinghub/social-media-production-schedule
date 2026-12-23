-- People: who may use the schedule, and whose Claude may. One new table, one more role, seven functions.
-- Changes no card. Safe to run again.
-- A sign-in that Claude holds for a person carries client_id. The database itself looks at it, so what is
-- not approved gets nothing, whichever way it asks.

-- off: taken off the list. The row stays, so that taking somebody off can be undone with everything they had set up.
alter table public.sm_allowed_users drop constraint if exists sm_allowed_users_role_check;
alter table public.sm_allowed_users add constraint sm_allowed_users_role_check check (role in ('admin', 'editor', 'viewer', 'off'));

create table if not exists public.sm_claude_access (
  email text primary key references public.sm_allowed_users(email) on update cascade on delete cascade,
  access text not null default 'ask' check (access in ('ask', 'view', 'edit', 'no')),   -- no: turned down, turned off, or unlinked
  asked_at timestamptz not null default now()          -- a connection from before this moment is dead, also after a new approval
);

create or replace function public.sm_by_claude() returns boolean language sql stable set search_path = '' as $$ select coalesce(auth.jwt()->>'client_id', '') <> '' $$;

-- Is the connection Claude comes with newer than the moment this person last asked or unlinked? The few seconds are for two clocks that differ.
create or replace function public.sm_claude_since(asked timestamptz) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s where s.id::text = auth.jwt()->>'session_id' and s.created_at >= asked - interval '5 seconds')
$$;
revoke all on function public.sm_claude_since(timestamptz) from public, anon, authenticated;

-- What somebody may do. Claude never does more than the person, and never what only the admin does.
create or replace function public.sm_current_role() returns text language sql stable security definer set search_path to 'public' as $$
  select case when u.role = 'off' then null
    when not public.sm_by_claude() then u.role
    when not public.sm_claude_since(c.asked_at) then null
    when c.access = 'edit' and u.role in ('admin', 'editor') then 'editor'
    when c.access in ('view', 'edit') then 'viewer' end
  from public.sm_allowed_users u left join public.sm_claude_access c on c.email = u.email
  where u.email = lower(coalesce(auth.jwt()->>'email', ''))
$$;
create or replace function public.sm_can_login(p_email text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from public.sm_allowed_users where email = lower(p_email) and role <> 'off')
$$;

-- Nobody changes their own row, so the admin cannot lock themselves out.
drop policy if exists sm_users_not_own_update on public.sm_allowed_users;
create policy sm_users_not_own_update on public.sm_allowed_users as restrictive for update to authenticated using (email <> lower(coalesce(auth.jwt()->>'email', '')));
drop policy if exists sm_users_not_own_delete on public.sm_allowed_users;
create policy sm_users_not_own_delete on public.sm_allowed_users as restrictive for delete to authenticated using (email <> lower(coalesce(auth.jwt()->>'email', '')));

alter table public.sm_claude_access enable row level security;
revoke all on public.sm_claude_access from anon, authenticated;
grant select, insert, update on public.sm_claude_access to authenticated;
drop policy if exists sm_claude_admin on public.sm_claude_access;
create policy sm_claude_admin on public.sm_claude_access for all to authenticated using (public.sm_current_role() = 'admin') with check (public.sm_current_role() = 'admin');
drop policy if exists sm_claude_own on public.sm_claude_access;
create policy sm_claude_own on public.sm_claude_access for select to authenticated using (email = lower(coalesce(auth.jwt()->>'email', '')));

-- What Claude may never do, whoever it works for: delete a card, or touch the settings, a view or the feedback.
drop policy if exists sm_tasks_claude on public.sm_tasks;
create policy sm_tasks_claude on public.sm_tasks as restrictive for delete to authenticated using (not public.sm_by_claude());
drop policy if exists sm_meta_claude_insert on public.sm_meta;
create policy sm_meta_claude_insert on public.sm_meta as restrictive for insert to authenticated with check (not public.sm_by_claude());
drop policy if exists sm_meta_claude_update on public.sm_meta;
create policy sm_meta_claude_update on public.sm_meta as restrictive for update to authenticated using (not public.sm_by_claude());
drop policy if exists sm_meta_claude_delete on public.sm_meta;
create policy sm_meta_claude_delete on public.sm_meta as restrictive for delete to authenticated using (not public.sm_by_claude());
drop policy if exists sm_user_settings_claude on public.sm_user_settings;
create policy sm_user_settings_claude on public.sm_user_settings as restrictive for all to authenticated using (not public.sm_by_claude()) with check (not public.sm_by_claude());
drop policy if exists sm_feedback_claude on public.sm_feedback;
create policy sm_feedback_claude on public.sm_feedback as restrictive for all to authenticated using (not public.sm_by_claude()) with check (not public.sm_by_claude());
drop policy if exists sm_feedback_files_claude on storage.objects;
create policy sm_feedback_files_claude on storage.objects as restrictive for all to authenticated using (bucket_id <> 'sm-feedback' or not public.sm_by_claude()) with check (bucket_id <> 'sm-feedback' or not public.sm_by_claude());

-- A person asks for their own Claude. The admin does not have to ask. What was decided stays until it is taken back.
create or replace function public.sm_claude_ask() returns text language plpgsql security definer set search_path = '' as $$
declare me text := lower(coalesce(auth.jwt()->>'email', '')); mine text := public.sm_current_role(); res text;
begin
  if mine is null or public.sm_by_claude() then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into public.sm_claude_access as c (email, access) values (me, case when mine = 'admin' then 'edit' else 'ask' end)
    on conflict (email) do update set access = excluded.access, asked_at = case when c.access = 'no' then now() else c.asked_at end where c.access in ('no', 'ask');
  select access into res from public.sm_claude_access where email = me; return res;
end $$;
create or replace function public.sm_claude_leave() returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.sm_current_role() is null or public.sm_by_claude() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.sm_claude_access set access = 'no', asked_at = now() where email = lower(coalesce(auth.jwt()->>'email', ''));
end $$;
-- A card stays the card of its content: giving it to another one, or another name, would be a way around "never deletes".
create or replace function public.sm_tasks_same() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.sm_by_claude() and (new.id <> old.id or coalesce(new.content_id, 'c_' || new.id) <> coalesce(old.content_id, 'c_' || old.id)) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists sm_tasks_same on public.sm_tasks;
create trigger sm_tasks_same before update on public.sm_tasks for each row execute function public.sm_tasks_same();
-- Everybody on the list, for the admin. The name is the one of their Google account, once they have signed in.
create or replace function public.sm_people() returns table (email text, role text, name text, signed_in boolean, claude text) language plpgsql stable security definer set search_path = '' as $$
begin
  if public.sm_current_role() is distinct from 'admin' then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select u.email, u.role, coalesce(nullif(btrim(a.raw_user_meta_data->>'full_name'), ''), nullif(btrim(a.raw_user_meta_data->>'name'), ''), '')::text, a.last_sign_in_at is not null, coalesce(c.access, 'no')
    from public.sm_allowed_users u left join auth.users a on lower(a.email) = u.email left join public.sm_claude_access c on c.email = u.email
    where u.role <> 'off' order by u.added_at, u.email;
end $$;
revoke all on function public.sm_claude_ask(), public.sm_claude_leave(), public.sm_people() from public, anon;
grant execute on function public.sm_claude_ask(), public.sm_claude_leave(), public.sm_people() to authenticated;

-- The admin's page hears at once when somebody asks, and the person when it is approved.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sm_claude_access') then
    alter publication supabase_realtime add table public.sm_claude_access;
  end if;
end $$;
