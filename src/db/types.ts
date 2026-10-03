export type SqlValue = string | number | null;

/**
 * The small slice of SQLite the app uses. expo-sqlite implements it on device
 * (src/db/expoDb.ts) and node:sqlite implements it in tests, so the schema,
 * repositories and sync engine are tested against a real SQLite.
 */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /**
   * Runs fn atomically. Inside fn, use only the `tx` handle: other callers
   * wait until the transaction finishes, so nothing interleaves with it.
   */
  transaction(fn: (tx: Db) => Promise<void>): Promise<void>;
}

/** Simple FIFO async lock. */
export function createLock() {
  let tail: Promise<unknown> = Promise.resolve();
  return function withLock<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task, task);
    tail = result.catch(() => undefined);
    return result;
  };
}

type RawOps = Omit<Db, 'transaction'> & {
  begin(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
};

/** Builds a serialised Db from raw driver operations. */
export function createDb(raw: RawOps): Db {
  const withLock = createLock();
  const tx: Db = {
    exec: raw.exec,
    run: raw.run,
    all: raw.all,
    first: raw.first,
    transaction: () => Promise.reject(new Error('Nested transactions are not supported')),
  };
  return {
    exec: (sql) => withLock(() => raw.exec(sql)),
    run: (sql, params) => withLock(() => raw.run(sql, params)),
    all: (sql, params) => withLock(() => raw.all(sql, params)),
    first: (sql, params) => withLock(() => raw.first(sql, params)),
    transaction: (fn) =>
      withLock(async () => {
        await raw.begin();
        try {
          await fn(tx);
          await raw.commit();
        } catch (e) {
          await raw.rollback();
          throw e;
        }
      }),
  };
}
