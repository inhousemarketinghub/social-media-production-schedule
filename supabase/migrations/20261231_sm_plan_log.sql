-- Every time the plan of a task is moved, what it was before and what it is now: the week, the day, the posting day, the hand-over day.
-- Later this tells how late a stage really was, also when its plan was moved on the way. The page shows nothing of it, and it does not say who did it.
-- Written by the database itself, so it does not matter whether the change came from Schedule, Notion or Claude. A new table only; safe to run again.
create table if not exists public.sm_plan_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  task_id text not null,
  content_id text not null,
  stage text not null,
  was jsonb not null,
  now jsonb not null,
  done boolean not null default false          -- it was finished already when its plan was moved
);
create index if not exists sm_plan_log_task on public.sm_plan_log (task_id, id);
alter table public.sm_plan_log enable row level security;
revoke all on public.sm_plan_log from public, anon, authenticated;
grant select, insert, update, delete on public.sm_plan_log to service_role;

create or replace function public.sm_plan_keep() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sm_plan_log (task_id, content_id, stage, was, now, done) values (new.id, coalesce(new.content_id, 'c_' || new.id), new.stage,
    jsonb_build_object('month', old.month, 'week', old.week, 'work_date', old.work_date, 'post_date', old.post_date, 'asset_date', old.asset_date),
    jsonb_build_object('month', new.month, 'week', new.week, 'work_date', new.work_date, 'post_date', new.post_date, 'asset_date', new.asset_date),
    coalesce(new.done, false) or (new.stage = 'shoot' and coalesce(new.shot, false)));
  return null;
end $$;
revoke all on function public.sm_plan_keep() from public, anon, authenticated;
drop trigger if exists sm_plan_keep on public.sm_tasks;
create trigger sm_plan_keep after update on public.sm_tasks for each row
  when ((old.month, old.week, old.work_date, old.post_date, old.asset_date) is distinct from (new.month, new.week, new.work_date, new.post_date, new.asset_date))
  execute function public.sm_plan_keep();
