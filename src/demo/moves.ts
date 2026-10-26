import type { DemoMove, Fault } from './rig';

// Keyframes are for the reference build (~178 cm, see BONES), facing right.
// Feet are planted with IK, so only the hips, spine and targets are keyed.
// Each rep lowers slowly, pauses, then rises: the tempo we coach.

const HANDS_ON_HIPS = { t: [3, -40] } as const;

const squat: DemoMove = {
  duration: 3400,
  frames: [
    { at: 0, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [16, -18] } },
    { at: 0.42, e: 1, hip: [-26, 52], torso: 40, head: -14, footN: [4, 7], footF: [6, 7], armN: { t: [34, 34] } },
    { at: 0.55, e: 1, hip: [-26, 52], torso: 40, head: -14, footN: [4, 7], footF: [6, 7], armN: { t: [34, 34] } },
    { at: 0.9, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [16, -18] } },
  ],
};

const gobletSquat: DemoMove = {
  duration: 3600,
  hold: 'goblet',
  frames: [
    { at: 0, hip: [-2, 94], torso: 5, footN: [4, 7], footF: [6, 7], armN: { t: [16, -3] } },
    { at: 0.42, e: 1, hip: [-24, 51], torso: 32, head: -12, footN: [4, 7], footF: [6, 7], armN: { t: [16, -3] } },
    { at: 0.55, e: 1, hip: [-24, 51], torso: 32, head: -12, footN: [4, 7], footF: [6, 7], armN: { t: [16, -3] } },
    { at: 0.9, hip: [-2, 94], torso: 5, footN: [4, 7], footF: [6, 7], armN: { t: [16, -3] } },
  ],
};

// A straight line from head to heels; the body pivots on the toes.
const pushUp: DemoMove = {
  duration: 2800,
  mat: [-95, 80],
  frames: [
    { at: 0, hip: [10.4, 43.8], torso: 73, footN: [-73.8, 18.1], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.45, e: 1, hip: [14.1, 23.1], torso: 86.8, footN: [-73.8, 18.1], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.55, e: 1, hip: [14.1, 23.1], torso: 86.8, footN: [-73.8, 18.1], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.95, hip: [10.4, 43.8], torso: 73, footN: [-73.8, 18.1], toeN: -55, armN: { w: [50, 4] } },
  ],
};

// The near leg steps back; the far (front) leg stays planted.
const reverseLunge: DemoMove = {
  duration: 4200,
  frames: [
    { at: 0, hip: [0, 94.5], torso: 3, footN: [3, 7], footF: [6, 7], armN: HANDS_ON_HIPS },
    { at: 0.2, e: 0.4, hip: [-14, 84], torso: 4, footN: [-40, 20], toeN: -10, footF: [6, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.42, e: 1, hip: [-38, 52], torso: 5, footN: [-80, 16], toeN: -35, footF: [6, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.55, e: 1, hip: [-38, 52], torso: 5, footN: [-80, 16], toeN: -35, footF: [6, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.75, e: 0.4, hip: [-14, 84], torso: 4, footN: [-40, 20], toeN: -10, footF: [6, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.92, hip: [0, 94.5], torso: 3, footN: [3, 7], footF: [6, 7], armN: HANDS_ON_HIPS },
  ],
};

const splitSquat: DemoMove = {
  duration: 3400,
  frames: [
    { at: 0, hip: [-20, 88], torso: 3, footN: [-55, 15], toeN: -30, footF: [14, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.42, e: 1, hip: [-24, 54], torso: 4, footN: [-55, 15], toeN: -30, footF: [14, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.55, e: 1, hip: [-24, 54], torso: 4, footN: [-55, 15], toeN: -30, footF: [14, 7], toeF: 0, armN: HANDS_ON_HIPS },
    { at: 0.92, hip: [-20, 88], torso: 3, footN: [-55, 15], toeN: -30, footF: [14, 7], toeF: 0, armN: HANDS_ON_HIPS },
  ],
};

// Lying on the back, head to the left; shoulders stay on the mat.
const gluteBridge: DemoMove = {
  duration: 3200,
  elbow: 1,
  mat: [-95, 62],
  frames: [
    { at: 0, hip: [0, 12.5], torso: -90, footN: [40, 7], armN: { w: [2, 5] } },
    { at: 0.4, e: 1, hip: [-4.9, 33], torso: -115, head: 25, footN: [40, 7], armN: { w: [2, 5] } },
    { at: 0.6, e: 1, hip: [-4.9, 33], torso: -115, head: 25, footN: [40, 7], armN: { w: [2, 5] } },
    { at: 0.95, hip: [0, 12.5], torso: -90, footN: [40, 7], armN: { w: [2, 5] } },
  ],
};

// A hold: the body stays long and still, breathing.
const forearmPlank: DemoMove = {
  duration: 3600,
  mat: [-95, 100],
  frames: [
    { at: 0, e: 1, hip: [8.3, 28], torso: 83.4, footN: [-79.1, 17.9], toeN: -55, armN: { w: [87, 4] } },
    { at: 0.5, e: 1, hip: [8.3, 29.2], torso: 82.6, footN: [-79.1, 17.9], toeN: -55, armN: { w: [87, 4] } },
  ],
};

const mountainClimber: DemoMove = {
  duration: 1300,
  mat: [-95, 80],
  frames: [
    { at: 0, hip: [10.4, 43.8], torso: 73, footN: [-6, 33], toeN: -12, footF: [-73.8, 18.1], toeF: -55, armN: { w: [50, 4] } },
    { at: 0.5, e: 1, hip: [10.4, 43.8], torso: 73, footN: [-73.8, 18.1], toeN: -55, footF: [-6, 33], toeF: -12, armN: { w: [50, 4] } },
  ],
};

const romanianDeadlift: DemoMove = {
  duration: 3800,
  hold: 'dumbbells',
  frames: [
    { at: 0, hip: [0, 94], torso: 2, footN: [3, 7], footF: [5, 7], armN: { s: [3, -55] } },
    { at: 0.45, e: 1, hip: [-22, 89], torso: 72, head: -8, footN: [3, 7], footF: [5, 7], armN: { s: [1, -56] } },
    { at: 0.55, e: 1, hip: [-22, 89], torso: 72, head: -8, footN: [3, 7], footF: [5, 7], armN: { s: [1, -56] } },
    { at: 0.95, hip: [0, 94], torso: 2, footN: [3, 7], footF: [5, 7], armN: { s: [3, -55] } },
  ],
};

const shoulderPress: DemoMove = {
  duration: 3000,
  hold: 'dumbbells',
  frames: [
    { at: 0, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [25, 145] } },
    { at: 0.4, e: 1, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [172, 6] } },
    { at: 0.55, e: 1, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [172, 6] } },
    { at: 0.95, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [25, 145] } },
  ],
};

const bicepsCurl: DemoMove = {
  duration: 2800,
  hold: 'dumbbells',
  frames: [
    { at: 0, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [2, 8] } },
    { at: 0.4, e: 1, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [8, 140] } },
    { at: 0.55, e: 1, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [8, 140] } },
    { at: 0.95, hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7], armN: { fk: [2, 8] } },
  ],
};

