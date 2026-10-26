/**
 * Exercise demo figures: a side-view 2D rig animated from a few keyframes.
 *
 * World units are centimetres, x points the way the figure faces, y is up and
 * the floor is y = 0. Legs (and usually arms) are solved with two-bone IK, so
 * planted feet and hands stay planted while the body moves. A `Fault` bends
 * the same keyframes into a common mistake. Everything that runs per frame is
 * a worklet: Reanimated evaluates it on the UI thread, and it is also plain,
 * testable TypeScript.
 */

export type Vec = readonly [number, number];

/** Where the wrist goes. One kind per arm for the whole move. */
export type ArmTarget =
  /** A world position (hands on the floor). */
  | { w: Vec }
  /** An offset from the shoulder in world axes (arms hanging, dumbbells). */
  | { s: Vec }
  /** In the torso's frame from the shoulder: [toward the chest, along the spine]. */
  | { t: Vec }
  /** Forward kinematics: [upper-arm angle from hanging, + forward; elbow flexion], degrees. */
  | { fk: Vec };

export type Keyframe = {
  /** Position in the rep, 0–1. The first frame is at 0; the cycle wraps back to it. */
  at: number;
  /** How hard the muscles work here, 0–1 (drives the glow and how strongly faults show). */
  e?: number;
  /** Hip joint. */
  hip: Vec;
  /** Spine angle from vertical in degrees; + leans toward the way the figure faces. */
  torso: number;
  /** Head angle relative to the spine, degrees. */
  head?: number;
  /** Ankle positions, near and far leg. The far leg defaults to the near one. */
  footN: Vec;
  footF?: Vec;
  /** Foot angle from horizontal, degrees (0 = flat, toes forward; negative = toes down). */
  toeN?: number;
  toeF?: number;
  armN: ArmTarget;
  armF?: ArmTarget;
};

export type DemoMove = {
  /** One full rep, ms. */
  duration: number;
  frames: readonly Keyframe[];
  /** Which way elbows bend: -1 back (default), 1 forward (lying on the back). */
  elbow?: 1 | -1;
  /** Equipment drawn with the figure. */
  hold?: 'goblet' | 'dumbbells';
  /** An exercise mat from x0 to x1. */
  mat?: Vec;
};

/** Where a fault is flagged on the body. */
export type FlagSpot =
  | 'knees'
  | 'heels'
  | 'feet'
  | 'hips'
  | 'lowerBack'
  | 'upperBack'
  | 'torso'
  | 'chest'
  | 'shoulders'
  | 'elbows'
  | 'hands';

/**
 * A common mistake, as a change to the move. Offsets are in the reference
 * build's units and fade in with effort, so the fault shows where it happens.
 */
export type Fault = {
  flag: FlagSpot;
  hip?: Vec;
  torso?: number;
  head?: number;
  /** Spine curve: + rounds the back, − arches it. */
  round?: number;
  footN?: Vec;
  footF?: Vec;
  toeN?: number;
  toeF?: number;
  /** Added to the arm target, whatever its kind. */
  arm?: Vec;
  /** Hips move but the shoulders stay put (sagging / piking planks). */
  keepShoulders?: boolean;
  /** How the fault's strength follows the rep: with effort (default), mid-movement, or always. */
  when?: 'effort' | 'mid' | 'always';
  /** Range of motion, 0–1 (half reps). */
  depth?: number;
  /** Speed multiplier for the whole rep (rushing > 1). */
  speed?: number;
  /** Only visible from the front: show the front-view inset. */
  front?: 'knees';
};

/** Reference bone lengths (cm) for a ~178 cm adult; each build scales them. */
export const BONES = {
  thigh: 44,
  shin: 44,
  ankle: 7,
  torso: 52,
  neck: 9,
  upperArm: 30,
  forearm: 27,
} as const;

export type Build = {
  scale: number;
  /** Limb radii at [start, end] joints. */
  thigh: Vec;
  shin: Vec;
  upperArm: Vec;
  forearm: Vec;
  hand: number;
  neck: number;
  head: number;
  /** Torso outline in its own frame [toward the chest, up the spine from the hip]. */
  torsoShape: readonly Vec[];
  /** A hair bun (drawn behind the head). */
  bun: boolean;
};

/** Muscle groups the figure can light up, and how hard they work (1 main, 2 supporting). */
export type FigureMuscle = 'chest' | 'core' | 'obliques' | 'glutes' | 'upperBack' | 'lowerBack' | 'shoulders' | 'triceps' | 'biceps' | 'forearms' | 'quads' | 'hamstrings' | 'calves';
export type MuscleFocus = Partial<Record<FigureMuscle, 1 | 2>>;

