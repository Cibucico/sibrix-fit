import type { RecordWrite } from '../../db/records';
import {
  applyDeload,
  applyReadiness,
  buildSession,
  estimatedOneRepMax,
  type EngineExercise,
  type ExerciseState,
  initialState,
  isWeighted,
  type LiftHistory,
  type PlanChange,
  progressExercise,
  type ReadinessInput,
  type SessionItem,
  type SetResult,
  shouldDeload,
} from '../../engine';
import { type MasteryLevel, updateMastery } from '../../engine/mastery';
import type {
  Equipment,
  ExerciseVariation,
  Programme,
  ProgrammeWorkoutExercise,
  Target,
} from '../../lib/schemas/content';
import type {
  PlannedItem,
  SetLog,
  UserExerciseState,
  UserProgramme,
  UserSkillProgress,
  WorkoutLog,
} from '../../lib/schemas/user';

// ---------- record <-> engine mapping ----------

export function toEngineState(r: UserExerciseState): ExerciseState {
  return {
    slotExerciseId: r.exercise_id,
    currentExerciseId: r.current_exercise_id,
    workingLoadKg: r.working_load_kg,
    consecutiveMisses: r.consecutive_misses,
    targetSeconds: r.target_seconds,
    extraSets: r.extra_sets,
  };
}

export function fromEngineState(s: ExerciseState): UserExerciseState {
  return {
    exercise_id: s.slotExerciseId,
    current_exercise_id: s.currentExerciseId,
    working_load_kg: s.workingLoadKg,
    consecutive_misses: s.consecutiveMisses,
    target_seconds: s.targetSeconds,
    extra_sets: s.extraSets,
  };
}

export function toPlanned(items: readonly SessionItem[]): PlannedItem[] {
  return items.map((i) => ({
    slot_exercise_id: i.slotExerciseId,
    exercise_id: i.exercise.id,
    sets: i.sets,
    target: i.target,
    load_kg: i.loadKg,
  }));
}

export function toSetResult(s: SetLog): SetResult {
  return { reps: s.reps, seconds: s.seconds, loadKg: s.load_kg, rpe: s.rpe, completed: s.completed };
}

// ---------- planning today ----------

/**
 * Today's session: the programme day with each slot's progressed variation,
 * then a deload (5th week or performance drop), then readiness adjustments.
 */
export function planToday(input: {
  workoutItems: readonly ProgrammeWorkoutExercise[];
  states: ReadonlyMap<string, ExerciseState>;
  exercises: ReadonlyMap<string, EngineExercise>;
  week: number;
  history: readonly LiftHistory[];
  readiness: ReadinessInput | null;
  equipment: readonly Equipment[];
}): { items: SessionItem[]; changes: PlanChange[] } {
  const base = buildSession({
    items: input.workoutItems.map((i) => ({ exerciseId: i.exercise_id, sets: i.sets, target: i.target })),
    states: input.states,
    exercises: input.exercises,
  });
  const deload = applyDeload(base, shouldDeload({ week: input.week, history: input.history }));
  if (!input.readiness) return { items: deload.next, changes: deload.changes };
  const ready = applyReadiness({
    items: deload.next,
    readiness: input.readiness,
    candidates: [...input.exercises.values()],
    equipment: input.equipment,
  });
  return { items: ready.next, changes: [...deload.changes, ...ready.changes] };
}

