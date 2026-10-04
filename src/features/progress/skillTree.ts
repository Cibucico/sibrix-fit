import type { Exercise, Pattern } from '../../lib/schemas/content';
import type { UserSkillProgress } from '../../lib/schemas/user';

export type SkillNodeView = {
  exercise: Pick<Exercise, 'id' | 'slug' | 'name' | 'pattern'>;
  depth: number;
  level: 0 | 1 | 2 | 3;
  unlocked: boolean;
};

/**
 * Groups moves into one tree per movement pattern, easiest first. A move is
 * unlocked when it is a starting move (depth 0), the user has trained it, or
 * an easier move leading to it is mastered.
 */
export function buildSkillTree(input: {
  exercises: ReadonlyMap<string, Pick<Exercise, 'id' | 'slug' | 'name' | 'pattern'>>;
  depth: ReadonlyMap<string, number>;
  progress: ReadonlyMap<string, UserSkillProgress>;
  /** harder edges keyed by the easier move: from -> to */
  edges: ReadonlyMap<string, { to_exercise_id: string }>;
}): { pattern: Pattern; nodes: SkillNodeView[] }[] {
  const masteredInto = new Set<string>();
  for (const [from, edge] of input.edges) {
    if (input.progress.get(from)?.mastery_level === 3) masteredInto.add(edge.to_exercise_id);
  }
  const groups = new Map<Pattern, SkillNodeView[]>();
  for (const ex of input.exercises.values()) {
    const depth = input.depth.get(ex.id) ?? 0;
    const p = input.progress.get(ex.id);
    const node: SkillNodeView = {
      exercise: ex,
      depth,
      level: (p?.mastery_level ?? 0) as SkillNodeView['level'],
      unlocked: depth === 0 || p !== undefined || masteredInto.has(ex.id),
    };
    groups.set(ex.pattern, [...(groups.get(ex.pattern) ?? []), node]);
  }
  return [...groups]
    .map(([pattern, nodes]) => ({
      pattern,
      nodes: nodes.sort((a, b) => a.depth - b.depth || a.exercise.name.localeCompare(b.exercise.name)),
    }))
    .sort((a, b) => a.pattern.localeCompare(b.pattern));
}
