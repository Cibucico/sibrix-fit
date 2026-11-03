import type { MuscleGroup } from '../../lib/schemas/content';

export type PlanCell = { week: number; day: number; state: 'done' | 'next' | 'todo' };

/** The programme as a grid of weeks × training days, with where you are in it. */
export function planGrid(input: {
  weeks: number;
  daysPerWeek: number;
  currentWeek: number;
  nextDay: number;
  completed: boolean;
}): PlanCell[][] {
  return Array.from({ length: input.weeks }, (_, w) =>
    Array.from({ length: input.daysPerWeek }, (_, d) => {
      const week = w + 1;
      const day = d + 1;
      const before = week < input.currentWeek || (week === input.currentWeek && day < input.nextDay);
      const state: PlanCell['state'] =
        input.completed || before ? 'done' : week === input.currentWeek && day === input.nextDay ? 'next' : 'todo';
      return { week, day, state };
    }),
  );
}

/** Recovery level per muscle: 3 worked in the last 48 h, 2 within 96 h, 1 within 7 days. */
export type Recovery = 1 | 2 | 3;

/**
 * How recently each muscle group was trained, from completed sets. A set counts
 * for every muscle its exercise lists; the most recent session wins.
 */
export function muscleRecovery(input: {
  workouts: readonly { id: string; startedAt: string }[];
  sets: readonly { workout_log_id: string; exercise_id: string; completed: boolean }[];
  musclesOf: (exerciseId: string) => readonly MuscleGroup[] | undefined;
  now: Date;
}): Map<MuscleGroup, Recovery> {
  const started = new Map(input.workouts.map((w) => [w.id, Date.parse(w.startedAt)]));
  const latest = new Map<MuscleGroup, number>();
  for (const s of input.sets) {
    if (!s.completed) continue;
    const at = started.get(s.workout_log_id);
    if (at === undefined) continue;
    for (const m of input.musclesOf(s.exercise_id) ?? []) {
      if (m === 'full_body') continue;
      latest.set(m, Math.max(latest.get(m) ?? 0, at));
    }
  }
  const out = new Map<MuscleGroup, Recovery>();
  const now = input.now.getTime();
  for (const [m, at] of latest) {
    const hours = (now - at) / 36e5;
    if (hours < 0 || hours > 24 * 7) continue;
    out.set(m, hours <= 48 ? 3 : hours <= 96 ? 2 : 1);
  }
  return out;
}