/** Best e1RM per completed workout for each weighted lift, oldest first. */
export function buildLiftHistory(input: {
  workouts: readonly { id: string; data: WorkoutLog }[];
  sets: readonly SetLog[];
  exercises: ReadonlyMap<string, EngineExercise>;
}): LiftHistory[] {
  const done = input.workouts
    .filter((w) => w.data.status === 'completed')
    .sort((a, b) => a.data.started_at.localeCompare(b.data.started_at));
  const byLift = new Map<string, number[]>();
  for (const w of done) {
    const best = new Map<string, number>();
    for (const s of input.sets) {
      if (s.workout_log_id !== w.id || !s.completed) continue;
      const ex = input.exercises.get(s.exercise_id);
      if (!ex || !isWeighted(ex)) continue;
      const e1rm = estimatedOneRepMax(s.load_kg, s.reps);
      if (e1rm !== null && e1rm > (best.get(s.exercise_id) ?? 0)) best.set(s.exercise_id, e1rm);
    }
    for (const [id, v] of best) byLift.set(id, [...(byLift.get(id) ?? []), v]);
  }
  return [...byLift].map(([exerciseId, e1rms]) => ({
    exerciseId,
    name: input.exercises.get(exerciseId)?.name ?? exerciseId,
    e1rms,
  }));
}

// ---------- finishing ----------

export type StateRecord = { id: string; data: UserExerciseState };

/** Moves the enrolment to the next day, rolling over weeks and finishing the programme. */
export function advanceProgramme(enrolment: UserProgramme, programme: Programme): UserProgramme {
  const nextDay = enrolment.next_day_index + 1;
  if (nextDay <= programme.days_per_week) return { ...enrolment, next_day_index: nextDay };
  const nextWeek = enrolment.current_week + 1;
  if (nextWeek > programme.weeks) {
    return { ...enrolment, next_day_index: 1, current_week: programme.weeks, status: 'completed' };
  }
  return { ...enrolment, next_day_index: 1, current_week: nextWeek };
}

/**
 * Everything saved when a workout ends, as one atomic batch: the completed
 * workout log, each slot's new progression state, the plan changes (with the
 * workout id so the summary can show them) and the programme's next day.
 */
