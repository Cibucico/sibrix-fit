import type { Equipment } from '../lib/schemas/content';
import { ENGINE } from './config';
import { chooseSwap } from './swap';
import type { EngineExercise, EngineResult, PlanChange, ReadinessInput, SessionItem } from './types';
import { cutSets } from './util';

export function readinessScore(r: ReadinessInput): number {
  for (const v of [r.sleep, r.soreness, r.energy]) {
    if (!Number.isInteger(v) || v < 1 || v > 5) throw new RangeError(`Readiness values must be 1–5, got ${v}`);
  }
  return r.sleep + r.soreness + r.energy;
}

export function isLowReadiness(r: ReadinessInput): boolean {
  return readinessScore(r) <= ENGINE.readinessLowMax;
}

/**
 * On a low-readiness day: cut each exercise's sets by ~30% and swap
 * high-impact moves for lower-impact ones. Normal days are unchanged.
 */
export function applyReadiness(input: {
  items: readonly SessionItem[];
  readiness: ReadinessInput;
  candidates: readonly EngineExercise[];
  equipment: readonly Equipment[];
}): EngineResult<SessionItem[]> {
  const score = readinessScore(input.readiness);
  if (score > ENGINE.readinessLowMax) return { next: [...input.items], changes: [] };

  const changes: PlanChange[] = [];
  const inSession = input.items.map((i) => i.exercise.id);
  const next = input.items.map((item) => {
    let adjusted: SessionItem = item;
    if (item.exercise.impact === 'high') {
      const swap = chooseSwap({
        exercise: item.exercise,
        candidates: input.candidates,
        equipment: input.equipment,
        exclude: inSession,
      });
      if (swap) {
        inSession.push(swap.id);
        adjusted = { ...adjusted, exercise: swap, target: { ...swap.target, sets: item.sets }, loadKg: null };
        changes.push({
          kind: 'lowImpactSwap',
          exerciseId: item.exercise.id,
          change: { from: item.exercise.id, to: swap.id },
          reasonKey: 'lowImpactSwap',
          reasonParams: { exercise: item.exercise.name, next: swap.name, score },
        });
      }
    }
    const sets = cutSets(item.sets, ENGINE.lowDayVolumeCut);
    if (sets < item.sets) {
      adjusted = { ...adjusted, sets, target: { ...adjusted.target, sets } };
      changes.push({
        kind: 'lowReadiness',
        exerciseId: item.exercise.id,
        change: { from: item.sets, to: sets },
        reasonKey: 'lowReadiness',
        reasonParams: { exercise: adjusted.exercise.name, sets, score },
      });
    }
    return adjusted;
  });
  return { next, changes };
}
