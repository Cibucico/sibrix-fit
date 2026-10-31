/**
 * 360° view: the side-view rig lifted into 3D. Each joint keeps its x/y from
 * solveJoints and gets a left/right z from the body's width, then a camera
 * turning around the figure projects it back to 2D. Limbs are sorted in front
 * of or behind the torso every frame. Everything per-frame is a worklet.
 *
 * Yaw 0 = side view (as the 2D rig), 90 = face-on, 180 = the other side, 270 = from behind.
 */
import {
  type Build,
  capsule,
  circle,
  type DemoMove,
  type Fault,
  MAX_PLATES,
  plateRadius,
  solveJoints,
  type Vec,
} from './rig';

export const LAYERS_3D = [
  'shadow',
  'bar',
  'backSkin',
  'backCover',
  'backShoe',
  'hips',
  'torso',
  'neck',
  'head',
  'hair',
  'face',
  'frontSkin',
  'frontCover',
  'frontShoe',
] as const;
export type Layer3D = (typeof LAYERS_3D)[number];

export type Frame3D = {
  d: Record<Layer3D, string>;
  /** Plate discs behind / in front of the body: slots [0, MAX) are the right end, [MAX, 2·MAX) the left (heaviest first). */
  backPlates: readonly string[];
  frontPlates: readonly string[];
  effort: number;
};

/** The side rig draws far limbs offset for depth; 3D undoes that. */
const FAR: Vec = [-3, 1.5];
const DEG = Math.PI / 180;

type P3 = [number, number, number];

/** A 2D figure-space point placed in the paper (z) at depth z. */
function at(p: Vec, z: number, far: boolean): P3 {
  'worklet';
  return far ? [p[0] - FAR[0], p[1] - FAR[1], z] : [p[0], p[1], z];
}

/** The SVG path coordinate of a 3D point: world y is up, SVG y is down. */
function proj(p: P3, c: number, s: number): Vec {
  'worklet';
  return [p[0] * c - p[2] * s, p[1]];
}

function depth(p: P3, c: number, s: number) {
  'worklet';
  return p[0] * s + p[2] * c;
}

function cap(a: P3, b: P3, r1: number, r2: number, c: number, s: number) {
  'worklet';
  const pa = proj(a, c, s);
  const pb = proj(b, c, s);
  return capsule(pa[0], pa[1], pb[0] + 0.01, pb[1], r1, r2);
}

/** A disc lying in the x–y plane (normal along z), seen at yaw: an ellipse squashed by |cos|. */
function disc(center: P3, r: number, c: number, s: number) {
  'worklet';
  const p = proj(center, c, s);
  const rx = Math.max(1.2, r * Math.abs(c));
  const k = 0.5523;
  const x = p[0];
  const y = -p[1];
  const f = (n: number) => Math.round(n * 10) / 10;
  return (
    `M${f(x - rx)} ${f(y)}` +
    `C${f(x - rx)} ${f(y - r * k)} ${f(x - rx * k)} ${f(y - r)} ${f(x)} ${f(y - r)}` +
    `C${f(x + rx * k)} ${f(y - r)} ${f(x + rx)} ${f(y - r * k)} ${f(x + rx)} ${f(y)}` +
    `C${f(x + rx)} ${f(y + r * k)} ${f(x + rx * k)} ${f(y + r)} ${f(x)} ${f(y + r)}` +
    `C${f(x - rx * k)} ${f(y + r)} ${f(x - rx)} ${f(y + r * k)} ${f(x - rx)} ${f(y)}Z`
  );
}

export type Draw3DOptions = {
  fault?: Fault | null;
  /** Barbell plates per side (heaviest first), when the bar is shown. */
  plates?: readonly number[] | null;
  /** Draw the bar / dumbbells. */
  weights?: boolean;
};