export const LAYERS = [
  'shadow',
  'mat',
  'farProp',
  'farArm',
  'farLeg',
  'farMuscle',
  'hair',
  'torso',
  'torsoSupport',
  'torsoMain',
  'head',
  'nearLeg',
  'nearArm',
  'shine',
  'limbSupport',
  'limbMain',
  'nearProp',
  'flag',
] as const;
export type LayerKey = (typeof LAYERS)[number];
export type FigurePaths = Record<LayerKey, string>;
export type FigureFrame = { d: FigurePaths; effort: number };

/** Far limbs sit a little up and back, so they read as behind the body. */
const FAR: Vec = [-3, 1.5];
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- maths

function lerp(a: number, b: number, u: number) {
  'worklet';
  return a + (b - a) * u;
}

/** Cubic ease in-out: movements start and finish softly, like a controlled rep. */
export function ease(u: number) {
  'worklet';
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Two-bone IK: the middle joint and the (reach-limited) end, bending to `sign`'s side. */
export function solveLimb(
  ax: number,
  ay: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  sign: number,
): [number, number, number, number] {
  'worklet';
  const dx = tx - ax;
  const dy = ty - ay;
  const raw = Math.hypot(dx, dy);
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const ang = base + sign * Math.acos(Math.min(1, Math.max(-1, cosA)));
  return [ax + l1 * Math.cos(ang), ay + l1 * Math.sin(ang), ax + d * Math.cos(base), ay + d * Math.sin(base)];
}

// ---------------------------------------------------------------- keyframes

export type Pose = {
  hipX: number;
  hipY: number;
  torso: number;
  head: number;
  round: number;
  effort: number;
  footN: [number, number];
  footF: [number, number];
  toeN: number;
  toeF: number;
  armN: ArmTarget;
  armF: ArmTarget;
};

function lerpArm(a: ArmTarget, b: ArmTarget, u: number): ArmTarget {
  'worklet';
  if ('w' in a && 'w' in b) return { w: [lerp(a.w[0], b.w[0], u), lerp(a.w[1], b.w[1], u)] };
  if ('s' in a && 's' in b) return { s: [lerp(a.s[0], b.s[0], u), lerp(a.s[1], b.s[1], u)] };
  if ('t' in a && 't' in b) return { t: [lerp(a.t[0], b.t[0], u), lerp(a.t[1], b.t[1], u)] };
  if ('fk' in a && 'fk' in b) return { fk: [lerp(a.fk[0], b.fk[0], u), lerp(a.fk[1], b.fk[1], u)] };
  return u < 0.5 ? a : b;
}

function shiftArm(a: ArmTarget, d: Vec, w: number): ArmTarget {
  'worklet';
  if ('w' in a) return { w: [a.w[0] + d[0] * w, a.w[1] + d[1] * w] };
  if ('s' in a) return { s: [a.s[0] + d[0] * w, a.s[1] + d[1] * w] };
  if ('t' in a) return { t: [a.t[0] + d[0] * w, a.t[1] + d[1] * w] };
  return { fk: [a.fk[0] + d[0] * w, a.fk[1] + d[1] * w] };
}

function blendPose(a: Pose, b: Pose, u: number): Pose {
  'worklet';
  return {
    hipX: lerp(a.hipX, b.hipX, u),
    hipY: lerp(a.hipY, b.hipY, u),
    torso: lerp(a.torso, b.torso, u),
    head: lerp(a.head, b.head, u),
    round: lerp(a.round, b.round, u),
    effort: lerp(a.effort, b.effort, u),
    footN: [lerp(a.footN[0], b.footN[0], u), lerp(a.footN[1], b.footN[1], u)],
    footF: [lerp(a.footF[0], b.footF[0], u), lerp(a.footF[1], b.footF[1], u)],
    toeN: lerp(a.toeN, b.toeN, u),
    toeF: lerp(a.toeF, b.toeF, u),
    armN: lerpArm(a.armN, b.armN, u),
    armF: lerpArm(a.armF, b.armF, u),
  };
}

function framePose(f: Keyframe): Pose {
  'worklet';
  const footF = f.footF ?? f.footN;
  return {
    hipX: f.hip[0],
    hipY: f.hip[1],
    torso: f.torso,
    head: f.head ?? 0,
    round: 0,
    effort: f.e ?? 0,
    footN: [f.footN[0], f.footN[1]],
    footF: [footF[0], footF[1]],
    toeN: f.toeN ?? 0,
    toeF: f.toeF ?? f.toeN ?? 0,
    armN: f.armN,
    armF: f.armF ?? f.armN,
  };
}

/** The pose at `phase` (0–1) of the rep, eased between keyframes, with an optional fault. */
export function samplePose(move: DemoMove, phase: number, fault?: Fault | null): Pose {
  'worklet';
  const frames = move.frames;
  const p = phase - Math.floor(phase);
  let i = frames.length - 1;
  for (let k = 0; k < frames.length - 1; k++) {
    if (p < frames[k + 1]!.at) {
      i = k;
      break;
    }
  }
  const a = frames[i]!;
  const b = frames[(i + 1) % frames.length]!;
  const end = i + 1 < frames.length ? b.at : 1;
  const u = ease(end > a.at ? (p - a.at) / (end - a.at) : 0);
  let pose = blendPose(framePose(a), framePose(b), u);
  if (!fault) return pose;

  if (fault.depth !== undefined) pose = blendPose(framePose(frames[0]!), pose, fault.depth);
  const e = pose.effort;
  const w = fault.when === 'always' ? 1 : fault.when === 'mid' ? 4 * e * (1 - e) : e;

  // Shoulders before the hips move, for faults that pivot around them.
  const t0 = pose.torso * DEG;
  const shX = pose.hipX + Math.sin(t0) * BONES.torso;
  const shY = pose.hipY + Math.cos(t0) * BONES.torso;

  if (fault.hip) {
    pose.hipX += fault.hip[0] * w;
    pose.hipY += fault.hip[1] * w;
  }
  if (fault.keepShoulders) {
    pose.torso = Math.atan2(shX - pose.hipX, shY - pose.hipY) / DEG;
  }
  if (fault.torso) pose.torso += fault.torso * w;
  if (fault.head) pose.head += fault.head * w;
  if (fault.round) pose.round += fault.round * w;
  if (fault.footN) pose.footN = [pose.footN[0] + fault.footN[0] * w, pose.footN[1] + fault.footN[1] * w];
  if (fault.footF) pose.footF = [pose.footF[0] + fault.footF[0] * w, pose.footF[1] + fault.footF[1] * w];
  if (fault.toeN) pose.toeN += fault.toeN * w;
  if (fault.toeF) pose.toeF += fault.toeF * w;
  if (fault.arm) {
    pose.armN = shiftArm(pose.armN, fault.arm, w);
    pose.armF = shiftArm(pose.armF, fault.arm, w);
  }
  return pose;
}

// ---------------------------------------------------------------- skeleton

export type Joints = {
  hip: Vec;
  hipF: Vec;
  shoulder: Vec;
  shoulderF: Vec;
  neckTop: Vec;
  head: Vec;
  /** Unit vectors: up the spine, toward the chest, and the head's direction. */
  spine: Vec;
  front: Vec;
  headDir: Vec;
  kneeN: Vec;
  ankleN: Vec;
  kneeF: Vec;
  ankleF: Vec;
  toeN: number;
  toeF: number;
  elbowN: Vec;
  wristN: Vec;
  elbowF: Vec;
  wristF: Vec;
  round: number;
  effort: number;
};

function solveArm(
  sx: number,
  sy: number,
  target: ArmTarget,
  spine: Vec,
  front: Vec,
  s: number,
  sign: number,
  offset: Vec,
): [number, number, number, number] {
  'worklet';
  const l1 = BONES.upperArm * s;
  const l2 = BONES.forearm * s;
  if ('fk' in target) {
    const a = target.fk[0] * DEG;
    const b = (target.fk[0] + target.fk[1]) * DEG;
    const ex = sx + Math.sin(a) * l1;
    const ey = sy - Math.cos(a) * l1;
    return [ex, ey, ex + Math.sin(b) * l2, ey - Math.cos(b) * l2];
  }
  let tx: number;
  let ty: number;
  if ('w' in target) {
    tx = target.w[0] * s + offset[0];
    ty = target.w[1] * s + offset[1];
  } else if ('s' in target) {
    tx = sx + target.s[0] * s;
    ty = sy + target.s[1] * s;
  } else {
    tx = sx + (front[0] * target.t[0] + spine[0] * target.t[1]) * s;
    ty = sy + (front[1] * target.t[0] + spine[1] * target.t[1]) * s;
  }
  return solveLimb(sx, sy, tx, ty, l1, l2, sign);
}

/** Solves the skeleton for a move at `phase`, for a build of the given size. */
export function solveJoints(move: DemoMove, build: Build, phase: number, fault?: Fault | null): Joints {
  'worklet';
  const s = build.scale;
  const p = samplePose(move, phase, fault);
  const t = p.torso * DEG;
  const spine: Vec = [Math.sin(t), Math.cos(t)];
  const front: Vec = [Math.cos(t), -Math.sin(t)];
  const h = (p.torso + p.head + p.round * 1.5) * DEG;
  const headDir: Vec = [Math.sin(h), Math.cos(h)];

  const hip: Vec = [p.hipX * s, p.hipY * s];
  const hipF: Vec = [hip[0] + FAR[0], hip[1] + FAR[1]];
  // A rounded back pulls the shoulders forward and down a little.
  const lean = p.round * 0.5 * s;
  const shoulder: Vec = [
    hip[0] + spine[0] * BONES.torso * s + front[0] * lean,
    hip[1] + spine[1] * BONES.torso * s + front[1] * lean,
  ];
  const shoulderF: Vec = [shoulder[0] + FAR[0], shoulder[1] + FAR[1]];
  const neckTop: Vec = [shoulder[0] + headDir[0] * BONES.neck * s, shoulder[1] + headDir[1] * BONES.neck * s];
  const head: Vec = [neckTop[0] + headDir[0] * build.head * 0.85, neckTop[1] + headDir[1] * build.head * 0.85];

  const thigh = BONES.thigh * s;
  const shin = BONES.shin * s;
  const legN = solveLimb(hip[0], hip[1], p.footN[0] * s, p.footN[1] * s, thigh, shin, 1);
  const legF = solveLimb(hipF[0], hipF[1], p.footF[0] * s + FAR[0], p.footF[1] * s + FAR[1], thigh, shin, 1);

  const sign = move.elbow ?? -1;
  const armN = solveArm(shoulder[0], shoulder[1], p.armN, spine, front, s, sign, [0, 0]);
  const armF = solveArm(shoulderF[0], shoulderF[1], p.armF, spine, front, s, sign, FAR);

  return {
    hip,
    hipF,
    shoulder,
    shoulderF,
    neckTop,
    head,
    spine,
    front,
    headDir,
    kneeN: [legN[0], legN[1]],
    ankleN: [legN[2], legN[3]],
    kneeF: [legF[0], legF[1]],
    ankleF: [legF[2], legF[3]],
    toeN: p.toeN,
    toeF: p.toeF,
    elbowN: [armN[0], armN[1]],
    wristN: [armN[2], armN[3]],
    elbowF: [armF[0], armF[1]],
    wristF: [armF[2], armF[3]],
    round: p.round,
    effort: p.effort,
  };
}

// ---------------------------------------------------------------- drawing

/** SVG point: world y is up, SVG y is down. */
function pt(x: number, y: number) {
  'worklet';
  return `${Math.round(x * 10) / 10} ${Math.round(-y * 10) / 10}`;
}

/** A limb segment: a capsule that tapers from r1 to r2. */
export function capsule(ax: number, ay: number, bx: number, by: number, r1: number, r2: number) {
  'worklet';
  let dx = bx - ax;
  let dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const nx = -dy;
  const ny = dx;
  const k = 1.33; // a cubic with handles at 4/3 r draws a near-perfect semicircle
  return (
    `M${pt(ax + nx * r1, ay + ny * r1)}` +
    `L${pt(bx + nx * r2, by + ny * r2)}` +
    `C${pt(bx + nx * r2 + dx * r2 * k, by + ny * r2 + dy * r2 * k)} ${pt(bx - nx * r2 + dx * r2 * k, by - ny * r2 + dy * r2 * k)} ${pt(bx - nx * r2, by - ny * r2)}` +
    `L${pt(ax - nx * r1, ay - ny * r1)}` +
    `C${pt(ax - nx * r1 - dx * r1 * k, ay - ny * r1 - dy * r1 * k)} ${pt(ax + nx * r1 - dx * r1 * k, ay + ny * r1 - dy * r1 * k)} ${pt(ax + nx * r1, ay + ny * r1)}Z`
  );
}

/**
 * Part of a limb's surface (a muscle, a highlight): a thinner capsule running
 * from f0 to f1 along the segment, pushed toward one side by `side` × radius.
 * side > 0 is the limb's front (the way a hanging limb faces).
 */
function band(a: Vec, b: Vec, r1: number, r2: number, f0: number, f1: number, side: number, width: number) {
  'worklet';
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const nx = -dy;
  const ny = dx;
  const ra = lerp(r1, r2, f0);
  const rb = lerp(r1, r2, f1);
  return capsule(
    a[0] + dx * len * f0 + nx * ra * side,
    a[1] + dy * len * f0 + ny * ra * side,
    a[0] + dx * len * f1 + nx * rb * side,
    a[1] + dy * len * f1 + ny * rb * side,
    ra * width,
    rb * width,
  );
}

export function circle(cx: number, cy: number, r: number) {
  'worklet';
  return `M${pt(cx - r, cy)}A${r} ${r} 0 1 0 ${pt(cx + r, cy)}A${r} ${r} 0 1 0 ${pt(cx - r, cy)}Z`;
}

function ellipse(cx: number, cy: number, rx: number, ry: number) {
  'worklet';
  return `M${pt(cx - rx, cy)}A${rx} ${ry} 0 1 0 ${pt(cx + rx, cy)}A${rx} ${ry} 0 1 0 ${pt(cx - rx, cy)}Z`;
}

function rect(x0: number, y0: number, x1: number, y1: number) {
  'worklet';
  return `M${pt(x0, y0)}L${pt(x1, y0)}L${pt(x1, y1)}L${pt(x0, y1)}Z`;
}

/**
 * A smooth closed outline (Catmull-Rom through the points) of a shape given in
 * a local frame: world = origin + (a − round·bump(b))·u + b·v for each [a, b].
 * `round` bends the shape like a spine (a hunched or arched back).
 */
export function blob(points: readonly Vec[], ox: number, oy: number, u: Vec, v: Vec, s: number, round = 0) {
  'worklet';
  const n = points.length;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const bump = round === 0 ? 0 : round * Math.sin(Math.PI * Math.min(1, Math.max(0, p[1] / 56)));
    const a = p[0] - bump;
    xs.push(ox + (u[0] * a + v[0] * p[1]) * s);
    ys.push(oy + (u[1] * a + v[1] * p[1]) * s);
  }
  let d = `M${pt(xs[0]!, ys[0]!)}`;
  for (let i = 0; i < n; i++) {
    const i0 = (i - 1 + n) % n;
    const i2 = (i + 1) % n;
    const i3 = (i + 2) % n;
    const c1x = xs[i]! + (xs[i2]! - xs[i0]!) / 6;
    const c1y = ys[i]! + (ys[i2]! - ys[i0]!) / 6;
    const c2x = xs[i2]! - (xs[i3]! - xs[i]!) / 6;
    const c2y = ys[i2]! - (ys[i3]! - ys[i]!) / 6;
    d += `C${pt(c1x, c1y)} ${pt(c2x, c2y)} ${pt(xs[i2]!, ys[i2]!)}`;
  }
  return `${d}Z`;
}

