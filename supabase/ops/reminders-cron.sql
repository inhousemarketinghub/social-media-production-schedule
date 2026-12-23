-- Run once, on the day of the launch, after the migration and after the function reminders is up. Safe to run again.
-- It makes a random key for the timer and puts it in Vault. Nobody has to type or see it.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'reminders_cron_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'reminders_cron_key');
  end if;
end $$;
-- Every day at 0:00 in London time without summer time, which is 8:00 in Kuala Lumpur, and only when a phone is switched on.
-- Again at 8:10, for phones that could not be reached at 8:00. Whoever has the message already does not get it twice.
select cron.schedule('reminders', '0,10 0 * * *', $job$
  select net.http_post(
    url := 'https://annzpzubmtrzmejgbqjk.supabase.co/functions/v1/reminders',
    body := '{"action":"daily"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_key')),
    timeout_milliseconds := 150000)
  where exists (select 1 from public.sm_push_phones);
$job$);
-- To stop it: select cron.unschedule('reminders');
