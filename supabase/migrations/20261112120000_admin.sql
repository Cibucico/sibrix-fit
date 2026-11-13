-- Admin side: Sibrix staff who manage trainers, sessions, bookings and app settings.
-- Admins are added in the SQL editor (insert into public.admins); never from the app.

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create policy "admins see the admin list" on public.admins for select to authenticated using (public.is_admin());

-- Admins manage every trainer, slot and booking, and the app config.
create policy "admins manage trainers" on public.trainers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins manage slots" on public.trainer_slots for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins see all bookings" on public.bookings for select to authenticated using (public.is_admin());
create policy "admins update bookings" on public.bookings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins edit app config" on public.app_config for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Open slots with spots left in one call (replaces one request per slot).
create or replace function public.open_slots(p_trainer uuid)
returns table (id uuid, trainer_id uuid, starts_at timestamptz, minutes int, capacity int, location text, spots_left int)
language sql stable security definer set search_path = '' as $$
  select s.id, s.trainer_id, s.starts_at, s.minutes, s.capacity, s.location,
    s.capacity - (select count(*) from public.bookings b where b.slot_id = s.id and b.status = 'booked')::int
  from public.trainer_slots s
  where s.trainer_id = p_trainer and s.starts_at > now()
  order by s.starts_at limit 60;
$$;

-- Dashboard numbers for admins.
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'signed_up', (select count(*) from auth.users where not coalesce(is_anonymous, false)),
    'workouts_7d', (select count(*) from public.workout_logs where started_at > now() - interval '7 days'),
    'bookings_upcoming', (select count(*) from public.bookings b join public.trainer_slots s on s.id = b.slot_id where b.status = 'booked' and s.starts_at > now()),
    'slots_upcoming', (select count(*) from public.trainer_slots where starts_at > now())
  );
end;
$$;

-- Upcoming bookings with the member's email, for admins and the trainer.
create or replace function public.admin_bookings() returns table (id uuid, starts_at timestamptz, trainer text, email text, status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select b.id, s.starts_at, t.name, coalesce(u.email::text, 'guest'), b.status
    from public.bookings b
    join public.trainer_slots s on s.id = b.slot_id
    join public.trainers t on t.id = s.trainer_id
    join auth.users u on u.id = b.user_id
    where s.starts_at > now() - interval '1 day'
    order by s.starts_at limit 200;
end;
$$;

-- Link a trainer profile to a signed-up account by email.
create or replace function public.admin_link_trainer(p_trainer uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) and not coalesce(is_anonymous, false);
  if v_user is null then raise exception 'no_such_user' using errcode = 'P0002'; end if;
  update public.trainers set user_id = v_user where id = p_trainer;
end;
$$;

revoke all on function public.is_admin(), public.open_slots(uuid), public.admin_stats(), public.admin_bookings(), public.admin_link_trainer(uuid, text) from public, anon;
grant execute on function public.is_admin(), public.open_slots(uuid), public.admin_stats(), public.admin_bookings(), public.admin_link_trainer(uuid, text) to authenticated;
