import { classifySession, progressExercise } from '../progression';
import { initialState } from '../session';
import { ex, hold, reps } from '../testing/fixtures';
import type { ExerciseState } from '../types';

const goblet = ex('goblet-squat'); // dumbbell, squat (lower), 3 × 8–12
const press = ex('dumbbell-shoulder-press'); // dumbbell, push (upper), 3 × 8–12
const knee = ex('knee-push-up'); // bodyweight, 3 × 8–12, harder: push-up, easier: incline
const plank = ex('forearm-plank'); // bodyweight, time 3 × 30 s, no harder
const wallSit = ex('wall-sit'); // bodyweight, time 3 × 30 s, no harder
const superman = ex('superman'); // bodyweight, reps, no harder

const state = (over: Partial<ExerciseState> = {}, id = goblet.id): ExerciseState => ({
  ...initialState(id),
  ...over,
});

describe('classifySession', () => {
  it('top = every set at the top of the range at RPE ≤ 8', () => {
    expect(classifySession(goblet, state(), [reps(12, 8), reps(12, 7), reps(12, 8)], 3)).toBe('top');
  });
  it('RPE 9 on any set means not ready to progress', () => {
    expect(classifySession(goblet, state(), [reps(12, 8), reps(12, 9), reps(12, 8)], 3)).toBe('inRange');
  });
  it('a missing RPE does not block progress', () => {
    expect(classifySession(goblet, state(), [reps(12, null), reps(12, null), reps(12, null)], 3)).toBe('top');
  });
  it('inside the range is neither top nor a miss', () => {
    expect(classifySession(goblet, state(), [reps(10), reps(9), reps(8)], 3)).toBe('inRange');
  });
  it('below the range, an incomplete set, or too few sets is a miss', () => {
    expect(classifySession(goblet, state(), [reps(12), reps(12), reps(7)], 3)).toBe('missed');
    expect(classifySession(goblet, state(), [reps(12), reps(12), { ...reps(12), completed: false }], 3)).toBe('missed');
    expect(classifySession(goblet, state(), [reps(12), reps(12)], 3)).toBe('missed');
  });
  it('timed holds compare against the current hold target', () => {
    const s = state({ targetSeconds: 40 }, plank.id);
    expect(classifySession(plank, s, [hold(40), hold(40), hold(41)], 3)).toBe('top');
    expect(classifySession(plank, s, [hold(40), hold(35), hold(40)], 3)).toBe('missed');
  });
  it('extra sets beyond the target are ignored', () => {
    expect(classifySession(goblet, state(), [reps(12), reps(12), reps(12), reps(3)], 3)).toBe('top');
  });
});

