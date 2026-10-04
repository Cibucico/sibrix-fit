-- RLS and data-integrity tests. Each block runs in its own transaction and
-- raises on failure (psql runs with ON_ERROR_STOP). Run: npm run test:rls

\set ON_ERROR_STOP on
\set QUIET on

-- Two users: Ayanda (A) and Bongani (B). Creating auth users fires the profile trigger.
insert into auth.users (id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

\echo '1. seed: 40 exercises, variation FKs and programme links all resolve'
do $$ begin
  assert (select count(*) from public.exercises) = 40, 'expected 40 exercises';
  assert (select count(*) from public.exercises where harder_variation_id is not null) > 0, 'no variation FKs';
  assert (select count(*) from public.programmes) = 4, 'expected 4 programmes';
  assert (select count(*) from public.lessons) = 10, 'expected 10 lessons';
  assert (select count(*) from public.programme_workout_exercises) > 0, 'no programme exercises';
  assert (select version from public.content_meta) is not null, 'content version missing';
  assert (select count(*) from public.exercises where impact = 'high') = 3, 'expected 3 high-impact moves';
end $$;

\echo '2. auth trigger creates an empty profile for every new user'
do $$ begin
  assert (select count(*) from public.profiles) = 2, 'profiles not auto-created';
end $$;

\echo '3. content is readable by signed-in users (guests included), not writable'
begin;
do $$ begin perform tests.as_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); end $$;
do $$ begin
  assert (select count(*) from public.exercises) = 40, 'user cannot read exercises';
  assert (select count(*) from public.lessons) = 10, 'user cannot read lessons';
  begin
    insert into public.lessons (id, slug, title, summary, body_md, duration_sec, position)
    values (gen_random_uuid(), 'hack', 'x', 'x', 'x', 60, 99);
    raise exception 'FAIL: user inserted content';
  exception when insufficient_privilege then null;
  end;
  update public.exercises set name = 'hacked';
  assert (select count(*) from public.exercises where name = 'hacked') = 0, 'user updated content';
end $$;
rollback;

\echo '4. anonymous (not signed in) requests see nothing'
begin;
do $$ begin perform tests.as_anon(); end $$;
do $$ begin
  assert (select count(*) from public.exercises) = 0, 'anon can read exercises';
  assert (select count(*) from public.profiles) = 0, 'anon can read profiles';
end $$;
rollback;

\echo '5. health data is refused without POPIA consent'
begin;
do $$ begin perform tests.as_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); end $$;
do $$ begin
  begin
    insert into public.health_screens (id, user_id, version, answers, flagged)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'v1', '{}', false);
    raise exception 'FAIL: health screen stored without consent';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.readiness_checkins (id, user_id, checkin_date, sleep, soreness, energy)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date, 3, 3, 3);
    raise exception 'FAIL: readiness stored without consent';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.body_stats (id, user_id, measured_on, weight_kg)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date, 70);
    raise exception 'FAIL: body stats stored without consent';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set injuries = '{knees}' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    raise exception 'FAIL: injuries stored without consent';
  exception when insufficient_privilege then null;
  end;
  -- Non-health profile fields are fine without consent.
  update public.profiles set goal = 'get_fit' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  assert (select goal from public.profiles) = 'get_fit', 'could not save non-health profile field';
end $$;
rollback;

