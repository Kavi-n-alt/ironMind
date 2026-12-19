-- IronMind Phase 3: Auth Trigger, Strict RLS Hardening & Remove Temp Dev Table
-- Run AFTER 001_init_schema.sql and 002_seed_modules.sql in Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Auto-create a profiles row on every new Supabase Auth signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, display_name, target_role, confidence_score, current_streak, longest_streak)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
        'Software Engineer',
        15,
        0,
        0
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Harden RLS on profiles (strictly owner-only)
-- ---------------------------------------------------------------------------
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
-- 3. Harden RLS on modules (read-only for authenticated users; no anon write)
-- ---------------------------------------------------------------------------
alter table public.modules enable row level security;

drop policy if exists "modules_select_public" on public.modules;
drop policy if exists "modules_select_authenticated" on public.modules;
create policy "modules_select_authenticated"
    on public.modules for select
    to authenticated
    using (is_active = true);

-- ---------------------------------------------------------------------------
-- 4. Harden RLS on rep_logs (strictly owner-only CRUD)
-- ---------------------------------------------------------------------------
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
-- 5. Remove temporary pre-auth dev policies & demo_reps table
-- ---------------------------------------------------------------------------
drop policy if exists "TEMP_DEV_demo_reps_select_anon" on public.demo_reps;
drop policy if exists "TEMP_DEV_demo_reps_insert_anon" on public.demo_reps;
drop table if exists public.demo_reps;