/** Foot outline in the foot's frame [along the foot from the ankle, up]. */
const FOOT: readonly Vec[] = [
  [-6, -7],
  [8, -7.4],
  [17.5, -6.8],
  [18.5, -4],
  [13, -2.2],
  [5, 1.5],
  [-1, 3.6],
  [-6, 1.2],
];

function foot(ax: number, ay: number, toeDeg: number, s: number) {
  'worklet';
  const a = toeDeg * DEG;
  return blob(FOOT, ax, ay, [Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)], s);
}

function leg(hip: Vec, knee: Vec, ankle: Vec, toe: number, b: Build) {
  'worklet';
  const s = b.scale;
  return (
    capsule(hip[0], hip[1], knee[0], knee[1], b.thigh[0] * s, b.thigh[1] * s) +
    capsule(knee[0], knee[1], ankle[0], ankle[1], b.shin[0] * s, b.shin[1] * s) +
    foot(ankle[0], ankle[1], toe, s)
  );
}

function arm(shoulder: Vec, elbow: Vec, wrist: Vec, b: Build) {
  'worklet';
  const s = b.scale;
  return (
    capsule(shoulder[0], shoulder[1], elbow[0], elbow[1], b.upperArm[0] * s, b.upperArm[1] * s) +
    capsule(elbow[0], elbow[1], wrist[0], wrist[1], b.forearm[0] * s, b.forearm[1] * s) +
    circle(wrist[0], wrist[1], b.hand * s)
  );
}

