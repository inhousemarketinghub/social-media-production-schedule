-- Only for tests/sql.test.mjs: a small stand-in for the live project before the migrations in this folder.
-- The tables, access rules and default grants copy what the live database had on 2026-12-21; auth, storage and
-- vault are cut down to what the migrations touch. Never run this on the live project.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create publication supabase_realtime;

create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb, last_sign_in_at timestamptz);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid, created_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;

create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, created_at timestamptz default now());
alter table storage.objects enable row level security; grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;

create schema vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text not null);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text) returns uuid language sql as $$ insert into vault.secrets(name, secret) values (new_name, new_secret) returning id $$;

create table public.sm_allowed_users (email text primary key, role text not null default 'editor' check (role in ('admin', 'editor', 'viewer')), added_at timestamptz default now());
create table public.sm_meta (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table public.sm_tasks (id text primary key, month text not null, week int not null, stage text not null, brand text not null default '', item text not null, title text not null default '',
  owner text not null default 'personal', days numeric not null default 0, cycle text, note text not null default '', done boolean not null default false, updated_at timestamptz not null default now(),
  post_date date, content_id text, shot boolean not null default false, shot_at timestamptz, done_at timestamptz);
create function public.sm_current_role() returns text language sql stable security definer set search_path to 'public' as $$ select role from public.sm_allowed_users where email = lower(coalesce(auth.jwt()->>'email', '')) $$;
create function public.sm_can_login(p_email text) returns boolean language sql stable security definer set search_path to 'public' as $$ select exists(select 1 from public.sm_allowed_users where email = lower(p_email)) $$;
alter table public.sm_allowed_users enable row level security; alter table public.sm_meta enable row level security; alter table public.sm_tasks enable row level security;
create policy sm_users_admin on public.sm_allowed_users for all to authenticated using (public.sm_current_role() = 'admin') with check (public.sm_current_role() = 'admin');
create policy sm_users_read_self on public.sm_allowed_users for select to authenticated using (email = lower(coalesce(auth.jwt()->>'email', '')));
create policy sm_tasks_read on public.sm_tasks for select to authenticated using (public.sm_current_role() is not null);
create policy sm_tasks_write on public.sm_tasks for all to authenticated using (public.sm_current_role() in ('admin', 'editor')) with check (public.sm_current_role() in ('admin', 'editor'));
create policy sm_meta_read on public.sm_meta for select to authenticated using (public.sm_current_role() is not null);
create policy sm_meta_write on public.sm_meta for all to authenticated using (public.sm_current_role() in ('admin', 'editor')) with check (public.sm_current_role() in ('admin', 'editor'));
alter publication supabase_realtime add table public.sm_tasks, public.sm_meta;

insert into public.sm_tasks(id, content_id, month, week, stage, brand, item, title, days, post_date) values
  ('old-1', 'c-old', '2026-12', 3, 'shoot', 'dc', 'Reels 1', 'Ep 1', 1, '2026-12-29'), ('old-2', 'c-old', '2026-12', 4, 'post', 'dc', 'Reels 1', 'Ep 1', 0, '2026-12-29');
