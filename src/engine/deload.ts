import { ENGINE } from './config';
import type { EngineResult, PlanChange, SessionItem } from './types';
import { cutSets, roundLoad } from './util';

/** Best estimated 1RM per past session for one lift, oldest first. */
export type LiftHistory = { exerciseId: string; name: string; e1rms: readonly number[] };

export type DeloadDecision =
  | { deload: false }
  | { deload: true; reason: 'scheduled'; week: number }
  | { deload: true; reason: 'performance'; lifts: string[] };

/**
 * Deload every 5th programme week, or when estimated 1RM has dropped more
 * than 5% (vs the best of the previous 3 sessions) on 2 or more lifts.
 */
export function shouldDeload(input: { week: number; history: readonly LiftHistory[] }): DeloadDecision {
  if (input.week > 0 && input.week % ENGINE.deloadEveryWeeks === 0) {
    return { deload: true, reason: 'scheduled', week: input.week };
  }
  const dropped = input.history.filter((h) => {
    if (h.e1rms.length < 2) return false;
    const latest = h.e1rms[h.e1rms.length - 1]!;
    const previous = h.e1rms.slice(-1 - ENGINE.deloadLookback, -1);
    const best = Math.max(...previous);
    return latest < best * (1 - ENGINE.deloadDropFraction);
  });
  if (dropped.length >= ENGINE.deloadMinLifts) {
    return { deload: true, reason: 'performance', lifts: dropped.map((h) => h.name) };
  }
  return { deload: false };
}

/** A deload session: ~40% fewer sets and 10% lighter loads. */
export function applyDeload(
  items: readonly SessionItem[],
  decision: DeloadDecision,
): EngineResult<SessionItem[]> {
  if (!decision.deload) return { next: [...items], changes: [] };
  const reasonKey = decision.reason === 'scheduled' ? 'deloadScheduled' : 'deloadPerformance';
  const params: PlanChange['reasonParams'] =
    decision.reason === 'scheduled' ? { week: decision.week } : { lifts: decision.lifts.join(', ') };

  const next = items.map((item) => {
    const sets = cutSets(item.sets, ENGINE.deloadVolumeCut);
    const loadKg = item.loadKg ? roundLoad(item.loadKg * ENGINE.deloadLoadFactor) : item.loadKg;
    return { ...item, sets, loadKg, target: { ...item.target, sets } };
  });
  const first = items[0];
  const changes: PlanChange[] = first
    ? [{ kind: reasonKey, exerciseId: first.exercise.id, change: { deload: true }, reasonKey, reasonParams: params }]
    : [];
  return { next, changes };
}
