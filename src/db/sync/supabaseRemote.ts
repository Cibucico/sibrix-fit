import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import type { RemoteApi } from './engine';

const CONTENT_TABLES = [
  'exercises',
  'exercise_variations',
  'skill_nodes',
  'programmes',
  'programme_workouts',
  'programme_workout_exercises',
  'lessons',
] as const;

/** PostgREST returns at most this many rows per request by default. */
const PAGE = 1000;

const ContentMetaSchema = z.object({ version: z.number().int() });

/** RemoteApi backed by supabase-js. All data is validated by the engine. */
export function supabaseRemote(client: SupabaseClient): RemoteApi {
  return {
    async upsert(table, rows, { onConflict, ignoreDuplicates }) {
      const { error } = await client.from(table).upsert(rows, { onConflict, ignoreDuplicates });
      return error ? { message: error.message, code: error.code } : null;
    },

    async pullSince(table, since, limit) {
      // RLS limits this to the signed-in user's rows.
      let query = client.from(table).select('*').order('updated_at', { ascending: true }).limit(limit);
      if (since) query = query.gt('updated_at', since);
      const { data, error } = await query;
      if (error) return { rows: null, error: { message: error.message, code: error.code } };
      return { rows: (data ?? []) as unknown[], error: null };
    },

    async getContentVersion() {
      const { data, error } = await client.from('content_meta').select('version').maybeSingle();
      if (error) throw new Error(error.message);
      return data ? ContentMetaSchema.parse(data).version : null;
    },

    async getAppConfig() {
      const { data, error } = await client.from('app_config').select('key, value');
      if (error) throw new Error(`app_config: ${error.message}`);
      const rows = z.array(z.object({ key: z.string(), value: z.unknown() })).parse(data ?? []);
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    },

    async fetchContent() {
      const out: Record<string, unknown[]> = {};
      for (const table of CONTENT_TABLES) {
        const rows: unknown[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await client
            .from(table)
            .select('*')
            .order('id')
            .range(from, from + PAGE - 1);
          if (error) throw new Error(`${table}: ${error.message}`);
          rows.push(...(data ?? []));
          if (!data || data.length < PAGE) break;
        }
        out[table] = rows;
      }
      return out;
    },
  };
}
