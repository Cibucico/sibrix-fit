// Builds side-view stick-figure poses from joint angles, for tests only.
import { LANDMARK_COUNT, type Landmark, LM, type Pose } from '../landmarks';

type Pt = { x: number; y: number };
const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const unit = (a: Pt): Pt => scale(a, 1 / Math.hypot(a.x, a.y));
/** Rotate counter-clockwise on screen (y grows down, so this is a clockwise math rotation). */
const rotate = (v: Pt, deg: number): Pt => {
  const c = Math.cos(rad(-deg));
  const s = Math.sin(rad(-deg));
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
};
/** The point at `len` from b, such that the angle a-b-result is `deg` (turning the given way). */
const joint = (a: Pt, b: Pt, deg: number, len: number, turn: 1 | -1): Pt =>
  add(b, scale(rotate(unit(sub(a, b)), turn * deg), len));

function build(points: Partial<Record<keyof typeof LM, Pt>>, visibleBoth = false): Pose {
  const out: Landmark[] = Array.from({ length: LANDMARK_COUNT }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
  for (const [name, p] of Object.entries(points) as [keyof typeof LM, Pt][]) {
    const isRight = name.startsWith('right');
    out[LM[name]] = { x: p.x, y: p.y, z: 0, visibility: isRight && !visibleBoth ? 0.2 : 0.95 };
  }
  return out;
}

/** Side-on squat: knee angle (hip-knee-ankle) and torso lean from vertical. */
export function squat(kneeDeg: number, leanDeg = 20): Pose {
  const ankle = { x: 0.5, y: 0.9 };
  const shin = (180 - kneeDeg) / 2; // shin tilts forward as you sit
  const knee = add(ankle, scale({ x: Math.sin(rad(shin)), y: -Math.cos(rad(shin)) }, 0.22));
  const hip = joint(ankle, knee, kneeDeg, 0.22, -1);
  const shoulder = add(hip, scale({ x: Math.sin(rad(leanDeg)), y: -Math.cos(rad(leanDeg)) }, 0.3));
  return build({ leftAnkle: ankle, leftKnee: knee, leftHip: hip, leftShoulder: shoulder, leftElbow: shoulder, leftWrist: shoulder });
}

/** Push-up / plank side view. elbowDeg = shoulder-elbow-wrist; sag > 0 drops the hips. */
export function pushUp(elbowDeg: number, sag = 0): Pose {
  const wrist = { x: 0.3, y: 0.85 };
  const elbow = { x: 0.32, y: 0.7 };
  const shoulder = joint(wrist, elbow, elbowDeg, 0.15, 1);
  const ankle = { x: shoulder.x + 0.55, y: shoulder.y + 0.08 };
  const mid = { x: (shoulder.x + ankle.x) / 2, y: (shoulder.y + ankle.y) / 2 };
  const hip = { x: mid.x, y: mid.y + sag };
  const knee = { x: (hip.x + ankle.x) / 2, y: (hip.y + ankle.y) / 2 };
  return build({ leftWrist: wrist, leftElbow: elbow, leftShoulder: shoulder, leftHip: hip, leftKnee: knee, leftAnkle: ankle });
}

/** Glute bridge: hipDeg = shoulder-hip-knee (180 = straight line). */
export function bridge(hipDeg: number): Pose {
  const shoulder = { x: 0.25, y: 0.8 };
  const knee = { x: 0.7, y: 0.6 };
  // Place the hip so the shoulder-hip-knee angle is hipDeg, lifted above the shoulder–knee line.
  const mid = { x: (shoulder.x + knee.x) / 2, y: (shoulder.y + knee.y) / 2 };
  const half = Math.hypot(knee.x - shoulder.x, knee.y - shoulder.y) / 2;
  const lift = half / Math.tan(rad(hipDeg / 2));
  const n = unit({ x: knee.y - shoulder.y, y: -(knee.x - shoulder.x) }); // normal pointing up
  const hip = add(mid, scale(n, lift));
  const ankle = { x: 0.68, y: 0.85 };
  return build({ leftShoulder: shoulder, leftHip: hip, leftKnee: knee, leftAnkle: ankle, leftElbow: shoulder, leftWrist: shoulder });
}

/** Reverse lunge: front (left) knee angle; back (right) knee follows. */
export function lunge(frontKneeDeg: number): Pose {
  const front = squat(frontKneeDeg, 10);
  const hip = front[LM.leftHip]!;
  const backKnee = { x: hip.x - 0.12, y: Math.min(0.88, hip.y + 0.2) };
  const backAnkle = { x: backKnee.x - 0.15, y: 0.9 };
  return build(
    {
      leftAnkle: front[LM.leftAnkle]!,
      leftKnee: front[LM.leftKnee]!,
      leftHip: hip,
      leftShoulder: front[LM.leftShoulder]!,
      leftElbow: front[LM.leftShoulder]!,
      leftWrist: front[LM.leftShoulder]!,
      rightHip: hip,
      rightKnee: backKnee,
      rightAnkle: backAnkle,
      rightShoulder: front[LM.leftShoulder]!,
    },
    true,
  );
}

/** Interpolates a metric through keyframes at 30 fps, yielding [pose, tMs]. */
export function* motion(keyframes: readonly number[], msPerSegment: number, make: (v: number) => Pose) {
  const fps = 30;
  let t = 0;
  for (let k = 0; k < keyframes.length - 1; k++) {
    const a = keyframes[k]!;
    const b = keyframes[k + 1]!;
    const frames = Math.max(1, Math.round((msPerSegment / 1000) * fps));
    for (let f = 0; f < frames; f++) {
      yield [make(a + ((b - a) * f) / frames), t] as const;
      t += 1000 / fps;
    }
  }
  yield [make(keyframes[keyframes.length - 1]!), t] as const;
}