/** A dumbbell seen end-on: the plate, with its handle stub. */
function plate(x: number, y: number) {
  'worklet';
  return circle(x, y, 7.5);
}

/** A dumbbell held upright against the chest. */
function goblet(x: number, y: number) {
  'worklet';
  return rect(x - 7, y + 8, x + 7, y + 13) + rect(x - 1.8, y - 9, x + 1.8, y + 9) + rect(x - 7, y - 13, x + 7, y - 8);
}

/** Torso muscle areas, in the torso's frame. */
const TORSO_MUSCLES: Partial<Record<FigureMuscle, readonly Vec[]>> = {
  chest: [[4, 37], [11, 40], [12, 46], [9, 51], [4, 50]],
  core: [[4, 6], [8.6, 11], [8.4, 22], [8.6, 31], [5, 34], [3, 20]],
  obliques: [[-4, 12], [4, 13], [5, 28], [-4, 30], [-6, 20]],
  glutes: [[-6, -5], [-13, -1], [-14, 6], [-10, 11], [-5, 6]],
  upperBack: [[-6, 30], [-11, 40], [-10, 52], [-5, 55], [-4, 42]],
  lowerBack: [[-5, 13], [-9.5, 15], [-10, 26], [-6, 28], [-4, 20]],
};

/** Limb muscles, drawn for one side of the body. */
function limbMuscles(
  level: 1 | 2,
  focus: MuscleFocus,
  hip: Vec,
  knee: Vec,
  ankle: Vec,
  shoulder: Vec,
  elbow: Vec,
  wrist: Vec,
  b: Build,
) {
  'worklet';
  const s = b.scale;
  let d = '';
  if (focus.quads === level) d += band(hip, knee, b.thigh[0] * s, b.thigh[1] * s, 0.12, 0.85, 0.32, 0.62);
  if (focus.hamstrings === level) d += band(hip, knee, b.thigh[0] * s, b.thigh[1] * s, 0.15, 0.85, -0.35, 0.55);
  if (focus.calves === level) d += band(knee, ankle, b.shin[0] * s, b.shin[1] * s, 0.08, 0.55, -0.3, 0.7);
  if (focus.biceps === level) d += band(shoulder, elbow, b.upperArm[0] * s, b.upperArm[1] * s, 0.25, 0.85, 0.35, 0.55);
  if (focus.triceps === level) d += band(shoulder, elbow, b.upperArm[0] * s, b.upperArm[1] * s, 0.2, 0.85, -0.35, 0.55);
  if (focus.forearms === level) d += band(elbow, wrist, b.forearm[0] * s, b.forearm[1] * s, 0.1, 0.7, 0.2, 0.7);
  if (focus.shoulders === level) d += circle(shoulder[0], shoulder[1], b.upperArm[0] * s * 1.2);
  return d;
}

