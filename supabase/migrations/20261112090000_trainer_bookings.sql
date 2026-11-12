-- Trainer bookings: William (and later other trainers) posts session slots;
-- each user gets ONE free session per calendar month (SA time).
-- All writes to bookings go through book_slot / cancel_booking so the rules
-- are enforced in Postgres, not the app.

create table public.trainers (
  id uuid primary key default gen_random_uuid(),
  -- The trainer's own login; null until their account is linked in the dashboard.
  user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  bio text not null default '',
  gym text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.trainer_slots (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainers (id) on delete cascade,
  starts_at timestamptz not null,
  minutes int not null default 45 check (minutes between 15 and 180),
  capacity int not null default 1 check (capacity between 1 and 20),
  location text not null default '',
  created_at timestamptz not null default now()
);
create index trainer_slots_start_idx on public.trainer_slots (trainer_id, starts_at);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.trainer_slots (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
-- One live booking per user per slot.
create unique index bookings_live_unique on public.bookings (slot_id, user_id) where status = 'booked';
create index bookings_user_idx on public.bookings (user_id);

alter table public.trainers enable row level security;
alter table public.trainer_slots enable row level security;
alter table public.bookings enable row level security;

create or replace function public.is_trainer_of(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trainers where id = t and user_id = (select auth.uid()));
$$;

create policy "trainers are public to signed-in users" on public.trainers
  for select to authenticated using (active or user_id = (select auth.uid()));

create policy "slots are readable by signed-in users" on public.trainer_slots
  for select to authenticated using (true);
create policy "trainers add their own slots" on public.trainer_slots
  for insert to authenticated with check (public.is_trainer_of(trainer_id));
create policy "trainers edit their own slots" on public.trainer_slots
  for update to authenticated using (public.is_trainer_of(trainer_id)) with check (public.is_trainer_of(trainer_id));
create policy "trainers delete their own slots" on public.trainer_slots
  for delete to authenticated using (public.is_trainer_of(trainer_id));

-- Users see their own bookings; trainers see bookings on their slots. No direct writes.
create policy "users see own bookings" on public.bookings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "trainers see bookings on their slots" on public.bookings
  for select to authenticated using (
    exists (select 1 from public.trainer_slots s where s.id = slot_id and public.is_trainer_of(s.trainer_id))
  );

-- Spots left per slot, without exposing who booked.
create or replace function public.slot_spots_left(p_slot uuid) returns int
language sql stable security definer set search_path = '' as $$
  select s.capacity - (select count(*) from public.bookings b where b.slot_id = s.id and b.status = 'booked')::int
  from public.trainer_slots s where s.id = p_slot;
$$;

create or replace function public.book_slot(p_slot uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_slot public.trainer_slots%rowtype;
  v_taken int;
  v_month_start timestamptz;
  v_id uuid;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = '28000'; end if;

  -- Lock the slot so two people cannot take the last spot at once.
  select * into v_slot from public.trainer_slots where id = p_slot for update;
  if not found then raise exception 'slot_not_found' using errcode = 'P0002'; end if;
  if v_slot.starts_at <= now() then raise exception 'slot_past' using errcode = 'P0001'; end if;

  select count(*) into v_taken from public.bookings where slot_id = p_slot and status = 'booked';
  if v_taken >= v_slot.capacity then raise exception 'slot_full' using errcode = 'P0001'; end if;

  if exists (select 1 from public.bookings where slot_id = p_slot and user_id = v_user and status = 'booked') then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;

  -- One free session per calendar month, by the month the session is in (SA time).
  v_month_start := date_trunc('month', v_slot.starts_at at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  if exists (
    select 1 from public.bookings b join public.trainer_slots s on s.id = b.slot_id
    where b.user_id = v_user and b.status = 'booked'
      and s.starts_at >= v_month_start and s.starts_at < v_month_start + interval '1 month'
  ) then
    raise exception 'monthly_limit' using errcode = 'P0001';
  end if;

  insert into public.bookings (slot_id, user_id) values (p_slot, v_user) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set status = 'cancelled', cancelled_at = now()
  where id = p_booking and user_id = (select auth.uid()) and status = 'booked'
    and exists (select 1 from public.trainer_slots s where s.id = slot_id and s.starts_at > now());
  if not found then raise exception 'cannot_cancel' using errcode = 'P0001'; end if;
end;
$$;

revoke all on function public.book_slot(uuid), public.cancel_booking(uuid), public.slot_spots_left(uuid), public.is_trainer_of(uuid) from public, anon;
grant execute on function public.book_slot(uuid), public.cancel_booking(uuid), public.slot_spots_left(uuid), public.is_trainer_of(uuid) to authenticated;

-- William: placeholder profile until his account is linked (set trainers.user_id in the dashboard).
insert into public.trainers (name, bio, gym)
values ('William', 'Strength and conditioning coach. Book a free 1-on-1 to check your form and plan.', 'Sibrix Gym');

-- Public bucket for the gym-filmed exercise clips (<slug>-<side|45|front>.mp4).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', true, 52428800, array['video/mp4'])
on conflict (id) do nothing;
