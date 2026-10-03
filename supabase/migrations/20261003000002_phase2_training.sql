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
