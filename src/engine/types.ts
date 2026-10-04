import type { Equipment, Level, MuscleGroup, Pattern, Target } from '../lib/schemas/content';

/** The parts of an exercise the engine needs. */
export type EngineExercise = {
  id: string;
  slug: string;
  name: string;
  pattern: Pattern;
  level: Level;
  impact: 'low' | 'high';
  equipment: readonly Equipment[];
  muscle_groups: readonly MuscleGroup[];
  target: Target;
  easier_variation_id: string | null;
  harder_variation_id: string | null;
};

/** One logged set. */
export type SetResult = {
  reps: number | null;
  seconds: number | null;
  loadKg: number | null;
  rpe: number | null;
  completed: boolean;
};

/**
 * Per-slot progression state. A "slot" is a programme exercise; the user may
 * be doing an easier or harder variation of it (`currentExerciseId`).
 */
export type ExerciseState = {
  slotExerciseId: string;
  currentExerciseId: string;
  workingLoadKg: number | null;
  consecutiveMisses: number;
  /** Timed holds: current target seconds (null = the exercise's own target). */
  targetSeconds: number | null;
  /** Extra sets earned on maxed-out bodyweight moves. */
  extraSets: number;
};

/** i18n keys under engine.reason.* — rendered on device in the user's language. */
export type ReasonKey =
  | 'loadUp'
  | 'loadDown'
  | 'hold'
  | 'harderVariation'
  | 'easierVariation'
  | 'holdLonger'
  | 'extraSet'
  | 'lowReadiness'
  | 'lowImpactSwap'
  | 'deloadScheduled'
  | 'deloadPerformance'
  | 'painSwap'
  | 'manualSwap'
  | 'skillUnlocked';

export type PlanChange = {
  kind: ReasonKey;
  exerciseId: string;
  change: Record<string, string | number | boolean | null>;
  reasonKey: ReasonKey;
  reasonParams: Record<string, string | number>;
};

export type EngineResult<T> = { next: T; changes: PlanChange[] };

/** One exercise in today's session, after all adjustments. */
export type SessionItem = {
  slotExerciseId: string;
  exercise: EngineExercise;
  sets: number;
  target: Target;
  loadKg: number | null;
};

export type ReadinessInput = { sleep: number; soreness: number; energy: number };
