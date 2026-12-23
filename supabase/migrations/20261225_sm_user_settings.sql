-- "My view": how each person wants to see the schedule (colours, stage icons, the calendar). One new table.
-- Changes nothing that is there already. Safe to run again.
-- Everyone reads and writes their own row only. Taken off the access list, the row goes along.
create table if not exists public.sm_user_settings (
  email text primary key references public.sm_allowed_users(email) on update cascade on delete cascade,
  value jsonb not null check (jsonb_typeof(value) = 'object' and octet_length(value::text) <= 500000),   -- six small icons of one's own fit in
  updated_at timestamptz not null default now()
);
alter table public.sm_user_settings enable row level security;
revoke all on public.sm_user_settings from anon, authenticated;
grant select, insert, update on public.sm_user_settings to authenticated;
-- The reminders look up at what time each person wants theirs.
grant select on public.sm_user_settings to service_role;

drop policy if exists sm_user_settings_own on public.sm_user_settings;
create policy sm_user_settings_own on public.sm_user_settings for all to authenticated
  using (email = lower(coalesce(auth.jwt()->>'email', '')) and public.sm_current_role() is not null)
  with check (email = lower(coalesce(auth.jwt()->>'email', '')) and public.sm_current_role() is not null);
