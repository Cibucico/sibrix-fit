/**
 * Every tunable training rule in one place. Values marked CONFIRM are
 * interpretations of the brief that the product owner still has to sign off.
 */
export const ENGINE = {
  /** Double progression: progress only if every set felt at or below this RPE. */
  maxRpeToProgress: 8,
  /** Load increments (kg). Lower body = squat, lunge and hinge patterns. */
  upperIncrementKg: 2.5,
  lowerIncrementKg: 5,
  /** CONFIRM: carries count as upper body (+2.5 kg). */
  lowerPatterns: ['squat', 'lunge', 'hinge'] as const,
  /** Loads are rounded to this step (kg), and never below it. */
  loadStepKg: 2.5,

  /** Missed target reps N sessions in a row: hold at 2, reduce at 3. */
  missesToHold: 2,
  missesToReduce: 3,
  reduceFactor: 0.9,

  /** Timed holds: add this many seconds when the target is hit… */
  holdStepSec: 5,
  /** …up to this multiple of the programme's base time, then go harder. */
  holdCapMultiplier: 2,
  /** CONFIRM: bodyweight moves with no harder variation earn one extra set (max). */
  maxExtraSets: 1,

  /** Readiness: sleep + soreness + energy, each 1–5 (5 = best). */
  readinessMin: 3,
  readinessMax: 15,
  /** CONFIRM: a score at or below this is a "low" day. */
  readinessLowMax: 7,
  /** Low day: cut sets by ~30% (never below 1). */
  lowDayVolumeCut: 0.3,

  /** Auto-deload every Nth programme week… */
  deloadEveryWeeks: 5,
  /** …or when estimated 1RM drops this much on at least `deloadMinLifts` lifts. CONFIRM. */
  deloadDropFraction: 0.05,
  deloadMinLifts: 2,
  /** Sessions of history to compare a lift's latest e1RM against. */
  deloadLookback: 3,
  /** A deload week cuts sets by 40% and loads by 10%. */
  deloadVolumeCut: 0.4,
  deloadLoadFactor: 0.9,
} as const;
