import type { z } from 'zod';

import {
  BodyStatSchema,
  CoachMessageSchema,
  ConsentSchema,
  HealthScreenSchema,
  LessonProgressSchema,
  PlanChangeRecordSchema,
  UserSkillProgressSchema,
  ProfileSchema,
  ReadinessCheckinSchema,
  SetLogSchema,
  UserExerciseStateSchema,
  UserProgrammeSchema,
  WorkoutLogSchema,
} from '../../lib/schemas/user';

export type SyncTableConfig = {
  /** Local schema for the row's data (validated on read and on pull). */
  schema: z.ZodObject;
  /**
   * Set for single-row-per-user tables keyed by user_id in Postgres
   * (profiles). Locally the row is stored under this fixed id.
   */
  singletonId?: string;
  /** Insert-only on the server (audit trail): pushed with ON CONFLICT DO NOTHING. */
  appendOnly: boolean;
};

/**
 * Synced user tables. Pushes follow the outbox's write order (so a batch
 * writing a check-in, then a workout, then its sets arrives in FK order);
 * this order is used for pulls.
 */
export const SYNC_TABLES = {
  consents: { schema: ConsentSchema, appendOnly: true },
  profiles: { schema: ProfileSchema, singletonId: 'me', appendOnly: false },
  health_screens: { schema: HealthScreenSchema, appendOnly: true },
  user_programmes: { schema: UserProgrammeSchema, appendOnly: false },
  readiness_checkins: { schema: ReadinessCheckinSchema, appendOnly: false },
  workout_logs: { schema: WorkoutLogSchema, appendOnly: false },
  set_logs: { schema: SetLogSchema, appendOnly: false },
  user_exercise_state: { schema: UserExerciseStateSchema, appendOnly: false },
  plan_changes: { schema: PlanChangeRecordSchema, appendOnly: false },
  user_skill_progress: { schema: UserSkillProgressSchema, appendOnly: false },
  lesson_progress: { schema: LessonProgressSchema, appendOnly: false },
  body_stats: { schema: BodyStatSchema, appendOnly: false },
  // Pull-only: the coach Edge Function writes both sides of the conversation.
  coach_messages: { schema: CoachMessageSchema, appendOnly: true },
} as const satisfies Record<string, SyncTableConfig>;

export type SyncTable = keyof typeof SYNC_TABLES;
export type RecordOf<T extends SyncTable> = z.infer<(typeof SYNC_TABLES)[T]['schema']>;

export const SYNC_TABLE_NAMES = Object.keys(SYNC_TABLES) as SyncTable[];

export function isSyncTable(name: string): name is SyncTable {
  return Object.prototype.hasOwnProperty.call(SYNC_TABLES, name);
}
