import { ENGINE } from './config';
import type { EngineExercise, EngineResult, ExerciseState, PlanChange, SetResult } from './types';
import { isWeighted, loadIncrementKg, roundLoad } from './util';

export type SessionOutcome = 'top' | 'inRange' | 'missed';

/**
 * How a session went for one exercise against its target:
 * - top: every target set completed at the top of the range (or the full hold)
 *   and no set harder than RPE 8;
 * - missed: any target set not completed or below the bottom of the range;
 * - inRange: everything else.
 */
export function classifySession(
  exercise: EngineExercise,
  state: ExerciseState,
  sets: readonly SetResult[],
  targetSets: number,
): SessionOutcome {
  const t = exercise.target;
  const work = sets.slice(0, targetSets);
  if (work.length < targetSets || work.some((s) => !s.completed)) return 'missed';

  if (t.type === 'reps') {
    const [low, high] = t.rep_range;
    if (work.some((s) => (s.reps ?? 0) < low)) return 'missed';
    const allTop = work.every((s) => (s.reps ?? 0) >= high);
    const easy = work.every((s) => s.rpe === null || s.rpe <= ENGINE.maxRpeToProgress);
    return allTop && easy ? 'top' : 'inRange';
  }

  const goal = state.targetSeconds ?? t.seconds;
  if (work.some((s) => (s.seconds ?? 0) < goal)) return 'missed';
  const easy = work.every((s) => s.rpe === null || s.rpe <= ENGINE.maxRpeToProgress);
  return easy ? 'top' : 'inRange';
}

const change = (
  kind: PlanChange['kind'],
  exerciseId: string,
  diff: PlanChange['change'],
  params: PlanChange['reasonParams'],
): PlanChange => ({ kind, exerciseId, change: diff, reasonKey: kind, reasonParams: params });

/**
 * Double progression for one exercise after a session. Returns the next state
 * and a plain-language reason for every change it makes.
 *
 * `harder` / `easier` are the variations linked from the exercise being done
 * now (`state.currentExerciseId`), if any.
 */
export function progressExercise(input: {
  exercise: EngineExercise;
  state: ExerciseState;
  sets: readonly SetResult[];
  targetSets: number;
  harder: EngineExercise | null;
  easier: EngineExercise | null;
}): EngineResult<ExerciseState> {
  const { exercise, sets, targetSets, harder, easier } = input;
  // First session with a weight: adopt the heaviest load actually used.
  const logged = Math.max(0, ...sets.map((s) => s.loadKg ?? 0));
  const state =
    isWeighted(exercise) && input.state.workingLoadKg === null && logged > 0
      ? { ...input.state, workingLoadKg: logged }
      : input.state;
  const outcome = classifySession(exercise, state, sets, targetSets);
  const name = exercise.name;

  if (outcome === 'inRange') {
    return { next: { ...state, consecutiveMisses: 0 }, changes: [] };
  }

  if (outcome === 'missed') {
    const misses = state.consecutiveMisses + 1;
    if (misses >= ENGINE.missesToReduce) {
      if (isWeighted(exercise) && state.workingLoadKg) {
        const kg = roundLoad(state.workingLoadKg * ENGINE.reduceFactor);
        if (kg < state.workingLoadKg) {
          return {
            next: { ...state, workingLoadKg: kg, consecutiveMisses: 0 },
            changes: [
              change('loadDown', exercise.id, { from: state.workingLoadKg, to: kg }, { exercise: name, kg }),
            ],
          };
        }
      } else if (easier) {
        return {
          next: {
            ...state,
            currentExerciseId: easier.id,
            consecutiveMisses: 0,
            targetSeconds: null,
            extraSets: 0,
          },
          changes: [
            change(
              'easierVariation',
              exercise.id,
              { from: exercise.id, to: easier.id },
              { exercise: name, next: easier.name },
            ),
          ],
        };
      }
    }
    const holdChanges =
      misses === ENGINE.missesToHold
        ? [change('hold', exercise.id, { misses }, { exercise: name })]
        : [];
    return { next: { ...state, consecutiveMisses: misses }, changes: holdChanges };
  }

  // outcome === 'top': earned a step up.
  const base = { ...state, consecutiveMisses: 0 };

  if (isWeighted(exercise)) {
    const from = state.workingLoadKg ?? 0;
    const kg = roundLoad(from + loadIncrementKg(exercise));
    return {
      next: { ...base, workingLoadKg: kg },
      changes: [
        change('loadUp', exercise.id, { from, to: kg }, { exercise: name, kg, increment: kg - from }),
      ],
    };
  }

  if (exercise.target.type === 'time') {
    const current = state.targetSeconds ?? exercise.target.seconds;
    const cap = exercise.target.seconds * ENGINE.holdCapMultiplier;
    if (current + ENGINE.holdStepSec <= cap) {
      const seconds = current + ENGINE.holdStepSec;
      return {
        next: { ...base, targetSeconds: seconds },
        changes: [
          change('holdLonger', exercise.id, { from: current, to: seconds }, { exercise: name, seconds }),
        ],
      };
    }
  }

  if (harder) {
    return {
      next: { ...base, currentExerciseId: harder.id, targetSeconds: null, extraSets: 0 },
      changes: [
        change(
          'harderVariation',
          exercise.id,
          { from: exercise.id, to: harder.id },
          { exercise: name, next: harder.name },
        ),
      ],
    };
  }

  if (state.extraSets < ENGINE.maxExtraSets) {
    const extra = state.extraSets + 1;
    return {
      next: { ...base, extraSets: extra },
      changes: [change('extraSet', exercise.id, { extraSets: extra }, { exercise: name })],
    };
  }

  return { next: base, changes: [] };
}
