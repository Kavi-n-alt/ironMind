# IronMind SQL Migrations (Phase 1)

Run these scripts **in order** inside your Supabase Dashboard → **SQL Editor**:

1. `001_init_schema.sql` — creates `profiles`, `modules`, `rep_logs`, and temporary `demo_reps`.
2. `002_seed_modules.sql` — seeds 3 daily `Software Engineer` modules (`Warm-up`, `Working Set`, `PR`).
3. `003_phase3_auth_rls.sql` — adds the `on_auth_user_created` profile trigger, tightens RLS for authenticated users only, and drops `demo_reps` + temporary anon policies.

## Security & Dev Policy Notes

- `profiles` & `rep_logs`: RLS is enabled and scoped strictly to `authenticated` users where `auth.uid() = id` / `auth.uid() = user_id`.
- `modules`: RLS is enabled with read-only public access (`SELECT` where `is_active = true`).
- `demo_reps`: **TEMPORARY** pre-auth table for Phases 1–2 while the FastAPI backend uses the `anon` key. It enables two explicitly named dev-only policies:
  - `TEMP_DEV_demo_reps_select_anon`
  - `TEMP_DEV_demo_reps_insert_anon`

### Phase 3 Lock-Down Checklist
Before shipping to production (in Phase 3 once Supabase Auth is wired):
```sql
drop policy if exists "TEMP_DEV_demo_reps_select_anon" on public.demo_reps;
drop policy if exists "TEMP_DEV_demo_reps_insert_anon" on public.demo_reps;
drop table if exists public.demo_reps;
```
And set `SUPABASE_REP_TABLE=rep_logs` with user JWT forwarding.
