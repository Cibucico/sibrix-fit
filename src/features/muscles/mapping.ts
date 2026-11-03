import type { ExtendedBodyPart, Slug } from 'react-native-body-highlighter';

import type { FigureMuscle, MuscleFocus } from '../../demo/rig';
import type { MuscleGroup } from '../../lib/schemas/content';

/** Heat levels on the body map: 3 main, 2 supporting, 1 stabilising. */
export type HeatLevel = 1 | 2 | 3;

/** An exercise lists its muscles most-worked first. */
export function heatLevel(index: number): HeatLevel {
  return index === 0 ? 3 : index === 1 ? 2 : 1;
}

const BODY_PARTS: Record<MuscleGroup, readonly Slug[]> = {
  chest: ['chest'],
  shoulders: ['deltoids'],
  triceps: ['triceps'],
  biceps: ['biceps'],
  upper_back: ['upper-back', 'trapezius'],
  lats: ['upper-back'],
  lower_back: ['lower-back'],
  core: ['abs', 'obliques'],
  obliques: ['obliques'],
  glutes: ['gluteal'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  calves: ['calves'],
  grip: ['forearm'],
  full_body: ['chest', 'deltoids', 'abs', 'upper-back', 'gluteal', 'quadriceps', 'hamstring', 'calves'],
};

/** Body-map highlights for an exercise's muscle list (the strongest level wins per part). */
export function exerciseHeat(groups: readonly MuscleGroup[]): ExtendedBodyPart[] {
  const levels = new Map<Slug, HeatLevel>();
  groups.forEach((group, i) => {
    const level: HeatLevel = group === 'full_body' ? 1 : heatLevel(i);
    BODY_PARTS[group].forEach((slug, j) => {
      // "core" lights the abs most; the obliques work a level less.
      const l = (group === 'core' && j > 0 ? Math.max(1, level - 1) : level) as HeatLevel;
      levels.set(slug, Math.max(levels.get(slug) ?? 0, l) as HeatLevel);
    });
  });
  return [...levels].map(([slug, intensity]) => ({ slug, intensity }));
}

/**
 * Weekly training heat: sets per muscle group (a set counts for every muscle
 * the exercise lists) bucketed into levels relative to the busiest group.
 */
export function weeklyHeat(setsByGroup: ReadonlyMap<MuscleGroup, number>): ExtendedBodyPart[] {
  const max = Math.max(0, ...setsByGroup.values());
  if (max === 0) return [];
  const levels = new Map<Slug, HeatLevel>();
  for (const [group, sets] of setsByGroup) {
    if (sets <= 0 || group === 'full_body') continue;
    const ratio = sets / max;
    const level: HeatLevel = ratio > 0.66 ? 3 : ratio > 0.33 ? 2 : 1;
    for (const slug of BODY_PARTS[group]) levels.set(slug, Math.max(levels.get(slug) ?? 0, level) as HeatLevel);
  }
  return [...levels].map(([slug, intensity]) => ({ slug, intensity }));
}

const FIGURE: Partial<Record<MuscleGroup, readonly FigureMuscle[]>> = {
  chest: ['chest'],
  shoulders: ['shoulders'],
  triceps: ['triceps'],
  biceps: ['biceps'],
  upper_back: ['upperBack'],
  lats: ['upperBack'],
  lower_back: ['lowerBack'],
  core: ['core'],
  obliques: ['obliques'],
  glutes: ['glutes'],
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  calves: ['calves'],
  grip: ['forearms'],
};

/** Which muscles glow on the animated coach: the first two listed are the main movers. */
export function figureFocus(groups: readonly MuscleGroup[]): MuscleFocus {
  const focus: MuscleFocus = {};
  groups.forEach((group, i) => {
    for (const m of FIGURE[group] ?? []) {
      const level = i < 2 ? 1 : 2;
      focus[m] = Math.min(focus[m] ?? 2, level) as 1 | 2;
    }
  });
  return focus;
}

/** Body-map highlights straight from per-muscle levels (no rescaling), e.g. recovery. */
export function levelHeat(levels: ReadonlyMap<MuscleGroup, HeatLevel>): ExtendedBodyPart[] {
  const out = new Map<Slug, HeatLevel>();
  for (const [group, level] of levels) {
    if (group === 'full_body') continue;
    for (const slug of BODY_PARTS[group]) out.set(slug, Math.max(out.get(slug) ?? 0, level) as HeatLevel);
  }
  return [...out].map(([slug, intensity]) => ({ slug, intensity }));
}
