import type { z } from 'zod';

import {
  ConsentSchema,
  HealthScreenSchema,
  ProfileSchema,
  UserProgrammeSchema,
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
 * Synced user tables, in dependency order: consents are pushed before the
 * health data that RLS only accepts once consent exists. Phase 2+ tables
 * (workout_logs, set_logs, readiness_checkins…) are added here as they ship.
 */
export const SYNC_TABLES = {
  consents: { schema: ConsentSchema, appendOnly: true },
  profiles: { schema: ProfileSchema, singletonId: 'me', appendOnly: false },
  health_screens: { schema: HealthScreenSchema, appendOnly: true },
  user_programmes: { schema: UserProgrammeSchema, appendOnly: false },
} as const satisfies Record<string, SyncTableConfig>;

export type SyncTable = keyof typeof SYNC_TABLES;
export type RecordOf<T extends SyncTable> = z.infer<(typeof SYNC_TABLES)[T]['schema']>;

export const SYNC_TABLE_NAMES = Object.keys(SYNC_TABLES) as SyncTable[];

export function isSyncTable(name: string): name is SyncTable {
  return Object.prototype.hasOwnProperty.call(SYNC_TABLES, name);
}
