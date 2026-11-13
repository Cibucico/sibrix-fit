-- Food diary (photo estimates, barcode scans, manual entries) and vitals synced
-- from a phone health store (Health Connect / Apple Health). Own rows only.

create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  grams numeric check (grams >= 0),
  kcal numeric not null check (kcal >= 0 and kcal < 10000),
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  source text not null check (source in ('photo', 'barcode', 'manual')),
  barcode text,
  created_at timestamptz not null default now()
);
create index food_entries_user_day on public.food_entries (user_id, eaten_at desc);

create table public.vitals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('heart_rate', 'resting_heart_rate', 'steps', 'active_kcal', 'sleep_min', 'hrv_ms', 'spo2')),
  value numeric not null,
  measured_at timestamptz not null,
  source text not null default 'health',
  created_at timestamptz not null default now(),
  unique (user_id, kind, measured_at)
);
create index vitals_user_kind on public.vitals (user_id, kind, measured_at desc);

alter table public.food_entries enable row level security;
alter table public.vitals enable row level security;

create policy "own food" on public.food_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own vitals" on public.vitals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
