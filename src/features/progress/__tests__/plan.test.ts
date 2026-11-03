import { muscleRecovery, planGrid } from '../plan';

describe('planGrid', () => {
  it('marks finished days, the next day, and the rest', () => {
    const g = planGrid({ weeks: 2, daysPerWeek: 3, currentWeek: 1, nextDay: 2, completed: false });
    expect(g.map((w) => w.map((c) => c.state))).toEqual([
      ['done', 'next', 'todo'],
      ['todo', 'todo', 'todo'],
    ]);
  });

  it('fills every day once the programme is complete', () => {
    const g = planGrid({ weeks: 1, daysPerWeek: 2, currentWeek: 1, nextDay: 1, completed: true });
    expect(g.flat().every((c) => c.state === 'done')).toBe(true);
  });
});

describe('muscleRecovery', () => {
  const now = new Date('2026-11-05T12:00:00Z');
  const workouts = [
    { id: 'a', startedAt: '2026-11-05T07:00:00Z' }, // 5 h ago
    { id: 'b', startedAt: '2026-11-02T07:00:00Z' }, // ~77 h ago
    { id: 'c', startedAt: '2026-10-20T07:00:00Z' }, // > 7 days
  ];
  const muscles: Record<string, ('quads' | 'chest' | 'core' | 'full_body')[]> = {
    squat: ['quads', 'core'],
    push: ['chest'],
    burpee: ['full_body'],
  };
  const set = (w: string, e: string, completed = true) => ({ workout_log_id: w, exercise_id: e, completed });

  it('rates muscles by how recently they worked', () => {
    const r = muscleRecovery({
      workouts,
      sets: [set('a', 'squat'), set('b', 'push'), set('c', 'push')],
      musclesOf: (id) => muscles[id],
      now,
    });
    expect(r.get('quads')).toBe(3);
    expect(r.get('core')).toBe(3);
    expect(r.get('chest')).toBe(2);
  });

  it('ignores skipped sets, full-body labels and old sessions', () => {
    const r = muscleRecovery({ workouts, sets: [set('a', 'push', false), set('a', 'burpee'), set('c', 'squat')], musclesOf: (id) => muscles[id], now });
    expect(r.size).toBe(0);
  });
});
