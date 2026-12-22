-- Foundation for Notion sync, calendar and reminders (plan 2 of 5).
-- Adds three columns to sm_tasks and changes nothing else. Safe to run again.
--   work_date   the optional day a Design / Shoot / Edit task gets done
--   assignee    who does an outsourced task ('' = not decided yet)
--   shoot_group shoot tasks filmed in one session share this id
alter table public.sm_tasks add column if not exists work_date date;
alter table public.sm_tasks add column if not exists assignee text not null default '';
alter table public.sm_tasks add column if not exists shoot_group text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'sm_tasks_assignee_len') then
    alter table public.sm_tasks add constraint sm_tasks_assignee_len check (char_length(assignee) <= 100);
  end if;
end $$;
create index if not exists sm_tasks_shoot_group on public.sm_tasks (shoot_group) where shoot_group is not null;
