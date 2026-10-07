import { angle, angleFromVertical, offsetFromLine, visible } from './geometry';
import { type Pose, type Side, sideIndices, LM } from './landmarks';

/** The five moves the camera coach supports (pose_trackable in the seed). */
export const POSE_MOVES = ['bodyweight-squat', 'push-up', 'reverse-lunge', 'glute-bridge', 'forearm-plank'] as const;
export type PoseMove = (typeof POSE_MOVES)[number];

export function isPoseMove(slug: string): slug is PoseMove {
  return (POSE_MOVES as readonly string[]).includes(slug);
}

/** i18n keys under pose.cues.* */
export type CueKey =
  | 'goDeeper'
  | 'goLower'
  | 'chestUp'
  | 'backStraight'
  | 'fullExtension'
  | 'hipsUp'
  | 'hipsDown'
  | 'stepIntoFrame'
  | 'niceRep';

type RepMove = {
  kind: 'reps';
  /** Landmarks that must be visible (per side). */
  needs: (side: Side) => number[];
  /** The joint angle that tracks the movement. */
  metric: (pose: Pose, side: Side) => number;
  /** 'low': the working position is a small angle (squat). 'high': a large one (bridge). */
  activeWhen: 'low' | 'high';
  /** Enter the working position past this, leave it past `exit` (hysteresis). */
  enter: number;
  exit: number;
  /** Depth/extension the rep should reach; otherwise `depthCue`. */
  target: number;
  depthCue: CueKey;
  /** Per-frame form check while working; returns a cue or null. */
  form?: (pose: Pose, side: Side) => CueKey | null;
};

type HoldMove = {
  kind: 'hold';
  needs: (side: Side) => number[];
  /** null = good position; otherwise what to fix. */
  check: (pose: Pose, side: Side) => CueKey | null;
};

export type MoveSpec = RepMove | HoldMove;

const knee = (p: Pose, s: Side) => {
  const i = sideIndices(s);
  return angle(p[i.hip]!, p[i.knee]!, p[i.ankle]!);
};
const torsoLean = (p: Pose, s: Side) => {
  const i = sideIndices(s);
  return angleFromVertical(p[i.hip]!, p[i.shoulder]!);
};
/** + = hips sag below the shoulder–ankle line, − = hips piked above it. */
const hipLine = (p: Pose, s: Side) => {
  const i = sideIndices(s);
  return offsetFromLine(p[i.shoulder]!, p[i.hip]!, p[i.ankle]!);
};

const legs = (s: Side) => {
  const i = sideIndices(s);
  return [i.shoulder, i.hip, i.knee, i.ankle];
};

export const MOVES: Record<PoseMove, MoveSpec> = {
  'bodyweight-squat': {
    kind: 'reps',
    needs: legs,
    metric: knee,
    activeWhen: 'low',
    enter: 135,
    exit: 160,
    target: 100,
    depthCue: 'goDeeper',
    form: (p, s) => (torsoLean(p, s) > 50 ? 'chestUp' : null),
  },
  'push-up': {
    kind: 'reps',
    needs: (s) => {
      const i = sideIndices(s);
      return [i.shoulder, i.elbow, i.wrist, i.hip, i.ankle];
    },
    metric: (p, s) => {
      const i = sideIndices(s);
      return angle(p[i.shoulder]!, p[i.elbow]!, p[i.wrist]!);
    },
    activeWhen: 'low',
    enter: 130,
    exit: 155,
    target: 95,
    depthCue: 'goLower',
    form: (p, s) => (Math.abs(hipLine(p, s)) > 0.1 ? 'backStraight' : null),
  },
  'reverse-lunge': {
    kind: 'reps',
    needs: () => [LM.leftHip, LM.rightHip, LM.leftKnee, LM.rightKnee, LM.leftAnkle, LM.rightAnkle],
    // The front knee is whichever bends more.
    metric: (p) => Math.min(knee(p, 'left'), knee(p, 'right')),
    activeWhen: 'low',
    enter: 135,
    exit: 160,
    target: 100,
    depthCue: 'goDeeper',
    form: (p, s) => (torsoLean(p, s) > 30 ? 'chestUp' : null),
  },
  'glute-bridge': {
    kind: 'reps',
    needs: (s) => {
      const i = sideIndices(s);
      return [i.shoulder, i.hip, i.knee];
    },
    metric: (p, s) => {
      const i = sideIndices(s);
      return angle(p[i.shoulder]!, p[i.hip]!, p[i.knee]!);
    },
    activeWhen: 'high',
    enter: 150,
    exit: 130,
    target: 165,
    depthCue: 'fullExtension',
  },
  'forearm-plank': {
    kind: 'hold',
    needs: legs,
    check: (p, s) => {
      const off = hipLine(p, s);
      if (off > 0.08) return 'hipsUp';
      if (off < -0.1) return 'hipsDown';
      return null;
    },
  },
};

export function canSee(pose: Pose, spec: MoveSpec, side: Side): boolean {
  return visible(pose, spec.needs(side));
}
