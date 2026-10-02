-- Sibrix Fit: row level security for user data.
-- Rule: a user can only ever see and change their own rows.
-- Health data (PAR-Q answers, readiness, body stats, injuries) additionally
-- requires POPIA consent, enforced here in Postgres.

-- Standard own-rows tables: full CRUD on rows where user_id = auth.uid().
do $$
declare t text;
begin
  foreach t in array array[
    'user_programmes','user_exercise_state','plan_changes','user_skill_progress',
    'workout_logs','set_logs','push_tokens'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows: select" on public.%I for select to authenticated
         using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: insert" on public.%I for insert to authenticated
         with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: update" on public.%I for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: delete" on public.%I for delete to authenticated
         using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Health-data tables: same as above, but writes need POPIA consent.
do $$
declare t text;
begin
  foreach t in array array['health_screens','readiness_checkins','body_stats'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows: select" on public.%I for select to authenticated
         using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows + consent: insert" on public.%I for insert to authenticated
         with check (user_id = (select auth.uid()) and (select public.has_popia_consent()))', t);
    execute format(
      'create policy "own rows + consent: update" on public.%I for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()) and (select public.has_popia_consent()))', t);
    execute format(
      'create policy "own rows: delete" on public.%I for delete to authenticated
         using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Consents are an append-only audit trail: users can read and add, never edit.
alter table public.consents enable row level security;
create policy "own rows: select" on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Profiles: the row is created by the auth trigger. Users read/update their own.
-- Injuries are health info, so they can only be set once POPIA consent exists.
alter table public.profiles enable row level security;
create policy "own profile: select" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own profile: insert" on public.profiles for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((cardinality(injuries) = 0 and injury_notes is null)
         or (select public.has_popia_consent()))
  );
create policy "own profile: update" on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and ((cardinality(injuries) = 0 and injury_notes is null)
         or (select public.has_popia_consent()))
  );

-- Coach messages: users read their own thread and may only post as 'user'.
-- Assistant replies are written by the coach Edge Function with the service role.
alter table public.coach_messages enable row level security;
create policy "own rows: select" on public.coach_messages for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: insert as user" on public.coach_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'user');