function torsoMuscles(level: 1 | 2, focus: MuscleFocus, j: Joints, s: number) {
  'worklet';
  let d = '';
  const keys = ['chest', 'core', 'obliques', 'glutes', 'upperBack', 'lowerBack'] as const;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    const shape = TORSO_MUSCLES[k];
    if (shape && focus[k] === level) d += blob(shape, j.hip[0], j.hip[1], j.front, j.spine, s, j.round);
  }
  return d;
}

/** Highlights on the lit (upper) side of the near limbs: they read as rounded, 3D forms. */
function shine(j: Joints, b: Build) {
  'worklet';
  const s = b.scale;
  const seg = (a: Vec, c: Vec, r1: number, r2: number) => {
    // Light comes from above: push the highlight toward whichever side faces up.
    const up = c[0] - a[0] >= 0 ? 1 : -1;
    return band(a, c, r1 * s, r2 * s, 0.15, 0.8, 0.45 * up, 0.28);
  };
  return (
    seg(j.hip, j.kneeN, b.thigh[0], b.thigh[1]) +
    seg(j.kneeN, j.ankleN, b.shin[0], b.shin[1]) +
    seg(j.shoulder, j.elbowN, b.upperArm[0], b.upperArm[1]) +
    seg(j.elbowN, j.wristN, b.forearm[0], b.forearm[1]) +
    circle(j.head[0] + j.headDir[0] * b.head * 0.35 + j.front[0] * 2, j.head[1] + j.headDir[1] * b.head * 0.35 + j.front[1] * 2, b.head * 0.32)
  );
}

