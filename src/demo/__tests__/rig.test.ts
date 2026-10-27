import seed from '../../../supabase/seed/exercises.seed.json';
import { BUILDS } from '../characters';
import { type Demo, DEMOS, demoFor, hasMistakeDemo, loadKind } from '../moves';
import {
  BONES,
  type DemoMove,
  drawFigure,
  drawFront,
  drawFrontFigure,
  ease,
  LAYERS,
  motionTrail,
  platesFor,
  samplePose,
  solveJoints,
  solveLimb,
} from '../rig';

const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PHASES = Array.from({ length: 20 }, (_, i) => i / 20);
const sideMoves = Object.entries(DEMOS).flatMap(([slug, d]) => (d.kind === 'side' ? [[slug, d.move] as [string, DemoMove]] : []));
const sideDemo = (slug: string) => DEMOS[slug] as Extract<Demo, { kind: 'side' }>;

describe('ease', () => {
  it('starts at 0, ends at 1 and is symmetric', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5);
    expect(ease(0.25) + ease(0.75)).toBeCloseTo(1);
  });
});

describe('solveLimb', () => {
  it('keeps both bone lengths and reaches a reachable target', () => {
    const [mx, my, ex, ey] = solveLimb(0, 0, 30, -50, 44, 44, 1);
    expect(Math.hypot(mx, my)).toBeCloseTo(44);
    expect(Math.hypot(ex - mx, ey - my)).toBeCloseTo(44);
    expect(ex).toBeCloseTo(30);
    expect(ey).toBeCloseTo(-50);
  });

  it('bends toward the requested side', () => {
    // Hip above ankle, facing +x: a knee (+1) bends forward, an elbow (−1) back.
    expect(solveLimb(0, 0, 0, -60, 44, 44, 1)[0]).toBeGreaterThan(0);
    expect(solveLimb(0, 0, 0, -40, 30, 27, -1)[0]).toBeLessThan(0);
  });

  it('straightens toward an out-of-reach target instead of breaking', () => {
    const [mx, my, ex, ey] = solveLimb(0, 0, 0, -200, 44, 44, 1);
    expect(Math.hypot(ex, ey)).toBeCloseTo(88, 1);
    expect(Math.hypot(mx, my)).toBeCloseTo(44);
  });
});

describe('every exercise is animated', () => {
  it('covers all seed exercises, and only those', () => {
    const slugs = seed.exercises.map((e) => e.slug).sort();
    expect(Object.keys(DEMOS).sort()).toEqual(slugs);
    expect(demoFor('no-such-move')).toBeNull();
  });

  it.each(sideMoves)('%s keeps its bones the right length all rep long', (_slug, move) => {
    for (const gender of ['female', 'male'] as const) {
      const build = BUILDS[gender];
      const s = build.scale;
      for (const phase of PHASES) {
        const j = solveJoints(move, build, phase);
        expect(dist(j.hip, j.kneeN)).toBeCloseTo(BONES.thigh * s, 3);
        expect(dist(j.kneeN, j.ankleN)).toBeCloseTo(BONES.shin * s, 3);
        expect(dist(j.shoulder, j.elbowN)).toBeCloseTo(BONES.upperArm * s, 3);
        expect(dist(j.elbowN, j.wristN)).toBeCloseTo(BONES.forearm * s, 3);
      }
    }
  });

  it.each(sideMoves)('%s keeps planted feet planted and the body above the floor', (_slug, move) => {
    const build = BUILDS.male;
    for (const phase of PHASES) {
      const j = solveJoints(move, build, phase);
      const pose = samplePose(move, phase);
      // IK reaches the keyed ankle (feet do not slide or float).
      expect(dist(j.ankleN, pose.footN)).toBeLessThan(2.5);
      expect(j.hip[1]).toBeGreaterThan(0);
      expect(j.head[1]).toBeGreaterThan(0);
    }
  });

  it.each(sideMoves)('%s draws finite paths for every layer', (_slug, move) => {
    const frame = drawFigure(move, BUILDS.female, 0.3, { focus: { quads: 1, glutes: 2, chest: 1, biceps: 2 }, plates: [20, 10] });
    for (const k of LAYERS) expect(frame.d[k]).not.toMatch(/NaN|Infinity|undefined/);
    for (const p of frame.plates) expect(p).not.toMatch(/NaN|Infinity/);
    expect(frame.d.torso.startsWith('M')).toBe(true);
    expect(frame.d.head.startsWith('M')).toBe(true);
    expect(frame.effort).toBeGreaterThanOrEqual(0);
    expect(frame.effort).toBeLessThanOrEqual(1);
  });

  it('frames are in order, start at 0 and use one arm-target kind per arm', () => {
    for (const [, move] of sideMoves) {
      expect(move.frames[0]!.at).toBe(0);
      const ats = move.frames.map((f) => f.at);
      expect([...ats].sort((a, b) => a - b)).toEqual(ats);
      expect(new Set(move.frames.map((f) => Object.keys(f.armN)[0])).size).toBe(1);
      expect(new Set(move.frames.map((f) => Object.keys(f.armF ?? f.armN)[0])).size).toBe(1);
    }
  });

  it('draws face-on moves without gaps', () => {
    for (const d of Object.values(DEMOS)) {
      if (d.kind !== 'front') continue;
      for (const phase of PHASES) {
        const f = drawFrontFigure(d.move, BUILDS.male, phase);
        expect(f.skin).toMatch(/^M/);
        expect(`${f.skin}${f.top}${f.bottom}`).not.toMatch(/NaN|Infinity/);
      }
    }
  });

  it('draws a motion trail for moving exercises', () => {
    expect(motionTrail(sideDemo('bodyweight-squat').move, BUILDS.male)).toMatch(/^M/);
  });
});

