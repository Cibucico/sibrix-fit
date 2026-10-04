import { ALL, ex } from '../../../engine/testing/fixtures';
import { buildSkillTree } from '../skillTree';
import snapshot from '../../../db/content-snapshot.json';
import { ContentSnapshotSchema } from '../../../lib/schemas/content';

const content = ContentSnapshotSchema.parse(snapshot);
const exercises = new Map(ALL.map((e) => [e.id, { id: e.id, slug: e.slug, name: e.name, pattern: e.pattern }]));
const depth = new Map(content.skill_nodes.map((n) => [n.exercise_id, n.depth]));
const edges = new Map(
  content.exercise_variations.filter((v) => v.kind === 'harder').map((v) => [v.from_exercise_id, v]),
);
const pushNodes = (progress: Map<string, { exercise_id: string; mastery_level: number; unlocked_at: null; mastered_at: null }>) =>
  buildSkillTree({ exercises, depth, progress, edges }).find((g) => g.pattern === 'push')!.nodes;

describe('skill tree', () => {
  it('groups by pattern, easiest first; only starting moves are open at first', () => {
    const nodes = pushNodes(new Map());
    // Starting moves (depth 0) first, then deeper ones, never out of order.
    expect(nodes.map((n) => n.depth)).toEqual([...nodes.map((n) => n.depth)].sort((a, b) => a - b));
    expect(nodes.filter((n) => n.depth === 0).map((n) => n.exercise.slug)).toContain('wall-push-up');
    expect(nodes.find((n) => n.exercise.slug === 'wall-push-up')!.unlocked).toBe(true);
    expect(nodes.find((n) => n.exercise.slug === 'push-up')!.unlocked).toBe(false);
  });
  it('mastering a move unlocks the next one', () => {
    const wall = ex('wall-push-up');
    const nodes = pushNodes(new Map([[wall.id, { exercise_id: wall.id, mastery_level: 3, unlocked_at: null, mastered_at: null }]]));
    expect(nodes.find((n) => n.exercise.slug === 'incline-push-up')!.unlocked).toBe(true);
    expect(nodes.find((n) => n.exercise.slug === 'wall-push-up')!.level).toBe(3);
  });
  it('anything already trained counts as unlocked (e.g. a programme move)', () => {
    const bench = ex('bench-press');
    const nodes = pushNodes(new Map([[bench.id, { exercise_id: bench.id, mastery_level: 1, unlocked_at: null, mastered_at: null }]]));
    expect(nodes.find((n) => n.exercise.slug === 'bench-press')!.unlocked).toBe(true);
  });
});
