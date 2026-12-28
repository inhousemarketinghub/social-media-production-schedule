-- The picture of a person as Notion has it: its web address, '' when they have none there. Shown beside the name where people are picked.
-- One new column; changes nothing that is there. Safe to run again.
alter table public.sm_notion_people add column if not exists avatar text not null default '';
