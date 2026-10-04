import snapshot from '../../../db/content-snapshot.json';
import { applyContentSnapshot } from '../../../db/content';
import { getRecord, listRecords, pendingChangeCount, saveRecord } from '../../../db/records';
import { createTestDb } from '../../../db/testing/nodeDb';
import type { Db } from '../../../db/types';
import { ContentSnapshotSchema } from '../../../lib/schemas/content';
import {
  changesForWorkout,
  finishWorkout,
  inProgressWorkout,
  loadTodayPlan,
  logSet,
  setLogsFor,
  startWorkout,
  todaysCheckin,
} from '../repo';

const content = ContentSnapshotSchema.parse(snapshot);
const HOME = ['none', 'wall', 'chair_or_box', 'bench_or_chair', 'box_or_step', 'bench_or_table'] as const;
let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const now = new Date('2026-10-03T08:00:00.000Z');
const ENROL = '20000000-0000-4000-8000-000000000001';

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
  await applyContentSnapshot(db, content);
  const home = content.programmes.find((p) => p.slug === 'beginner-home')!;
  await saveRecord(db, 'user_programmes', ENROL, {
    programme_id: home.id, started_on: '2026-10-03', current_week: 1, next_day_index: 1, status: 'active',
  });
});

it('runs a whole workout offline: check-in, start, log, finish, progress, next day', async () => {
  const plan = await loadTodayPlan(db, null, [...HOME]);
  expect(plan?.day.name).toBe('Full Body A');
  expect(plan?.items.map((i) => i.exercise.slug)).toEqual([
    'bodyweight-squat', 'knee-push-up', 'glute-bridge', 'bird-dog', 'forearm-plank',
  ]);

  const started = await startWorkout(db, {
    readiness: { sleep: 4, soreness: 4, energy: 4 }, storeReadiness: true, equipment: [...HOME], newId, now,
  });
  expect(started).not.toBeNull();
  const workoutId = started!.workoutId;
  expect((await todaysCheckin(db, now))?.data).toMatchObject({ sleep: 4 });
  expect((await inProgressWorkout(db))?.id).toBe(workoutId);

  // Knee push-ups: top of range on every set at RPE 7 -> earns push-ups.
  const knee = content.exercises.find((e) => e.slug === 'knee-push-up')!;
  for (const i of [1, 2, 3]) {
    await logSet(db, newId(), {
      workout_log_id: workoutId, exercise_id: knee.id, set_index: i, reps: 12, seconds: null,
      load_kg: null, rpe: 7, completed: true, pain_flag: false,
    });
  }
  expect(await setLogsFor(db, workoutId)).toHaveLength(3);

  const changes = await finishWorkout(db, workoutId, newId, new Date('2026-10-03T08:30:00.000Z'));
  expect(changes.map((c) => c.reasonKey)).toEqual(['skillUnlocked', 'harderVariation']);
  const pushUp = content.exercises.find((e) => e.slug === 'push-up')!;
  const skills = new Map((await listRecords(db, 'user_skill_progress')).map((r) => [r.data.exercise_id, r.data]));
  expect(skills.get(knee.id)).toMatchObject({ mastery_level: 3 });
  expect(skills.get(pushUp.id)).toMatchObject({ mastery_level: 0, unlocked_at: '2026-10-03T08:30:00.000Z' });

  const log = await getRecord(db, 'workout_logs', workoutId);
  expect(log).toMatchObject({ status: 'completed', duration_sec: 1800 });
  const states = await listRecords(db, 'user_exercise_state');
  expect(states).toHaveLength(1);
  expect(states[0]!.data.current_exercise_id).toBe(content.exercises.find((e) => e.slug === 'push-up')!.id);
  expect((await changesForWorkout(db, workoutId)).map((c) => c.data.reason_key)).toEqual(['skillUnlocked', 'harderVariation']);
  expect(await getRecord(db, 'user_programmes', ENROL)).toMatchObject({ next_day_index: 2 });
  expect(await inProgressWorkout(db)).toBeNull();
  // Everything is queued for sync, nothing needed the network.
  expect(await pendingChangeCount(db)).toBeGreaterThan(0);

  // Day 2 now plans Full Body B.
  expect((await loadTodayPlan(db, null, [...HOME]))?.day.name).toBe('Full Body B');
});

it('without consent the check-in adjusts the session but is not stored', async () => {
  const started = await startWorkout(db, {
    readiness: { sleep: 1, soreness: 2, energy: 2 }, storeReadiness: false, equipment: [...HOME], newId, now,
  });
  expect(await todaysCheckin(db, now)).toBeNull();
  const log = await getRecord(db, 'workout_logs', started!.workoutId);
  expect(log?.readiness_checkin_id).toBeNull();
  expect(log?.plan?.every((p) => p.sets === 2)).toBe(true);
  // The low-day trims are recorded with the workout so the summary can explain them.
  expect((await changesForWorkout(db, started!.workoutId)).length).toBeGreaterThan(0);
});

it('a low day is neither progress nor a miss for the trimmed exercises', async () => {
  const started = await startWorkout(db, {
    readiness: { sleep: 1, soreness: 2, energy: 2 }, storeReadiness: true, equipment: [...HOME], newId, now,
  });
  const knee = content.exercises.find((e) => e.slug === 'knee-push-up')!;
  // Top of the range on both (trimmed) sets: would normally earn push-ups.
  for (const i of [1, 2]) {
    await logSet(db, newId(), {
      workout_log_id: started!.workoutId, exercise_id: knee.id, set_index: i, reps: 12, seconds: null,
      load_kg: null, rpe: 7, completed: true, pain_flag: false,
    });
  }
  const changes = await finishWorkout(db, started!.workoutId, newId, new Date('2026-10-03T08:30:00.000Z'));
  expect(changes.map((c) => c.reasonKey)).not.toContain('harderVariation');
  expect(changes.map((c) => c.reasonKey)).not.toContain('skillUnlocked');
  expect(await listRecords(db, 'user_exercise_state')).toEqual([]);
  // Mastery credit is still earned (completed, solid) but capped below "unlock".
  const skill = (await listRecords(db, 'user_skill_progress')).find((r) => r.data.exercise_id === knee.id);
  expect(skill?.data.mastery_level).toBe(2);
  // The programme still moves on to the next day.
  expect(await getRecord(db, 'user_programmes', ENROL)).toMatchObject({ next_day_index: 2 });
});

it('no enrolment: nothing to start', async () => {
  await saveRecord(db, 'user_programmes', ENROL, {
    programme_id: content.programmes[0]!.id, started_on: '2026-10-03', current_week: 1, next_day_index: 1, status: 'paused',
  });
  expect(await loadTodayPlan(db, null, [...HOME])).toBeNull();
  expect(await startWorkout(db, { readiness: null, storeReadiness: false, equipment: [...HOME], newId, now })).toBeNull();
});
