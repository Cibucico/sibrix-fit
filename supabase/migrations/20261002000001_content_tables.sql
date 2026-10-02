-- Sibrix Fit: shared content (exercise library, programmes, lessons, skill tree).
-- Content is read-only for app users; only the service role (seed / admin) writes it.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Single-row version marker. Clients compare it to their cached snapshot
-- and re-pull all content when it changes.
create table public.content_meta (
  id smallint primary key default 1 check (id = 1),
  version integer not null,
  updated_at timestamptz not null default now()
);

create table public.exercises (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  pattern text not null check (pattern in
    ('push','pull','squat','lunge','hinge','core','carry','conditioning','isolation')),
  muscle_groups text[] not null default '{}',
  equipment text[] not null default '{}',
  level text not null check (level in ('beginner','intermediate','advanced')),
  per_side boolean not null default false,
  target jsonb not null check (
    (target->>'type' = 'reps'
      and jsonb_typeof(target->'rep_range') = 'array'
      and (target->>'sets')::int between 1 and 10
      and (target->>'rest_sec')::int >= 0)
    or
    (target->>'type' = 'time'
      and (target->>'seconds')::int > 0
      and (target->>'sets')::int between 1 and 10
      and (target->>'rest_sec')::int >= 0)
  ),
  steps text[] not null,
  form_tips text[] not null,
  common_mistakes text[] not null,
  easier_variation_id uuid references public.exercises (id) on delete set null
    deferrable initially deferred,
  harder_variation_id uuid references public.exercises (id) on delete set null
    deferrable initially deferred,
  pose_trackable boolean not null default false,
  -- 'high' = jumping / impact moves; the readiness engine swaps these out on low days.
  impact text not null default 'low' check (impact in ('low','high')),
  safety_note text,
  video_url text,
  thumbnail_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercises_pattern_idx on public.exercises (pattern);

-- Skill-tree edges. Built from the union of easier/harder links in the seed,
-- because the graph is not a set of simple chains (e.g. two moves lead to burpee).
create table public.exercise_variations (
  id uuid primary key default gen_random_uuid(),
  from_exercise_id uuid not null references public.exercises (id) on delete cascade,
  to_exercise_id uuid not null references public.exercises (id) on delete cascade,
  kind text not null check (kind in ('harder','easier')),
  -- What the user must hit on from_exercise to unlock to_exercise (harder edges only).
  unlock_target jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (from_exercise_id, to_exercise_id, kind),
  check (from_exercise_id <> to_exercise_id)
);

create table public.skill_nodes (
  id uuid primary key,
  exercise_id uuid not null unique references public.exercises (id) on delete cascade,
  tree text not null,          -- the movement pattern the node belongs to
  depth integer not null check (depth >= 0),
  mastery_levels jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.programmes (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  description text not null,
  level text not null check (level in ('beginner','intermediate','advanced')),
  goal text not null,
  days_per_week integer not null check (days_per_week between 1 and 7),
  session_minutes integer not null check (session_minutes between 5 and 120),
  weeks integer not null check (weeks between 1 and 52),
  equipment text[] not null default '{}',
  is_free boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.programme_workouts (
  id uuid primary key,
  programme_id uuid not null references public.programmes (id) on delete cascade,
  week integer not null check (week >= 1),
  day_index integer not null check (day_index >= 1),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (programme_id, week, day_index)
);

create table public.programme_workout_exercises (
  id uuid primary key,
  workout_id uuid not null references public.programme_workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  position integer not null check (position >= 1),
  sets integer not null check (sets between 1 and 10),
  target jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_id, position)
);
create index pwe_exercise_idx on public.programme_workout_exercises (exercise_id);

create table public.lessons (
  id uuid primary key,
  slug text not null unique,
  title text not null,
  summary text not null,
  body_md text not null,
  duration_sec integer not null check (duration_sec between 30 and 600),
  pattern text,
  exercise_ids uuid[] not null default '{}',
  quiz jsonb not null default '[]',
  position integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- updated_at triggers + read-only RLS for every content table.
do $$
declare t text;
begin
  foreach t in array array[
    'exercises','exercise_variations','skill_nodes','programmes',
    'programme_workouts','programme_workout_exercises','lessons'
  ] loop
    execute format(
      'create trigger %1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "content is readable by signed-in users" on public.%I
         for select to authenticated using (true)', t);
  end loop;
end $$;

alter table public.content_meta enable row level security;
create policy "content version is readable by signed-in users" on public.content_meta
  for select to authenticated using (true);
