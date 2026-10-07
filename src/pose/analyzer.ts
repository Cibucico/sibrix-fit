import { bestSide, createSmoother } from './geometry';
import type { Pose } from './landmarks';
import { canSee, type CueKey, MOVES, type PoseMove } from './moves';

export type AnalyzerOutput = {
  reps: number;
  /** Seconds held in good position (plank). */
  holdSeconds: number;
  phase: 'rest' | 'working' | 'holding' | 'lost';
  /** A cue to show/speak now, already rate-limited. */
  cue: CueKey | null;
};

export type AnalyzerOptions = {
  /** No two cues closer than this (ms). */
  minCueGapMs?: number;
  /** The same cue is not repeated within this (ms). */
  sameCueGapMs?: number;
  /** Ignore "reps" shorter than this (ms): jitter, not movement. */
  minRepMs?: number;
  /** Frames the body may be out of view before saying so. */
  lostAfterFrames?: number;
};

/**
 * Turns a stream of pose landmarks into reps, hold time and coaching cues for
 * one move. Pure and deterministic: feed it (pose, timestamp) pairs.
 */
export function createAnalyzer(move: PoseMove, options: AnalyzerOptions = {}) {
  const spec = MOVES[move];
  const minCueGap = options.minCueGapMs ?? 2500;
  const sameCueGap = options.sameCueGapMs ?? 5000;
  const minRepMs = options.minRepMs ?? 500;
  const lostAfter = options.lostAfterFrames ?? 15;

  const smooth = createSmoother(0.5);
  let reps = 0;
  let holdMs = 0;
  let working = false;
  let repStart = 0;
  let extreme = 0;
  let repFormCue: CueKey | null = null;
  let lostFrames = 0;
  let lastT: number | null = null;
  let lastCueAt = -Infinity;
  const lastCueOf = new Map<CueKey, number>();

  const emit = (cue: CueKey | null, t: number): CueKey | null => {
    if (!cue) return null;
    if (t - lastCueAt < minCueGap) return null;
    if (t - (lastCueOf.get(cue) ?? -Infinity) < sameCueGap) return null;
    lastCueAt = t;
    lastCueOf.set(cue, t);
    return cue;
  };

  return {
    update(pose: Pose | null, t: number): AnalyzerOutput {
      const dt = lastT === null ? 0 : Math.max(0, t - lastT);
      lastT = t;
      const side = pose ? bestSide(pose) : 'left';

      if (!pose || !canSee(pose, spec, side)) {
        lostFrames++;
        smooth.reset();
        return {
          reps,
          holdSeconds: Math.floor(holdMs / 1000),
          phase: 'lost',
          cue: lostFrames >= lostAfter ? emit('stepIntoFrame', t) : null,
        };
      }
      lostFrames = 0;

      if (spec.kind === 'hold') {
        const fix = spec.check(pose, side);
        if (!fix) holdMs += dt;
        return { reps, holdSeconds: Math.floor(holdMs / 1000), phase: 'holding', cue: emit(fix, t) };
      }

      const value = smooth.next(spec.metric(pose, side));
      const low = spec.activeWhen === 'low';
      const entered = low ? value < spec.enter : value > spec.enter;
      const exited = low ? value > spec.exit : value < spec.exit;
      let cue: CueKey | null = null;

      if (!working && entered) {
        working = true;
        repStart = t;
        extreme = value;
        repFormCue = null;
      } else if (working) {
        extreme = low ? Math.min(extreme, value) : Math.max(extreme, value);
        repFormCue ??= spec.form?.(pose, side) ?? null;
        if (exited) {
          working = false;
          if (t - repStart >= minRepMs) {
            reps++;
            const deepEnough = low ? extreme <= spec.target : extreme >= spec.target;
            // Form problems first, then depth; a clean rep gets a little praise now and then.
            cue = repFormCue ?? (deepEnough ? (reps % 3 === 0 ? 'niceRep' : null) : spec.depthCue);
          }
        }
      }

      return { reps, holdSeconds: 0, phase: working ? 'working' : 'rest', cue: emit(cue, t) };
    },
  };
}
