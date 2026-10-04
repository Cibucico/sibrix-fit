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
