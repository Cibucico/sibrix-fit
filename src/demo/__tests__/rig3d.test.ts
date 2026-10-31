import { BUILDS } from '../characters';
import { DEMOS } from '../moves';
import { bounds3D, drawFigure3D, LAYERS_3D } from '../rig3d';

const sides = Object.entries(DEMOS).flatMap(([slug, d]) => (d.kind === 'side' ? [[slug, d.move] as const] : []));

describe('360° view', () => {
  it.each(sides)('%s draws cleanly from every angle', (_slug, move) => {
    for (const yaw of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const f = drawFigure3D(move, BUILDS.male, 0.4, yaw, { plates: [20, 10], weights: true });
      for (const k of LAYERS_3D) expect(f.d[k]).not.toMatch(/NaN|Infinity|undefined/);
      expect(f.d.torso).toMatch(/^M/);
      expect(f.d.head).toMatch(/^M/);
    }
  });

  it('puts the near limbs in front from the side and behind from the other side', () => {
    const move = DEMOS['bodyweight-squat']!.move;
    if (!('frames' in move) || !('hip' in move.frames[0]!)) throw new Error('side move expected');
    const side = drawFigure3D(move as never, BUILDS.female, 0.4, 0);
    const other = drawFigure3D(move as never, BUILDS.female, 0.4, 180);
    expect(side.d.frontSkin).not.toEqual(other.d.frontSkin);
  });

  it('shows the plates on both ends of the bar from the front', () => {
    const move = DEMOS['back-squat']!.move as never;
    const f = drawFigure3D(move, BUILDS.male, 0.4, 90, { plates: [20], weights: true });
    expect([...f.frontPlates, ...f.backPlates].filter(Boolean)).toHaveLength(2);
    expect(f.d.bar).toMatch(/^M/);
  });

  it('frames the turning figure so it never clips', () => {
    const b = bounds3D(DEMOS['back-squat']!.move as never, BUILDS.male, true);
    expect(b.x1 - b.x0).toBeGreaterThan(220);
  });
});
