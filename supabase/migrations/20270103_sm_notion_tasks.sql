-- A step of several days in a row, and the task in Notion's Task List that each Shoot, Edit or Design step gets by itself.
-- One new column on sm_tasks, one on sm_notion_state, one new table; changes nothing that is there. Safe to run again.

-- How many days follow the first one (work_date). 0: a single day. The length is kept and not the last day: a page that was opened before this moves the first
-- day only, and the rest goes along.
alter table public.sm_tasks add column if not exists work_span int not null default 0 check (work_span between 0 and 366);

-- Without a first day there is no length: a page from before this takes the day away and leaves the length, and it would come back with the next day somebody picks.
create or replace function public.sm_span_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  new.work_span := 0;
  return new;
end $$;
revoke all on function public.sm_span_keep() from public, anon, authenticated;
drop trigger if exists sm_span_keep on public.sm_tasks;
create trigger sm_span_keep before insert or update on public.sm_tasks for each row when (new.work_date is null and new.work_span <> 0) execute function public.sm_span_keep();

-- The trace of moved plans knows the length too.
create or replace function public.sm_plan_keep() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sm_plan_log (task_id, content_id, stage, was, now, done) values (new.id, coalesce(new.content_id, 'c_' || new.id), new.stage,
    jsonb_build_object('month', old.month, 'week', old.week, 'work_date', old.work_date, 'work_span', old.work_span, 'post_date', old.post_date, 'asset_date', old.asset_date),
    jsonb_build_object('month', new.month, 'week', new.week, 'work_date', new.work_date, 'work_span', new.work_span, 'post_date', new.post_date, 'asset_date', new.asset_date),
    coalesce(new.done, false) or (new.stage = 'shoot' and coalesce(new.shot, false)));
  return null;
end $$;
revoke all on function public.sm_plan_keep() from public, anon, authenticated;
drop trigger if exists sm_plan_keep on public.sm_tasks;
create trigger sm_plan_keep after update on public.sm_tasks for each row
  when ((old.month, old.week, old.work_date, old.work_span, old.post_date, old.asset_date) is distinct from (new.month, new.week, new.work_date, new.work_span, new.post_date, new.asset_date))
  execute function public.sm_plan_keep();

-- Which step is which task in Notion's Task List. One line for each step, also after the step is gone, so that there is never a second task for it.
create table if not exists public.sm_notion_tasks (
  task_id text primary key,                             -- the step (sm_tasks.id)
  content_id text not null,
  page_id text unique,                                  -- the task in Notion; empty while it is on its way
  url text,
  -- first: chosen when tasks were switched on, goes out without telling anybody. skip: its day was over by then. asked: Notion was asked to make it.
  -- new: just made, a template may still arrive. ok: settled. gone: somebody deleted it in Notion.
  state text not null default 'asked' check (state in ('first', 'skip', 'asked', 'new', 'ok', 'gone')),
  who text[] not null default '{}',                     -- who has it in Notion now
  status text not null default '',                      -- its Status in Notion now
  base jsonb,                                           -- what the Schedule last wanted it to be
  sent_at timestamptz,
  finished_at timestamptz,                              -- since when it is Done in Notion although the step is not ticked here
  error text,                                           -- why it could not be sent, in plain words
  synced_at timestamptz
);
create index if not exists sm_notion_tasks_content on public.sm_notion_tasks (content_id);
alter table public.sm_notion_tasks enable row level security;
revoke all on public.sm_notion_tasks from public, anon, authenticated;
grant select on public.sm_notion_tasks to authenticated;
grant select, insert, update, delete on public.sm_notion_tasks to service_role;
drop policy if exists sm_notion_tasks_read on public.sm_notion_tasks;
create policy sm_notion_tasks_read on public.sm_notion_tasks for select to authenticated using (public.sm_current_role() is not null);

-- Where the Task List is, the ids of its fields, and since when tasks are sent. Only the sync writes it.
alter table public.sm_notion_state add column if not exists tasks jsonb;
