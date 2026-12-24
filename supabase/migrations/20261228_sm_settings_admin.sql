-- Brands and planning are changed by admins only. One new function, one trigger, two rules; no row is changed. Safe to run again.
-- The ticks for a planned month live in the same row and stay everybody's who may edit. So an editor's save is not refused: only the ticks are taken from it.
create or replace function public.sm_settings_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  /* Only people signed in are asked: the cloud's own work has no name. */
  if (old.key <> 'settings' and new.key <> 'settings') or current_user <> 'authenticated' or public.sm_current_role() = 'admin' then return new; end if;
  if old.key <> new.key then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  new.value := (old.value - 'planned') || case when new.value ? 'planned' then jsonb_build_object('planned', new.value->'planned') else '{}'::jsonb end;
  return new;
end $$;
revoke all on function public.sm_settings_guard() from public, anon;
drop trigger if exists sm_settings_guard on public.sm_meta;
create trigger sm_settings_guard before update on public.sm_meta for each row execute function public.sm_settings_guard();

drop policy if exists sm_settings_admin_insert on public.sm_meta;
create policy sm_settings_admin_insert on public.sm_meta as restrictive for insert to authenticated with check (key <> 'settings' or public.sm_current_role() = 'admin');
drop policy if exists sm_settings_admin_delete on public.sm_meta;
create policy sm_settings_admin_delete on public.sm_meta as restrictive for delete to authenticated using (key <> 'settings' or public.sm_current_role() = 'admin');
