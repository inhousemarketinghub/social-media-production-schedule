-- Run once, on the day of the launch, after the migration and after the function notion-sync is up. Safe to run again.
-- It makes a random key for the timer and puts it in Vault. Nobody has to type or see it.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'notion_cron_key') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'notion_cron_key');
  end if;
end $$;
-- Every minute, and only while the sync is switched on. Each one looks at both sides every few seconds until the next one starts.
select cron.schedule('notion-sync', '* * * * *', $job$
  select net.http_post(
    url := 'https://annzpzubmtrzmejgbqjk.supabase.co/functions/v1/notion-sync',
    body := '{"action":"watch"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'notion_cron_key')),
    timeout_milliseconds := 150000)
  where (select enabled from public.sm_notion_state where id = 1);
$job$);
-- The timer writes down every start. A week of that is enough.
select cron.schedule('timer-history', '17 19 * * *', $job$delete from cron.job_run_details where end_time < now() - interval '7 days'$job$);
-- To stop it: select cron.unschedule('notion-sync');
