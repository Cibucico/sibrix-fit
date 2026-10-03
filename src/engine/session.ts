import type { Target } from '../lib/schemas/content';
import type { EngineExercise, ExerciseState, SessionItem } from './types';

/** Fresh state for a programme slot the user has never trained. */
export function initialState(slotExerciseId: string): ExerciseState {
  return {
    slotExerciseId,
    currentExerciseId: slotExerciseId,
    workingLoadKg: null,
    consecutiveMisses: 0,
    targetSeconds: null,
    extraSets: 0,
  };
}

/**
 * Turns a programme workout into today's session: swaps in the variation the
 * user has progressed to, adds earned sets, and applies hold times and loads.
 */
export function buildSession(input: {
  items: readonly { exerciseId: string; sets: number; target: Target }[];
  states: ReadonlyMap<string, ExerciseState>;
  exercises: ReadonlyMap<string, EngineExercise>;
}): SessionItem[] {
  return input.items.flatMap((item) => {
    const state = input.states.get(item.exerciseId) ?? initialState(item.exerciseId);
    const exercise = input.exercises.get(state.currentExerciseId) ?? input.exercises.get(item.exerciseId);
    if (!exercise) return [];
    const sets = item.sets + state.extraSets;
    const switched = exercise.id !== item.exerciseId;
    // A different variation brings its own rep range; the programme keeps the set count.
    const base: Target = switched ? exercise.target : item.target;
    const target: Target =
      base.type === 'time' && state.targetSeconds
        ? { ...base, sets, seconds: state.targetSeconds }
        : { ...base, sets };
    return [{ slotExerciseId: item.exerciseId, exercise, sets, target, loadKg: state.workingLoadKg }];
  });
}
