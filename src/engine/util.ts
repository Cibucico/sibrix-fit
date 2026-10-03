import { ENGINE } from './config';
import type { EngineExercise } from './types';

/** Moved with external load (dumbbell/barbell) rather than body weight. */
export function isWeighted(ex: Pick<EngineExercise, 'equipment'>): boolean {
  return ex.equipment.includes('dumbbell') || ex.equipment.includes('barbell');
}

export function isLowerBody(ex: Pick<EngineExercise, 'pattern'>): boolean {
  return (ENGINE.lowerPatterns as readonly string[]).includes(ex.pattern);
}

export function loadIncrementKg(ex: Pick<EngineExercise, 'pattern'>): number {
  return isLowerBody(ex) ? ENGINE.lowerIncrementKg : ENGINE.upperIncrementKg;
}

/** Round to the nearest plate step, never below one step. */
export function roundLoad(kg: number): number {
  const step = ENGINE.loadStepKg;
  return Math.max(step, Math.round(kg / step) * step);
}

/** Epley estimated one-rep max. Bodyweight sets (no load) return null. */
export function estimatedOneRepMax(loadKg: number | null, reps: number | null): number | null {
  if (!loadKg || !reps || reps <= 0) return null;
  return loadKg * (1 + reps / 30);
}

/** Cut a set count by a fraction, keeping at least one set. */
export function cutSets(sets: number, fraction: number): number {
  return Math.max(1, Math.round(sets * (1 - fraction)));
}
