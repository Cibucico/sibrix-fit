import { exerciseHeat, figureFocus, heatLevel, weeklyHeat } from '../mapping';

describe('muscle mapping', () => {
  it('ranks muscles by the order an exercise lists them', () => {
    expect([0, 1, 2, 5].map(heatLevel)).toEqual([3, 2, 1, 1]);
  });

  it('maps a squat onto the body map', () => {
    const heat = exerciseHeat(['quads', 'glutes', 'hamstrings', 'core']);
    const level = (slug: string) => heat.find((h) => h.slug === slug)?.intensity;
    expect(level('quadriceps')).toBe(3);
    expect(level('gluteal')).toBe(2);
    expect(level('hamstring')).toBe(1);
    expect(level('abs')).toBe(1);
    expect(level('chest')).toBeUndefined();
  });

  it('keeps the strongest level when two groups share a body part', () => {
    const heat = exerciseHeat(['upper_back', 'lats', 'biceps']);
    expect(heat.filter((h) => h.slug === 'upper-back')).toEqual([{ slug: 'upper-back', intensity: 3 }]);
  });

  it('shows full-body moves as a light wash, never as the main mover', () => {
    const heat = exerciseHeat(['full_body', 'calves']);
    expect(heat.find((h) => h.slug === 'chest')?.intensity).toBe(1);
    expect(heat.find((h) => h.slug === 'calves')?.intensity).toBe(2);
  });

  it('scales weekly heat to the most-trained group', () => {
    const heat = weeklyHeat(new Map([['quads', 12], ['chest', 6], ['biceps', 2]]));
    const level = (slug: string) => heat.find((h) => h.slug === slug)?.intensity;
    expect(level('quadriceps')).toBe(3);
    expect(level('chest')).toBe(2);
    expect(level('biceps')).toBe(1);
    expect(weeklyHeat(new Map())).toEqual([]);
  });

  it('lights the first two muscles as main movers on the animated coach', () => {
    expect(figureFocus(['chest', 'shoulders', 'triceps', 'core'])).toEqual({
      chest: 1,
      shoulders: 1,
      triceps: 2,
      core: 2,
    });
  });
});
