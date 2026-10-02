-- Sibrix Fit: per-user data. Every row belongs to exactly one auth user.
-- Rows use client-generated UUIDs so they can be created offline, and carry
-- updated_at (set by the server) + deleted_at (soft delete) for sync.

-- True when the calling user has given POPIA consent. Postgres, not the app,
-- decides whether health data may be stored. No argument on purpose: a user
-- can only ever ask about themselves.
create table public.consents (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('popia','disclaimer','health_screen')),
  version text not null,
  accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index consents_user_idx on public.consents (user_id, kind);

create or replace function public.has_popia_consent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.consents c
    where c.user_id = (select auth.uid())
      and c.kind = 'popia'
      and c.deleted_at is null
  );
$$;
revoke all on function public.has_popia_consent() from public, anon;
grant execute on function public.has_popia_consent() to authenticated;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  goal text check (goal in ('get_fit','build_strength','build_muscle','lose_fat','move_better')),
  level text check (level in ('beginner','intermediate','advanced')),
  equipment text[] not null default '{}',
  days_per_week integer check (days_per_week between 1 and 7),
  session_minutes integer check (session_minutes in (15,20,30,45,60)),
  -- Injuries / limits are health information: storing any requires POPIA consent (see RLS).
  injuries text[] not null default '{}',
  injury_notes text,
  language text not null default 'en' check (language in ('en','zu','xh','af','st')),
  data_mode text not null default 'standard' check (data_mode in ('standard','low')),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Create an empty profile for every new auth user (including anonymous guests).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.health_screens (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version text not null,
  answers jsonb not null,
  -- true if any PAR-Q answer was "yes": the app recommends seeing a doctor first.
  flagged boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.user_programmes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  programme_id uuid not null references public.programmes (id),
  started_on date not null,
  current_week integer not null default 1 check (current_week >= 1),
  status text not null default 'active' check (status in ('active','paused','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index user_programmes_one_active
  on public.user_programmes (user_id) where status = 'active' and deleted_at is null;

create table public.user_exercise_state (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  -- The variation the user currently does in this slot (bodyweight progressions).
  current_exercise_id uuid not null references public.exercises (id),
  working_load_kg numeric(6,2) check (working_load_kg >= 0),
  consecutive_misses integer not null default 0 check (consecutive_misses >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, exercise_id)
);

-- Every plan change the engine makes, with a reason the user can read.
-- reason_key + reason_params are rendered through i18n on the device.
create table public.plan_changes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id uuid references public.exercises (id),
  kind text not null,
  change jsonb not null,
  reason_key text not null,
  reason_params jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.user_skill_progress (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  mastery_level integer not null default 0 check (mastery_level between 0 and 3),
  unlocked_at timestamptz,
  mastered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, exercise_id)
);

create table public.readiness_checkins (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_date date not null,
  -- All three are 1-5 where 5 is best (soreness 5 = fresh, not sore).
  sleep smallint not null check (sleep between 1 and 5),
  soreness smallint not null check (soreness between 1 and 5),
  energy smallint not null check (energy between 1 and 5),
  score smallint generated always as (sleep + soreness + energy) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, checkin_date)
);

create table public.workout_logs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  programme_workout_id uuid references public.programme_workouts (id),
  user_programme_id uuid references public.user_programmes (id),
  readiness_checkin_id uuid references public.readiness_checkins (id),
  status text not null default 'in_progress'
    check (status in ('in_progress','completed','abandoned')),
  started_at timestamptz not null,
  completed_at timestamptz,
  duration_sec integer check (duration_sec >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.set_logs (
  id uuid primary key,
  -- Denormalised owner so RLS is a simple equality check (no join).
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_log_id uuid not null references public.workout_logs (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  set_index integer not null check (set_index >= 1),
  reps integer check (reps >= 0),
  seconds integer check (seconds >= 0),
  load_kg numeric(6,2) check (load_kg >= 0),
  rpe numeric(3,1) check (rpe between 1 and 10),
  completed boolean not null default true,
  pain_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index set_logs_workout_idx on public.set_logs (workout_log_id);

create table public.body_stats (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,2) check (weight_kg between 20 and 400),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.coach_messages (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.push_tokens (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios','android','web')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- updated_at trigger + (user_id, updated_at) index for incremental sync pulls.
-- The trigger also fires on insert so the sync cursor always uses server time,
-- never a (possibly wrong) phone clock.
do $$
declare t text;
begin
  foreach t in array array[
    'consents','profiles','health_screens','user_programmes','user_exercise_state',
    'plan_changes','user_skill_progress','readiness_checkins','workout_logs',
    'set_logs','body_stats','coach_messages','push_tokens'
  ] loop
    execute format(
      'create trigger %1$s_updated_at before insert or update on public.%1$I
         for each row execute function public.set_updated_at()', t);
    execute format(
      'create index %1$s_sync_idx on public.%1$I (user_id, updated_at)', t);
  end loop;
end $$;
