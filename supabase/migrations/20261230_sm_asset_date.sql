-- The day the raw files of a shoot are handed over, when somebody chose it. Empty: the page works it out, as before.
-- One new column on sm_tasks; changes nothing that is there. Safe to run again.
alter table public.sm_tasks add column if not exists asset_date date;