describe('loaded bars', () => {
  it('works out plates per side, heaviest first', () => {
    expect(platesFor(20)).toEqual([]);
    expect(platesFor(60)).toEqual([20]);
    expect(platesFor(102.5)).toEqual([25, 15, 1.25]);
    expect(platesFor(140)).toEqual([25, 25, 10]);
  });

  it('draws one disc per plate plus the sleeve', () => {
    const f = drawFigure(sideDemo('back-squat').move, BUILDS.male, 0.5, { plates: [20, 10] });
    expect(f.plates.filter(Boolean)).toHaveLength(3);
  });

  it('knows which exercises take a plate loader or a dumbbell weight', () => {
    expect(loadKind(demoFor('back-squat'))).toBe('barbell');
    expect(loadKind(demoFor('deadlift'))).toBe('barbell');
    expect(loadKind(demoFor('dumbbell-row'))).toBe('dumbbell');
    expect(loadKind(demoFor('dumbbell-lateral-raise'))).toBe('dumbbell');
    expect(loadKind(demoFor('push-up'))).toBeNull();
  });
});

describe('common mistakes', () => {
  it('lines up with each exercise’s common_mistakes in the seed', () => {
    for (const [slug, demo] of Object.entries(DEMOS)) {
      const ex = seed.exercises.find((e) => e.slug === slug)!;
      expect(demo.faults).toHaveLength(ex.common_mistakes.length);
    }
    expect(hasMistakeDemo('push-up', 0)).toBe(true);
    expect(hasMistakeDemo('burpee', 2)).toBe(false);
  });

  it('changes the movement where the mistake happens', () => {
    const { move, faults } = sideDemo('push-up');
    const good = solveJoints(move, BUILDS.male, 0.5);
    const bad = solveJoints(move, BUILDS.male, 0.5, faults[0]);
    expect(bad.hip[1]).toBeLessThan(good.hip[1] - 5);
    // The shoulders stay over the hands while the hips sag.
    expect(dist(bad.shoulder, good.shoulder)).toBeLessThan(3);
  });

  it('half reps stop short of the bottom', () => {
    const { move, faults } = sideDemo('push-up');
    expect(solveJoints(move, BUILDS.male, 0.5, faults[2]).shoulder[1]).toBeGreaterThan(solveJoints(move, BUILDS.male, 0.5).shoulder[1] + 10);
  });

  it('draws a flag for every animated mistake', () => {
    for (const demo of Object.values(DEMOS)) {
      if (demo.kind === 'side') {
        for (const fault of demo.faults) if (fault) expect(drawFigure(demo.move, BUILDS.female, 0.5, { fault }).d.flag).toMatch(/^M/);
      } else {
        for (const fault of demo.faults) if (fault) expect(drawFrontFigure(demo.move, BUILDS.female, 0.5, fault).flag).toMatch(/^M/);
      }
    }
  });

  it('shows knees caving in from the front', () => {
    const caved = drawFront(1, true);
    const good = drawFront(1, false);
    expect(caved.flag).toMatch(/^M/);
    expect(good.flag).toBe('');
    expect(caved.body).not.toEqual(good.body);
  });
});
