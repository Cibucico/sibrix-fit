import { z } from 'zod';

import { ContentSnapshotSchema } from '../../lib/schemas/content';
import { applyContentSnapshot, getContentVersion } from '../content';
import { getMeta, setMeta } from '../schema';
import type { Db } from '../types';
import { isSyncTable, SYNC_TABLE_NAMES, SYNC_TABLES, type SyncTable } from './tables';

export type RemoteError = { message: string; code?: string };

/** What the sync engine needs from the server. Implemented with supabase-js. */
export interface RemoteApi {
  upsert(
    table: SyncTable,
    rows: Record<string, unknown>[],
    opts: { onConflict: string; ignoreDuplicates: boolean },
  ): Promise<RemoteError | null>;
  /** Own rows with updated_at > since (or all when since is null), oldest first. */
  pullSince(
    table: SyncTable,
    since: string | null,
    limit: number,
  ): Promise<{ rows: unknown[]; error: null } | { rows: null; error: RemoteError }>;
  getContentVersion(): Promise<number | null>;
  /** All content tables, keyed by table name. */
  fetchContent(): Promise<Record<string, unknown[]>>;
  /** Remote app config / feature flags (key -> JSON value). Optional. */
  getAppConfig?(): Promise<Record<string, unknown>>;
}

export const APP_CONFIG_KEY = 'app_config';

export type SyncResult =
  | { ok: true; pushed: number; pulled: number; contentUpdated: boolean }
  | { ok: false; error: string; pushed: number; pulled: number };

const PUSH_BATCH = 200;
const PULL_PAGE = 500;
/** Re-read a few seconds before the cursor to catch rows committed slightly late. */
const PULL_OVERLAP_MS = 5_000;
const OWNER_KEY = 'owner_user_id';

type OutboxRow = { seq: number; tbl: string; record_id: string; data: string };

export async function pushOutbox(
  db: Db,
  api: RemoteApi,
  userId: string,
): Promise<{ pushed: number; error: string | null }> {
  let pushed = 0;
  for (;;) {
    const entries = await db.all<OutboxRow>(
      'select seq, tbl, record_id, data from outbox order by seq limit ?',
      [PUSH_BATCH],
    );
    const first = entries[0];
    if (!first) return { pushed, error: null };

    // Push the longest run of same-table entries, preserving order across tables
    // (consents must reach the server before the health data RLS checks them for).
    const run: OutboxRow[] = [];
    for (const e of entries) {
      if (e.tbl !== first.tbl) break;
      run.push(e);
    }
    if (!isSyncTable(first.tbl)) {
      // Table removed in a newer app version: drop its stale entries.
      await deleteSeqs(db, run.map((e) => e.seq));
      continue;
    }
    const table = first.tbl;
    const cfg: { singletonId?: string; appendOnly: boolean } = SYNC_TABLES[table];

    // One row per record (latest write wins); Postgres rejects duplicate keys in one upsert.
    const latest = new Map<string, OutboxRow>();
    for (const e of run) latest.set(e.record_id, e);
    const rows = [...latest.values()].map((e) => {
      const data = JSON.parse(e.data) as Record<string, unknown>;
      return cfg.singletonId
        ? { ...data, user_id: userId }
        : { ...data, id: e.record_id, user_id: userId };
    });

    const error = await api.upsert(table, rows, {
      onConflict: cfg.singletonId ? 'user_id' : 'id',
      ignoreDuplicates: cfg.appendOnly,
    });
    if (error) {
      await db.run(
        `update outbox set attempts = attempts + 1, last_error = ?
         where seq in (${run.map(() => '?').join(', ')})`,
        [error.message, ...run.map((e) => e.seq)],
      );
      return { pushed, error: `${table}: ${error.message}` };
    }
    await deleteSeqs(db, run.map((e) => e.seq));
    pushed += latest.size;
  }
}

async function deleteSeqs(db: Db, seqs: number[]): Promise<void> {
  await db.run(`delete from outbox where seq in (${seqs.map(() => '?').join(', ')})`, seqs);
}

