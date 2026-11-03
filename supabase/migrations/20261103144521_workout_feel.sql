-- How a finished workout felt (summary screen). "hard" makes the next session lighter.
alter table public.workout_logs
  add column if not exists feel text check (feel in ('easy', 'right', 'hard'));