function flagAt(spot: FlagSpot, j: Joints, s: number) {
  'worklet';
  let x = j.hip[0];
  let y = j.hip[1];
  let r = 11;
  const along = (u: number, f: number) => {
    x = j.hip[0] + (j.spine[0] * u + j.front[0] * f) * s;
    y = j.hip[1] + (j.spine[1] * u + j.front[1] * f) * s;
  };
  if (spot === 'knees') [x, y, r] = [j.kneeN[0], j.kneeN[1], 10];
  else if (spot === 'heels') [x, y, r] = [j.ankleN[0] - 4, j.ankleN[1] - 4, 9];
  else if (spot === 'feet') [x, y, r] = [j.ankleN[0] + 6, j.ankleN[1] - 3, 12];
  else if (spot === 'shoulders') [x, y, r] = [j.shoulder[0], j.shoulder[1], 10];
  else if (spot === 'elbows') [x, y, r] = [j.elbowN[0], j.elbowN[1], 9];
  else if (spot === 'hands') [x, y, r] = [j.wristN[0], j.wristN[1], 11];
  else if (spot === 'lowerBack') along(18, -9);
  else if (spot === 'upperBack') along(42, -9);
  else if (spot === 'torso') {
    along(30, 0);
    r = 16;
  } else if (spot === 'chest') along(42, 8);
  return circle(x, y, r * s);
}

