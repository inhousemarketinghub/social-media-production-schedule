-- A look every few seconds instead of a sync every five minutes. One new column and one new function; changes nothing that is there. Safe to run again.
-- What both sides looked like at the last sync: short numbers and page ids, nothing that can be read.
alter table public.sm_notion_state add column if not exists seen jsonb;

-- How the Schedule stands, in one word. Another word means that a card or the settings changed since. Empty while the sync is switched off.
-- Every single time counts and not only the latest, because each computer brings its own clock.
create or replace function public.sm_notion_look() returns text language sql stable set search_path = '' as $$
  select md5(coalesce((select string_agg(t.id || '@' || t.updated_at::text, ',' order by t.id) from public.sm_tasks t), '') || '|' || coalesce((select m.updated_at::text from public.sm_meta m where m.key = 'settings'), ''))
  from public.sm_notion_state s where s.id = 1 and s.enabled;
$$;
revoke all on function public.sm_notion_look() from public, anon, authenticated;
grant execute on function public.sm_notion_look() to service_role;
