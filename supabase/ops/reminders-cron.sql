-- Run once, on the day of the launch, after the migration and after the function reminders is up. Safe to run again.
-- It makes a random key for the timer and puts it in Vault. Nobody has to type or see it.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'reminders_cron_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'reminders_cron_key');
  end if;
end $$;
-- Every ten minutes from 6:00 to 12:50 in Kuala Lumpur (this clock is London without summer time), and only when a phone is switched on.
-- Everyone chooses their own time in Settings, 8:00 when they did not. Whoever has the message already does not get it twice.
select cron.schedule('reminders', '*/10 22,23,0-4 * * *', $job$
  select net.http_post(
    url := 'https://annzpzubmtrzmejgbqjk.supabase.co/functions/v1/reminders',
    body := '{"action":"daily"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_key')),
    timeout_milliseconds := 150000)
  where exists (select 1 from public.sm_push_phones);
$job$);
-- To stop it: select cron.unschedule('reminders');
