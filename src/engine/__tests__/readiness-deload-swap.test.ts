import type { Equipment } from '../../lib/schemas/content';
import { applyDeload, shouldDeload } from '../deload';
import { applyReadiness, isLowReadiness, readinessScore } from '../readiness';
import { buildSession, initialState } from '../session';
import { chooseSwap } from '../swap';
import { ALL, ex } from '../testing/fixtures';
import type { SessionItem } from '../types';
import { estimatedOneRepMax, roundLoad } from '../util';

const HOME: Equipment[] = ['none', 'wall', 'chair_or_box', 'bench_or_chair', 'box_or_step'];
const item = (slug: string, sets = 3, loadKg: number | null = null): SessionItem => {
  const e = ex(slug);
  return { slotExerciseId: e.id, exercise: e, sets, target: { ...e.target, sets }, loadKg };
};

describe('readiness', () => {
  it('scores 3–15 and rejects out-of-range values', () => {
    expect(readinessScore({ sleep: 5, soreness: 5, energy: 5 })).toBe(15);
    expect(() => readinessScore({ sleep: 0, soreness: 3, energy: 3 })).toThrow(RangeError);
    expect(() => readinessScore({ sleep: 3, soreness: 6, energy: 3 })).toThrow(RangeError);
  });
  it('7 or less is a low day; 8 is not', () => {
    expect(isLowReadiness({ sleep: 3, soreness: 2, energy: 2 })).toBe(true);
    expect(isLowReadiness({ sleep: 3, soreness: 3, energy: 2 })).toBe(false);
  });
  it('a normal day changes nothing', () => {
    const items = [item('jumping-jack'), item('bodyweight-squat')];
    const r = applyReadiness({ items, readiness: { sleep: 4, soreness: 4, energy: 4 }, candidates: ALL, equipment: HOME });
    expect(r.next).toEqual(items);
    expect(r.changes).toEqual([]);
  });
  it('a low day cuts sets ~30% and swaps high-impact moves, with reasons', () => {
    const items = [item('jumping-jack'), item('bodyweight-squat'), item('glute-bridge', 2)];
    const r = applyReadiness({ items, readiness: { sleep: 2, soreness: 2, energy: 2 }, candidates: ALL, equipment: HOME });
    expect(r.next.map((i) => i.sets)).toEqual([2, 2, 1]);
    expect(r.next[0]!.exercise.impact).toBe('low');
    expect(r.next[0]!.exercise.id).not.toBe(ex('jumping-jack').id);
    expect(r.next.every((i) => i.target.sets === i.sets)).toBe(true);
    expect(r.changes.map((c) => c.kind)).toEqual(['lowImpactSwap', 'lowReadiness', 'lowReadiness', 'lowReadiness']);
  });
});

describe('chooseSwap', () => {
  it('prefers the easier variation for a pain swap', () => {
    const s = chooseSwap({ exercise: ex('push-up'), candidates: ALL, equipment: HOME, preferEasier: true });
    expect(s?.slug).toBe('knee-push-up');
  });
  it('only suggests moves the user has the equipment for', () => {
    const s = chooseSwap({ exercise: ex('goblet-squat'), candidates: ALL, equipment: HOME });
    expect(s).not.toBeNull();
    expect(s!.equipment.every((e) => HOME.includes(e))).toBe(true);
    expect(s!.pattern).toBe('squat');
  });
  it('never returns a high-impact move for a non-pain swap', () => {
    for (const slug of ['burpee', 'jumping-jack', 'mountain-climber']) {
      const s = chooseSwap({ exercise: ex(slug), candidates: ALL, equipment: HOME });
      expect(s?.impact).toBe('low');
    }
  });
  it('skips moves already in the session', () => {
    const s = chooseSwap({
      exercise: ex('goblet-squat'), candidates: ALL, equipment: HOME,
      exclude: [ex('bodyweight-squat').id, ex('box-squat').id, ex('wall-sit').id],
    });
    expect(s?.slug).not.toMatch(/bodyweight-squat|box-squat|wall-sit/);
  });
});

