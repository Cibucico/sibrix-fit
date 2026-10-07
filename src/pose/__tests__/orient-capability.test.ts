import { formCoachAvailability, isTooSlow, MIN_RAM_BYTES } from '../capability';
import { angle } from '../geometry';
import { LANDMARK_COUNT, LM } from '../landmarks';
import { decodePose } from '../orient';
import { squat } from '../testing/synthetic';

/** Encode an upright pose the way a sideways camera buffer would deliver it. */
function encode(upright: ReturnType<typeof squat>, orientation: 'up' | 'right' | 'down' | 'left'): number[] {
  return upright.flatMap((l) => {
    // Inverse of decodePose's rotation.
    const [x, y] =
      orientation === 'up' ? [l.x, l.y]
      : orientation === 'right' ? [l.y, 1 - l.x]
      : orientation === 'down' ? [1 - l.x, 1 - l.y]
      : [1 - l.y, l.x];
    return [x, y, l.z, l.visibility];
  });
}

describe('decodePose', () => {
  const upright = squat(95, 25);

  it.each(['up', 'right', 'down', 'left'] as const)('restores an upright pose from a %s buffer', (o) => {
    const pose = decodePose(encode(upright, o), o, false)!;
    for (const i of [LM.leftHip, LM.leftKnee, LM.leftAnkle, LM.leftShoulder]) {
      expect(pose[i]!.x).toBeCloseTo(upright[i]!.x, 6);
      expect(pose[i]!.y).toBeCloseTo(upright[i]!.y, 6);
    }
    // Gravity-dependent checks work again: the ankle is below the hip.
    expect(pose[LM.leftAnkle]!.y).toBeGreaterThan(pose[LM.leftHip]!.y);
  });

  it('mirroring flips x but keeps joint angles', () => {
    const pose = decodePose(encode(upright, 'up'), 'up', true)!;
    expect(pose[LM.leftKnee]!.x).toBeCloseTo(1 - upright[LM.leftKnee]!.x, 6);
    expect(angle(pose[LM.leftHip]!, pose[LM.leftKnee]!, pose[LM.leftAnkle]!)).toBeCloseTo(95, 0);
  });

  it('no person (empty or short output) is null', () => {
    expect(decodePose([], 'up', false)).toBeNull();
    expect(decodePose(new Array(LANDMARK_COUNT * 4 - 1).fill(0), 'up', false)).toBeNull();
  });
});

describe('camera coach availability', () => {
  const ok = { platform: 'android', remoteEnabled: true, optedIn: true, moduleAvailable: true, totalMemoryBytes: 4 * 1024 ** 3 };

  it('available on a capable phone with the beta on', () => {
    expect(formCoachAvailability(ok)).toEqual({ available: true });
    expect(formCoachAvailability({ ...ok, totalMemoryBytes: null })).toEqual({ available: true });
  });
  it.each([
    [{ ...ok, platform: 'web' }, 'web'],
    [{ ...ok, remoteEnabled: false }, 'flagOff'],
    [{ ...ok, optedIn: false }, 'notOptedIn'],
    [{ ...ok, moduleAvailable: false }, 'noModule'],
    [{ ...ok, totalMemoryBytes: MIN_RAM_BYTES - 1 }, 'lowMemory'],
  ])('falls back to manual logging: %o -> %s', (input, reason) => {
    expect(formCoachAvailability(input)).toEqual({ available: false, reason });
  });
  it('judges speed only after warm-up, on the median', () => {
    expect(isTooSlow(new Array(10).fill(200))).toBe(false);
    expect(isTooSlow(new Array(30).fill(40))).toBe(false);
    expect(isTooSlow([...new Array(20).fill(90), ...new Array(10).fill(20)])).toBe(true);
    expect(isTooSlow([...new Array(10).fill(500), ...new Array(20).fill(30)])).toBe(false);
  });
});
