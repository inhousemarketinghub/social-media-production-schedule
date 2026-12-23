-- Phone reminders (plan 5 of 5): two new tables, one function, and a note to the admin when feedback comes in.
-- Changes nothing that is there already. Safe to run again. Needs 20261221_sm_feedback.sql.
-- Nobody reads or writes these tables from the page; only the cloud function "reminders" (service_role) does.

-- One row: the key our messages are signed with. The function makes it on first use; nobody has to type or see it.
create table if not exists public.sm_push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);

-- Every phone that has the reminders switched on.
create table if not exists public.sm_push_phones (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),     -- who is signed in on it
  label text not null check (char_length(label) between 1 and 40),
  endpoint text not null unique check (endpoint like 'https://%' and char_length(endpoint) <= 1500),
  p256dh text not null,                                 -- the two keys that seal a message for this phone only
  auth text not null,
  created_at timestamptz not null default now(),
  said_on date not null default '2000-01-01',           -- the last day it got the message of the day
  last_ok_at timestamptz,
  last_error text                                       -- why the last message did not arrive, in the words of the phone's maker
);
create index if not exists sm_push_phones_email on public.sm_push_phones (email);

do $$ declare t text; begin
  foreach t in array array['sm_push_keys', 'sm_push_phones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- Is this the timer calling, or the database itself? Their key was made on the day of the launch and lives in Vault only.
create or replace function public.sm_push_cron_ok(key text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce(key, '') <> '' and exists (select 1 from vault.decrypted_secrets s where s.name = 'reminders_cron_key' and s.decrypted_secret = key);
end $$;
revoke all on function public.sm_push_cron_ok(text) from public, anon, authenticated;
grant execute on function public.sm_push_cron_ok(text) to service_role;

-- New feedback: tell the phones of the admin. Whatever goes wrong here, the feedback itself is always saved.
create or replace function public.sm_feedback_push() returns trigger language plpgsql security definer set search_path = '' as $$
declare word text;
begin
  begin
    select s.decrypted_secret into word from vault.decrypted_secrets s where s.name = 'reminders_cron_key';
    if word is not null and exists (select 1 from public.sm_push_phones) then
      perform net.http_post(
        url := 'https://annzpzubmtrzmejgbqjk.supabase.co/functions/v1/reminders',
        body := jsonb_build_object('action', 'feedback', 'id', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', word),
        timeout_milliseconds := 60000);
    end if;
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function public.sm_feedback_push() from public, anon, authenticated;
drop trigger if exists sm_feedback_push on public.sm_feedback;
create trigger sm_feedback_push after insert on public.sm_feedback for each row execute function public.sm_feedback_push();
