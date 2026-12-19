-- IronMind Phase 1: Initial Schema Migration
-- Run this first in the Supabase SQL Editor (Project -> SQL Editor -> New query).
--
-- IMPORTANT (Phase 3 Security Lock-Down):
--   * `profiles`, `modules`, and `rep_logs` are created with RLS enabled and
--     production-oriented user-scoped policies.
--   * `demo_reps` is a TEMPORARY pre-auth table used ONLY during Phases 1-2
--     while the FastAPI backend connects with the Supabase `anon` key.
--     It has explicit dev-only anon read/insert policies labeled below.
--     In Phase 3 (once Supabase Auth is wired), DROP `demo_reps` or remove its
--     anon policies immediately.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. profiles (1:1 with auth.users, populated in Phase 3)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    target_role text not null default 'Software Engineer'
        check (target_role in ('Software Engineer', 'Data Analyst', 'AI Engineer')),
    confidence_score integer not null default 15
        check (confidence_score between 0 and 100),
    current_streak integer not null default 0
        check (current_streak >= 0),
    longest_streak integer not null default 0
        check (longest_streak >= 0),
    last_rep_date date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
    on public.profiles for select
    to authenticated
    using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
    on public.profiles for insert
    to authenticated
    with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
    on public.profiles for update
    to authenticated
    using (auth.uid() = id)
    with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 2. modules (daily skill sets: Watch -> Read -> Implement)
-- ---------------------------------------------------------------------------
create table if not exists public.modules (
    id text primary key,
    role text not null
        check (role in ('Software Engineer', 'Data Analyst', 'AI Engineer')),
    day integer not null check (day > 0),
    difficulty text not null
        check (difficulty in ('Warm-up', 'Working Set', 'PR')),
    title text not null,
    estimated_minutes integer not null default 15 check (estimated_minutes > 0),
    video_url text not null,
    cheat_sheet jsonb not null default '[]'::jsonb,
    task_prompt text not null,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    unique (role, day)
);

alter table public.modules enable row level security;

-- Modules are public read-only curriculum content.
drop policy if exists "modules_select_public" on public.modules;
create policy "modules_select_public"
    on public.modules for select
    to anon, authenticated
    using (is_active = true);

-- ---------------------------------------------------------------------------
-- 3. rep_logs (production user-scoped submissions & AI reviews — Phase 3+)
-- ---------------------------------------------------------------------------
create table if not exists public.rep_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    module_id text references public.modules(id) on delete set null,
    role text not null
        check (role in ('Software Engineer', 'Data Analyst', 'AI Engineer')),
    energy_mode text not null
        check (energy_mode in ('Low Energy', 'Normal', 'Beast Mode')),
    task_prompt text not null,
    user_code text not null,
    verdict text not null default 'UNKNOWN'
        check (verdict in ('PASS', 'RETRY', 'UNKNOWN')),
    feedback text not null,
    confidence_after integer not null check (confidence_after between 0 and 100),
    created_at timestamptz not null default now()
);

create index if not exists idx_rep_logs_user_created
    on public.rep_logs (user_id, created_at desc);

alter table public.rep_logs enable row level security;

drop policy if exists "rep_logs_select_own" on public.rep_logs;
create policy "rep_logs_select_own"
    on public.rep_logs for select
    to authenticated
    using (auth.uid() = user_id);

drop policy if exists "rep_logs_insert_own" on public.rep_logs;
create policy "rep_logs_insert_own"
    on public.rep_logs for insert
    to authenticated
    with check (auth.uid() = user_id);

drop policy if exists "rep_logs_update_own" on public.rep_logs;
create policy "rep_logs_update_own"
    on public.rep_logs for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

drop policy if exists "rep_logs_delete_own" on public.rep_logs;
create policy "rep_logs_delete_own"
    on public.rep_logs for delete
    to authenticated
    using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4. demo_reps (TEMPORARY pre-auth local dev table — Phases 1-2 ONLY)
--    WARNING: Remove or revoke these anon policies before production / Phase 3.
-- ---------------------------------------------------------------------------
create table if not exists public.demo_reps (
    id uuid primary key default gen_random_uuid(),
    module_id text references public.modules(id) on delete set null,
    role text not null default 'Software Engineer'
        check (role in ('Software Engineer', 'Data Analyst', 'AI Engineer')),
    energy_mode text not null default 'Normal'
        check (energy_mode in ('Low Energy', 'Normal', 'Beast Mode')),
    task_prompt text not null,
    user_code text not null,
    verdict text not null default 'UNKNOWN'
        check (verdict in ('PASS', 'RETRY', 'UNKNOWN')),
    feedback text not null,
    confidence_after integer not null check (confidence_after between 0 and 100),
    created_at timestamptz not null default now()
);

create index if not exists idx_demo_reps_created
    on public.demo_reps (created_at desc);

alter table public.demo_reps enable row level security;

-- TEMPORARY DEV POLICY (Phase 1-2 only — DROP in Phase 3!):
drop policy if exists "TEMP_DEV_demo_reps_select_anon" on public.demo_reps;
create policy "TEMP_DEV_demo_reps_select_anon"
    on public.demo_reps for select
    to anon
    using (true);

-- TEMPORARY DEV POLICY (Phase 1-2 only — DROP in Phase 3!):
drop policy if exists "TEMP_DEV_demo_reps_insert_anon" on public.demo_reps;
create policy "TEMP_DEV_demo_reps_insert_anon"
    on public.demo_reps for insert
    to anon
    with check (true);
