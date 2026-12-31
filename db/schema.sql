-- ============================================================
-- TaskTrack v2 database schema (Supabase / Postgres)
-- Run this ONCE in Supabase Dashboard → SQL Editor → New query.
-- Safe to re-run: everything uses IF NOT EXISTS / OR REPLACE.
--
-- Design for future features:
--   * tasks.metadata (JSONB) stores extra parameters with NO migration
--   * tasks.tags, tasks.project_id are ready for projects/tags features
--   * new features add new tables (subtasks, reminders, ...) in db/
--     as separate numbered SQL files, e.g. db/002-subtasks.sql
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- profiles (one row per signed-up user) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

-- Auto-create a profile when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- tasks (ALL task parameters) ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'paused', 'completed')),
  due_date date,
  estimated_minutes integer not null default 0 check (estimated_minutes >= 0),
  tracked_seconds integer not null default 0 check (tracked_seconds >= 0),
  tags text[] not null default '{}',
  project_id uuid,                       -- future: projects feature
  metadata jsonb not null default '{}',  -- future: any extra parameters
  started_at timestamptz,
  last_started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- task_sessions (every work session, breaks excluded) ----------
create table if not exists public.task_sessions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null check (ended_at >= started_at),
  created_at timestamptz not null default now()
);

-- ---------- user_settings (theme etc., synced across devices) ----------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  settings jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- ---------- indexes ----------
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists sessions_task_idx on public.task_sessions (task_id);
create index if not exists sessions_user_idx on public.task_sessions (user_id, started_at);

-- ---------- updated_at trigger ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_touch on public.tasks;
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.user_settings;
create trigger settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- ============================================================
-- Row Level Security: each user can ONLY access their own rows.
-- This is what makes publishing the anon key safe.
-- ============================================================
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_sessions enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own sessions" on public.task_sessions;
create policy "own sessions" on public.task_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
