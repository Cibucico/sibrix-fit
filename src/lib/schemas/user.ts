import { z } from 'zod';

import { LANGUAGES } from '../../i18n/languages';
import { EquipmentSchema, LevelSchema, TargetSchema } from './content';

// Local shapes of synced user rows (without user_id / server timestamps).

export const GOALS = ['get_fit', 'build_strength', 'build_muscle', 'lose_fat', 'move_better'] as const;
export const SESSION_MINUTES = [15, 20, 30, 45, 60] as const;
export const INJURY_AREAS = [
  'knees', 'lower_back', 'shoulders', 'wrists', 'hips', 'ankles', 'neck',
] as const;
export const PARQ_QUESTIONS = [
  'heart_or_bp', 'chest_pain', 'dizziness', 'chronic_condition', 'medication',
  'bone_joint', 'supervised_only', 'pregnancy',
] as const;

/** Bump when the wording of the disclaimer, consent or health screen changes. */
export const CONSENT_VERSION = '2026-10-01';
export const HEALTH_SCREEN_VERSION = 'parq-sf-1';

export const GoalSchema = z.enum(GOALS);
export const InjuryAreaSchema = z.enum(INJURY_AREAS);
export const LanguageSchema = z.enum(LANGUAGES);
export type Goal = z.infer<typeof GoalSchema>;
export type InjuryArea = z.infer<typeof InjuryAreaSchema>;

const timestamp = z.iso.datetime({ offset: true });

export const ProfileSchema = z.object({
  display_name: z.string().nullable(),
  goal: GoalSchema.nullable(),
  level: LevelSchema.nullable(),
  equipment: z.array(EquipmentSchema),
  days_per_week: z.number().int().min(1).max(7).nullable(),
  session_minutes: z
    .number()
    .refine((n) => (SESSION_MINUTES as readonly number[]).includes(n))
    .nullable(),
  injuries: z.array(InjuryAreaSchema),
  injury_notes: z.string().max(500).nullable(),
  language: LanguageSchema,
  data_mode: z.enum(['standard', 'low']),
  onboarded_at: timestamp.nullable(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ConsentSchema = z.object({
  kind: z.enum(['popia', 'disclaimer', 'health_screen']),
  version: z.string().min(1),
  accepted_at: timestamp,
});
export type Consent = z.infer<typeof ConsentSchema>;

export const ParqAnswersSchema = z.record(z.enum(PARQ_QUESTIONS), z.boolean());
export type ParqAnswers = z.infer<typeof ParqAnswersSchema>;

export const HealthScreenSchema = z.object({
  version: z.string().min(1),
  answers: ParqAnswersSchema,
  flagged: z.boolean(),
});
export type HealthScreen = z.infer<typeof HealthScreenSchema>;

export const UserProgrammeSchema = z.object({
  programme_id: z.uuid(),
  started_on: z.iso.date(),
  current_week: z.number().int().min(1),
  /** Which day of the week's template comes next (1-based). */
  next_day_index: z.number().int().min(1).default(1),
  status: z.enum(['active', 'paused', 'completed']),
});
export type UserProgramme = z.infer<typeof UserProgrammeSchema>;

// ---- Phase 2: training records ----

const uuid = z.uuid();
const nullableNumber = z.number().nullable();

export const ReadinessCheckinSchema = z.object({
  checkin_date: z.iso.date(),
  sleep: z.number().int().min(1).max(5),
  soreness: z.number().int().min(1).max(5),
  energy: z.number().int().min(1).max(5),
});
export type ReadinessCheckin = z.infer<typeof ReadinessCheckinSchema>;

/** One planned exercise, as stored with the workout (see workout_logs.plan). */
export const PlannedItemSchema = z.object({
  slot_exercise_id: uuid,
  exercise_id: uuid,
  sets: z.number().int().min(1).max(10),
  target: TargetSchema,
  load_kg: nullableNumber,
});
export type PlannedItem = z.infer<typeof PlannedItemSchema>;

export const WorkoutLogSchema = z.object({
  programme_workout_id: uuid.nullable(),
  user_programme_id: uuid.nullable(),
  readiness_checkin_id: uuid.nullable(),
  status: z.enum(['in_progress', 'completed', 'abandoned']),
  started_at: timestamp,
  completed_at: timestamp.nullable(),
  duration_sec: z.number().int().nonnegative().nullable(),
  notes: z.string().nullable(),
  plan: z.array(PlannedItemSchema).nullable(),
  /** How the session felt, from the summary screen: feeds the next session's plan. */
  feel: z.enum(['easy', 'right', 'hard']).nullable().optional(),
});
export type WorkoutLog = z.infer<typeof WorkoutLogSchema>;

export const SetLogSchema = z.object({
  workout_log_id: uuid,
  exercise_id: uuid,
  set_index: z.number().int().min(1),
  reps: z.number().int().nonnegative().nullable(),
  seconds: z.number().int().nonnegative().nullable(),
  load_kg: nullableNumber,
  rpe: z.number().min(1).max(10).nullable(),
  completed: z.boolean(),
  pain_flag: z.boolean(),
});
export type SetLog = z.infer<typeof SetLogSchema>;

export const UserExerciseStateSchema = z.object({
  exercise_id: uuid,
  current_exercise_id: uuid,
  working_load_kg: nullableNumber,
  consecutive_misses: z.number().int().nonnegative(),
  target_seconds: z.number().int().positive().nullable(),
  extra_sets: z.number().int().min(0).max(5),
});
export type UserExerciseState = z.infer<typeof UserExerciseStateSchema>;

const jsonValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const PlanChangeRecordSchema = z.object({
  exercise_id: uuid.nullable(),
  kind: z.string().min(1),
  change: z.record(z.string(), jsonValue),
  reason_key: z.string().min(1),
  reason_params: z.record(z.string(), z.union([z.string(), z.number()])),
  created_at: timestamp,
});
export type PlanChangeRecord = z.infer<typeof PlanChangeRecordSchema>;

// ---- Phase 3: skills, lessons, body stats, coach ----

export const UserSkillProgressSchema = z.object({
  exercise_id: uuid,
  mastery_level: z.number().int().min(0).max(3),
  unlocked_at: timestamp.nullable(),
  mastered_at: timestamp.nullable(),
});
export type UserSkillProgress = z.infer<typeof UserSkillProgressSchema>;

export const LessonProgressSchema = z.object({
  lesson_id: uuid,
  best_score: z.number().int().nonnegative(),
  questions: z.number().int().positive(),
  completed_at: timestamp,
});
export type LessonProgress = z.infer<typeof LessonProgressSchema>;

export const BodyStatSchema = z.object({
  measured_on: z.iso.date(),
  weight_kg: z.number().min(20).max(400).nullable(),
  notes: z.string().max(500).nullable(),
});
export type BodyStat = z.infer<typeof BodyStatSchema>;

/** Written only by the coach Edge Function; the app pulls them. */
export const CoachMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1),
  created_at: timestamp,
});
export type CoachMessage = z.infer<typeof CoachMessageSchema>;
