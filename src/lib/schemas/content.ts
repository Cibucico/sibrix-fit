import { z } from 'zod';

// Shared by the app (snapshot + Supabase pulls) and the seed builder.

export const PATTERNS = [
  'push', 'pull', 'squat', 'lunge', 'hinge', 'core', 'carry', 'conditioning', 'isolation',
] as const;
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const MUSCLE_GROUPS = [
  'chest', 'shoulders', 'triceps', 'biceps', 'upper_back', 'lats', 'lower_back', 'core',
  'obliques', 'glutes', 'quads', 'hamstrings', 'calves', 'grip', 'full_body',
] as const;
export const EQUIPMENT = [
  'none', 'wall', 'bench', 'bench_or_chair', 'bench_or_table', 'box_or_step', 'chair_or_box',
  'dumbbell', 'barbell', 'rack', 'squat_rack', 'sturdy_table_or_bar',
] as const;

export const PatternSchema = z.enum(PATTERNS);
export const LevelSchema = z.enum(LEVELS);
export const MuscleGroupSchema = z.enum(MUSCLE_GROUPS);
export const EquipmentSchema = z.enum(EQUIPMENT);

export type Pattern = z.infer<typeof PatternSchema>;
export type Level = z.infer<typeof LevelSchema>;
export type MuscleGroup = z.infer<typeof MuscleGroupSchema>;
export type Equipment = z.infer<typeof EquipmentSchema>;

const sets = z.number().int().min(1).max(10);
const restSec = z.number().int().nonnegative();

export const RepsTargetSchema = z.object({
  type: z.literal('reps'),
  sets,
  rep_range: z
    .tuple([z.number().int().positive(), z.number().int().positive()])
    .refine(([lo, hi]) => lo <= hi, 'rep_range must be [low, high]'),
  rest_sec: restSec,
});
export const TimeTargetSchema = z.object({
  type: z.literal('time'),
  sets,
  seconds: z.number().int().positive(),
  rest_sec: restSec,
});
export const TargetSchema = z.discriminatedUnion('type', [RepsTargetSchema, TimeTargetSchema]);
export type Target = z.infer<typeof TargetSchema>;

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const nonEmptyText = z.string().trim().min(1);

/** One exercise as written in supabase/seed/exercises.seed.json (links by slug). */
export const SeedExerciseSchema = z.object({
  slug,
  name: nonEmptyText,
  pattern: PatternSchema,
  muscle_groups: z.array(MuscleGroupSchema).min(1),
  equipment: z.array(EquipmentSchema).min(1),
  level: LevelSchema,
  per_side: z.boolean(),
  target: TargetSchema,
  steps: z.array(nonEmptyText).min(1),
  form_tips: z.array(nonEmptyText).min(1),
  common_mistakes: z.array(nonEmptyText).min(1),
  easier_variation: slug.nullable(),
  harder_variation: slug.nullable(),
  pose_trackable: z.boolean(),
  safety_note: z.string().nullable(),
  video_url: z.url().nullable(),
  thumbnail_url: z.url().nullable(),
});
export const SeedExerciseFileSchema = z.object({
  meta: z.object({ app: z.string(), version: z.number().int() }).loose(),
  exercises: z.array(SeedExerciseSchema).min(1),
});
export type SeedExercise = z.infer<typeof SeedExerciseSchema>;

/** One programme as written in supabase/seed/programmes.seed.json. */
export const SeedProgrammeSchema = z.object({
  slug,
  name: nonEmptyText,
  description: nonEmptyText,
  level: LevelSchema,
  goal: nonEmptyText,
  days_per_week: z.number().int().min(1).max(7),
  session_minutes: z.number().int().min(5).max(120),
  weeks: z.number().int().min(1).max(52),
  equipment: z.array(EquipmentSchema),
  is_free: z.boolean(),
  /** One week's template; the builder repeats it for every week. */
  days: z
    .array(
      z.object({
        name: nonEmptyText,
        exercises: z.array(z.object({ slug, sets: sets.optional() })).min(1),
      }),
    )
    .min(1),
});
export const SeedProgrammeFileSchema = z.object({ programmes: z.array(SeedProgrammeSchema).min(1) });

