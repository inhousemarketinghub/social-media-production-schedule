-- Google Calendar: who linked theirs, and which event belongs to which shoots. Two new tables, one trigger.
-- Changes nothing that is there already. Safe to run again.
-- Nobody signed in reads or writes either of them, the admin included: only the cloud function (service_role) does.
create table if not exists public.sm_calendar_links (
  email text primary key references public.sm_allowed_users(email) on update cascade on delete cascade,
  google text not null,                       -- whose calendar: the address of the Google account
  refresh text not null,                      -- lets the function in. Worth nothing without the secret Google gave this app
  linked_at timestamptz not null default now()
);
create table if not exists public.sm_calendar_events (
  id text primary key check (id ~ '^[a-v0-9]{5,64}$'),                 -- the same as in Google
  email text not null references public.sm_allowed_users(email) on update cascade on delete cascade,
  google text not null,                       -- the calendar it is in
  day date not null,
  tasks text[] not null,                      -- the shoots it is about
  value jsonb not null default '{}'::jsonb check (jsonb_typeof(value) = 'object' and octet_length(value::text) <= 20000),
  updated_at timestamptz not null default now()
);
create index if not exists sm_calendar_events_day on public.sm_calendar_events (day);
create index if not exists sm_calendar_events_email on public.sm_calendar_events (email);

alter table public.sm_calendar_links enable row level security;
alter table public.sm_calendar_events enable row level security;
revoke all on public.sm_calendar_links, public.sm_calendar_events from public, anon, authenticated;
grant select, insert, update, delete on public.sm_calendar_links, public.sm_calendar_events to service_role;

-- Taken off the list, or only looking on from now on: the way into that calendar goes at once.
create or replace function public.sm_calendar_off() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sm_calendar_links where email = new.email;
  return null;
end $$;
revoke all on function public.sm_calendar_off() from public, anon, authenticated;
drop trigger if exists sm_calendar_off on public.sm_allowed_users;
create trigger sm_calendar_off after update of role on public.sm_allowed_users for each row when (new.role in ('off', 'viewer')) execute function public.sm_calendar_off();
