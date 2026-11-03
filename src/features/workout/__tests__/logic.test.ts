import snapshot from '../../../db/content-snapshot.json';
import type { EngineExercise } from '../../../engine';
import { ContentSnapshotSchema } from '../../../lib/schemas/content';
import type { SetLog, WorkoutLog } from '../../../lib/schemas/user';
import {
  advanceProgramme,
  buildLiftHistory,
  findHighlights,
  planFinishWrites,
  planToday,
  playerPosition,
  readinessFromFeel,
  toPlanned,
} from '../logic';

const content = ContentSnapshotSchema.parse(snapshot);
const exercises = new Map<string, EngineExercise>(content.exercises.map((e) => [e.id, e]));
const bySlug = (slug: string) => content.exercises.find((e) => e.slug === slug)!;
const programme = (slug: string) => content.programmes.find((p) => p.slug === slug)!;
const workoutItems = (slug: string, week: number, day: number) => {
  const p = programme(slug);
  const w = content.programme_workouts.find((x) => x.programme_id === p.id && x.week === week && x.day_index === day)!;
  return content.programme_workout_exercises.filter((x) => x.workout_id === w.id).sort((a, b) => a.position - b.position);
};

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const W1 = '10000000-0000-4000-8000-000000000001';
const W0 = '10000000-0000-4000-8000-000000000000';
const set = (workout: string, slug: string, i: number, reps: number | null, loadKg: number | null = null, seconds: number | null = null): SetLog => ({
  workout_log_id: workout, exercise_id: bySlug(slug).id, set_index: i, reps, seconds, load_kg: loadKg, rpe: 7, completed: true, pain_flag: false,
});
const log = (over: Partial<WorkoutLog> = {}): WorkoutLog => ({
  programme_workout_id: null, user_programme_id: null, readiness_checkin_id: null, status: 'in_progress',
  started_at: '2026-10-03T08:00:00.000Z', completed_at: null, duration_sec: null, notes: null, plan: null, ...over,
});

describe('planToday', () => {
  const items = workoutItems('beginner-home', 1, 3); // box squat, wall push-up, glute bridge, jumping jack, wall sit
  const equipment = ['none', 'wall', 'chair_or_box', 'bench_or_chair', 'box_or_step', 'bench_or_table'] as const;

  it('a normal day follows the programme', () => {
    const r = planToday({ workoutItems: items, states: new Map(), exercises, week: 1, history: [], readiness: { sleep: 4, soreness: 4, energy: 4 }, equipment });
    expect(r.items.map((i) => i.exercise.slug)).toEqual(['box-squat', 'wall-push-up', 'glute-bridge', 'jumping-jack', 'wall-sit']);
    expect(r.changes).toEqual([]);
  });
  it('a low day swaps the jumping jacks and trims sets', () => {
    const r = planToday({ workoutItems: items, states: new Map(), exercises, week: 1, history: [], readiness: { sleep: 2, soreness: 2, energy: 2 }, equipment });
    expect(r.items.map((i) => i.exercise.slug)).not.toContain('jumping-jack');
    expect(r.items.every((i) => i.sets === 2)).toBe(true);
  });
  it('week 5 deloads before readiness is applied', () => {
    const r = planToday({ workoutItems: items, states: new Map(), exercises, week: 5, history: [], readiness: null, equipment });
    expect(r.changes[0]).toMatchObject({ reasonKey: 'deloadScheduled' });
    expect(r.items.every((i) => i.sets === 2)).toBe(true);
  });
});

describe('advanceProgramme', () => {
  const p = programme('beginner-home'); // 3 days, 6 weeks
  const base = { programme_id: p.id, started_on: '2026-10-03', current_week: 1, next_day_index: 1, status: 'active' as const };
  it('moves to the next day, then the next week, then completes', () => {
    expect(advanceProgramme(base, p)).toMatchObject({ current_week: 1, next_day_index: 2 });
    expect(advanceProgramme({ ...base, next_day_index: 3 }, p)).toMatchObject({ current_week: 2, next_day_index: 1 });
    expect(advanceProgramme({ ...base, current_week: 6, next_day_index: 3 }, p)).toMatchObject({ status: 'completed', current_week: 6 });
  });
});

