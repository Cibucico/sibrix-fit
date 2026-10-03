// Test-only Db backed by Node's built-in SQLite (Node 22.5+).
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { migrate } from '../schema';
import { createDb, type Db, type SqlValue } from '../types';

export async function createTestDb(): Promise<Db> {
  const sqlite = new DatabaseSync(':memory:');
  const p = (params: SqlValue[] = []): SQLInputValue[] => params;
  const db = createDb({
    exec: async (sql) => {
      sqlite.exec(sql);
    },
    run: async (sql, params) => {
      sqlite.prepare(sql).run(...p(params));
    },
    all: async <T>(sql: string, params?: SqlValue[]) =>
      sqlite.prepare(sql).all(...p(params)) as T[],
    first: async <T>(sql: string, params?: SqlValue[]) =>
      (sqlite.prepare(sql).get(...p(params)) as T | undefined) ?? null,
    begin: async () => {
      sqlite.exec('begin');
    },
    commit: async () => {
      sqlite.exec('commit');
    },
    rollback: async () => {
      sqlite.exec('rollback');
    },
  });
  await migrate(db);
  return db;
}