describe('double progression: load', () => {
  it('lower-body lift goes up 5 kg with a reason', () => {
    const r = progressExercise({
      exercise: goblet, state: state({ workingLoadKg: 12.5 }), sets: [reps(12), reps(12), reps(12)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.workingLoadKg).toBe(17.5);
    expect(r.changes).toEqual([
      expect.objectContaining({ kind: 'loadUp', reasonKey: 'loadUp', reasonParams: expect.objectContaining({ kg: 17.5, increment: 5 }) }),
    ]);
  });
  it('upper-body lift goes up 2.5 kg', () => {
    const r = progressExercise({
      exercise: press, state: state({ workingLoadKg: 10 }, press.id), sets: [reps(12), reps(12), reps(12)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.workingLoadKg).toBe(12.5);
  });
  it('first session adopts the heaviest logged load before progressing', () => {
    const r = progressExercise({
      exercise: goblet, state: state(), sets: [reps(12, 7, 10), reps(12, 7, 12.5), reps(12, 7, 12.5)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.workingLoadKg).toBe(17.5);
  });
  it('in range: no change, misses reset', () => {
    const r = progressExercise({
      exercise: goblet, state: state({ workingLoadKg: 20, consecutiveMisses: 1 }), sets: [reps(10), reps(10), reps(9)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next).toMatchObject({ workingLoadKg: 20, consecutiveMisses: 0 });
    expect(r.changes).toEqual([]);
  });
});

describe('missed targets', () => {
  const missed = [reps(12), reps(6), reps(5)];
  const run = (misses: number, load = 20) =>
    progressExercise({
      exercise: goblet, state: state({ workingLoadKg: load, consecutiveMisses: misses }), sets: missed,
      targetSets: 3, harder: null, easier: null,
    });

  it('first miss: nothing changes yet', () => {
    const r = run(0);
    expect(r.next).toMatchObject({ workingLoadKg: 20, consecutiveMisses: 1 });
    expect(r.changes).toEqual([]);
  });
  it('2 in a row: hold the load and say why', () => {
    const r = run(1);
    expect(r.next).toMatchObject({ workingLoadKg: 20, consecutiveMisses: 2 });
    expect(r.changes.map((c) => c.kind)).toEqual(['hold']);
  });
  it('3 in a row: reduce 10% (rounded to 2.5 kg) and reset the count', () => {
    const r = run(2);
    expect(r.next).toMatchObject({ workingLoadKg: 17.5, consecutiveMisses: 0 });
    expect(r.changes.map((c) => c.kind)).toEqual(['loadDown']);
  });
  it('never reduces below the smallest step', () => {
    const r = run(2, 2.5);
    expect(r.next.workingLoadKg).toBe(2.5);
    expect(r.changes.map((c) => c.kind)).not.toContain('loadDown');
  });
  it('bodyweight: 3 misses in a row moves to the easier variation', () => {
    const r = progressExercise({
      exercise: knee, state: state({ consecutiveMisses: 2 }, knee.id), sets: [reps(8), reps(5), reps(4)],
      targetSets: 3, harder: ex('push-up'), easier: ex('incline-push-up'),
    });
    expect(r.next.currentExerciseId).toBe(ex('incline-push-up').id);
    expect(r.changes.map((c) => c.kind)).toEqual(['easierVariation']);
  });
});

describe('bodyweight progression', () => {
  it('top of range moves to the harder variation', () => {
    const r = progressExercise({
      exercise: knee, state: state({}, knee.id), sets: [reps(12), reps(12), reps(12)],
      targetSets: 3, harder: ex('push-up'), easier: null,
    });
    expect(r.next.currentExerciseId).toBe(ex('push-up').id);
    expect(r.changes[0]).toMatchObject({ kind: 'harderVariation', reasonParams: { next: 'Push-Up' } });
  });
  it('no harder variation: earns one extra set, then holds', () => {
    const first = progressExercise({
      exercise: superman, state: state({}, superman.id), sets: [reps(15), reps(15), reps(15)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(first.next.extraSets).toBe(1);
    expect(first.changes.map((c) => c.kind)).toEqual(['extraSet']);
    const second = progressExercise({
      exercise: superman, state: first.next, sets: [reps(15), reps(15), reps(15), reps(15)],
      targetSets: 4, harder: null, easier: null,
    });
    expect(second.next.extraSets).toBe(1);
    expect(second.changes).toEqual([]);
  });
});

describe('timed holds', () => {
  it('adds 5 seconds when the hold is hit', () => {
    const r = progressExercise({
      exercise: plank, state: state({}, plank.id), sets: [hold(30), hold(30), hold(30)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.targetSeconds).toBe(35);
    expect(r.changes[0]).toMatchObject({ kind: 'holdLonger', reasonParams: { seconds: 35 } });
  });
  it('at the cap (2× base) moves to the harder variation if there is one', () => {
    const hollowLike = { ...wallSit, harder_variation_id: 'x' };
    const harder = { ...ex('split-squat'), id: 'x' };
    const r = progressExercise({
      exercise: hollowLike, state: state({ targetSeconds: 60 }, wallSit.id), sets: [hold(60), hold(60), hold(60)],
      targetSets: 3, harder, easier: null,
    });
    expect(r.next).toMatchObject({ currentExerciseId: 'x', targetSeconds: null });
  });
  it('at the cap with no harder variation: one extra set', () => {
    const r = progressExercise({
      exercise: plank, state: state({ targetSeconds: 60 }, plank.id), sets: [hold(60), hold(60), hold(60)],
      targetSets: 3, harder: null, easier: null,
    });
    expect(r.next).toMatchObject({ targetSeconds: 60, extraSets: 1 });
  });
});
