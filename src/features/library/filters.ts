import type { Exercise, Level, MuscleGroup, Pattern } from '../../lib/schemas/content';

export const EQUIPMENT_GROUPS = ['bodyweight', 'dumbbell', 'barbell'] as const;
export type EquipmentGroup = (typeof EQUIPMENT_GROUPS)[number];

export type LibraryFilters = {
  query: string;
  patterns: Pattern[];
  levels: Level[];
  equipment: EquipmentGroup[];
  muscles: MuscleGroup[];
};

export const EMPTY_FILTERS: LibraryFilters = {
  query: '',
  patterns: [],
  levels: [],
  equipment: [],
  muscles: [],
};

/** Barbell beats dumbbell; anything else (wall, chair, table…) counts as body weight. */
export function equipmentGroup(ex: Pick<Exercise, 'equipment'>): EquipmentGroup {
  if (ex.equipment.includes('barbell')) return 'barbell';
  if (ex.equipment.includes('dumbbell')) return 'dumbbell';
  return 'bodyweight';
}

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Within one filter group options are OR-ed (push OR pull); across groups they
 * are AND-ed. Search matches every word of the query against the name and slug.
 */
export function filterExercises(exercises: readonly Exercise[], f: LibraryFilters): Exercise[] {
  const words = normalise(f.query).split(' ').filter(Boolean);
  return exercises.filter((ex) => {
    if (f.patterns.length && !f.patterns.includes(ex.pattern)) return false;
    if (f.levels.length && !f.levels.includes(ex.level)) return false;
    if (f.equipment.length && !f.equipment.includes(equipmentGroup(ex))) return false;
    if (f.muscles.length && !ex.muscle_groups.some((m) => f.muscles.includes(m))) return false;
    if (words.length) {
      const haystack = normalise(`${ex.name} ${ex.slug}`);
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });
}

export function activeFilterCount(f: LibraryFilters): number {
  return f.patterns.length + f.levels.length + f.equipment.length + f.muscles.length;
}

export function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
