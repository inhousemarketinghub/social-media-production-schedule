-- Notion sync (plan 3 of 5): five new tables and four functions. Changes nothing that is there already. Safe to run again.
-- Everyone on the access list may read them. Only the sync itself (service_role) writes.

-- Who can be picked in Done by: names as Notion writes them. No email addresses.
create table if not exists public.sm_notion_people (
  id text primary key,
  name text not null default '',
  uses int not null default 0,                          -- how often the calendar names them, for the order of the list
  updated_at timestamptz not null default now()
);

-- Which content is which Notion page. base is how both looked after the last sync, to tell who changed what since.
create table if not exists public.sm_notion_links (
  content_id text primary key,
  page_id text unique,
  url text,
  state text not null default 'new' check (state in ('new', 'ok', 'trashed', 'lost')),
  base jsonb,
  saved_rows jsonb,                                     -- the deleted tasks, kept 30 days for Restore
  trashed_by text check (trashed_by in ('notion', 'schedule')),
  trashed_at timestamptz,
  error text,                                           -- why this one could not be synced, in plain words
  synced_at timestamptz
);

-- One row: the switch, where the calendar is, and how the last run went.
create table if not exists public.sm_notion_state (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  data_source_id text,
  props jsonb,
  projects jsonb,                                       -- the names of the brands' projects, for Settings
  running_since timestamptz,
  last_ok_at timestamptz,
  last_error text,
  summary jsonb
);
insert into public.sm_notion_state(id) values (1) on conflict (id) do nothing;

-- What the sync changed on either side, for 90 days.
create table if not exists public.sm_notion_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  content_id text,
  field text not null,
  side text not null check (side in ('notion', 'schedule')),   -- the side that was changed
  was jsonb,
  now jsonb
);
create index if not exists sm_notion_log_at on public.sm_notion_log (at desc);

do $$ declare t text; begin
  foreach t in array array['sm_notion_people', 'sm_notion_links', 'sm_notion_state', 'sm_notion_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.sm_current_role() is not null)', t || '_read', t);
  end loop;
  -- Open pages hear one row change when a sync ends, and then load the rest.
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sm_notion_state') then
    alter publication supabase_realtime add table public.sm_notion_state;
  end if;
end $$;

-- The last version of every deleted card, for 30 days, whoever deleted it. What the sync remembers is only as new as its last run;
-- with this, Restore also brings back what was changed after it. Only the sync reads it.
create table if not exists public.sm_notion_gone (
  id text primary key,
  content_id text not null,
  row jsonb not null,
  gone_at timestamptz not null default now()
);
alter table public.sm_notion_gone enable row level security;
revoke all on public.sm_notion_gone from anon, authenticated;
grant select, insert, update, delete on public.sm_notion_gone to service_role;
create or replace function public.sm_notion_keep() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sm_notion_gone as g (id, content_id, row, gone_at) values (old.id, coalesce(old.content_id, 'c_' || old.id), to_jsonb(old), now())
    on conflict (id) do update set content_id = excluded.content_id, row = excluded.row, gone_at = excluded.gone_at;
  return null;
end $$;
revoke all on function public.sm_notion_keep() from public, anon, authenticated;
drop trigger if exists sm_tasks_keep on public.sm_tasks;
create trigger sm_tasks_keep after delete on public.sm_tasks for each row execute function public.sm_notion_keep();

-- One run at a time. A run that died lets go by itself after three minutes; the longest a run can live is 150 seconds.
create or replace function public.sm_notion_lock() returns boolean language plpgsql set search_path = public as $$
begin
  update public.sm_notion_state set running_since = now() where id = 1 and (running_since is null or running_since < now() - interval '3 minutes');
  return found;
end $$;
create or replace function public.sm_notion_unlock() returns void language plpgsql set search_path = public as $$
begin
  delete from public.sm_notion_log where at < now() - interval '90 days';
  delete from public.sm_notion_gone where gone_at < now() - interval '30 days';
  update public.sm_notion_links set saved_rows = null where saved_rows is not null and trashed_at < now() - interval '30 days';
  update public.sm_notion_state set running_since = null where id = 1;
end $$;
-- Is this the timer calling? Its key was made on the day of the launch and lives in Vault only.
create or replace function public.sm_notion_cron_ok(key text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce(key, '') <> '' and exists (select 1 from vault.decrypted_secrets s where s.name = 'notion_cron_key' and s.decrypted_secret = key);
end $$;
revoke all on function public.sm_notion_lock(), public.sm_notion_unlock(), public.sm_notion_cron_ok(text) from public, anon, authenticated;
grant execute on function public.sm_notion_lock(), public.sm_notion_unlock(), public.sm_notion_cron_ok(text) to service_role;
