import { getProgramme, getProgrammeWorkout, listExercises, listHarderEdges } from '../../db/content';
import { getRecord, listRecords, saveRecord, saveRecords } from '../../db/records';
import type { Db } from '../../db/types';
import type { EngineExercise, PlanChange, ReadinessInput } from '../../engine';
import type { Exercise } from '../../lib/schemas/content';
import type { SetLog, WorkoutLog } from '../../lib/schemas/user';
import { localDate } from '../onboarding/logic';
import {
  buildLiftHistory,
  planFinishWrites,
  planToday,
  readinessFromFeel,
  reducedVolumeFrom,
  type StateRecord,
  toEngineState,
  toPlanned,
} from './logic';

export async function exerciseMap(db: Db): Promise<Map<string, Exercise>> {
  return new Map((await listExercises(db)).map((e) => [e.id, e]));
}

export async function activeEnrolment(db: Db) {
  return (await listRecords(db, 'user_programmes')).find((r) => r.data.status === 'active') ?? null;
}

async function stateRecords(db: Db): Promise<Map<string, StateRecord>> {
  return new Map((await listRecords(db, 'user_exercise_state')).map((r) => [r.data.exercise_id, r]));
}

export async function setLogsFor(db: Db, workoutId: string): Promise<{ id: string; data: SetLog }[]> {
  const rows = await db.all<{ id: string }>(
    "select id from records where tbl = 'set_logs' and deleted = 0 and json_extract(data, '$.workout_log_id') = ?",
    [workoutId],
  );
  const ids = new Set(rows.map((r) => r.id));
  return (await listRecords(db, 'set_logs')).filter((r) => ids.has(r.id));
}

export async function todaysCheckin(db: Db, now = new Date()) {
  const date = localDate(now);
  return (await listRecords(db, 'readiness_checkins')).find((r) => r.data.checkin_date === date) ?? null;
}

/** An unfinished workout to resume, if any. */
export async function inProgressWorkout(db: Db) {
  return (await listRecords(db, 'workout_logs')).find((r) => r.data.status === 'in_progress') ?? null;
}

export type TodayPlan = Awaited<ReturnType<typeof loadTodayPlan>>;

/** Everything Today and the check-in need: the next programme day and its adjusted session. */
export async function loadTodayPlan(db: Db, readiness: ReadinessInput | null, equipment: Exercise['equipment']) {
  const enrolment = await activeEnrolment(db);
  if (!enrolment) return null;
  const programme = await getProgramme(db, enrolment.data.programme_id);
  const day = await getProgrammeWorkout(
    db,
    enrolment.data.programme_id,
    enrolment.data.current_week,
    enrolment.data.next_day_index,
  );
  if (!programme || !day) return null;
  const exercises = await exerciseMap(db);
  const states = await stateRecords(db);
  const workouts = await listRecords(db, 'workout_logs');
  const lastDone = workouts
    .filter((w) => w.data.status === 'completed')
    .sort((a, b) => b.data.started_at.localeCompare(a.data.started_at))[0];
  readiness = readinessFromFeel(readiness, lastDone?.data.feel);
  const history = buildLiftHistory({
    workouts,
    sets: (await listRecords(db, 'set_logs')).map((s) => s.data),
    exercises,
  });
  const plan = planToday({
    workoutItems: day.items.map((i) => i.item),
    states: new Map([...states].map(([k, v]) => [k, toEngineState(v.data)])),
    exercises: exercises as Map<string, EngineExercise>,
    week: enrolment.data.current_week,
    history,
    readiness,
    equipment,
  });
  return { enrolment, programme, day: day.workout, ...plan };
}

/**
 * Starts a workout. The readiness check-in is health data, so it is only
 * stored with POPIA consent; without it, it still adjusts today's session.
 */
export async function startWorkout(
  db: Db,
  opts: {
    readiness: ReadinessInput | null;
    storeReadiness: boolean;
    equipment: Exercise['equipment'];
    newId: () => string;
    now?: Date;
  },
): Promise<{ workoutId: string; changes: PlanChange[] } | null> {
  const now = opts.now ?? new Date();
  const today = await loadTodayPlan(db, opts.readiness, opts.equipment);
  if (!today) return null;
  const workoutId = opts.newId();
  let checkinId: string | null = null;
  const writes: Parameters<typeof saveRecords>[1] = [];
  if (opts.readiness && opts.storeReadiness) {
    const existing = await todaysCheckin(db, now);
    checkinId = existing?.id ?? opts.newId();
    writes.push({
      table: 'readiness_checkins',
      id: checkinId,
      data: { checkin_date: localDate(now), ...opts.readiness },
    });
  }
  const log: WorkoutLog = {
    programme_workout_id: today.day.id,
    user_programme_id: today.enrolment.id,
    readiness_checkin_id: checkinId,
    status: 'in_progress',
    started_at: now.toISOString(),
    completed_at: null,
    duration_sec: null,
    notes: null,
    plan: toPlanned(today.items),
  };
  writes.push({ table: 'workout_logs', id: workoutId, data: log });
  // Session-level changes (deload, readiness swaps) are recorded straight away.
  for (const c of today.changes) writes.push(planChangeWrite(c, workoutId, opts.newId(), now));
  await saveRecords(db, writes);
  return { workoutId, changes: today.changes };
}

export function planChangeWrite(c: PlanChange, workoutId: string, id: string, now: Date) {
  return {
    table: 'plan_changes' as const,
    id,
    data: {
      exercise_id: c.exerciseId,
      kind: c.kind,
      change: { ...c.change, workout_log_id: workoutId },
      reason_key: c.reasonKey,
      reason_params: c.reasonParams,
      created_at: now.toISOString(),
    },
  };
}

export function logSet(db: Db, id: string, set: SetLog): Promise<void> {
  return saveRecord(db, 'set_logs', id, set);
}

export function updateWorkout(db: Db, id: string, data: WorkoutLog): Promise<void> {
  return saveRecord(db, 'workout_logs', id, data);
}

/** Ends a workout: progression, reasons and the programme's next day, in one batch. */
export async function finishWorkout(db: Db, workoutId: string, newId: () => string, now = new Date()) {
  const workout = await getRecord(db, 'workout_logs', workoutId);
  if (!workout) throw new Error('Workout not found');
  const enrolment = workout.user_programme_id
    ? await getRecord(db, 'user_programmes', workout.user_programme_id)
    : null;
  const programme = enrolment ? await getProgramme(db, enrolment.programme_id) : null;
  const sets = (await setLogsFor(db, workoutId)).map((s) => s.data);
  const { writes, changes } = planFinishWrites({
    workout: { id: workoutId, data: workout },
    sets,
    sessionChanges: [],
    reducedVolume: reducedVolumeFrom((await changesForWorkout(db, workoutId)).map((c) => c.data)),
    skills: {
      progress: new Map((await listRecords(db, 'user_skill_progress')).map((r) => [r.data.exercise_id, r])),
      harderEdges: await listHarderEdges(db),
    },
    states: await stateRecords(db),
    exercises: (await exerciseMap(db)) as Map<string, EngineExercise>,
    enrolment: enrolment && workout.user_programme_id ? { id: workout.user_programme_id, data: enrolment } : null,
    programme,
    now,
    newId,
  });
  await saveRecords(db, writes);
  return changes;
}

/** Plan changes recorded when a workout finished (for its summary). */
export async function changesForWorkout(db: Db, workoutId: string) {
  return (await listRecords(db, 'plan_changes')).filter((r) => r.data.change.workout_log_id === workoutId);
}