export function planFinishWrites(input: {
  workout: { id: string; data: WorkoutLog };
  sets: readonly SetLog[];
  /** Plan changes made before the workout (deload, readiness, pain swaps). */
  sessionChanges: readonly PlanChange[];
  states: ReadonlyMap<string, StateRecord>;
  exercises: ReadonlyMap<string, EngineExercise>;
  enrolment: { id: string; data: UserProgramme } | null;
  programme: Programme | null;
  /**
   * Exercises trimmed for the day (low readiness or deload), or 'all' on a
   * deload. A reduced session is neither progress nor a miss.
   */
  reducedVolume?: ReadonlySet<string> | 'all';
  /** Skill-tree state; omit to skip mastery tracking. */
  skills?: {
    progress: ReadonlyMap<string, { id: string; data: UserSkillProgress }>;
    /** Each move's harder edge (with its unlock target), keyed by the easier move. */
    harderEdges: ReadonlyMap<string, ExerciseVariation>;
  };
  now: Date;
  newId: () => string;
}): { writes: RecordWrite[]; changes: PlanChange[] } {
  const { workout, now, newId } = input;
  const at = now.toISOString();
  const plan = workout.data.plan ?? [];
  const writes: RecordWrite[] = [];
  const changes: PlanChange[] = [...input.sessionChanges];
  // Records written in this batch too, so a move is never given two progress rows.
  const skillRows = new Map(input.skills?.progress ?? []);

  writes.push({
    table: 'workout_logs',
    id: workout.id,
    data: {
      ...workout.data,
      status: 'completed',
      completed_at: at,
      duration_sec: Math.max(0, Math.round((now.getTime() - Date.parse(workout.data.started_at)) / 1000)),
    },
  });

  for (const item of plan) {
    const exercise = input.exercises.get(item.exercise_id);
    const existing = input.states.get(item.slot_exercise_id);
    if (!exercise) continue;
    const logged = input.sets
      .filter((s) => s.exercise_id === item.exercise_id)
      .sort((a, b) => a.set_index - b.set_index);
    // Skipped, stopped because it hurt, or trimmed for the day: never progress it or count it as a miss.
    if (logged.length === 0 || logged.some((s) => s.pain_flag)) continue;
    const reduced = input.reducedVolume;
    const trimmed = reduced === 'all' || !!reduced?.has(item.exercise_id);
    const sets = logged.map(toSetResult);

    // Skill tree: any honest session earns mastery; a trimmed one can't unlock the next move.
    if (input.skills) {
      const skill = skillRows.get(exercise.id);
      const edge = input.skills.harderEdges.get(exercise.id) ?? null;
      const current = (skill?.data.mastery_level ?? 0) as MasteryLevel;
      const m = updateMastery({ current, sets, target: item.target, unlock: trimmed ? null : edge?.unlock_target ?? null });
      const level = trimmed ? (Math.max(current, Math.min(m.level, 2)) as MasteryLevel) : m.level;
      if (level !== current || !skill) {
        const row = {
          id: skill?.id ?? newId(),
          data: {
            exercise_id: exercise.id,
            mastery_level: level,
            unlocked_at: skill?.data.unlocked_at ?? at,
            mastered_at: level === 3 ? (skill?.data.mastered_at ?? at) : (skill?.data.mastered_at ?? null),
          },
        };
        skillRows.set(exercise.id, row);
        writes.push({ table: 'user_skill_progress', ...row });
      }
      if (m.unlocked && edge && !trimmed) {
        const next = input.exercises.get(edge.to_exercise_id);
        if (!skillRows.has(edge.to_exercise_id)) {
          const row = { id: newId(), data: { exercise_id: edge.to_exercise_id, mastery_level: 0, unlocked_at: at, mastered_at: null } };
          skillRows.set(edge.to_exercise_id, row);
          writes.push({ table: 'user_skill_progress', ...row });
        }
        changes.push({
          kind: 'skillUnlocked',
          exerciseId: exercise.id,
          change: { from: exercise.id, to: edge.to_exercise_id },
          reasonKey: 'skillUnlocked',
          reasonParams: { exercise: exercise.name, next: next?.name ?? '' },
        });
      }
    }

    if (trimmed) continue;
    const state = existing ? toEngineState(existing.data) : initialState(item.slot_exercise_id);
    // A low-readiness swap trained a different move than the slot's variation: don't progress it.
    if (state.currentExerciseId !== exercise.id) continue;
    const lookup = (id: string | null) => (id ? (input.exercises.get(id) ?? null) : null);
    const result = progressExercise({
      exercise,
      state,
      sets,
      targetSets: item.sets,
      harder: lookup(exercise.harder_variation_id),
      easier: lookup(exercise.easier_variation_id),
    });
    writes.push({ table: 'user_exercise_state', id: existing?.id ?? newId(), data: fromEngineState(result.next) });
    changes.push(...result.changes);
  }

  for (const c of changes) {
    writes.push({
      table: 'plan_changes',
      id: newId(),
      data: {
        exercise_id: c.exerciseId,
        kind: c.kind,
        change: { ...c.change, workout_log_id: workout.id },
        reason_key: c.reasonKey,
        reason_params: c.reasonParams,
        created_at: at,
      },
    });
  }

  if (input.enrolment && input.programme) {
    writes.push({
      table: 'user_programmes',
      id: input.enrolment.id,
      data: advanceProgramme(input.enrolment.data, input.programme),
    });
  }

  return { writes, changes };
}

/** Which exercises a workout's recorded changes trimmed (see planFinishWrites). */
export function reducedVolumeFrom(
  changes: readonly { reason_key: string; exercise_id: string | null; change: Record<string, unknown> }[],
): ReadonlySet<string> | 'all' {
  if (changes.some((c) => c.reason_key === 'deloadScheduled' || c.reason_key === 'deloadPerformance')) {
    return 'all';
  }
  const ids = new Set<string>();
  for (const c of changes) {
    if (c.reason_key !== 'lowReadiness' || !c.exercise_id) continue;
    // If the trimmed move was also swapped for a gentler one, the workout trained the swap.
    const swapped = changes.find((s) => s.reason_key === 'lowImpactSwap' && s.exercise_id === c.exercise_id);
    const id = swapped?.change.to ?? c.exercise_id;
    if (typeof id === 'string') ids.add(id);
  }
  return ids;
}

