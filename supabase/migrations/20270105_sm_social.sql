-- Insights: the accounts of each project on social media, their posts and their numbers. Six new tables, four functions.
-- Changes nothing that is there already. Safe to run again.
-- Everybody on the list reads the accounts, posts and numbers. What lets us in at Meta (keys, doors) is read by nobody but the cloud function.
create table if not exists public.sm_social_accounts (
  id text primary key check (id ~ '^(fb|ig|tiktok|xhs|douyin):[A-Za-z0-9_.-]{1,80}$'),
  platform text not null check (platform in ('fb', 'ig', 'tiktok', 'xhs', 'douyin')),
  brand text not null,                          -- the project it belongs to; one account, one project
  name text not null default '',
  handle text not null default '',
  picture text not null default '',
  url text not null default '',
  state text not null default 'ok' check (state in ('ok', 'again', 'off')),   -- again: it has to be linked once more. off: taken off, the numbers stay
  note text not null default '',                -- what the platform said about it, in words for people
  added_at timestamptz not null default now(),
  read_at timestamptz,                          -- when everything of it was read
  tried_at timestamptz,                         -- when it had its last turn, whatever came of it
  listed_at timestamptz,                        -- when everything it ever posted was listed; from then on ninety days are enough
  totals jsonb not null default '{}'::jsonb check (jsonb_typeof(totals) = 'object' and octet_length(totals::text) <= 2000)   -- posts: how many there are, as the platform counts them
);
create table if not exists public.sm_social_posts (
  id text primary key,                          -- the platform and its own number: ig:1789…
  account text not null references public.sm_social_accounts(id) on delete cascade,
  kind text not null default 'single' check (kind in ('reel', 'single', 'carousel', 'video')),   -- the formats of the cards; video: one that is no Reels
  text text not null default '',
  url text not null default '',
  thumb text not null default '',
  posted_at timestamptz not null,
  numbers jsonb not null default '{}'::jsonb check (jsonb_typeof(numbers) = 'object' and octet_length(numbers::text) <= 4000),
  read_at timestamptz,
  gone boolean not null default false,          -- deleted on the platform; the last numbers stay
  cid text not null default '',                 -- the content it is linked to
  nots text[] not null default '{}'             -- contents somebody said it is not
);
create index if not exists sm_social_posts_account on public.sm_social_posts (account, posted_at desc);
create index if not exists sm_social_posts_cid on public.sm_social_posts (cid) where cid <> '';
create table if not exists public.sm_social_days (
  id text primary key,                          -- account and day
  account text not null references public.sm_social_accounts(id) on delete cascade,
  day date not null,
  numbers jsonb not null default '{}'::jsonb check (jsonb_typeof(numbers) = 'object' and octet_length(numbers::text) <= 4000),
  read_at timestamptz                           -- when the platform was asked for this day; empty while only the followers are known
);
create index if not exists sm_social_days_account on public.sm_social_days (account, day desc);
create table if not exists public.sm_social_state (id int primary key default 1 check (id = 1), running_since timestamptz, last_ok_at timestamptz, last_try_at timestamptz, last_error text);
insert into public.sm_social_state (id) values (1) on conflict (id) do nothing;
-- keys: what reads one account. doors: what lists the accounts somebody manages, so that the next project does not ask them to sign in again.
create table if not exists public.sm_social_keys (account text primary key references public.sm_social_accounts(id) on delete cascade, token text not null, email text not null, made_at timestamptz not null default now());
create table if not exists public.sm_social_doors (email text primary key references public.sm_allowed_users(email) on update cascade on delete cascade, token text not null, name text not null default '', until timestamptz, made_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['sm_social_accounts', 'sm_social_posts', 'sm_social_days', 'sm_social_state', 'sm_social_keys', 'sm_social_doors'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  -- The role is looked up once for a question, not once for every line: there are many days.
  foreach t in array array['sm_social_accounts', 'sm_social_posts', 'sm_social_days', 'sm_social_state'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.sm_current_role()) is not null)', t || '_read', t);
  end loop;
end $$;

-- Linking a post to a card is for whoever may edit, and touches nothing else of the post. p_not: a content it is not.
create or replace function public.sm_social_card(p_post text, p_cid text, p_not text default '') returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.sm_current_role(), '') not in ('admin', 'editor') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if coalesce(p_cid, '') <> '' and not exists (select 1 from public.sm_tasks t where coalesce(t.content_id, 'c_' || t.id) = p_cid) then raise exception 'That content is not there any more' using errcode = 'P0002'; end if;
  update public.sm_social_posts set cid = coalesce(p_cid, ''), nots = case when coalesce(p_not, '') = '' or p_not = any(nots) then array_remove(nots, nullif(p_cid, '')) else (array_append(nots, p_not))[greatest(1, cardinality(nots) - 18):] end where id = p_post;
  if not found then raise exception 'That post is not there any more' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.sm_social_card(text, text, text) from public, anon;
grant execute on function public.sm_social_card(text, text, text) to authenticated;

-- One run at a time; one that died lets go after three minutes.
create or replace function public.sm_social_lock() returns boolean language plpgsql set search_path = public as $$
begin
  update public.sm_social_state set running_since = now(), last_try_at = now() where id = 1 and (running_since is null or running_since < now() - interval '3 minutes');
  return found;
end $$;
create or replace function public.sm_social_unlock(p_error text) returns void language plpgsql set search_path = public as $$
begin
  update public.sm_social_state set running_since = null, last_error = nullif(p_error, ''), last_ok_at = case when coalesce(p_error, '') = '' then now() else last_ok_at end where id = 1;
end $$;
-- Is this the timer? Its key is made on the day of the launch and lives in Vault only.
create or replace function public.sm_social_cron_ok(key text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce(key, '') <> '' and exists (select 1 from vault.decrypted_secrets s where s.name = 'social_cron_key' and s.decrypted_secret = key);
end $$;
revoke all on function public.sm_social_lock(), public.sm_social_unlock(text), public.sm_social_cron_ok(text) from public, anon, authenticated;
grant execute on function public.sm_social_lock(), public.sm_social_unlock(text), public.sm_social_cron_ok(text) to service_role;

-- Not an admin any more: the way to the accounts that person manages goes at once. The accounts that are linked stay linked: they belong to the team.
create or replace function public.sm_social_off() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sm_social_doors where email = new.email;
  return null;
end $$;
revoke all on function public.sm_social_off() from public, anon, authenticated;
drop trigger if exists sm_social_off on public.sm_allowed_users;
create trigger sm_social_off after update of role on public.sm_allowed_users for each row when (new.role <> 'admin') execute function public.sm_social_off();