const ServerMetaSchema = z.object({
  id: z.uuid().optional(),
  user_id: z.uuid(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
});

export async function pullTable(
  db: Db,
  api: RemoteApi,
  table: SyncTable,
): Promise<{ pulled: number; error: string | null }> {
  const cfg: { singletonId?: string; schema: z.ZodObject } = SYNC_TABLES[table];
  const cursorKey = `cursor:${table}`;
  const cursor = await getMeta(db, cursorKey);
  let since = cursor ? new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString() : null;
  let newest = cursor;
  let pulled = 0;

  for (;;) {
    const page = await api.pullSince(table, since, PULL_PAGE);
    if (page.error) return { pulled, error: `${table}: ${page.error.message}` };

    for (const raw of page.rows) {
      const meta = ServerMetaSchema.safeParse(raw);
      const data = cfg.schema.safeParse(raw);
      if (!meta.success || !data.success) {
        console.warn(`Skipping invalid ${table} row from server`);
        continue;
      }
      const localId = cfg.singletonId ?? meta.data.id;
      if (!localId) continue;
      if (!newest || Date.parse(meta.data.updated_at) > Date.parse(newest)) {
        newest = meta.data.updated_at;
      }
      // A local change not yet pushed is newer than what the server has: keep it.
      const pending = await db.first(
        'select 1 as x from outbox where tbl = ? and record_id = ? limit 1',
        [table, localId],
      );
      if (pending) continue;
      await db.run(
        `insert into records (tbl, id, data, server_updated_at, deleted) values (?, ?, ?, ?, ?)
         on conflict (tbl, id) do update set data = excluded.data,
           server_updated_at = excluded.server_updated_at, deleted = excluded.deleted`,
        [table, localId, JSON.stringify(data.data), meta.data.updated_at, meta.data.deleted_at ? 1 : 0],
      );
      pulled++;
    }

    if (page.rows.length < PULL_PAGE || !newest) break;
    since = newest;
  }

  if (newest && newest !== cursor) await setMeta(db, cursorKey, newest);
  return { pulled, error: null };
}

export async function syncContent(db: Db, api: RemoteApi): Promise<boolean> {
  const remote = await api.getContentVersion();
  if (remote === null || remote === (await getContentVersion(db))) return false;
  const snapshot = ContentSnapshotSchema.parse({ version: remote, ...(await api.fetchContent()) });
  await applyContentSnapshot(db, snapshot);
  return true;
}

/**
 * The device's data now belongs to a different server account (e.g. a guest
 * whose session was lost got a new anonymous id). Re-queue every local record
 * so the new account receives this device's data, and restart pulls.
 */
async function adoptOwner(db: Db, userId: string): Promise<void> {
  const owner = await getMeta(db, OWNER_KEY);
  if (owner === userId) return;
  await db.transaction(async (tx) => {
    if (owner !== null) {
      const now = new Date().toISOString();
      await tx.run('delete from outbox');
      for (const table of SYNC_TABLE_NAMES) {
        await tx.run(
          `insert into outbox (tbl, record_id, data, created_at)
           select tbl, id, data, ? from records where tbl = ? and deleted = 0 order by rowid`,
          [now, table],
        );
      }
      await tx.run("delete from meta where key like 'cursor:%'");
    }
    await tx.run(
      'insert into meta (key, value) values (?, ?) on conflict (key) do update set value = excluded.value',
      [OWNER_KEY, userId],
    );
  });
}

/** One full sync: push local changes, pull server changes, refresh content. */
export async function runSync(db: Db, api: RemoteApi, userId: string): Promise<SyncResult> {
  let pushed = 0;
  let pulled = 0;
  try {
    await adoptOwner(db, userId);
    const push = await pushOutbox(db, api, userId);
    pushed = push.pushed;
    if (push.error) return { ok: false, error: push.error, pushed, pulled };

    for (const table of SYNC_TABLE_NAMES) {
      const pull = await pullTable(db, api, table);
      pulled += pull.pulled;
      if (pull.error) return { ok: false, error: pull.error, pushed, pulled };
    }
    const contentUpdated = await syncContent(db, api);
    if (api.getAppConfig) {
      await setMeta(db, APP_CONFIG_KEY, JSON.stringify(await api.getAppConfig()));
    }
    return { ok: true, pushed, pulled, contentUpdated };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), pushed, pulled };
  }
}
