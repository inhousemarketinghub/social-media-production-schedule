-- More than one Specialist, step 1. lead: the Owner of a content, on each of its cards: the Notion person "does it myself" means there.
-- sm_who: who each account is in Notion, written by the sync's cloud function only. With "mustLink" in the settings, somebody Notion does not know
-- gets nothing from the database; an admin always does, so that the rule can be switched off again. Safe to run again.
alter table public.sm_tasks add column if not exists lead text not null default '';
-- Once: a card without an Owner gets the Specialist, the one chosen in Settings or else the one the page would find by name.
do $$ declare who text; begin
  who := coalesce(nullif((select m.value->>'specialistId' from public.sm_meta m where m.key = 'settings'), ''), (select p.id from public.sm_notion_people p where lower(btrim(p.name)) = 'yiwen' order by p.id limit 1), '');
  if coalesce(who, '') <> '' then update public.sm_tasks set lead = who where lead = ''; end if;
end $$;

create table if not exists public.sm_who (
  email text primary key references public.sm_allowed_users(email) on update cascade on delete cascade,
  person text not null,
  linked boolean not null default false,
  seen_at timestamptz not null default now()
);
alter table public.sm_who enable row level security;
revoke all on public.sm_who from anon, authenticated;
grant select on public.sm_who to authenticated;
-- The cloud function writes it with its own key: by a right of its own, not by a default of the project.
grant select, insert, update, delete on public.sm_who to service_role;
drop policy if exists sm_who_read on public.sm_who;
create policy sm_who_read on public.sm_who for select to authenticated using (email = lower(coalesce(auth.jwt()->>'email', '')) or public.sm_current_role() = 'admin');

create or replace function public.sm_must_link() returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select m.value->'mustLink' = 'true'::jsonb from public.sm_meta m where m.key = 'settings'), false)
$$;
-- As before, with one line more: the rule keeps out whoever Notion does not know, except an admin.
create or replace function public.sm_current_role() returns text language sql stable security definer set search_path to 'public' as $$
  select case when u.role = 'off' then null
    when u.role <> 'admin' and public.sm_must_link() and not exists (select 1 from public.sm_who w where w.email = u.email) then null
    when not public.sm_by_claude() then u.role
    when not public.sm_claude_since(c.asked_at) then null
    when c.access = 'edit' and u.role in ('admin', 'editor') then 'editor'
    when c.access in ('view', 'edit') then 'viewer' end
  from public.sm_allowed_users u left join public.sm_claude_access c on c.email = u.email
  where u.email = lower(coalesce(auth.jwt()->>'email', ''))
$$;
-- What the page needs to know before it shows anything: the place on the list, whether the rule is on, and whether Notion knows this account.
create or replace function public.sm_gate() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'role', coalesce((select case when u.role = 'off' then '' else u.role end from public.sm_allowed_users u where u.email = lower(coalesce(auth.jwt()->>'email', ''))), ''),
    'must', public.sm_must_link(),
    'known', exists (select 1 from public.sm_who w where w.email = lower(coalesce(auth.jwt()->>'email', ''))))
$$;
-- Who this account is in Notion, '' when Notion does not know.
create or replace function public.sm_me() returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select w.person from public.sm_who w where w.email = lower(coalesce(auth.jwt()->>'email', ''))), '')
$$;
revoke all on function public.sm_must_link(), public.sm_gate(), public.sm_me() from public, anon;
grant execute on function public.sm_must_link(), public.sm_gate(), public.sm_me() to authenticated;

-- The rule is switched on only by an admin Notion knows: otherwise the one who switched it on could be the first one kept out of the schedule.
create or replace function public.sm_settings_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.key = 'settings' and coalesce(new.value->'mustLink', 'false'::jsonb) = 'true'::jsonb and coalesce(old.value->'mustLink', 'false'::jsonb) <> 'true'::jsonb
    and public.sm_me() = '' then raise exception 'Link Notion yourself first' using errcode = '42501'; end if;
  /* Only people signed in are asked: the cloud's own work has no name. */
  if (old.key <> 'settings' and new.key <> 'settings') or current_user <> 'authenticated' or public.sm_current_role() = 'admin' then return new; end if;
  if old.key <> new.key then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  new.value := (old.value - 'planned') || case when new.value ? 'planned' then jsonb_build_object('planned', new.value->'planned') else '{}'::jsonb end;
  return new;
end $$;
revoke all on function public.sm_settings_guard() from public, anon;

-- Everybody on the list, for the admin: now also whether Notion knows them. Another answer needs the function made anew.
drop function if exists public.sm_people();
create function public.sm_people() returns table (email text, role text, name text, signed_in boolean, claude text, notion boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  if public.sm_current_role() is distinct from 'admin' then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select u.email, u.role, coalesce(nullif(btrim(a.raw_user_meta_data->>'full_name'), ''), nullif(btrim(a.raw_user_meta_data->>'name'), ''), '')::text, a.last_sign_in_at is not null, coalesce(c.access, 'no'),
      exists (select 1 from public.sm_who w where w.email = u.email)
    from public.sm_allowed_users u left join auth.users a on lower(a.email) = u.email left join public.sm_claude_access c on c.email = u.email
    where u.role <> 'off' order by u.added_at, u.email;
end $$;
revoke all on function public.sm_people() from public, anon;
grant execute on function public.sm_people() to authenticated;