export const DEMO_MOVES: Readonly<Record<string, DemoMove>> = {
  'bodyweight-squat': squat,
  'box-squat': squat,
  'goblet-squat': gobletSquat,
  'push-up': pushUp,
  'reverse-lunge': reverseLunge,
  'split-squat': splitSquat,
  'glute-bridge': gluteBridge,
  'forearm-plank': forearmPlank,
  'mountain-climber': mountainClimber,
  'dumbbell-romanian-deadlift': romanianDeadlift,
  'dumbbell-shoulder-press': shoulderPress,
  'dumbbell-biceps-curl': bicepsCurl,
};

export function demoFor(slug: string): DemoMove | null {
  return DEMO_MOVES[slug] ?? null;
}

// ---------------------------------------------------------------- common mistakes
// One entry per item in the exercise's `common_mistakes` (seed order), so a
// tap on a mistake can play it. null: nothing to animate (shown as text only).

const KNEES_CAVE: Fault = { flag: 'knees', front: 'knees' };
const HEELS_LIFT: Fault = { flag: 'heels', footN: [0, 6.2], footF: [0, 6.2], toeN: -22, toeF: -22, hip: [6, 2] };

export const DEMO_FAULTS: Readonly<Record<string, readonly (Fault | null)[]>> = {
  'bodyweight-squat': [KNEES_CAVE, HEELS_LIFT, { flag: 'lowerBack', round: 8, torso: 10, head: -12 }],
  'box-squat': [
    { flag: 'hips', speed: 1.8, hip: [0, -3] },
    KNEES_CAVE,
    { flag: 'torso', torso: 22, when: 'mid', arm: [10, 10] },
  ],
  'goblet-squat': [{ flag: 'hands', arm: [14, -4], torso: 8 }, HEELS_LIFT, KNEES_CAVE],
  'push-up': [
    { flag: 'hips', hip: [0, -13], keepShoulders: true, when: 'always' },
    { flag: 'elbows', arm: [-14, 0] },
    { flag: 'chest', depth: 0.4 },
  ],
  'split-squat': [
    { flag: 'heels', footN: [24, 0], footF: [0, 6], toeF: -24, when: 'always' },
    { flag: 'torso', torso: 26 },
    KNEES_CAVE,
  ],
  'reverse-lunge': [{ flag: 'feet', hip: [0, 0], torso: -6, when: 'mid' }, KNEES_CAVE, { flag: 'knees', speed: 1.7, hip: [0, -5], footN: [0, -4] }],
  'glute-bridge': [
    { flag: 'lowerBack', round: -9, hip: [0, 5], head: 0 },
    { flag: 'feet', footN: [24, 0], footF: [24, 0], when: 'always' },
    { flag: 'hips', speed: 2.2 },
  ],
  'forearm-plank': [
    { flag: 'hips', hip: [0, -11], keepShoulders: true, when: 'always' },
    { flag: 'hips', hip: [0, 22], keepShoulders: true, when: 'always' },
    { flag: 'chest' },
  ],
  'mountain-climber': [
    { flag: 'hips', hip: [0, 14] },
    { flag: 'shoulders', hip: [-12, 0], torso: -8, when: 'always' },
    { flag: 'feet', depth: 0.3 },
  ],
  'dumbbell-romanian-deadlift': [
    { flag: 'upperBack', round: 9, head: -14 },
    { flag: 'knees', hip: [8, -24], torso: -24 },
    { flag: 'hands', arm: [16, 4] },
  ],
  'dumbbell-shoulder-press': [
    { flag: 'lowerBack', round: -8, torso: -9, hip: [3, 0] },
    { flag: 'hands', arm: [-38, 0] },
    { flag: 'knees', hip: [0, -9], when: 'mid' },
  ],
  'dumbbell-biceps-curl': [
    { flag: 'lowerBack', torso: -13, hip: [4, 0], when: 'mid' },
    { flag: 'elbows', arm: [38, -22] },
    { flag: 'hands', speed: 1.9 },
  ],
};

export function faultFor(slug: string, index: number): Fault | null {
  return DEMO_FAULTS[slug]?.[index] ?? null;
}
