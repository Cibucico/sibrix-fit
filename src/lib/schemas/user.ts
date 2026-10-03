import { z } from 'zod';

import { LANGUAGES } from '../../i18n/languages';
import { EquipmentSchema, LevelSchema } from './content';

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
  status: z.enum(['active', 'paused', 'completed']),
});
export type UserProgramme = z.infer<typeof UserProgrammeSchema>;
