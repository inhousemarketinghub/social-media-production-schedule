-- Foundation for Notion sync, calendar and reminders (plan 2 of 5).
-- Adds two columns to sm_tasks and changes nothing else. Safe to run again.
--   work_date  the optional day a Shoot / Edit / Design task gets done; shoots on the same day are filmed together
--   people     who does it besides the Specialist (owner still says whether the Specialist takes part)
alter table public.sm_tasks add column if not exists work_date date;
alter table public.sm_tasks add column if not exists people text[] not null default '{}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'sm_tasks_people_size') then
    alter table public.sm_tasks add constraint sm_tasks_people_size
      check (cardinality(people) <= 20 and char_length(array_to_string(people, '')) <= 1000);
  end if;
end $$;