// ---------- session summary ----------

export type Highlight =
  | { kind: 'pb'; exerciseId: string; name: string; e1rm: number }
  | { kind: 'repsPb'; exerciseId: string; name: string; reps: number }
  | { kind: 'holdPb'; exerciseId: string; name: string; seconds: number };

/** Personal bests set in this workout compared with every earlier set. */
export function findHighlights(input: {
  workoutId: string;
  sets: readonly SetLog[];
  exercises: ReadonlyMap<string, EngineExercise>;
}): Highlight[] {
  const now = input.sets.filter((s) => s.workout_log_id === input.workoutId && s.completed);
  const before = input.sets.filter((s) => s.workout_log_id !== input.workoutId && s.completed);
  const out: Highlight[] = [];
  for (const id of new Set(now.map((s) => s.exercise_id))) {
    const ex = input.exercises.get(id);
    if (!ex) continue;
    const mine = now.filter((s) => s.exercise_id === id);
    const past = before.filter((s) => s.exercise_id === id);
    if (past.length === 0) continue; // First time: nothing to beat yet.
    if (isWeighted(ex)) {
      const best = (xs: readonly SetLog[]) => Math.max(0, ...xs.map((s) => estimatedOneRepMax(s.load_kg, s.reps) ?? 0));
      const today = best(mine);
      if (today > best(past)) out.push({ kind: 'pb', exerciseId: id, name: ex.name, e1rm: Math.round(today * 10) / 10 });
    } else if (ex.target.type === 'time') {
      const today = Math.max(0, ...mine.map((s) => s.seconds ?? 0));
      if (today > Math.max(0, ...past.map((s) => s.seconds ?? 0))) {
        out.push({ kind: 'holdPb', exerciseId: id, name: ex.name, seconds: today });
      }
    } else {
      const today = Math.max(0, ...mine.map((s) => s.reps ?? 0));
      if (today > Math.max(0, ...past.map((s) => s.reps ?? 0))) {
        out.push({ kind: 'repsPb', exerciseId: id, name: ex.name, reps: today });
      }
    }
  }
  return out;
}

/**
 * Where the player is: the first exercise with sets still to do. An exercise
 * stopped with "This hurts" is finished. null = every exercise is done.
 */
export function playerPosition(
  plan: readonly PlannedItem[],
  sets: readonly SetLog[],
): { itemIndex: number; setNumber: number } | null {
  for (let i = 0; i < plan.length; i++) {
    const item = plan[i]!;
    const mine = sets.filter((s) => s.exercise_id === item.exercise_id);
    if (mine.some((s) => s.pain_flag)) continue;
    if (mine.length < item.sets) return { itemIndex: i, setNumber: mine.length + 1 };
  }
  return null;
}

/** The value the logging controls start at for a set. */
export function defaultSetValues(target: Target, loadKg: number | null): { reps: number; seconds: number; loadKg: number | null } {
  return target.type === 'reps'
    ? { reps: target.rep_range[0], seconds: 0, loadKg }
    : { reps: 0, seconds: target.seconds, loadKg };
}

/**
 * Readiness to plan with when the person skipped the check-in. If their last
 * workout felt too hard, plan today like a low-readiness day (lighter volume,
 * lower impact); otherwise plan normally.
 */
export function readinessFromFeel(
  checkin: ReadinessInput | null,
  lastFeel: WorkoutLog['feel'] | undefined,
): ReadinessInput | null {
  if (checkin) return checkin;
  return lastFeel === 'hard' ? { sleep: 3, soreness: 2, energy: 2 } : null;
}