export const QuizQuestionSchema = z
  .object({
    question: nonEmptyText,
    options: z.array(nonEmptyText).min(2).max(4),
    answer: z.number().int().nonnegative(),
  })
  .refine((q) => q.answer < q.options.length, 'answer index out of range');

export const SeedLessonSchema = z.object({
  slug,
  title: nonEmptyText,
  summary: nonEmptyText,
  duration_sec: z.number().int().min(30).max(600),
  pattern: PatternSchema.nullable(),
  exercises: z.array(slug),
  body_md: nonEmptyText,
  quiz: z.array(QuizQuestionSchema).length(3),
});
export const SeedLessonFileSchema = z.object({ lessons: z.array(SeedLessonSchema).length(10) });

// ---- Resolved content (ids instead of slugs), as stored in Postgres and on device ----

const id = z.uuid();

export const ExerciseSchema = SeedExerciseSchema.omit({
  easier_variation: true,
  harder_variation: true,
}).extend({
  id,
  easier_variation_id: id.nullable(),
  harder_variation_id: id.nullable(),
  impact: z.enum(['low', 'high']),
});
export type Exercise = z.infer<typeof ExerciseSchema>;

export const UnlockTargetSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('reps'), sets, reps: z.number().int().positive() }),
  z.object({ type: z.literal('time'), sets, seconds: z.number().int().positive() }),
]);
export type UnlockTarget = z.infer<typeof UnlockTargetSchema>;

export const ExerciseVariationSchema = z.object({
  id,
  from_exercise_id: id,
  to_exercise_id: id,
  kind: z.enum(['harder', 'easier']),
  unlock_target: UnlockTargetSchema.nullable(),
});
export type ExerciseVariation = z.infer<typeof ExerciseVariationSchema>;

export const SkillNodeSchema = z.object({
  id,
  exercise_id: id,
  tree: PatternSchema,
  depth: z.number().int().nonnegative(),
  mastery_levels: z.array(
    z.object({ level: z.number().int().min(1).max(3), criterion: z.string() }),
  ),
});
export type SkillNode = z.infer<typeof SkillNodeSchema>;

export const ProgrammeSchema = SeedProgrammeSchema.omit({ days: true }).extend({ id });
export type Programme = z.infer<typeof ProgrammeSchema>;

export const ProgrammeWorkoutSchema = z.object({
  id,
  programme_id: id,
  week: z.number().int().min(1),
  day_index: z.number().int().min(1),
  name: nonEmptyText,
});
export type ProgrammeWorkout = z.infer<typeof ProgrammeWorkoutSchema>;

export const ProgrammeWorkoutExerciseSchema = z.object({
  id,
  workout_id: id,
  exercise_id: id,
  position: z.number().int().min(1),
  sets,
  target: TargetSchema,
});
export type ProgrammeWorkoutExercise = z.infer<typeof ProgrammeWorkoutExerciseSchema>;

export const LessonSchema = SeedLessonSchema.omit({ exercises: true }).extend({
  id,
  exercise_ids: z.array(id),
  position: z.number().int().min(1),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const ContentSnapshotSchema = z.object({
  version: z.number().int(),
  exercises: z.array(ExerciseSchema),
  exercise_variations: z.array(ExerciseVariationSchema),
  skill_nodes: z.array(SkillNodeSchema),
  programmes: z.array(ProgrammeSchema),
  programme_workouts: z.array(ProgrammeWorkoutSchema),
  programme_workout_exercises: z.array(ProgrammeWorkoutExerciseSchema),
  lessons: z.array(LessonSchema),
});
export type ContentSnapshot = z.infer<typeof ContentSnapshotSchema>;