describe('deload', () => {
  it('every 5th week', () => {
    expect(shouldDeload({ week: 5, history: [] })).toEqual({ deload: true, reason: 'scheduled', week: 5 });
    expect(shouldDeload({ week: 10, history: [] })).toMatchObject({ deload: true });
    expect(shouldDeload({ week: 4, history: [] })).toEqual({ deload: false });
  });
  it('performance drop >5% on 2+ lifts', () => {
    const history = [
      { exerciseId: 'a', name: 'Back Squat', e1rms: [100, 102, 101, 95] },
      { exerciseId: 'b', name: 'Bench Press', e1rms: [80, 82, 77] },
      { exerciseId: 'c', name: 'Row', e1rms: [60, 61, 60] },
    ];
    expect(shouldDeload({ week: 3, history })).toEqual({
      deload: true, reason: 'performance', lifts: ['Back Squat', 'Bench Press'],
    });
  });
  it('one lift dropping is not enough; a 5% dip exactly is not a drop', () => {
    expect(shouldDeload({ week: 3, history: [
      { exerciseId: 'a', name: 'A', e1rms: [100, 90] },
      { exerciseId: 'b', name: 'B', e1rms: [100, 95] },
    ] })).toEqual({ deload: false });
  });
  it('applies 40% fewer sets and 10% lighter loads with one reason', () => {
    const r = applyDeload([item('goblet-squat', 3, 20), item('bodyweight-squat', 4)], {
      deload: true, reason: 'scheduled', week: 5,
    });
    expect(r.next.map((i) => [i.sets, i.loadKg])).toEqual([[2, 17.5], [2, null]]);
    expect(r.changes).toHaveLength(1);
    expect(r.changes[0]).toMatchObject({ reasonKey: 'deloadScheduled', reasonParams: { week: 5 } });
  });
  it('no deload leaves the session alone', () => {
    const items = [item('goblet-squat', 3, 20)];
    expect(applyDeload(items, { deload: false })).toEqual({ next: items, changes: [] });
  });
});

describe('buildSession', () => {
  const exercises = new Map(ALL.map((e) => [e.id, e]));
  const knee = ex('knee-push-up');
  const plank = ex('forearm-plank');

  it('uses programme targets for untrained slots', () => {
    const s = buildSession({ items: [{ exerciseId: knee.id, sets: 2, target: { ...knee.target, sets: 2 } }], states: new Map(), exercises });
    expect(s[0]).toMatchObject({ exercise: { slug: 'knee-push-up' }, sets: 2, loadKg: null });
  });
  it('swaps in the progressed variation with its own rep range and earned sets', () => {
    const states = new Map([[knee.id, { ...initialState(knee.id), currentExerciseId: ex('push-up').id, extraSets: 1 }]]);
    const s = buildSession({ items: [{ exerciseId: knee.id, sets: 3, target: knee.target }], states, exercises });
    expect(s[0]!.exercise.slug).toBe('push-up');
    expect(s[0]!.sets).toBe(4);
    expect(s[0]!.target).toMatchObject({ type: 'reps', rep_range: [6, 12], sets: 4 });
  });
  it('applies a longer hold time', () => {
    const states = new Map([[plank.id, { ...initialState(plank.id), targetSeconds: 45 }]]);
    const s = buildSession({ items: [{ exerciseId: plank.id, sets: 3, target: plank.target }], states, exercises });
    expect(s[0]!.target).toMatchObject({ type: 'time', seconds: 45 });
  });
});

describe('utilities', () => {
  it('Epley e1RM; bodyweight has none', () => {
    expect(estimatedOneRepMax(100, 5)).toBeCloseTo(116.67, 2);
    expect(estimatedOneRepMax(null, 10)).toBeNull();
  });
  it('rounds to 2.5 kg plates', () => {
    expect(roundLoad(18)).toBe(17.5);
    expect(roundLoad(19)).toBe(20);
    expect(roundLoad(0.4)).toBe(2.5);
  });
});
