import seed from '../../../supabase/seed/exercises.seed.json';
import { BUILDS } from '../characters';
import { DEMO_FAULTS, DEMO_MOVES, demoFor, faultFor } from '../moves';
import { BONES, drawFigure, drawFront, ease, LAYERS, motionTrail, samplePose, solveJoints, solveLimb } from '../rig';

const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PHASES = Array.from({ length: 20 }, (_, i) => i / 20);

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

describe('demo moves', () => {
  const entries = Object.entries(DEMO_MOVES);

  it.each(entries)('%s keeps its bones the right length all rep long', (_slug, move) => {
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

  it.each(entries)('%s keeps planted feet planted and stays above the floor', (_slug, move) => {
    const build = BUILDS.male;
    for (const phase of PHASES) {
      const j = solveJoints(move, build, phase);
      const pose = samplePose(move, phase);
      // IK reaches the keyed ankle (feet do not slide or float).
      expect(dist(j.ankleN, pose.footN)).toBeLessThan(1.5);
      expect(j.hip[1]).toBeGreaterThan(0);
      expect(j.head[1]).toBeGreaterThan(0);
    }
  });

  it.each(entries)('%s draws finite paths for every layer', (_slug, move) => {
    const frame = drawFigure(move, BUILDS.female, 0.3, null, { quads: 1, glutes: 2, chest: 1, biceps: 2 });
    for (const k of LAYERS) expect(frame.d[k]).not.toMatch(/NaN|Infinity/);
    expect(frame.d.torso.startsWith('M')).toBe(true);
    expect(frame.effort).toBeGreaterThanOrEqual(0);
    expect(frame.effort).toBeLessThanOrEqual(1);
  });

  it('frames are in order, start at 0 and use one arm-target kind per move', () => {
    for (const move of Object.values(DEMO_MOVES)) {
      expect(move.frames[0]!.at).toBe(0);
      const ats = move.frames.map((f) => f.at);
      expect([...ats].sort((a, b) => a - b)).toEqual(ats);
      const kinds = new Set(move.frames.map((f) => Object.keys(f.armN)[0]));
      expect(kinds.size).toBe(1);
    }
  });

  it('only animates exercises that exist in the seed', () => {
    const slugs = new Set(seed.exercises.map((e) => e.slug));
    for (const slug of Object.keys(DEMO_MOVES)) expect(slugs.has(slug)).toBe(true);
    expect(demoFor('no-such-move')).toBeNull();
  });

  it('draws a motion trail for moving exercises', () => {
    expect(motionTrail(DEMO_MOVES['bodyweight-squat']!, BUILDS.male)).toMatch(/^M/);
  });
});

describe('common mistakes', () => {
  it('lines up with each exercise’s common_mistakes in the seed', () => {
    for (const [slug, faults] of Object.entries(DEMO_FAULTS)) {
      const ex = seed.exercises.find((e) => e.slug === slug);
      expect(ex).toBeDefined();
      expect(faults).toHaveLength(ex!.common_mistakes.length);
      expect(DEMO_MOVES[slug]).toBeDefined();
    }
  });

  it('changes the movement where the mistake happens', () => {
    const move = DEMO_MOVES['push-up']!;
    const sag = faultFor('push-up', 0)!;
    const good = solveJoints(move, BUILDS.male, 0.5);
    const bad = solveJoints(move, BUILDS.male, 0.5, sag);
    expect(bad.hip[1]).toBeLessThan(good.hip[1] - 5);
    // The shoulders stay over the hands while the hips sag.
    expect(dist(bad.shoulder, good.shoulder)).toBeLessThan(3);
  });

  it('half reps stop short of the bottom', () => {
    const move = DEMO_MOVES['push-up']!;
    const half = faultFor('push-up', 2)!;
    expect(solveJoints(move, BUILDS.male, 0.5, half).shoulder[1]).toBeGreaterThan(
      solveJoints(move, BUILDS.male, 0.5).shoulder[1] + 10,
    );
  });

  it('draws a flag for every fault and a front view for knees caving in', () => {
    for (const [slug, faults] of Object.entries(DEMO_FAULTS)) {
      faults.forEach((fault) => {
        if (!fault) return;
        const frame = drawFigure(DEMO_MOVES[slug]!, BUILDS.female, 0.5, fault);
        expect(frame.d.flag).toMatch(/^M/);
      });
    }
    const caved = drawFront(1, true);
    const good = drawFront(1, false);
    expect(caved.flag).toMatch(/^M/);
    expect(good.flag).toBe('');
    expect(caved.body).not.toEqual(good.body);
  });
});
