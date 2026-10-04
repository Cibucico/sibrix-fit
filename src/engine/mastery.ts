import type { Target, UnlockTarget } from '../lib/schemas/content';
import type { SetResult } from './types';

/**
 * Skill-tree mastery for one move, 0–3:
 *   1 = completed it once,
 *   2 = every target set at the bottom of the range (or the full hold),
 *   3 = hit the unlock target (e.g. 3 × 12 clean reps) → the next move unlocks.
 * Mastery never goes down.
 */
export type MasteryLevel = 0 | 1 | 2 | 3;

function sessionLevel(sets: readonly SetResult[], target: Target, unlock: UnlockTarget | null): MasteryLevel {
  const done = sets.filter((s) => s.completed);
  if (done.length === 0) return 0;
  const n = target.sets;

  const meets = (count: number, ok: (s: SetResult) => boolean) =>
    done.length >= count && done.slice(0, count).every(ok);

  if (unlock) {
    const hit =
      unlock.type === 'reps'
        ? meets(unlock.sets, (s) => (s.reps ?? 0) >= unlock.reps)
        : meets(unlock.sets, (s) => (s.seconds ?? 0) >= unlock.seconds);
    if (hit) return 3;
  }
  const solid =
    target.type === 'reps'
      ? meets(n, (s) => (s.reps ?? 0) >= target.rep_range[0])
      : meets(n, (s) => (s.seconds ?? 0) >= target.seconds);
  return solid ? 2 : 1;
}

export function updateMastery(input: {
  current: MasteryLevel;
  sets: readonly SetResult[];
  target: Target;
  /** The unlock target of this move's harder edge, if it has one. */
  unlock: UnlockTarget | null;
}): { level: MasteryLevel; unlocked: boolean } {
  const session = sessionLevel(input.sets, input.target, input.unlock);
  const level = Math.max(input.current, session) as MasteryLevel;
  return { level, unlocked: level === 3 && input.current < 3 && input.unlock !== null };
}
