import { estimatedOneRepMax, isWeighted, type EngineExercise } from '../../engine';
import type { SetLog, WorkoutLog } from '../../lib/schemas/user';

// ---------- dates (local calendar days, YYYY-MM-DD) ----------

const DAY = 86_400_000;
const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);

/** ISO week id like "2026-W40" for a YYYY-MM-DD date. */
export function isoWeek(date: string): string {
  // Standard ISO-8601: the week belongs to the year of its Thursday.
  const d = new Date(toUtc(date));
  const dayNum = d.getUTCDay() || 7; // Mon = 1 … Sun = 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ---------- streaks ----------

/**
 * Longest allowed gap (days) between two workouts for a training rhythm of
 * `daysPerWeek`: the planned rest days plus one. 3/week → 4, 7/week → 2.
 */
export function maxGapDays(daysPerWeek: number): number {
  return Math.ceil(7 / Math.max(1, Math.min(7, daysPerWeek))) + 1;
}

export type Streak = {
  /** Workouts in the current run (0 = no live streak). */
  current: number;
  best: number;
  /** A freeze was spent this ISO week (one per week). */
  freezeUsedThisWeek: boolean;
};

/**
 * A streak counts workouts done on rhythm. Rest days are built in: a run
 * survives as long as each workout comes within `maxGapDays` of the last.
 * Once per ISO week a "rest day freeze" forgives one extra day.
 */
export function computeStreak(input: {
  workoutDates: readonly string[];
  today: string;
  daysPerWeek: number;
}): Streak {
  const gap = maxGapDays(input.daysPerWeek);
  const dates = [...new Set(input.workoutDates)].sort();
  const freezes = new Set<string>();
  let run = 0;
  let best = 0;
  let prev: string | null = null;

  const fits = (from: string, to: string): boolean => {
    const d = daysBetween(from, to);
    if (d <= gap) return true;
    const week = isoWeek(to);
    if (d === gap + 1 && !freezes.has(week)) {
      freezes.add(week);
      return true;
    }
    return false;
  };

  for (const date of dates) {
    run = prev && fits(prev, date) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = date;
  }
  const alive = prev !== null && fits(prev, input.today);
  return { current: alive ? run : 0, best, freezeUsedThisWeek: freezes.has(isoWeek(input.today)) };
}

// ---------- personal bests ----------

export type PersonalBest =
  | { kind: 'e1rm'; exerciseId: string; name: string; value: number; loadKg: number; reps: number }
  | { kind: 'reps'; exerciseId: string; name: string; value: number }
  | { kind: 'hold'; exerciseId: string; name: string; value: number };

export function personalBests(
  sets: readonly SetLog[],
  exercises: ReadonlyMap<string, EngineExercise>,
): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const s of sets) {
    if (!s.completed) continue;
    const ex = exercises.get(s.exercise_id);
    if (!ex) continue;
    let pb: PersonalBest | null = null;
    if (isWeighted(ex)) {
      const e = estimatedOneRepMax(s.load_kg, s.reps);
      if (e) pb = { kind: 'e1rm', exerciseId: ex.id, name: ex.name, value: Math.round(e * 10) / 10, loadKg: s.load_kg ?? 0, reps: s.reps ?? 0 };
    } else if (ex.target.type === 'time') {
      if (s.seconds) pb = { kind: 'hold', exerciseId: ex.id, name: ex.name, value: s.seconds };
    } else if (s.reps) {
      pb = { kind: 'reps', exerciseId: ex.id, name: ex.name, value: s.reps };
    }
    const old = best.get(ex.id);
    if (pb && (!old || pb.value > old.value)) best.set(ex.id, pb);
  }
  return [...best.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- charts ----------

/** Monday (YYYY-MM-DD) of the week a date falls in. */
export function weekStart(date: string): string {
  const t = toUtc(date);
  const day = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - day * DAY).toISOString().slice(0, 10);
}

export type WeekVolume = { weekStart: string; sets: number; tonnageKg: number };

/** Completed sets and tonnage (kg × reps) per week for the last `weeks` weeks, oldest first. */
export function weeklyVolume(input: {
  workouts: readonly { id: string; data: WorkoutLog }[];
  sets: readonly SetLog[];
  today: string;
  weeks: number;
  localDateOf: (iso: string) => string;
}): WeekVolume[] {
  const thisWeek = weekStart(input.today);
  const buckets = new Map<string, WeekVolume>();
  for (let i = input.weeks - 1; i >= 0; i--) {
    const ws = new Date(toUtc(thisWeek) - i * 7 * DAY).toISOString().slice(0, 10);
    buckets.set(ws, { weekStart: ws, sets: 0, tonnageKg: 0 });
  }
  const weekOf = new Map(
    input.workouts
      .filter((w) => w.data.status === 'completed')
      .map((w) => [w.id, weekStart(input.localDateOf(w.data.started_at))]),
  );
  for (const s of input.sets) {
    const bucket = buckets.get(weekOf.get(s.workout_log_id) ?? '');
    if (!bucket || !s.completed) continue;
    bucket.sets += 1;
    bucket.tonnageKg += (s.load_kg ?? 0) * (s.reps ?? 0);
  }
  return [...buckets.values()];
}

// ---------- monthly recap ----------

export type MonthlyRecap = {
  month: string; // YYYY-MM
  workouts: number;
  minutes: number;
  sets: number;
  tonnageKg: number;
  favourite: string | null;
  activeDays: number;
};

export function monthlyRecap(input: {
  month: string;
  workouts: readonly { id: string; data: WorkoutLog }[];
  sets: readonly SetLog[];
  exercises: ReadonlyMap<string, EngineExercise>;
  localDateOf: (iso: string) => string;
}): MonthlyRecap {
  const inMonth = input.workouts.filter(
    (w) => w.data.status === 'completed' && input.localDateOf(w.data.started_at).startsWith(input.month),
  );
  const ids = new Set(inMonth.map((w) => w.id));
  const sets = input.sets.filter((s) => ids.has(s.workout_log_id) && s.completed);
  const counts = new Map<string, number>();
  for (const s of sets) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return {
    month: input.month,
    workouts: inMonth.length,
    minutes: Math.round(inMonth.reduce((n, w) => n + (w.data.duration_sec ?? 0), 0) / 60),
    sets: sets.length,
    tonnageKg: Math.round(sets.reduce((n, s) => n + (s.load_kg ?? 0) * (s.reps ?? 0), 0)),
    favourite: top ? (input.exercises.get(top[0])?.name ?? null) : null,
    activeDays: new Set(inMonth.map((w) => input.localDateOf(w.data.started_at))).size,
  };
}

// ---------- lessons ----------

/** Quiz score: correct answers out of the questions. Unanswered counts as wrong. */
export function scoreQuiz(answers: readonly (number | null)[], correct: readonly number[]): number {
  return correct.reduce((n, c, i) => n + (answers[i] === c ? 1 : 0), 0);
}
