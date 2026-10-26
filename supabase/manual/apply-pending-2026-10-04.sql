-- Paste into Supabase Dashboard > SQL Editor > Run (project rdwgsvfsazcmtuflcond).
-- Applies the pending Phase 2 + 3 migrations and records them, so `supabase db push` skips them later.
-- Safe to run once; it stops if they were already applied.
begin;

do $$ begin
  if exists (select 1 from supabase_migrations.schema_migrations where version in ('20261003000002', '20261004000001')) then
    raise exception 'Already applied - nothing to do.';
  end if;
end $$;

-- ===== 20261003000002_phase2_training =====
-- Phase 2: state the training engine and workout player need.

-- Timed-hold targets and earned extra sets (see src/engine/types.ts ExerciseState).
alter table public.user_exercise_state
  add column target_seconds integer check (target_seconds > 0),
  add column extra_sets integer not null default 0 check (extra_sets between 0 and 5);

-- Which day of the programme week comes next (1-based).
alter table public.user_programmes
  add column next_day_index integer not null default 1 check (next_day_index >= 1);

-- The session actually planned for this workout after readiness/deload/swap
-- adjustments, so a workout can be resumed and reviewed exactly as it was.
alter table public.workout_logs
  add column plan jsonb;

-- Reading a user's history per exercise (progress charts, deload checks).
create index set_logs_exercise_idx on public.set_logs (user_id, exercise_id, created_at);
create index plan_changes_user_idx on public.plan_changes (user_id, created_at desc);

insert into supabase_migrations.schema_migrations (version, name) values ('20261003000002', 'phase2_training');

-- ===== 20261004000001_phase3_learning =====
-- Phase 3: lesson quiz results.

create table public.lesson_progress (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  best_score integer not null check (best_score >= 0),
  questions integer not null check (questions > 0),
  completed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, lesson_id),
  check (best_score <= questions)
);

create trigger lesson_progress_updated_at before insert or update on public.lesson_progress
  for each row execute function public.set_updated_at();
create index lesson_progress_sync_idx on public.lesson_progress (user_id, updated_at);

alter table public.lesson_progress enable row level security;
create policy "own rows: select" on public.lesson_progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.lesson_progress for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.lesson_progress for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.lesson_progress for delete to authenticated
  using (user_id = (select auth.uid()));

-- The AI coach rate limit counts a user's own messages per day.
create index coach_messages_rate_idx on public.coach_messages (user_id, role, created_at);

insert into supabase_migrations.schema_migrations (version, name) values ('20261004000001', 'phase3_learning');

-- ---------------------------------------------------------------------------
-- 20261007000001_app_config: remote feature flags (camera form coach beta)
-- ---------------------------------------------------------------------------
-- Remote app configuration and feature flags (e.g. the camera form coach beta).
-- Readable by every signed-in user; only the service role / dashboard writes it.

create table public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create trigger app_config_updated_at before update on public.app_config
  for each row execute function public.set_updated_at();

alter table public.app_config enable row level security;
create policy "config is readable by signed-in users" on public.app_config
  for select to authenticated using (true);

-- Camera form coach: beta, on by default; switch off here to disable it everywhere.
insert into public.app_config (key, value)
values ('form_coach', '{"enabled": true}')
on conflict (key) do nothing;

insert into supabase_migrations.schema_migrations (version, name) values ('20261007000001', 'app_config');

commit;
