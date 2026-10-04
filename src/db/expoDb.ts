import { openDatabaseAsync, type SQLiteBindValue } from 'expo-sqlite';

import { migrate } from './schema';
import { createDb, type Db } from './types';

const DB_NAME = 'sibrix-fit.db';

let opening: Promise<Db> | null = null;

/** Opens (once) and migrates the on-device database. */
export function openAppDb(): Promise<Db> {
  opening ??= (async () => {
    // Web (dev preview only): ask the browser not to evict the database under storage pressure.
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => false);
    }
    const sqlite = await openDatabaseAsync(DB_NAME);
    const bind = (params: SQLiteBindValue[] = []) => params;
    const db = createDb({
      exec: (sql) => sqlite.execAsync(sql),
      run: async (sql, params) => {
        await sqlite.runAsync(sql, bind(params));
      },
      all: (sql, params) => sqlite.getAllAsync(sql, bind(params)),
      first: (sql, params) => sqlite.getFirstAsync(sql, bind(params)),
      begin: () => sqlite.execAsync('begin'),
      commit: () => sqlite.execAsync('commit'),
      rollback: () => sqlite.execAsync('rollback'),
    });
    // WAL on device; the web VFS has no shared memory and silently stays on the rollback journal.
    await db.exec('pragma journal_mode = wal');
    await db.exec('pragma synchronous = full');
    await migrate(db);
    return db;
  })();
  opening.catch(() => {
    opening = null;
  });
  return opening;
}
