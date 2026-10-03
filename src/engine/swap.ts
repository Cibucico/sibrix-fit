import type { Equipment } from '../lib/schemas/content';
import type { EngineExercise } from './types';

/**
 * Picks the best safer replacement for an exercise from candidates the user
 * can do with their equipment. Preference order:
 *   1. the exercise's own easier variation (if allowed),
 *   2. same movement pattern, low impact,
 *   3. most shared muscles, low impact,
 * then beginner level first and name as a stable tie-break.
 * Returns null when nothing suitable exists.
 */
export function chooseSwap(input: {
  exercise: EngineExercise;
  candidates: readonly EngineExercise[];
  equipment: readonly Equipment[];
  /** Exercises already in the session, to avoid doubling up. */
  exclude?: readonly string[];
  /** A pain swap may use the easier variation even if it is high impact. */
  preferEasier?: boolean;
}): EngineExercise | null {
  const { exercise, candidates, equipment } = input;
  const exclude = new Set([exercise.id, ...(input.exclude ?? [])]);
  const usable = candidates.filter(
    (c) => !exclude.has(c.id) && c.equipment.every((e) => equipment.includes(e)),
  );

  if (input.preferEasier && exercise.easier_variation_id) {
    const easier = usable.find((c) => c.id === exercise.easier_variation_id);
    if (easier) return easier;
  }

  const lowImpact = usable.filter((c) => c.impact === 'low');
  const overlap = (c: EngineExercise) =>
    c.muscle_groups.filter((m) => exercise.muscle_groups.includes(m)).length;
  const score = (c: EngineExercise) =>
    (c.pattern === exercise.pattern ? 100 : 0) + overlap(c) * 10 + (c.level === 'beginner' ? 1 : 0);

  const ranked = lowImpact
    .filter((c) => c.pattern === exercise.pattern || overlap(c) > 0)
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  return ranked[0] ?? null;
}
