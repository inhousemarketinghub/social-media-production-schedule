-- Status and Format of a content, on each of its cards. phase: what somebody said about it that no step tells: '' (not planned), 'planned',
-- and from Notion 'producing' or 'ready'. planned_at: when it was planned. format: 'Static Post - Single Image' when it is one.
-- pages_since: pages made in Notion from this moment on become contents here; older ones are left alone.
-- New columns only; changes nothing that is there. Safe to run again.
alter table public.sm_tasks add column if not exists phase text not null default '';
alter table public.sm_tasks add column if not exists planned_at timestamptz;
alter table public.sm_tasks add column if not exists format text not null default '';
alter table public.sm_notion_state add column if not exists pages_since timestamptz not null default now();
