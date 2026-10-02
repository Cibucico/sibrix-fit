import { z } from 'zod';

import {
  type ContentSnapshot,
  type Exercise,
  type ExerciseVariation,
  type Lesson,
  type Programme,
  type ProgrammeWorkout,
  type ProgrammeWorkoutExercise,
  type SeedExercise,
  SeedExerciseFileSchema,
  SeedLessonFileSchema,
  SeedProgrammeFileSchema,
  type SkillNode,
  type Target,
  type UnlockTarget,
} from '../schemas/content';

/** Deterministic id for a content row, e.g. makeId('exercise', 'push-up'). */
export type MakeId = (kind: string, key: string) => string;

export type SeedInput = {
  exercises: unknown;
  programmes: unknown;
  lessons: unknown;
};

/** Seconds added to a timed hold's target before the harder variation unlocks. */
const TIME_UNLOCK_BONUS_SEC = 15;

const MASTERY_LEVELS: SkillNode['mastery_levels'] = [
  { level: 1, criterion: 'complete_once' },
  { level: 2, criterion: 'all_sets_at_range_bottom' },
  { level: 3, criterion: 'unlock_target' },
];

export function unlockTargetFor(target: Target): UnlockTarget {
  return target.type === 'reps'
    ? { type: 'reps', sets: target.sets, reps: target.rep_range[1] }
    : { type: 'time', sets: target.sets, seconds: target.seconds + TIME_UNLOCK_BONUS_SEC };
}

/**
 * Validates the three seed files and resolves every slug reference into an id.
 * Throws with a readable message listing every problem it found.
 */
export function buildContent(input: SeedInput, makeId: MakeId): Omit<ContentSnapshot, 'version'> {
  const exFile = parse('exercises.seed.json', SeedExerciseFileSchema, input.exercises);
  const progFile = parse('programmes.seed.json', SeedProgrammeFileSchema, input.programmes);
  const lessonFile = parse('lessons.seed.json', SeedLessonFileSchema, input.lessons);

  const errors: string[] = [];
  const bySlug = new Map<string, SeedExercise>();
  for (const ex of exFile.exercises) {
    if (bySlug.has(ex.slug)) errors.push(`duplicate exercise slug "${ex.slug}"`);
    bySlug.set(ex.slug, ex);
  }
  const idOf = (slug: string, where: string): string => {
    if (!bySlug.has(slug)) errors.push(`${where}: unknown exercise slug "${slug}"`);
    return makeId('exercise', slug);
  };

  const exercises: Exercise[] = exFile.exercises.map((ex) => {
    const { easier_variation, harder_variation, ...rest } = ex;
    return {
      ...rest,
      id: makeId('exercise', ex.slug),
      easier_variation_id: easier_variation
        ? idOf(easier_variation, `${ex.slug}.easier_variation`)
        : null,
      harder_variation_id: harder_variation
        ? idOf(harder_variation, `${ex.slug}.harder_variation`)
        : null,
      impact: ex.pattern === 'conditioning' ? 'high' : 'low',
    };
  });

  // Skill-tree edges: the union of both directions of every easier/harder link.
  const edges = new Map<string, { from: string; to: string; kind: 'harder' | 'easier' }>();
  const addEdge = (from: string, to: string, kind: 'harder' | 'easier') => {
    if (from === to) {
      errors.push(`${from} links to itself`);
      return;
    }
    edges.set(`${from}>${to}:${kind}`, { from, to, kind });
  };
  for (const ex of exFile.exercises) {
    if (ex.harder_variation && bySlug.has(ex.harder_variation)) {
      addEdge(ex.slug, ex.harder_variation, 'harder');
      addEdge(ex.harder_variation, ex.slug, 'easier');
    }
    if (ex.easier_variation && bySlug.has(ex.easier_variation)) {
      addEdge(ex.slug, ex.easier_variation, 'easier');
      addEdge(ex.easier_variation, ex.slug, 'harder');
    }
  }
  const exercise_variations: ExerciseVariation[] = [...edges.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, e]) => {
      const from = bySlug.get(e.from);
      return {
        id: makeId('variation', key),
        from_exercise_id: makeId('exercise', e.from),
        to_exercise_id: makeId('exercise', e.to),
        kind: e.kind,
        unlock_target: e.kind === 'harder' && from ? unlockTargetFor(from.target) : null,
      };
    });

  // Depth = number of easier steps below a move (longest chain), so roots are 0.
  const easierOf = new Map<string, string[]>();
  for (const e of edges.values()) {
    if (e.kind !== 'harder') continue;
    easierOf.set(e.to, [...(easierOf.get(e.to) ?? []), e.from]);
  }
  const depthMemo = new Map<string, number>();
  const depthOf = (slug: string, visiting: Set<string>): number => {
    const known = depthMemo.get(slug);
    if (known !== undefined) return known;
    if (visiting.has(slug)) {
      errors.push(`variation cycle through "${slug}"`);
      return 0;
    }
    visiting.add(slug);
    const below = easierOf.get(slug) ?? [];
    const depth = below.length === 0 ? 0 : 1 + Math.max(...below.map((s) => depthOf(s, visiting)));
    visiting.delete(slug);
    depthMemo.set(slug, depth);
    return depth;
  };
  const skill_nodes: SkillNode[] = exFile.exercises.map((ex) => ({
    id: makeId('skill_node', ex.slug),
    exercise_id: makeId('exercise', ex.slug),
    tree: ex.pattern,
    depth: depthOf(ex.slug, new Set()),
    mastery_levels: MASTERY_LEVELS,
  }));

  const programmes: Programme[] = [];
  const programme_workouts: ProgrammeWorkout[] = [];
  const programme_workout_exercises: ProgrammeWorkoutExercise[] = [];
  for (const p of progFile.programmes) {
    const { days, ...rest } = p;
    const programmeId = makeId('programme', p.slug);
    programmes.push({ ...rest, id: programmeId });
    if (days.length !== p.days_per_week) {
      errors.push(`${p.slug}: has ${days.length} days but days_per_week is ${p.days_per_week}`);
    }
    for (let week = 1; week <= p.weeks; week++) {
      days.forEach((day, d) => {
        const key = `${p.slug}:w${week}:d${d + 1}`;
        const workoutId = makeId('programme_workout', key);
        programme_workouts.push({
          id: workoutId,
          programme_id: programmeId,
          week,
          day_index: d + 1,
          name: day.name,
        });
        day.exercises.forEach((item, i) => {
          const ex = bySlug.get(item.slug);
          const exerciseId = idOf(item.slug, `${key}`);
          if (!ex) return;
          const sets = item.sets ?? ex.target.sets;
          programme_workout_exercises.push({
            id: makeId('programme_workout_exercise', `${key}:p${i + 1}`),
            workout_id: workoutId,
            exercise_id: exerciseId,
            position: i + 1,
            sets,
            target: { ...ex.target, sets },
          });
        });
      });
    }
  }

  const lessons: Lesson[] = lessonFile.lessons.map((l, i) => {
    const { exercises: lessonExercises, ...rest } = l;
    return {
      ...rest,
      id: makeId('lesson', l.slug),
      exercise_ids: lessonExercises.map((s) => idOf(s, `lesson ${l.slug}`)),
      position: i + 1,
    };
  });

  if (errors.length > 0) {
    throw new Error(`Seed content is invalid:\n- ${[...new Set(errors)].join('\n- ')}`);
  }

  return {
    exercises,
    exercise_variations,
    skill_nodes,
    programmes,
    programme_workouts,
    programme_workout_exercises,
    lessons,
  };
}

function parse<T>(file: string, schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`${file} is invalid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