/** Every layer's SVG path for one frame, plus how hard the rep is working right now. */
export function drawFigure(
  move: DemoMove,
  build: Build,
  phase: number,
  fault?: Fault | null,
  focus?: MuscleFocus | null,
): FigureFrame {
  'worklet';
  const j = solveJoints(move, build, phase, fault);
  const b = build;
  const s = b.scale;
  const f = focus ?? {};

  let farProp = '';
  let nearProp = '';
  if (move.hold === 'dumbbells') {
    nearProp = plate(j.wristN[0], j.wristN[1]);
    farProp = plate(j.wristF[0], j.wristF[1]);
  } else if (move.hold === 'goblet') {
    nearProp = goblet(j.wristN[0] + 2, j.wristN[1]);
  }

  const back: Vec = [-j.headDir[1], j.headDir[0]];
  const hr = b.head;
  // Head with a nose, so the way it faces is clear.
  const head =
    circle(j.head[0], j.head[1], hr) +
    capsule(
      j.head[0] + j.front[0] * hr * 0.7 - j.headDir[0] * 1,
      j.head[1] + j.front[1] * hr * 0.7 - j.headDir[1] * 1,
      j.head[0] + j.front[0] * (hr + 1.6) - j.headDir[0] * 2.5,
      j.head[1] + j.front[1] * (hr + 1.6) - j.headDir[1] * 2.5,
      2.2,
      1.4,
    );
  const hair = b.bun
    ? circle(j.head[0] + back[0] * hr * 0.95 + j.headDir[0] * hr * 0.55, j.head[1] + back[1] * hr * 0.95 + j.headDir[1] * hr * 0.55, hr * 0.42)
    : '';

  const lowest = Math.min(j.ankleN[1], j.ankleF[1], j.hip[1]);
  const shadowW = 44 * s + Math.abs(j.shoulder[0] - j.ankleN[0]) * 0.4;
  const shadowX = (j.hip[0] + j.ankleN[0]) / 2;

  const torso =
    blob(b.torsoShape, j.hip[0], j.hip[1], j.front, j.spine, s, j.round) +
    capsule(j.shoulder[0], j.shoulder[1], j.neckTop[0], j.neckTop[1], b.neck * s, b.neck * s * 0.9);

  return {
    effort: j.effort,
    d: {
      shadow: lowest > 30 ? '' : ellipse(shadowX, 0, shadowW, 5),
      mat: move.mat ? rect(move.mat[0] * s, 0, move.mat[1] * s, 1.6) : '',
      farProp,
      farArm: arm(j.shoulderF, j.elbowF, j.wristF, b),
      farLeg: leg(j.hipF, j.kneeF, j.ankleF, j.toeF, b),
      farMuscle:
        limbMuscles(1, f, j.hipF, j.kneeF, j.ankleF, j.shoulderF, j.elbowF, j.wristF, b) +
        limbMuscles(2, f, j.hipF, j.kneeF, j.ankleF, j.shoulderF, j.elbowF, j.wristF, b),
      hair,
      torso,
      torsoSupport: torsoMuscles(2, f, j, s),
      torsoMain: torsoMuscles(1, f, j, s),
      head,
      nearLeg: leg(j.hip, j.kneeN, j.ankleN, j.toeN, b),
      nearArm: arm(j.shoulder, j.elbowN, j.wristN, b),
      shine: shine(j, b),
      limbSupport: limbMuscles(2, f, j.hip, j.kneeN, j.ankleN, j.shoulder, j.elbowN, j.wristN, b),
      limbMain: limbMuscles(1, f, j.hip, j.kneeN, j.ankleN, j.shoulder, j.elbowN, j.wristN, b),
      nearProp,
      flag: fault ? flagAt(fault.flag, j, s) : '',
    },
  };
}

