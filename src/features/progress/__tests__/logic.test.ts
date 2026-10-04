import { updateMastery } from '../../../engine/mastery';
import { ALL, ex, hold, reps } from '../../../engine/testing/fixtures';
import type { SetLog, WorkoutLog } from '../../../lib/schemas/user';
import {
  computeStreak,
  isoWeek,
  maxGapDays,
  monthlyRecap,
  personalBests,
  scoreQuiz,
  weeklyVolume,
  weekStart,
} from '../logic';

const exercises = new Map(ALL.map((e) => [e.id, e]));
const sl = (w: string, slug: string, reps: number | null, load: number | null = null, seconds: number | null = null): SetLog => ({
  workout_log_id: w, exercise_id: ex(slug).id, set_index: 1, reps, seconds, load_kg: load, rpe: 7, completed: true, pain_flag: false,
});
const wl = (id: string, started: string, duration = 1800): { id: string; data: WorkoutLog } => ({
  id,
  data: { programme_workout_id: null, user_programme_id: null, readiness_checkin_id: null, status: 'completed', started_at: started, completed_at: started, duration_sec: duration, notes: null, plan: null },
});
const local = (iso: string) => iso.slice(0, 10);

describe('dates', () => {
  it('ISO weeks, including year boundaries', () => {
    expect(isoWeek('2026-10-03')).toBe('2026-W40');
    expect(isoWeek('2026-01-01')).toBe('2026-W01');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(isoWeek('2024-12-30')).toBe('2025-W01');
  });
  it('week starts on Monday', () => {
    expect(weekStart('2026-10-03')).toBe('2026-09-28');
    expect(weekStart('2026-09-28')).toBe('2026-09-28');
  });
});

describe('streaks', () => {
  it('rest days are built into the rhythm', () => {
    expect(maxGapDays(3)).toBe(4);
    expect(maxGapDays(7)).toBe(2);
    // Mon, Wed, Fri, Mon: every gap ≤ 4 days.
    expect(computeStreak({ workoutDates: ['2026-09-28', '2026-09-30', '2026-10-02', '2026-10-05'], today: '2026-10-06', daysPerWeek: 3 }))
      .toMatchObject({ current: 4, best: 4 });
  });
  it('a gap one day too long is forgiven once per ISO week (the freeze)', () => {
    const s = computeStreak({ workoutDates: ['2026-09-28', '2026-10-03'], today: '2026-10-03', daysPerWeek: 3 });
    expect(s).toMatchObject({ current: 2, freezeUsedThisWeek: true });
  });
  it('a second long gap in the same week breaks the run', () => {
    const s = computeStreak({ workoutDates: ['2026-09-22', '2026-09-27'], today: '2026-10-02', daysPerWeek: 3 });
    // 09-22 -> 09-27 uses W39's freeze; today (W40) is 5 days on, W40's freeze keeps it alive.
    expect(s.current).toBe(2);
    const broken = computeStreak({ workoutDates: ['2026-09-21', '2026-09-26'], today: '2026-10-03', daysPerWeek: 3 });
    expect(broken.current).toBe(0);
    expect(broken.best).toBe(2);
  });
  it('no workouts, no streak', () => {
    expect(computeStreak({ workoutDates: [], today: '2026-10-03', daysPerWeek: 3 })).toEqual({ current: 0, best: 0, freezeUsedThisWeek: false });
  });
  it('two workouts on one day count once', () => {
    expect(computeStreak({ workoutDates: ['2026-10-01', '2026-10-01'], today: '2026-10-01', daysPerWeek: 3 }).current).toBe(1);
  });
});

describe('personal bests', () => {
  it('weighted lifts by e1RM, bodyweight by reps, holds by seconds', () => {
    const pbs = personalBests([
      sl('a', 'goblet-squat', 10, 20), sl('b', 'goblet-squat', 5, 24),
      sl('a', 'push-up', 8), sl('b', 'push-up', 12),
      sl('a', 'forearm-plank', null, null, 45),
      { ...sl('b', 'push-up', 30), completed: false },
    ], exercises);
    expect(pbs.map((p) => [p.name, p.kind, p.value])).toEqual([
      ['Forearm Plank', 'hold', 45],
      ['Goblet Squat', 'e1rm', 28],
      ['Push-Up', 'reps', 12],
    ]);
  });
});

describe('weekly volume and monthly recap', () => {
  const workouts = [wl('w1', '2026-09-29T06:00:00Z', 1800), wl('w2', '2026-10-02T06:00:00Z', 2400), wl('old', '2026-06-01T06:00:00Z')];
  const sets = [sl('w1', 'goblet-squat', 10, 20), sl('w1', 'goblet-squat', 10, 20), sl('w2', 'push-up', 12), sl('old', 'push-up', 5)];
  it('buckets by week, oldest first, with empty weeks', () => {
    const v = weeklyVolume({ workouts, sets, today: '2026-10-03', weeks: 3, localDateOf: local });
    expect(v).toEqual([
      { weekStart: '2026-09-14', sets: 0, tonnageKg: 0 },
      { weekStart: '2026-09-21', sets: 0, tonnageKg: 0 },
      { weekStart: '2026-09-28', sets: 3, tonnageKg: 400 },
    ]);
  });
  it('summarises a month', () => {
    expect(monthlyRecap({ month: '2026-09', workouts, sets, exercises, localDateOf: local })).toEqual({
      month: '2026-09', workouts: 1, minutes: 30, sets: 2, tonnageKg: 400, favourite: 'Goblet Squat', activeDays: 1,
    });
    expect(monthlyRecap({ month: '2026-12', workouts, sets, exercises, localDateOf: local })).toMatchObject({ workouts: 0, favourite: null });
  });
});

describe('mastery', () => {
  const knee = ex('knee-push-up'); // 3 × 8–12, unlock 3 × 12
  const unlock = { type: 'reps' as const, sets: 3, reps: 12 };
  it('levels: completed once → solid → mastered (unlocks)', () => {
    expect(updateMastery({ current: 0, sets: [reps(5)], target: knee.target, unlock })).toEqual({ level: 1, unlocked: false });
    expect(updateMastery({ current: 1, sets: [reps(8), reps(9), reps(8)], target: knee.target, unlock })).toEqual({ level: 2, unlocked: false });
    expect(updateMastery({ current: 2, sets: [reps(12), reps(12), reps(12)], target: knee.target, unlock })).toEqual({ level: 3, unlocked: true });
  });
  it('never goes down, and only unlocks once', () => {
    expect(updateMastery({ current: 3, sets: [reps(3)], target: knee.target, unlock })).toEqual({ level: 3, unlocked: false });
  });
  it('moves with no harder edge top out at solid', () => {
    expect(updateMastery({ current: 0, sets: [reps(15), reps(15), reps(15)], target: ex('superman').target, unlock: null })).toEqual({ level: 2, unlocked: false });
  });
  it('timed holds use seconds', () => {
    const plank = ex('forearm-plank');
    expect(updateMastery({ current: 0, sets: [hold(45), hold(45), hold(45)], target: plank.target, unlock: { type: 'time', sets: 3, seconds: 45 } }).level).toBe(3);
  });
  it('nothing completed changes nothing', () => {
    expect(updateMastery({ current: 0, sets: [{ ...reps(10), completed: false }], target: knee.target, unlock })).toEqual({ level: 0, unlocked: false });
  });
});

describe('quiz', () => {
  it('counts correct answers; unanswered is wrong', () => {
    expect(scoreQuiz([1, 0, null], [1, 0, 2])).toBe(2);
    expect(scoreQuiz([], [0, 1, 2])).toBe(0);
  });
});