\echo '6. after consent, A can store health data (committed for the next tests)'
begin;
do $$ begin perform tests.as_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); end $$;
insert into public.consents (id, user_id, kind, version, accepted_at)
values ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'popia', 'v1', now());
insert into public.health_screens (id, user_id, version, answers, flagged)
values ('a0000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'v1', '{"chest_pain": false}', false);
update public.profiles set injuries = '{knees}', injury_notes = 'old ACL'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.readiness_checkins (id, user_id, checkin_date, sleep, soreness, energy)
values ('a0000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date, 4, 3, 5);
do $$ begin
  assert (select score from public.readiness_checkins) = 12, 'readiness score not computed';
end $$;
commit;

\echo '7. B cannot see, change or delete any of A''s rows'
begin;
do $$ begin perform tests.as_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); end $$;
do $$ begin
  assert (select count(*) from public.profiles) = 1, 'B should see exactly their own profile';
  assert (select count(*) from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 0, 'B sees A profile';
  assert (select count(*) from public.consents) = 0, 'B sees A consents';
  assert (select count(*) from public.health_screens) = 0, 'B sees A health screen';
  assert (select count(*) from public.readiness_checkins) = 0, 'B sees A readiness';
  update public.profiles set goal = 'lose_fat' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  delete from public.health_screens;
  delete from public.readiness_checkins;
end $$;
rollback;
do $$ begin
  assert (select goal from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') is null, 'B changed A profile';
  assert (select count(*) from public.health_screens) = 1, 'B deleted A health screen';
  assert (select count(*) from public.readiness_checkins) = 1, 'B deleted A readiness';
end $$;

\echo '8. B cannot write rows that claim to belong to A'
begin;
do $$ begin perform tests.as_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); end $$;
do $$ begin
  begin
    insert into public.consents (id, user_id, kind, version, accepted_at)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'popia', 'v1', now());
    raise exception 'FAIL: B wrote a consent for A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.workout_logs (id, user_id, started_at)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now());
    raise exception 'FAIL: B wrote a workout for A';
  exception when insufficient_privilege then null;
  end;
  -- A's consent must not unlock health writes for B.
  begin
    insert into public.health_screens (id, user_id, version, answers, flagged)
    values (gen_random_uuid(), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'v1', '{}', false);
    raise exception 'FAIL: B stored health data using A''s consent';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;

\echo '9. consents are append-only; coach messages can only be posted as the user'
begin;
do $$ begin perform tests.as_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); end $$;
update public.consents set version = 'tampered';
delete from public.consents;
do $$ begin
  assert (select count(*) from public.consents where version = 'v1') = 1, 'consent was edited or deleted';
  begin
    insert into public.coach_messages (id, user_id, role, content)
    values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'assistant', 'fake coach reply');
    raise exception 'FAIL: user posted as the assistant';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.coach_messages (id, user_id, role, content)
values (gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'user', 'How deep should I squat?');
rollback;

\echo '10. sync upserts behave: server owns updated_at, duplicate consent is ignored'
begin;
do $$ begin perform tests.as_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); end $$;
insert into public.user_programmes (id, user_id, programme_id, started_on, updated_at)
select 'a0000000-0000-4000-8000-000000000010', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, current_date,
       '2000-01-01T00:00:00Z'
from public.programmes where slug = 'beginner-home';
insert into public.consents (id, user_id, kind, version, accepted_at)
values ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'popia', 'v1', now())
on conflict do nothing;
do $$ begin
  assert (select updated_at from public.user_programmes) > '2020-01-01', 'client set updated_at';
  assert (select count(*) from public.consents) = 1, 'duplicate consent inserted';
end $$;
rollback;

\echo '11. phase 2-3 tables: own rows only (lesson progress, skills, workouts)'
begin;
do $$ begin perform tests.as_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'); end $$;
insert into public.lesson_progress (id, user_id, lesson_id, best_score, questions, completed_at)
select 'a0000000-0000-4000-8000-000000000020', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, 2, 3, now()
from public.lessons order by position limit 1;
insert into public.user_skill_progress (id, user_id, exercise_id, mastery_level)
select 'a0000000-0000-4000-8000-000000000021', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, 3
from public.exercises where slug = 'push-up';
insert into public.workout_logs (id, user_id, started_at, status, plan)
values ('a0000000-0000-4000-8000-000000000022', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now(), 'completed', '[]');
do $$ begin
  begin
    insert into public.lesson_progress (id, user_id, lesson_id, best_score, questions, completed_at)
    select gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, 4, 3, now()
    from public.lessons order by position offset 1 limit 1;
    raise exception 'FAIL: a score above the question count was accepted';
  exception when check_violation then null;
  end;
end $$;
do $$ begin perform tests.as_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'); end $$;
do $$ begin
  assert (select count(*) from public.lesson_progress) = 0, 'B sees A lesson progress';
  assert (select count(*) from public.user_skill_progress) = 0, 'B sees A skills';
  assert (select count(*) from public.workout_logs) = 0, 'B sees A workouts';
end $$;
rollback;

\echo '12. deleting a user removes all of their data'
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$ begin
  assert (select count(*) from public.profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') = 0, 'profile left behind';
  assert (select count(*) from public.health_screens) = 0, 'health screen left behind';
  assert (select count(*) from public.consents) = 0, 'consents left behind';
  assert (select count(*) from public.readiness_checkins) = 0, 'readiness left behind';
end $$;

\echo 'ALL RLS TESTS PASSED'
