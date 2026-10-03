import { z } from 'zod';

import { type RecordOf, SYNC_TABLES, type SyncTable } from './sync/tables';
import type { Db } from './types';

/**
 * Local-first user data. Every write lands in `records` and is queued in
 * `outbox` in the same transaction, so nothing is lost if the app is killed
 * or offline. The sync engine drains the outbox later.
 */

export type RecordWrite<T extends SyncTable = SyncTable> = {
  table: T;
  id: string;
  data: RecordOf<T>;
};

/** Saves one or more records atomically (all or nothing) and queues them for sync. */
export async function saveRecords(db: Db, writes: RecordWrite[]): Promise<void> {
  const now = new Date().toISOString();
  const validated = writes.map((w) => ({
    ...w,
    json: JSON.stringify(SYNC_TABLES[w.table].schema.parse(w.data)),
  }));
  await db.transaction(async (tx) => {
    for (const w of validated) {
      await tx.run(
        `insert into records (tbl, id, data, deleted) values (?, ?, ?, 0)
         on conflict (tbl, id) do update set data = excluded.data, deleted = 0`,
        [w.table, w.id, w.json],
      );
      await tx.run(
        'insert into outbox (tbl, record_id, data, created_at) values (?, ?, ?, ?)',
        [w.table, w.id, w.json, now],
      );
    }
  });
}

export function saveRecord<T extends SyncTable>(
  db: Db,
  table: T,
  id: string,
  data: RecordOf<T>,
): Promise<void> {
  return saveRecords(db, [{ table, id, data } as RecordWrite]);
}

function parse<T extends SyncTable>(table: T, raw: string): RecordOf<T> | null {
  const result = SYNC_TABLES[table].schema.safeParse(JSON.parse(raw));
  if (result.success) return result.data as RecordOf<T>;
  console.warn(`Invalid local ${table} record`, z.prettifyError(result.error));
  return null;
}

export async function getRecord<T extends SyncTable>(
  db: Db,
  table: T,
  id: string,
): Promise<RecordOf<T> | null> {
  const row = await db.first<{ data: string }>(
    'select data from records where tbl = ? and id = ? and deleted = 0',
    [table, id],
  );
  return row ? parse(table, row.data) : null;
}

export async function listRecords<T extends SyncTable>(
  db: Db,
  table: T,
): Promise<{ id: string; data: RecordOf<T> }[]> {
  const rows = await db.all<{ id: string; data: string }>(
    'select id, data from records where tbl = ? and deleted = 0 order by rowid',
    [table],
  );
  return rows.flatMap((r) => {
    const data = parse(table, r.data);
    return data ? [{ id: r.id, data }] : [];
  });
}

export async function pendingChangeCount(db: Db): Promise<number> {
  const row = await db.first<{ n: number }>('select count(*) as n from outbox');
  return row?.n ?? 0;
}

/** Wipes all user data on this device (sign-out / account switch). Content stays. */
export async function clearUserData(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('delete from records');
    await tx.run('delete from outbox');
    await tx.run("delete from meta where key like 'cursor:%' or key = 'owner_user_id'");
  });
}