/** The correct-form outline, drawn faintly behind a fault for comparison. */
export function drawGhost(move: DemoMove, build: Build, phase: number): string {
  'worklet';
  const j = solveJoints(move, build, phase, null);
  const b = build;
  const s = b.scale;
  return (
    blob(b.torsoShape, j.hip[0], j.hip[1], j.front, j.spine, s) +
    capsule(j.shoulder[0], j.shoulder[1], j.neckTop[0], j.neckTop[1], b.neck * s, b.neck * s) +
    circle(j.head[0], j.head[1], b.head) +
    leg(j.hip, j.kneeN, j.ankleN, j.toeN, b) +
    arm(j.shoulder, j.elbowN, j.wristN, b)
  );
}

/**
 * The front view for faults the side view can't show (knees caving in).
 * A simple figure squatting face-on; `cave` pulls the knees inward with effort.
 */
export function drawFront(effort: number, cave: boolean): { body: string; flag: string } {
  'worklet';
  const e = effort;
  const hipY = 94 - 38 * e;
  const kneeY = lerp(51, 44, e);
  const kneeX = cave ? lerp(15, 5, e) : lerp(15, 19, e);
  const torsoTop = hipY + 50;
  let body = '';
  for (const side of [-1, 1]) {
    body += capsule(side * 9, hipY, side * kneeX, kneeY, 8, 6);
    body += capsule(side * kneeX, kneeY, side * 17, 9, 5.6, 4);
    body += capsule(side * 17, 9, side * 21, 2.5, 4.5, 4.5);
    body += capsule(side * 19, torsoTop - 2, side * 13, torsoTop - 22, 5, 4);
  }
  body += blob(
    [
      [-14, -4],
      [14, -4],
      [16, 30],
      [20, 48],
      [7, 54],
      [-7, 54],
      [-20, 48],
      [-16, 30],
    ],
    0,
    hipY,
    [1, 0],
    [0, 1],
    1,
  );
  body += circle(0, torsoTop + 16, 11);
  const flag = cave ? circle(-kneeX, kneeY, 9) + circle(kneeX, kneeY, 9) : '';
  return { body, flag };
}

/** The area the figure moves through (world units), for framing the view. */
export function moveBounds(move: DemoMove, build: Build, fault?: Fault | null): { x0: number; x1: number; y0: number; y1: number } {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < 24; i++) {
    const phase = i / 24;
    for (const fl of fault ? [null, fault] : [null]) {
      const j = solveJoints(move, build, phase, fl);
      const pts = [j.hip, j.shoulder, j.head, j.kneeN, j.ankleN, j.kneeF, j.ankleF, j.elbowN, j.wristN, j.elbowF, j.wristF];
      for (const p of pts) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        y1 = Math.max(y1, p[1]);
      }
      y1 = Math.max(y1, j.head[1] + build.head + 2);
    }
  }
  if (move.mat) {
    x0 = Math.min(x0, move.mat[0] * build.scale);
    x1 = Math.max(x1, move.mat[1] * build.scale);
  }
  const pad = 22;
  return { x0: x0 - pad, x1: x1 + pad, y0: -8, y1: y1 + 8 };
}

/** The path the most-travelled joint draws over one rep: a guide to the movement. */
export function motionTrail(move: DemoMove, build: Build): string {
  const steps = 48;
  const keys = ['hip', 'shoulder', 'wristN', 'kneeN', 'ankleN'] as const;
  const samples = Array.from({ length: steps + 1 }, (_, i) => solveJoints(move, build, i / steps));
  let best: (typeof keys)[number] = 'hip';
  let bestLen = -1;
  for (const k of keys) {
    let len = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]![k];
      const c = samples[i]![k];
      len += Math.hypot(c[0] - a[0], c[1] - a[1]);
    }
    if (len > bestLen) {
      bestLen = len;
      best = k;
    }
  }
  if (bestLen < 8) return '';
  return samples.map((j, i) => `${i === 0 ? 'M' : 'L'}${pt(j[best][0], j[best][1])}`).join('');
}