/** Every layer for one frame, seen from `yaw` degrees around the figure. */
export function drawFigure3D(move: DemoMove, build: Build, phase: number, yaw: number, opts?: Draw3DOptions | null): Frame3D {
  'worklet';
  const fault = opts?.fault ?? null;
  const j = solveJoints(move, build, phase, fault);
  const b = build;
  const sc = b.scale;
  const c = Math.cos(yaw * DEG);
  const s = Math.sin(yaw * DEG);
  const female = b.hair === 'puff';

  // Half-widths (cm). Knees cave inward for the knees-caving fault.
  const hipZ = (female ? 10 : 9) * sc;
  const shoulderZ = (female ? 16 : 18) * sc;
  const cave = fault && fault.front === 'knees' ? j.effort : 0;
  const kneeZ = (10 - 7 * cave) * sc;
  const ankleZ = 11 * sc;
  const hold = opts?.weights === false ? undefined : move.hold;
  const barbell = hold === 'barbell' || hold === 'backBar';
  const wristZ = (barbell ? 32 : 19) * sc;

  // Right side (z > 0) is the rig's near side; left is the far side.
  const sides = [
    { z: 1, far: false, hip: j.hip, knee: j.kneeN, ankle: j.ankleN, toe: j.toeN, shoulder: j.shoulder, elbow: j.elbowN, wrist: j.wristN },
    { z: -1, far: true, hip: j.hipF, knee: j.kneeF, ankle: j.ankleF, toe: j.toeF, shoulder: j.shoulderF, elbow: j.elbowF, wrist: j.wristF },
  ];

  const torsoMid = at([(j.hip[0] + j.shoulder[0]) / 2, (j.hip[1] + j.shoulder[1]) / 2], 0, false);
  const torsoDepth = depth(torsoMid, c, s);

  let backSkin = '';
  let backCover = '';
  let backShoe = '';
  let frontSkin = '';
  let frontCover = '';
  let frontShoe = '';
  const backPlates: string[] = [];
  const frontPlates: string[] = [];
  for (let i = 0; i < MAX_PLATES * 2; i++) {
    backPlates.push('');
    frontPlates.push('');
  }

  for (let k = 0; k < 2; k++) {
    const sd = sides[k]!;
    const hip = at(sd.hip, sd.z * hipZ, sd.far);
    const knee = at(sd.knee, sd.z * kneeZ, sd.far);
    const ankle = at(sd.ankle, sd.z * ankleZ, sd.far);
    const ta = sd.toe * DEG;
    const toe: P3 = [ankle[0] + Math.cos(ta) * 17 * sc, ankle[1] + Math.sin(ta) * 17 * sc - 4 * sc, ankle[2]];
    const shoulder = at(sd.shoulder, sd.z * shoulderZ, sd.far);
    const elbow = at(sd.elbow, sd.z * (shoulderZ + 3 * sc), sd.far);
    const wrist = at(sd.wrist, sd.z * wristZ, sd.far);

    const legSkin = cap(hip, knee, b.thigh[0] * sc, b.thigh[1] * sc, c, s) + cap(knee, ankle, b.shin[0] * sc, b.shin[1] * sc, c, s);
    const legCover =
      b.legCover >= 1
        ? cap(hip, knee, b.thigh[0] * sc + 0.6, b.thigh[1] * sc + 0.6, c, s) + cap(knee, ankle, b.shin[0] * sc + 0.6, b.shin[1] * sc + 0.4, c, s)
        : cap(hip, [hip[0] + (knee[0] - hip[0]) * 0.8, hip[1] + (knee[1] - hip[1]) * 0.8, hip[2] + (knee[2] - hip[2]) * 0.8], b.thigh[0] * sc + 1.3, b.thigh[1] * sc + 1.6, c, s);
    const armSkin =
      cap(shoulder, elbow, b.upperArm[0] * sc, b.upperArm[1] * sc, c, s) +
      cap(elbow, wrist, b.forearm[0] * sc, b.forearm[1] * sc, c, s) +
      (() => {
        const w = proj(wrist, c, s);
        return circle(w[0], w[1], b.hand * sc);
      })();
    const sleeve =
      b.sleeve > 0
        ? cap(
            shoulder,
            [shoulder[0] + (elbow[0] - shoulder[0]) * b.sleeve, shoulder[1] + (elbow[1] - shoulder[1]) * b.sleeve, shoulder[2] + (elbow[2] - shoulder[2]) * b.sleeve],
            b.upperArm[0] * sc + 1.4,
            b.upperArm[1] * sc + 1.4,
            c,
            s,
          )
        : '';
    const shoe = cap(ankle, toe, 4.6 * sc, 4 * sc, c, s);

    // A limb is in front of the body when its side faces the camera.
    const inFront = depth(hip, c, s) + depth(shoulder, c, s) > 2 * torsoDepth;
    // Full leggings hide the leg's skin entirely.
    if (inFront) {
      frontSkin += (b.legCover >= 1 ? '' : legSkin) + armSkin;
      frontCover += legCover + sleeve;
      frontShoe += shoe;
    } else {
      backSkin += (b.legCover >= 1 ? '' : legSkin) + armSkin;
      backCover += legCover + sleeve;
      backShoe += shoe;
    }

    if (barbell) {
      const centre = hold === 'backBar' ? at([j.shoulder[0] - j.front[0] * 7 * sc, j.shoulder[1] - j.front[1] * 7 * sc], 0, false) : at(j.wristN, 0, false);
      const list = opts?.plates ?? [];
      let z = 66;
      for (let i = 0; i < MAX_PLATES; i++) {
        const kg = list[i];
        if (kg === undefined) break;
        const t = kg >= 20 ? 5.5 : kg >= 10 ? 3.8 : 2.4;
        const disk = disc([centre[0], centre[1], sd.z * (z + t / 2)], plateRadius(kg) - i * 0.9, c, s);
        const slot = k * MAX_PLATES + i;
        if (depth([centre[0], centre[1], sd.z * z], c, s) > torsoDepth) frontPlates[slot] = disk;
        else backPlates[slot] = disk;
        z += t + 0.4;
      }
    }
  }

  // Torso: the trunk is deep front-to-back and wide side-to-side; its outline
  // from the camera blends the two.
  const hipC = at(j.hip, 0, false);
  const shC = at(j.shoulder, 0, false);
  const deep = 11 * sc;
  const wide = (female ? 13.5 : 15) * sc;
  const r = Math.sqrt(deep * deep * c * c + wide * wide * s * s);
  const torso = cap(hipC, shC, r * 0.92, r * 1.02, c, s) + cap(at(j.shoulder, shoulderZ * 0.75, false), at(j.shoulder, -shoulderZ * 0.75, false), 6 * sc, 6 * sc, c, s);
  const hipsR = Math.sqrt(deep * deep * c * c + (wide + 1) * (wide + 1) * s * s);
  const pelvisTop: P3 = [hipC[0] + (shC[0] - hipC[0]) * 0.22, hipC[1] + (shC[1] - hipC[1]) * 0.22, 0];
  const hips = cap(hipC, pelvisTop, hipsR, hipsR * 0.95, c, s);

  const neckTop = at(j.neckTop, 0, false);
  const headC = at(j.head, 0, false);
  const hp = proj(headC, c, s);
  const head = circle(hp[0], hp[1], b.head);
  const neck = cap(shC, neckTop, b.neck * sc, b.neck * sc * 0.9, c, s);

  // Face features show when the face turns toward the camera.
  const faceDir: P3 = [j.headDir[1], -j.headDir[0], 0];
  const facing = faceDir[0] * s; // depth of the face direction
  let face = '';
  const hs = b.head / 11;
  if (facing > -0.25) {
    const eyeOff = 4.2 * hs;
    for (let e = -1; e <= 1; e += 2) {
      if (Math.abs(c) > 0.9 && e * c < 0) continue; // the far eye is hidden in profile
      const eye: P3 = [headC[0] + faceDir[0] * 8 * hs, headC[1] + 2 * hs, e * eyeOff];
      const pe = proj(eye, c, s);
      face += circle(pe[0], pe[1], 1.15 * hs);
    }
    const noseBase: P3 = [headC[0] + faceDir[0] * 9.5 * hs + faceDir[1] * 0, headC[1] - 1 * hs, 0];
    const noseTip: P3 = [headC[0] + faceDir[0] * 12 * hs, headC[1] - 2.8 * hs, 0];
    face += cap(noseBase, noseTip, 2 * hs, 1.2 * hs, c, s);
  }
  // Hair: a cap on the crown, and an afro puff behind.
  const crown: P3 = [headC[0] + j.headDir[0] * 3 * hs - faceDir[0] * 2 * hs, headC[1] + j.headDir[1] * 3 * hs, 0];
  const pc = proj(crown, c, s);
  let hair = circle(pc[0], pc[1], b.head * 0.88);
  if (female) {
    const puff: P3 = [headC[0] - faceDir[0] * 9 * hs + j.headDir[0] * 9 * hs, headC[1] + j.headDir[1] * 9 * hs, 0];
    const pp = proj(puff, c, s);
    hair += circle(pp[0], pp[1], 7.2 * hs);
  }

  let bar = '';
  if (barbell) {
    const centre = hold === 'backBar' ? at([j.shoulder[0] - j.front[0] * 7 * sc, j.shoulder[1] - j.front[1] * 7 * sc], 0, false) : at(j.wristN, 0, false);
    bar =
      cap([centre[0], centre[1], -110], [centre[0], centre[1], 110], 1.4, 1.4, c, s) +
      cap([centre[0], centre[1], 64], [centre[0], centre[1], 110], 2.6, 2.6, c, s) +
      cap([centre[0], centre[1], -64], [centre[0], centre[1], -110], 2.6, 2.6, c, s);
  }

  const lowX = (j.hip[0] + j.ankleN[0]) / 2;
  const shadowP = proj([lowX, 0, 0], c, s);
  const shadowW = 30 + Math.abs(c) * 20 + Math.abs(s) * 10;
  const shadow = `M${shadowP[0] - shadowW} 0A${shadowW} 5 0 1 1 ${shadowP[0] + shadowW} 0A${shadowW} 5 0 1 1 ${shadowP[0] - shadowW} 0Z`;

  return {
    effort: j.effort,
    backPlates,
    frontPlates,
    d: {
      shadow,
      bar,
      backSkin,
      backCover,
      backShoe,
      hips,
      torso,
      neck,
      head,
      hair,
      face,
      frontSkin,
      frontCover,
      frontShoe,
    },
  };
}

/** A view box that fits the figure from every angle (so turning never clips or rescales). */
export function bounds3D(move: DemoMove, build: Build, barbell: boolean) {
  let reach = 40;
  let y1 = 0;
  for (let i = 0; i < 16; i++) {
    const j = solveJoints(move, build, i / 16);
    for (const p of [j.hip, j.shoulder, j.head, j.kneeN, j.ankleN, j.wristN, j.elbowN, j.ankleF, j.wristF]) {
      reach = Math.max(reach, Math.abs(p[0]) + 22);
      y1 = Math.max(y1, p[1]);
    }
    y1 = Math.max(y1, j.head[1] + build.head + 4);
  }
  if (barbell) {
    reach = Math.max(reach, 118);
    y1 += 24;
  }
  return { x0: -reach, x1: reach, y0: -8, y1: y1 + 6 };
}
