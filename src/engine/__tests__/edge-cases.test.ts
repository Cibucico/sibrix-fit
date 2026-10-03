import { applyDeload, shouldDeload } from '../deload';
import { classifySession, progressExercise } from '../progression';
import { applyReadiness } from '../readiness';
import { buildSession, initialState } from '../session';
import { chooseSwap } from '../swap';
import { ALL, ex, hold, reps } from '../testing/fixtures';

describe('engine edge cases', () => {
  it('a performance deload names the lifts that dropped', () => {
    const decision = shouldDeload({
      week: 2,
      history: [
        { exerciseId: 'a', name: 'Squat', e1rms: [100, 90] },
        { exerciseId: 'b', name: 'Bench', e1rms: [80, 70] },
        { exerciseId: 'c', name: 'New lift', e1rms: [50] },
      ],
    });
    expect(decision).toEqual({ deload: true, reason: 'performance', lifts: ['Squat', 'Bench'] });
    const r = applyDeload([], decision);
    expect(r).toEqual({ next: [], changes: [] });
    const r2 = applyDeload(
      [{ slotExerciseId: 'x', exercise: ex('push-up'), sets: 3, target: ex('push-up').target, loadKg: null }],
      decision,
    );
    expect(r2.changes[0]).toMatchObject({ reasonKey: 'deloadPerformance', reasonParams: { lifts: 'Squat, Bench' } });
  });

  it('week 0 is never a scheduled deload', () => {
    expect(shouldDeload({ week: 0, history: [] })).toEqual({ deload: false });
  });

  it('a high-impact move with nothing to swap to keeps the move but still cuts sets', () => {
    const burpee = ex('burpee');
    const r = applyReadiness({
      items: [{ slotExerciseId: burpee.id, exercise: burpee, sets: 1, target: burpee.target, loadKg: null }],
      readiness: { sleep: 1, soreness: 1, energy: 1 },
      candidates: [burpee],
      equipment: ['none'],
    });
    expect(r.next[0]!.exercise.slug).toBe('burpee');
    expect(r.next[0]!.sets).toBe(1);
    expect(r.changes).toEqual([]);
  });

  it('no candidate shares a pattern or muscle: no swap', () => {
    const calfOnly = { ...ex('wall-sit'), id: 'calf', pattern: 'lunge' as const, muscle_groups: ['calves' as const] };
    expect(chooseSwap({ exercise: ex('push-up'), candidates: [calfOnly], equipment: ['none', 'wall'] })).toBeNull();
    expect(chooseSwap({ exercise: ex('push-up'), candidates: ALL, equipment: [], preferEasier: true })).toBeNull();
  });

  it('a slot whose exercise no longer exists is dropped from the session', () => {
    expect(
      buildSession({
        items: [{ exerciseId: 'gone', sets: 3, target: ex('push-up').target }],
        states: new Map(),
        exercises: new Map(),
      }),
    ).toEqual([]);
  });

  it('a progressed variation that was removed falls back to the slot exercise', () => {
    const knee = ex('knee-push-up');
    const s = buildSession({
      items: [{ exerciseId: knee.id, sets: 3, target: knee.target }],
      states: new Map([[knee.id, { ...initialState(knee.id), currentExerciseId: 'removed' }]]),
      exercises: new Map([[knee.id, knee]]),
    });
    expect(s[0]!.exercise.slug).toBe('knee-push-up');
  });

  it('timed holds: missing seconds count as zero; RPE 9 holds are not progress', () => {
    const plank = ex('forearm-plank');
    const s = initialState(plank.id);
    expect(classifySession(plank, s, [hold(30), { ...hold(30), seconds: null }, hold(30)], 3)).toBe('missed');
    expect(classifySession(plank, s, [hold(30, 9), hold(30), hold(30)], 3)).toBe('inRange');
  });

  it('missing reps count as zero', () => {
    const goblet = ex('goblet-squat');
    expect(classifySession(goblet, initialState(goblet.id), [reps(12), { ...reps(12), reps: null }, reps(12)], 3)).toBe('missed');
  });

  it('bodyweight with 3 misses and no easier variation just holds', () => {
    const wall = ex('wall-push-up');
    const r = progressExercise({
      exercise: wall, state: { ...initialState(wall.id), consecutiveMisses: 2 },
      sets: [reps(3), reps(3), reps(3)], targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.consecutiveMisses).toBe(3);
    expect(r.changes).toEqual([]);
  });

  it('weighted lift with no known load progresses from zero to one step', () => {
    const goblet = ex('goblet-squat');
    const r = progressExercise({
      exercise: goblet, state: initialState(goblet.id),
      sets: [reps(12), reps(12), reps(12)], targetSets: 3, harder: null, easier: null,
    });
    expect(r.next.workingLoadKg).toBe(5);
  });
});
