import type { DemoMove, Fault, FrontFault, FrontMove } from './rig';

// Keyframes are for the reference build (~178 cm, see BONES), facing right
// (lying moves: head to the left when face-up). Feet and planted hands are
// placed with IK, so only the hips, spine and targets are keyed. Each rep
// lowers under control, pauses, then drives up: the tempo we coach.
// `e` marks where the muscles work hardest (glow, and where mistakes show).

const HANDS_ON_HIPS = { t: [3, -40] } as const;
const HANG = { s: [2, -55] } as const;
const STAND = { hip: [0, 94], torso: 0, footN: [3, 7], footF: [5, 7] } as const;

// ---------------------------------------------------------------- squats & lunges

const squat: DemoMove = {
  duration: 3400,
  frames: [
    { at: 0, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [16, -18] } },
    { at: 0.42, e: 1, hip: [-26, 52], torso: 40, head: -14, footN: [4, 7], footF: [6, 7], armN: { t: [34, 34] } },
    { at: 0.55, e: 1, hip: [-26, 52], torso: 40, head: -14, footN: [4, 7], footF: [6, 7], armN: { t: [34, 34] } },
    { at: 0.9, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [16, -18] } },
  ],
};

const boxSquat: DemoMove = {
  duration: 3600,
  scene: [{ box: [-58, -16, 45] }],
  frames: [
    { at: 0, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [52, 5] } },
    { at: 0.42, e: 1, hip: [-30, 57], torso: 34, head: -12, footN: [4, 7], footF: [6, 7], armN: { t: [43, 29] } },
    { at: 0.55, e: 1, hip: [-30, 57], torso: 34, head: -12, footN: [4, 7], footF: [6, 7], armN: { t: [43, 29] } },
    { at: 0.9, hip: [-2, 94], torso: 6, footN: [4, 7], footF: [6, 7], armN: { t: [52, 5] } },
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

// High-bar back squat: the bar sits across the upper back; hands grip it just
// outside the shoulders with the elbows pointing down and back. Without the bar
// the arms reach forward for balance, as in a bodyweight squat.
const BAR_GRIP = { t: [-7, 1] } as const;
const backSquat: DemoMove = {
  duration: 3800,
  hold: 'backBar',
  elbow: 1,
  bareArms: [{ t: [52, 4] }, { t: [42, 31] }, { t: [42, 31] }, { t: [52, 4] }],
  frames: [
    { at: 0, hip: [-2, 94], torso: 5, footN: [4, 7], footF: [6, 7], armN: BAR_GRIP },
    { at: 0.42, e: 1, hip: [-25, 52], torso: 36, head: -16, footN: [4, 7], footF: [6, 7], armN: BAR_GRIP },
    { at: 0.55, e: 1, hip: [-25, 52], torso: 36, head: -16, footN: [4, 7], footF: [6, 7], armN: BAR_GRIP },
    { at: 0.9, hip: [-2, 94], torso: 5, footN: [4, 7], footF: [6, 7], armN: BAR_GRIP },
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

// Rear foot laces-down on the bench (far leg); the front (near) leg works.
const bulgarianSplitSquat: DemoMove = {
  duration: 3600,
  scene: [{ box: [-100, -52, 45] }],
  frames: [
    { at: 0, hip: [-15, 87], torso: 6, footN: [22, 7], footF: [-64, 52], toeF: 195, armN: HANDS_ON_HIPS },
    { at: 0.42, e: 1, hip: [-20, 53], torso: 10, footN: [22, 7], footF: [-64, 52], toeF: 195, armN: HANDS_ON_HIPS },
    { at: 0.55, e: 1, hip: [-20, 53], torso: 10, footN: [22, 7], footF: [-64, 52], toeF: 195, armN: HANDS_ON_HIPS },
    { at: 0.92, hip: [-15, 87], torso: 6, footN: [22, 7], footF: [-64, 52], toeF: 195, armN: HANDS_ON_HIPS },
  ],
};

// Back flat against the wall, thighs level: a hold that breathes.
const wallSit: DemoMove = {
  duration: 3600,
  scene: [{ wall: -44 }],
  frames: [
    { at: 0, e: 1, hip: [-23, 50], torso: 0, footN: [22, 7], footF: [24, 7], armN: { w: [8, 112] } },
    { at: 0.5, e: 1, hip: [-23, 50.6], torso: 0, footN: [22, 7], footF: [24, 7], armN: { w: [8, 113] } },
  ],
};

// Near foot on the step; dumbbells hang at the sides.
const stepUp: DemoMove = {
  duration: 3600,
  hold: 'dumbbells',
  scene: [{ box: [16, 62, 40] }],
  frames: [
    { at: 0, e: 0.3, hip: [-4, 94], torso: 4, footN: [32, 47], footF: [-8, 7], armN: HANG },
    { at: 0.32, e: 1, hip: [14, 118], torso: 14, footN: [32, 47], footF: [2, 24], toeF: -20, armN: HANG },
    { at: 0.5, e: 1, hip: [29, 133], torso: 2, footN: [32, 47], footF: [26, 64], toeF: 0, armN: HANG },
    { at: 0.62, e: 1, hip: [29, 133], torso: 2, footN: [32, 47], footF: [26, 64], toeF: 0, armN: HANG },
    { at: 0.85, e: 0.6, hip: [12, 116], torso: 10, footN: [32, 47], footF: [-4, 18], toeF: -15, armN: HANG },
  ],
};

// ---------------------------------------------------------------- push-ups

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

const wallPushUp: DemoMove = {
  duration: 2800,
  scene: [{ wall: 62 }],
  frames: [
    { at: 0, hip: [-3, 92.3], torso: 14.5, footN: [-25, 7], footF: [-23, 7], armN: { w: [60, 128] } },
    { at: 0.45, e: 1, hip: [13.6, 86.1], torso: 26, footN: [-25, 7], footF: [-23, 7], armN: { w: [60, 128] } },
    { at: 0.55, e: 1, hip: [13.6, 86.1], torso: 26, footN: [-25, 7], footF: [-23, 7], armN: { w: [60, 128] } },
    { at: 0.95, hip: [-3, 92.3], torso: 14.5, footN: [-25, 7], footF: [-23, 7], armN: { w: [60, 128] } },
  ],
};

const inclinePushUp: DemoMove = {
  duration: 2800,
  scene: [{ box: [36, 84, 45] }],
  frames: [
    { at: 0, hip: [-6, 70.7], torso: 51.6, footN: [-75, 18], toeN: -50, armN: { w: [45, 49] } },
    { at: 0.45, e: 1, hip: [4.8, 53.2], torso: 65, footN: [-75, 18], toeN: -50, armN: { w: [45, 49] } },
    { at: 0.55, e: 1, hip: [4.8, 53.2], torso: 65, footN: [-75, 18], toeN: -50, armN: { w: [45, 49] } },
    { at: 0.95, hip: [-6, 70.7], torso: 51.6, footN: [-75, 18], toeN: -50, armN: { w: [45, 49] } },
  ],
};

// Knees on the mat, feet lifted: a straight line from knees to head.
const kneePushUp: DemoMove = {
  duration: 2800,
  mat: [-80, 80],
  frames: [
    { at: 0, hip: [8.4, 30.7], torso: 55.8, footN: [-69, 27], toeN: 160, armN: { w: [50, 4] } },
    { at: 0.45, e: 1, hip: [15, 15.2], torso: 78, footN: [-69, 27], toeN: 160, armN: { w: [50, 4] } },
    { at: 0.55, e: 1, hip: [15, 15.2], torso: 78, footN: [-69, 27], toeN: 160, armN: { w: [50, 4] } },
    { at: 0.95, hip: [8.4, 30.7], torso: 55.8, footN: [-69, 27], toeN: 160, armN: { w: [50, 4] } },
  ],
};

// Feet up on a bench: the body slopes down toward the hands.
const declinePushUp: DemoMove = {
  duration: 2800,
  scene: [{ box: [-112, -62, 50] }],
  frames: [
    { at: 0, hip: [7.8, 62.2], torso: 93.8, footN: [-80, 68], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.45, e: 1, hip: [4.1, 42.2], torso: 107, footN: [-80, 68], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.55, e: 1, hip: [4.1, 42.2], torso: 107, footN: [-80, 68], toeN: -55, armN: { w: [50, 4] } },
    { at: 0.95, hip: [7.8, 62.2], torso: 93.8, footN: [-80, 68], toeN: -55, armN: { w: [50, 4] } },
  ],
};

// Hips high in an upside-down V; the head lowers toward the floor between the hands.
const pikePushUp: DemoMove = {
  duration: 3000,
  mat: [-80, 70],
  frames: [
    { at: 0, hip: [-12, 90], torso: 135, footN: [-52, 14], toeN: -40, armN: { w: [40, 4] } },
    { at: 0.45, e: 1, hip: [-6, 82], torso: 155, footN: [-52, 14], toeN: -40, armN: { w: [40, 4] } },
    { at: 0.55, e: 1, hip: [-6, 82], torso: 155, footN: [-52, 14], toeN: -40, armN: { w: [40, 4] } },
    { at: 0.95, hip: [-12, 90], torso: 135, footN: [-52, 14], toeN: -40, armN: { w: [40, 4] } },
  ],
};

// Hands on the chair edge behind; the hips lower straight down in front of it.
const chairDip: DemoMove = {
  duration: 3000,
  scene: [{ box: [-52, -12, 45] }],
  frames: [
    { at: 0, hip: [-8, 50], torso: -3, footN: [45, 7], footF: [47, 7], armN: { w: [-14, 48] } },
    { at: 0.45, e: 1, hip: [-6, 25], torso: -6, footN: [45, 7], footF: [47, 7], armN: { w: [-14, 48] } },
    { at: 0.55, e: 1, hip: [-6, 25], torso: -6, footN: [45, 7], footF: [47, 7], armN: { w: [-14, 48] } },
    { at: 0.95, hip: [-8, 50], torso: -3, footN: [45, 7], footF: [47, 7], armN: { w: [-14, 48] } },
  ],
};

// ---------------------------------------------------------------- hinges & bridges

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

// The near leg stays long, in line with the thigh.
const singleLegBridge: DemoMove = {
  duration: 3200,
  elbow: 1,
  mat: [-95, 90],
  frames: [
    { at: 0, hip: [0, 12.5], torso: -90, footN: [72, 60], toeN: 60, footF: [40, 7], toeF: 0, armN: { w: [2, 5] } },
    { at: 0.4, e: 1, hip: [-4.9, 33], torso: -115, head: 25, footN: [73, 69], toeN: 30, footF: [40, 7], toeF: 0, armN: { w: [2, 5] } },
    { at: 0.6, e: 1, hip: [-4.9, 33], torso: -115, head: 25, footN: [73, 69], toeN: 30, footF: [40, 7], toeF: 0, armN: { w: [2, 5] } },
    { at: 0.95, hip: [0, 12.5], torso: -90, footN: [72, 60], toeN: 60, footF: [40, 7], toeF: 0, armN: { w: [2, 5] } },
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

// From the floor: bar over mid-foot, against the shins, then hips through.
const deadlift: DemoMove = {
  duration: 4000,
  hold: 'barbell',
  frames: [
    { at: 0, e: 0.8, hip: [-24, 55], torso: 62, head: -18, footN: [10, 7], footF: [12, 7], armN: { s: [3, -55] } },
    { at: 0.35, e: 1, hip: [0, 94], torso: 0, footN: [10, 7], footF: [12, 7], armN: { s: [3, -55] } },
    { at: 0.5, e: 1, hip: [0, 94], torso: 0, footN: [10, 7], footF: [12, 7], armN: { s: [3, -55] } },
    { at: 0.85, e: 0.8, hip: [-24, 55], torso: 62, head: -18, footN: [10, 7], footF: [12, 7], armN: { s: [3, -55] } },
  ],
};

const superman: DemoMove = {
  duration: 3200,
  mat: [-100, 110],
  frames: [
    { at: 0, hip: [0, 12], torso: 90, footN: [-86, 10], toeN: 180, armN: { fk: [92, 0] } },
    { at: 0.4, e: 1, hip: [0, 13], torso: 78, head: -6, footN: [-84, 22], toeN: 180, armN: { fk: [80, 0] } },
    { at: 0.6, e: 1, hip: [0, 13], torso: 78, head: -6, footN: [-84, 22], toeN: 180, armN: { fk: [80, 0] } },
    { at: 0.95, hip: [0, 12], torso: 90, footN: [-86, 10], toeN: 180, armN: { fk: [92, 0] } },
  ],
};

// ---------------------------------------------------------------- core

// A hold: the body stays long and still, breathing.
const forearmPlank: DemoMove = {
  duration: 3600,
  mat: [-95, 100],
  frames: [
    { at: 0, e: 1, hip: [8.3, 28], torso: 83.4, footN: [-79.1, 17.9], toeN: -55, armN: { w: [87, 4] } },
    { at: 0.5, e: 1, hip: [8.3, 29.2], torso: 82.6, footN: [-79.1, 17.9], toeN: -55, armN: { w: [87, 4] } },
  ],
};

// Propped on one forearm, hips lifted, top arm to the sky.
const sidePlank: DemoMove = {
  duration: 3600,
  mat: [-95, 100],
  frames: [
    { at: 0, e: 1, hip: [5.6, 29.3], torso: 76.6, footN: [-80, 9], toeN: -10, armN: { w: [78, 4] }, armF: { fk: [178, 0] } },
    { at: 0.5, e: 1, hip: [5.6, 30.5], torso: 76, footN: [-80, 9], toeN: -10, armN: { w: [78, 4] }, armF: { fk: [178, 0] } },
  ],
};

// On hands and knees; the near arm and far leg reach long together.
const birdDog: DemoMove = {
  duration: 3400,
  mat: [-110, 120],
  frames: [
    { at: 0, hip: [0, 50], torso: 83, footN: [-44, 8], toeN: 185, footF: [-44, 8], toeF: 185, armN: { w: [52, 4] }, armF: { w: [52, 4] } },
    { at: 0.4, e: 1, hip: [0, 50], torso: 85, footN: [-44, 8], toeN: 185, footF: [-86, 54], toeF: 180, armN: { w: [108, 58] }, armF: { w: [52, 4] } },
    { at: 0.6, e: 1, hip: [0, 50], torso: 85, footN: [-44, 8], toeN: 185, footF: [-86, 54], toeF: 180, armN: { w: [108, 58] }, armF: { w: [52, 4] } },
    { at: 0.95, hip: [0, 50], torso: 83, footN: [-44, 8], toeN: 185, footF: [-44, 8], toeF: 185, armN: { w: [52, 4] }, armF: { w: [52, 4] } },
  ],
};

// Face-up, arms to the ceiling, knees over hips; opposite arm and leg lower, then switch.
const deadBug: DemoMove = {
  duration: 4400,
  mat: [-100, 110],
  frames: [
    { at: 0, hip: [0, 12.5], torso: -90, footN: [44, 56.5], footF: [44, 56.5], armN: { fk: [180, 0] }, armF: { fk: [180, 0] } },
    { at: 0.22, e: 1, hip: [0, 12.5], torso: -90, footN: [44, 56.5], footF: [86.7, 27.8], armN: { fk: [258, 0] }, armF: { fk: [180, 0] } },
    { at: 0.32, e: 1, hip: [0, 12.5], torso: -90, footN: [44, 56.5], footF: [86.7, 27.8], armN: { fk: [258, 0] }, armF: { fk: [180, 0] } },
    { at: 0.5, hip: [0, 12.5], torso: -90, footN: [44, 56.5], footF: [44, 56.5], armN: { fk: [180, 0] }, armF: { fk: [180, 0] } },
    { at: 0.72, e: 1, hip: [0, 12.5], torso: -90, footN: [86.7, 27.8], footF: [44, 56.5], armN: { fk: [180, 0] }, armF: { fk: [258, 0] } },
    { at: 0.82, e: 1, hip: [0, 12.5], torso: -90, footN: [86.7, 27.8], footF: [44, 56.5], armN: { fk: [180, 0] }, armF: { fk: [258, 0] } },
  ],
};

// Lower back pressed down, shoulders and legs hovering: a held "banana".
const hollowHold: DemoMove = {
  duration: 3600,
  mat: [-110, 110],
  frames: [
    { at: 0, e: 1, hip: [0, 11], torso: -80, head: 8, footN: [85, 30], armN: { fk: [258, 0] } },
    { at: 0.5, e: 1, hip: [0, 11], torso: -81.5, head: 8, footN: [85, 31.5], armN: { fk: [256, 0] } },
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

// Squat, hands down, jump back to a plank, jump in, jump up.
const burpee: DemoMove = {
  duration: 3400,
  frames: [
    { at: 0, hip: [0, 94], torso: 2, footN: [3, 7], footF: [5, 7], armN: { w: [4, 92] } },
    { at: 0.15, e: 0.6, hip: [-18, 38], torso: 70, head: -10, footN: [4, 13], toeN: -20, footF: [6, 13], toeF: -20, armN: { w: [36, 4] } },
    { at: 0.3, e: 1, hip: [-3.6, 43.8], torso: 73, footN: [-87.8, 18.1], toeN: -55, footF: [-87.8, 18.1], toeF: -55, armN: { w: [36, 4] } },
    { at: 0.42, e: 1, hip: [-3.6, 43.8], torso: 73, footN: [-87.8, 18.1], toeN: -55, footF: [-87.8, 18.1], toeF: -55, armN: { w: [36, 4] } },
    { at: 0.57, e: 0.6, hip: [-18, 38], torso: 70, head: -10, footN: [4, 13], toeN: -20, footF: [6, 13], toeF: -20, armN: { w: [36, 4] } },
    { at: 0.7, e: 0.5, hip: [0, 90], torso: 5, footN: [3, 7], toeN: 0, footF: [5, 7], toeF: 0, armN: { w: [14, 150] } },
    { at: 0.8, e: 1, hip: [0, 104], torso: 0, footN: [3, 17], toeN: -30, footF: [5, 17], toeF: -30, armN: { w: [8, 208] } },
    { at: 0.92, e: 0.3, hip: [0, 92], torso: 3, footN: [3, 7], toeN: 0, footF: [5, 7], toeF: 0, armN: { w: [5, 96] } },
  ],
};

// ---------------------------------------------------------------- upper body

const shoulderPress: DemoMove = {
  duration: 3000,
  hold: 'dumbbells',
  frames: [
    { at: 0, ...STAND, armN: { fk: [25, 145] } },
    { at: 0.4, e: 1, ...STAND, armN: { fk: [172, 6] } },
    { at: 0.55, e: 1, ...STAND, armN: { fk: [172, 6] } },
    { at: 0.95, ...STAND, armN: { fk: [25, 145] } },
  ],
};

const overheadPress: DemoMove = {
  duration: 3400,
  hold: 'barbell',
  frames: [
    { at: 0, ...STAND, armN: { fk: [28, 148] } },
    { at: 0.4, e: 1, ...STAND, armN: { fk: [174, 4] } },
    { at: 0.55, e: 1, ...STAND, armN: { fk: [174, 4] } },
    { at: 0.95, ...STAND, armN: { fk: [28, 148] } },
  ],
};

const bicepsCurl: DemoMove = {
  duration: 2800,
  hold: 'dumbbells',
  frames: [
    { at: 0, ...STAND, armN: { fk: [2, 8] } },
    { at: 0.4, e: 1, ...STAND, armN: { fk: [8, 140] } },
    { at: 0.55, e: 1, ...STAND, armN: { fk: [8, 140] } },
    { at: 0.95, ...STAND, armN: { fk: [2, 8] } },
  ],
};

// One dumbbell held overhead in both hands, lowered behind the head.
const overheadTricepsExtension: DemoMove = {
  duration: 3000,
  hold: 'goblet',
  frames: [
    { at: 0, ...STAND, armN: { fk: [172, 150] } },
    { at: 0.4, e: 1, ...STAND, armN: { fk: [176, 6] } },
    { at: 0.55, e: 1, ...STAND, armN: { fk: [176, 6] } },
    { at: 0.95, ...STAND, armN: { fk: [172, 150] } },
  ],
};

// Lying face-up on a bench, feet on the floor; press from the chest to straight arms.
const BENCH = [{ box: [-88, 40, 45] }] as const;
function benchFrames(bottom: readonly [number, number]): DemoMove['frames'] {
  const base = { hip: [0, 57], torso: -90, footN: [45, 7], footF: [47, 7] } as const;
  return [
    { at: 0, ...base, armN: { fk: bottom } },
    { at: 0.4, e: 1, ...base, armN: { fk: [180, 0] } },
    { at: 0.55, e: 1, ...base, armN: { fk: [180, 0] } },
    { at: 0.95, ...base, armN: { fk: bottom } },
  ];
}

const dumbbellBenchPress: DemoMove = { duration: 3000, hold: 'dumbbells', scene: BENCH, frames: benchFrames([4, 176]) };
const benchPress: DemoMove = { duration: 3400, hold: 'barbell', scene: BENCH, frames: benchFrames([10, 168]) };

// Knee and hand on the bench (far side); the near arm rows the dumbbell to the hip.
const dumbbellRow: DemoMove = {
  duration: 3000,
  hold: 'dumbbell',
  scene: [{ box: [-72, 52, 45] }],
  frames: [
    { at: 0, hip: [-20, 92], torso: 80, head: -6, footN: [-10, 7], footF: [-60, 52], toeF: 185, armN: { s: [2, -55] }, armF: { w: [40, 49] } },
    { at: 0.4, e: 1, hip: [-20, 92], torso: 80, head: -6, footN: [-10, 7], footF: [-60, 52], toeF: 185, armN: { s: [-12, -20] }, armF: { w: [40, 49] } },
    { at: 0.55, e: 1, hip: [-20, 92], torso: 80, head: -6, footN: [-10, 7], footF: [-60, 52], toeF: 185, armN: { s: [-12, -20] }, armF: { w: [40, 49] } },
    { at: 0.95, hip: [-20, 92], torso: 80, head: -6, footN: [-10, 7], footF: [-60, 52], toeF: 185, armN: { s: [2, -55] }, armF: { w: [40, 49] } },
  ],
};

// Hinged forward, back flat; row the bar to the belly.
const barbellRow: DemoMove = {
  duration: 3000,
  hold: 'barbell',
  frames: [
    { at: 0, hip: [-20, 86], torso: 68, head: -10, footN: [5, 7], footF: [7, 7], armN: { s: [2, -55] } },
    { at: 0.4, e: 1, hip: [-20, 86], torso: 68, head: -10, footN: [5, 7], footF: [7, 7], armN: { s: [-8, -24] } },
    { at: 0.55, e: 1, hip: [-20, 86], torso: 68, head: -10, footN: [5, 7], footF: [7, 7], armN: { s: [-8, -24] } },
    { at: 0.95, hip: [-20, 86], torso: 68, head: -10, footN: [5, 7], footF: [7, 7], armN: { s: [2, -55] } },
  ],
};

// Hanging face-up under a sturdy table edge or bar, heels down; pull the chest up.
const invertedRow: DemoMove = {
  duration: 3000,
  scene: [{ bar: [-40, 85] }],
  frames: [
    { at: 0, hip: [3.1, 22.2], torso: -81.4, footN: [90, 9], toeN: 95, armN: { w: [-40, 82] } },
    { at: 0.4, e: 1, hip: [8.5, 42.3], torso: -67.8, footN: [90, 9], toeN: 95, armN: { w: [-40, 82] } },
    { at: 0.55, e: 1, hip: [8.5, 42.3], torso: -67.8, footN: [90, 9], toeN: 95, armN: { w: [-40, 82] } },
    { at: 0.95, hip: [3.1, 22.2], torso: -81.4, footN: [90, 9], toeN: 95, armN: { w: [-40, 82] } },
  ],
};

// Tall walk with heavy dumbbells at the sides (walking on the spot).
const farmersCarry: DemoMove = {
  duration: 1300,
  hold: 'dumbbells',
  frames: [
    { at: 0, e: 1, hip: [0, 92.5], torso: 0, footN: [18, 7], footF: [-18, 10], toeF: -22, armN: HANG },
    { at: 0.25, e: 1, hip: [0, 94.5], torso: 0, footN: [0, 7], footF: [2, 18], toeF: -10, armN: HANG },
    { at: 0.5, e: 1, hip: [0, 92.5], torso: 0, footN: [-18, 10], toeN: -22, footF: [18, 7], toeF: 0, armN: HANG },
    { at: 0.75, e: 1, hip: [0, 94.5], torso: 0, footN: [2, 18], toeN: -10, footF: [0, 7], toeF: 0, armN: HANG },
  ],
};

// ---------------------------------------------------------------- face-on moves

const jumpingJack: FrontMove = {
  duration: 1100,
  frames: [
    { at: 0, hip: 94, feet: 9, arm: 8 },
    { at: 0.25, e: 0.6, hip: 99, feet: 18, arm: 100 },
    { at: 0.5, e: 1, hip: 92, feet: 28, arm: 172, elbow: 8 },
    { at: 0.75, e: 0.6, hip: 99, feet: 18, arm: 100 },
  ],
};

const lateralRaise: FrontMove = {
  duration: 3000,
  hold: 'dumbbells',
  frames: [
    { at: 0, hip: 94, feet: 10, arm: 6, elbow: 10 },
    { at: 0.4, e: 1, hip: 94, feet: 10, arm: 88, elbow: 12 },
    { at: 0.55, e: 1, hip: 94, feet: 10, arm: 88, elbow: 12 },
    { at: 0.95, hip: 94, feet: 10, arm: 6, elbow: 10 },
  ],
};

// ---------------------------------------------------------------- common mistakes
// One entry per item in the exercise's `common_mistakes` (seed order), so a
// tap on a mistake can play it. null: nothing to animate (shown as text only).

const KNEES_CAVE: Fault = { flag: 'knees', front: 'knees' };
const HEELS_LIFT: Fault = { flag: 'heels', footN: [0, 6.2], footF: [0, 6.2], toeN: -22, toeF: -22, hip: [6, 2] };
const SAG: Fault = { flag: 'hips', hip: [0, -13], keepShoulders: true, when: 'always' };

export type Demo =
  | { kind: 'side'; move: DemoMove; faults: readonly (Fault | null)[] }
  | { kind: 'front'; move: FrontMove; faults: readonly (FrontFault | null)[] };

const side = (move: DemoMove, faults: readonly (Fault | null)[]): Demo => ({ kind: 'side', move, faults });
const front = (move: FrontMove, faults: readonly (FrontFault | null)[]): Demo => ({ kind: 'front', move, faults });

export const DEMOS: Readonly<Record<string, Demo>> = {
  'wall-push-up': side(wallPushUp, [
    { flag: 'hips', hip: [10, -5], keepShoulders: true, when: 'always' },
    { flag: 'elbows', arm: [0, 10] },
    { flag: 'head', depth: 0.3, head: 28 },
  ]),
  'incline-push-up': side(inclinePushUp, [{ flag: 'hands', arm: [8, 0], when: 'mid' }, SAG, { flag: 'chest', depth: 0.4 }]),
  'knee-push-up': side(kneePushUp, [
    { flag: 'hips', hip: [0, 14], keepShoulders: true, when: 'always' },
    { flag: 'knees', hip: [14, 6], keepShoulders: true, when: 'always' },
    { flag: 'head', head: 30 },
  ]),
  'push-up': side(pushUp, [SAG, { flag: 'elbows', arm: [-14, 0] }, { flag: 'chest', depth: 0.4 }]),
  'decline-push-up': side(declinePushUp, [
    { flag: 'lowerBack', round: -8, hip: [0, -8], keepShoulders: true },
    { flag: 'feet', footN: [10, -5], when: 'mid' },
    null,
  ]),
  'pike-push-up': side(pikePushUp, [
    { flag: 'hips', hip: [12, -28], torso: -40, when: 'always' },
    { flag: 'elbows', arm: [-10, 0] },
    { flag: 'head', speed: 1.9, head: 10 },
  ]),
  'box-squat': side(boxSquat, [{ flag: 'hips', speed: 1.8, hip: [0, -3] }, KNEES_CAVE, { flag: 'torso', torso: 22, when: 'mid', arm: [10, 10] }]),
  'bodyweight-squat': side(squat, [KNEES_CAVE, HEELS_LIFT, { flag: 'lowerBack', round: 8, torso: 10, head: -12 }]),
  'split-squat': side(splitSquat, [
    { flag: 'farFoot', footN: [24, 0], footF: [0, 6], toeF: -24, when: 'always' },
    { flag: 'torso', torso: 26 },
    KNEES_CAVE,
  ]),
  'bulgarian-split-squat': side(bulgarianSplitSquat, [
    { flag: 'farFoot', hip: [-8, 0], torso: -6, when: 'mid' },
    { flag: 'heels', footN: [-14, 4], toeN: -18, when: 'always' },
    { flag: 'hips', torso: -6, when: 'mid' },
  ]),
  'wall-sit': side(wallSit, [
    { flag: 'knees', footN: [-14, 0], footF: [-14, 0], when: 'always' },
    { flag: 'chest' },
    { flag: 'hands', arm: [22, -62], when: 'always' },
  ]),
  'reverse-lunge': side(reverseLunge, [
    { flag: 'feet', torso: -6, when: 'mid' },
    KNEES_CAVE,
    { flag: 'knees', speed: 1.7, hip: [0, -5], footN: [0, -4] },
  ]),
  'glute-bridge': side(gluteBridge, [
    { flag: 'lowerBack', round: -9, hip: [0, 5] },
    { flag: 'feet', footN: [24, 0], footF: [24, 0], when: 'always' },
    { flag: 'hips', speed: 2.2 },
  ]),
  'single-leg-glute-bridge': side(singleLegBridge, [
    { flag: 'hips', hip: [0, -6], when: 'mid' },
    { flag: 'lowerBack', round: -8, hip: [0, 4] },
    { flag: 'hips', speed: 2.2 },
  ]),
  'forearm-plank': side(forearmPlank, [
    { flag: 'hips', hip: [0, -11], keepShoulders: true, when: 'always' },
    { flag: 'hips', hip: [0, 22], keepShoulders: true, when: 'always' },
    { flag: 'chest' },
  ]),
  'side-plank': side(sidePlank, [
    { flag: 'hips', hip: [0, -14], keepShoulders: true, when: 'always' },
    { flag: 'chest', torso: 6, when: 'always' },
    { flag: 'elbows', arm: [20, 0], when: 'always' },
  ]),
  'bird-dog': side(birdDog, [
    { flag: 'lowerBack', round: -8, footF: [0, 14] },
    { flag: 'hips', torso: -5, when: 'mid' },
    { flag: 'hips', speed: 2.2 },
  ]),
  'dead-bug': side(deadBug, [{ flag: 'lowerBack', round: -8, hip: [0, 3] }, { flag: 'hips', speed: 2.2 }, { flag: 'chest' }]),
  'hollow-hold': side(hollowHold, [
    { flag: 'lowerBack', round: -9, hip: [0, 4], when: 'always' },
    { flag: 'feet', footN: [-30, 40], footF: [-30, 40], when: 'always' },
    { flag: 'head', head: 30, when: 'always' },
  ]),
  'mountain-climber': side(mountainClimber, [
    { flag: 'hips', hip: [0, 14] },
    { flag: 'shoulders', hip: [-12, 0], torso: -8, when: 'always' },
    { flag: 'feet', depth: 0.3 },
  ]),
  superman: side(superman, [{ flag: 'head', head: -35 }, { flag: 'lowerBack', speed: 1.8, torso: -14 }, { flag: 'chest' }]),
  'inverted-row': side(invertedRow, [
    { flag: 'hips', hip: [0, -12], keepShoulders: true, when: 'always' },
    { flag: 'head', head: 28 },
    { flag: 'shoulders', speed: 1.8 },
  ]),
  'chair-dip': side(chairDip, [
    { flag: 'shoulders', depth: 1.35, round: 6 },
    { flag: 'elbows', arm: [0, 6] },
    { flag: 'hips', hip: [16, 0], when: 'always' },
  ]),
  'jumping-jack': front(jumpingJack, [
    { flag: 'feet', hip: -6, when: 'mid' },
    { flag: 'knees', hip: 3, when: 'mid' },
    { flag: 'hands', arm: -85 },
  ]),
  burpee: side(burpee, [SAG, { flag: 'upperBack', round: 8, when: 'mid' }, null]),
  'goblet-squat': side(gobletSquat, [{ flag: 'hands', arm: [14, -4], torso: 8 }, HEELS_LIFT, KNEES_CAVE]),
  'dumbbell-romanian-deadlift': side(romanianDeadlift, [
    { flag: 'upperBack', round: 9, head: -14 },
    { flag: 'knees', hip: [8, -24], torso: -24 },
    { flag: 'hands', arm: [16, 4] },
  ]),
  'dumbbell-bench-press': side(dumbbellBenchPress, [
    { flag: 'elbows' },
    { flag: 'chest', speed: 1.7 },
    { flag: 'hips', hip: [0, 12], keepShoulders: true },
  ]),
  'dumbbell-row': side(dumbbellRow, [
    { flag: 'torso', torso: -12, when: 'mid' },
    { flag: 'shoulders', arm: [0, 6] },
    { flag: 'hands', speed: 2 },
  ]),
  'dumbbell-shoulder-press': side(shoulderPress, [
    { flag: 'lowerBack', round: -8, torso: -9, hip: [3, 0] },
    { flag: 'hands', arm: [-38, 0] },
    { flag: 'knees', hip: [0, -9], when: 'mid' },
  ]),
  'dumbbell-lateral-raise': front(lateralRaise, [
    { flag: 'hips', hip: -6, when: 'mid', speed: 1.4 },
    { flag: 'shoulders', shrug: 7 },
    { flag: 'hands', arm: 45 },
  ]),
  'dumbbell-biceps-curl': side(bicepsCurl, [
    { flag: 'lowerBack', torso: -13, hip: [4, 0], when: 'mid' },
    { flag: 'elbows', arm: [38, -22] },
    { flag: 'hands', speed: 1.9 },
  ]),
  'dumbbell-overhead-triceps-extension': side(overheadTricepsExtension, [
    { flag: 'elbows' },
    { flag: 'lowerBack', round: -8, torso: -6 },
    { flag: 'lowerBack', speed: 0.7, round: -5 },
  ]),
  'dumbbell-step-up': side(stepUp, [{ flag: 'farFoot', hip: [-6, -6], when: 'mid' }, KNEES_CAVE, null]),
  'dumbbell-farmers-carry': side(farmersCarry, [
    { flag: 'torso' },
    { flag: 'shoulders' },
    { flag: 'upperBack', round: 8, head: -10, when: 'always' },
  ]),
  'back-squat': side(backSquat, [KNEES_CAVE, { flag: 'hips', hip: [-6, 10], torso: 20, when: 'mid' }, { flag: 'lowerBack', round: 8 }]),
  deadlift: side(deadlift, [
    { flag: 'upperBack', round: 10, head: -10, when: 'always' },
    { flag: 'hands', arm: [12, 0] },
    { flag: 'lowerBack', torso: -14, round: -6 },
  ]),
  'bench-press': side(benchPress, [{ flag: 'chest', speed: 1.7 }, { flag: 'elbows' }, { flag: 'hips', hip: [0, 12], keepShoulders: true }]),
  'overhead-press': side(overheadPress, [
    { flag: 'lowerBack', round: -8, torso: -10, hip: [3, 0] },
    { flag: 'hands', arm: [-35, 0] },
    { flag: 'chest', round: -5 },
  ]),
  'barbell-row': side(barbellRow, [
    { flag: 'torso', torso: -25, when: 'always' },
    { flag: 'upperBack', round: 9 },
    { flag: 'hips', hip: [6, 4], torso: -15, when: 'mid' },
  ]),
};

export function demoFor(slug: string): Demo | null {
  return DEMOS[slug] ?? null;
}

/** Whether tapping common mistake `index` can play an animation. */
export function hasMistakeDemo(slug: string, index: number): boolean {
  return !!DEMOS[slug]?.faults[index];
}

/** Barbell moves get a plate loader; dumbbell moves a weight per hand. */
export function loadKind(demo: Demo | null): 'barbell' | 'dumbbell' | null {
  if (!demo) return null;
  if (demo.kind === 'front') return demo.move.hold ? 'dumbbell' : null;
  const hold = demo.move.hold;
  if (hold === 'barbell' || hold === 'backBar') return 'barbell';
  if (hold === 'dumbbells' || hold === 'dumbbell') return 'dumbbell';
  return null;
}