describe('planFinishWrites', () => {
  it('saves the log, progression, reasons and next day atomically', () => {
    const goblet = bySlug('goblet-squat');
    const plan = toPlanned([{ slotExerciseId: goblet.id, exercise: goblet, sets: 3, target: goblet.target, loadKg: 12.5 }]);
    const workout = { id: W1, data: log({ plan }) };
    const sets = [1, 2, 3].map((i) => set(W1, 'goblet-squat', i, 12, 12.5));
    const enrolment = { id: newId(), data: { programme_id: programme('beginner-gym').id, started_on: '2026-10-03', current_week: 1, next_day_index: 1, status: 'active' as const } };
    const r = planFinishWrites({
      workout, sets, sessionChanges: [], states: new Map(), exercises, enrolment, programme: programme('beginner-gym'),
      now: new Date('2026-10-03T08:40:00.000Z'), newId,
    });
    expect(r.writes.map((w) => w.table)).toEqual(['workout_logs', 'user_exercise_state', 'plan_changes', 'user_programmes']);
    expect(r.writes[0]!.data).toMatchObject({ status: 'completed', duration_sec: 2400 });
    expect(r.writes[1]!.data).toMatchObject({ working_load_kg: 17.5, consecutive_misses: 0 });
    expect(r.writes[2]!.data).toMatchObject({ reason_key: 'loadUp', change: { workout_log_id: W1 } });
    expect(r.writes[3]!.data).toMatchObject({ next_day_index: 2 });
  });
  it('a skipped exercise (no sets) is left alone', () => {
    const push = bySlug('push-up');
    const plan = toPlanned([{ slotExerciseId: push.id, exercise: push, sets: 3, target: push.target, loadKg: null }]);
    const r = planFinishWrites({
      workout: { id: W1, data: log({ plan }) }, sets: [], sessionChanges: [], states: new Map(), exercises,
      enrolment: null, programme: null, now: new Date('2026-10-03T08:10:00.000Z'), newId,
    });
    expect(r.writes.map((w) => w.table)).toEqual(['workout_logs']);
  });
  it('an exercise stopped with "This hurts" is neither progressed nor counted as a miss', () => {
    const goblet = bySlug('goblet-squat');
    const plan = toPlanned([{ slotExerciseId: goblet.id, exercise: goblet, sets: 3, target: goblet.target, loadKg: 20 }]);
    const sets = [set(W1, 'goblet-squat', 1, 12, 20), { ...set(W1, 'goblet-squat', 2, 3, 20), completed: false, pain_flag: true }];
    const r = planFinishWrites({
      workout: { id: W1, data: log({ plan }) }, sets, sessionChanges: [], states: new Map(), exercises,
      enrolment: null, programme: null, now: new Date(), newId,
    });
    expect(r.writes.map((w) => w.table)).toEqual(['workout_logs']);
  });

  it('does not progress a slot when a different move was swapped in for the day', () => {
    const jj = bySlug('jumping-jack');
    const bridge = bySlug('glute-bridge');
    const plan = toPlanned([{ slotExerciseId: jj.id, exercise: bridge, sets: 2, target: bridge.target, loadKg: null }]);
    const r = planFinishWrites({
      workout: { id: W1, data: log({ plan }) }, sets: [set(W1, 'glute-bridge', 1, 20), set(W1, 'glute-bridge', 2, 20)],
      sessionChanges: [], states: new Map(), exercises, enrolment: null, programme: null, now: new Date(), newId,
    });
    expect(r.writes.map((w) => w.table)).toEqual(['workout_logs']);
  });
});

describe('playerPosition', () => {
  const a = bySlug('bodyweight-squat');
  const b = bySlug('knee-push-up');
  const plan = toPlanned([
    { slotExerciseId: a.id, exercise: a, sets: 2, target: a.target, loadKg: null },
    { slotExerciseId: b.id, exercise: b, sets: 2, target: b.target, loadKg: null },
  ]);
  it('starts at the first set of the first exercise', () => {
    expect(playerPosition(plan, [])).toEqual({ itemIndex: 0, setNumber: 1 });
  });
  it('resumes after the last logged set', () => {
    expect(playerPosition(plan, [set(W1, 'bodyweight-squat', 1, 12)])).toEqual({ itemIndex: 0, setNumber: 2 });
    expect(playerPosition(plan, [set(W1, 'bodyweight-squat', 1, 12), set(W1, 'bodyweight-squat', 2, 12)])).toEqual({ itemIndex: 1, setNumber: 1 });
  });
  it('an exercise stopped for pain counts as finished', () => {
    expect(playerPosition(plan, [{ ...set(W1, 'bodyweight-squat', 1, 0), pain_flag: true, completed: false }])).toEqual({ itemIndex: 1, setNumber: 1 });
  });
  it('null when everything is done', () => {
    const all = [1, 2].flatMap((i) => [set(W1, 'bodyweight-squat', i, 12), set(W1, 'knee-push-up', i, 10)]);
    expect(playerPosition(plan, all)).toBeNull();
  });
});

describe('history and highlights', () => {
  const workouts = [
    { id: W0, data: log({ status: 'completed', started_at: '2026-10-01T08:00:00.000Z' }) },
    { id: W1, data: log({ status: 'completed', started_at: '2026-10-03T08:00:00.000Z' }) },
  ];
  const sets = [
    set(W0, 'goblet-squat', 1, 10, 20), set(W1, 'goblet-squat', 1, 10, 22.5),
    set(W0, 'push-up', 1, 8), set(W1, 'push-up', 1, 10),
    set(W0, 'forearm-plank', 1, null, null, 30), set(W1, 'forearm-plank', 1, null, null, 25),
  ];
  it('builds per-lift e1RM history for weighted moves only', () => {
    const h = buildLiftHistory({ workouts, sets, exercises });
    expect(h).toHaveLength(1);
    expect(h[0]!.e1rms.map((v) => Math.round(v * 10) / 10)).toEqual([26.7, 30]);
  });
  it('finds PBs for weight, reps and holds — but not a worse hold', () => {
    const hl = findHighlights({ workoutId: W1, sets, exercises });
    expect(hl.map((h) => h.kind).sort()).toEqual(['pb', 'repsPb']);
  });
  it('a first-ever session has nothing to beat', () => {
    expect(findHighlights({ workoutId: W0, sets: sets.filter((s) => s.workout_log_id === W0), exercises })).toEqual([]);
  });
});

describe('readinessFromFeel', () => {
  it('plans a lighter day after a session that felt too hard', () => {
    const r = readinessFromFeel(null, 'hard');
    expect(r).not.toBeNull();
    expect(r!.sleep + r!.soreness + r!.energy).toBeLessThanOrEqual(7);
  });
  it('plans normally after an easy or just-right session, and a real check-in always wins', () => {
    expect(readinessFromFeel(null, 'easy')).toBeNull();
    expect(readinessFromFeel(null, undefined)).toBeNull();
    const checkin = { sleep: 5, soreness: 5, energy: 5 };
    expect(readinessFromFeel(checkin, 'hard')).toBe(checkin);
  });
});
