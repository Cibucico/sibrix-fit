import { createAnalyzer } from '../analyzer';
import { angle, angleFromVertical, offsetFromLine } from '../geometry';
import { LM } from '../landmarks';
import { isPoseMove, MOVES, type CueKey, type PoseMove } from '../moves';
import { bridge, lunge, motion, pushUp, squat } from '../testing/synthetic';

const pt = (x: number, y: number) => ({ x, y, z: 0, visibility: 1 });

function run(move: PoseMove, frames: Iterable<readonly [ReturnType<typeof squat> | null, number]>) {
  const a = createAnalyzer(move);
  const cues: CueKey[] = [];
  let last = a.update(null, -1);
  for (const [pose, t] of frames) {
    last = a.update(pose, t);
    if (last.cue) cues.push(last.cue);
  }
  return { ...last, cues };
}

describe('geometry', () => {
  it('angles', () => {
    expect(angle(pt(0, 0), pt(1, 0), pt(1, 1))).toBeCloseTo(90);
    expect(angle(pt(0, 0), pt(1, 0), pt(2, 0))).toBeCloseTo(180);
    expect(angle(pt(1, 0), pt(1, 0), pt(2, 0))).toBe(180); // degenerate
    expect(angleFromVertical(pt(0, 1), pt(0, 0))).toBeCloseTo(0);
    expect(angleFromVertical(pt(0, 0), pt(1, 0))).toBeCloseTo(90);
  });
  it('hip offset is positive when hips sag below the line', () => {
    expect(offsetFromLine(pt(0, 0.5), pt(0.5, 0.6), pt(1, 0.5))).toBeGreaterThan(0);
    expect(offsetFromLine(pt(0, 0.5), pt(0.5, 0.4), pt(1, 0.5))).toBeLessThan(0);
  });
  it('the synthetic poses have the angles they were built with', () => {
    const s = squat(95, 25);
    expect(angle(s[LM.leftHip]!, s[LM.leftKnee]!, s[LM.leftAnkle]!)).toBeCloseTo(95, 0);
    expect(angleFromVertical(s[LM.leftHip]!, s[LM.leftShoulder]!)).toBeCloseTo(25, 0);
    const p = pushUp(90);
    expect(angle(p[LM.leftShoulder]!, p[LM.leftElbow]!, p[LM.leftWrist]!)).toBeCloseTo(90, 0);
    const b = bridge(170);
    expect(angle(b[LM.leftShoulder]!, b[LM.leftHip]!, b[LM.leftKnee]!)).toBeCloseTo(170, 0);
  });
});

describe('squat', () => {
  it('counts three deep reps without nagging', () => {
    const r = run('bodyweight-squat', motion([170, 90, 170, 90, 170, 90, 170], 900, (v) => squat(v)));
    expect(r.reps).toBe(3);
    expect(r.cues).not.toContain('goDeeper');
    expect(r.cues).toContain('niceRep');
  });
  it('counts a shallow rep but cues "go deeper"', () => {
    const r = run('bodyweight-squat', motion([170, 120, 170], 900, (v) => squat(v)));
    expect(r.reps).toBe(1);
    expect(r.cues).toEqual(['goDeeper']);
  });
  it('leaning far forward cues "chest up" ahead of depth', () => {
    const r = run('bodyweight-squat', motion([170, 90, 170], 900, (v) => squat(v, 60)));
    expect(r.cues).toEqual(['chestUp']);
  });
  it('ignores standing jitter and too-fast flickers', () => {
    expect(run('bodyweight-squat', motion([162, 158, 163, 157, 162, 158], 200, (v) => squat(v))).reps).toBe(0);
    expect(run('bodyweight-squat', motion([170, 100, 170], 100, (v) => squat(v))).reps).toBe(0);
  });
});

describe('push-up', () => {
  it('counts reps, cues "go lower" for half reps', () => {
    expect(run('push-up', motion([170, 85, 170, 85, 170], 800, (v) => pushUp(v))).reps).toBe(2);
    expect(run('push-up', motion([170, 115, 170], 800, (v) => pushUp(v))).cues).toEqual(['goLower']);
  });
  it('sagging hips cue "keep your back straight"', () => {
    expect(run('push-up', motion([170, 85, 170], 800, (v) => pushUp(v, 0.08))).cues).toEqual(['backStraight']);
  });
});

describe('lunge and glute bridge', () => {
  it('lunge counts the front knee', () => {
    expect(run('reverse-lunge', motion([170, 95, 170, 95, 170], 900, lunge)).reps).toBe(2);
  });
  it('bridge counts on hip extension and cues a partial lift', () => {
    expect(run('glute-bridge', motion([110, 172, 110, 172, 110], 900, bridge)).reps).toBe(2);
    expect(run('glute-bridge', motion([110, 156, 110], 900, bridge)).cues).toEqual(['fullExtension']);
  });
});

describe('plank', () => {
  it('counts hold time only in a straight line', () => {
    const good = run('forearm-plank', motion([0, 0], 5000, () => pushUp(170, 0)));
    expect(good.holdSeconds).toBe(5);
    expect(good.phase).toBe('holding');
    const sag = run('forearm-plank', motion([0, 0], 5000, () => pushUp(170, 0.1)));
    expect(sag.holdSeconds).toBe(0);
    expect(sag.cues[0]).toBe('hipsUp');
    const pike = run('forearm-plank', motion([0, 0], 3000, () => pushUp(170, -0.12)));
    expect(pike.cues[0]).toBe('hipsDown');
  });
});

describe('framing and cue pacing', () => {
  it('says "step into frame" after the body is lost for a while, then waits', () => {
    const lost = Array.from({ length: 200 }, (_, i) => [null, i * 33] as const);
    const r = run('bodyweight-squat', lost);
    expect(r.phase).toBe('lost');
    // ~6.6 s of nothing: once at ~0.5 s, again only after the 5 s same-cue gap.
    expect(r.cues).toEqual(['stepIntoFrame', 'stepIntoFrame']);
  });
  it('every supported move is configured and recognised', () => {
    for (const m of ['bodyweight-squat', 'push-up', 'reverse-lunge', 'glute-bridge', 'forearm-plank']) {
      expect(isPoseMove(m)).toBe(true);
      expect(MOVES[m as PoseMove]).toBeDefined();
    }
    expect(isPoseMove('burpee')).toBe(false);
  });
});
