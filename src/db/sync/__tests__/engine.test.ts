import snapshot from '../../content-snapshot.json';
import { applyContentSnapshot, getContentVersion, listExercises } from '../../content';
import { getRecord, listRecords, pendingChangeCount, saveRecord, saveRecords } from '../../records';
import { getMeta } from '../../schema';
import { createTestDb } from '../../testing/nodeDb';
import type { Db } from '../../types';
import { ContentSnapshotSchema } from '../../../lib/schemas/content';
import { PARQ_QUESTIONS, type ParqAnswers, type Profile } from '../../../lib/schemas/user';
import { pullTable, pushOutbox, type RemoteApi, type RemoteError, runSync } from '../engine';
import type { SyncTable } from '../tables';

const USER = '11111111-1111-4111-8111-111111111111';
const content = ContentSnapshotSchema.parse(snapshot);

const profile: Profile = {
  display_name: null,
  goal: 'get_fit',
  level: 'beginner',
  equipment: ['none'],
  days_per_week: 3,
  session_minutes: 30,
  injuries: [],
  injury_notes: null,
  language: 'en',
  data_mode: 'standard',
  onboarded_at: '2026-10-03T08:00:00.000Z',
};
const consent = { kind: 'popia' as const, version: 'v1', accepted_at: '2026-10-03T08:00:00.000Z' };
const allNo = Object.fromEntries(PARQ_QUESTIONS.map((q) => [q, false])) as ParqAnswers;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** In-memory stand-in for Supabase with Postgres-like upsert semantics. */
class FakeRemote implements RemoteApi {
  tables = new Map<string, Map<string, Record<string, unknown>>>();
  calls: { table: string; rows: number; ignoreDuplicates: boolean }[] = [];
  failTable: string | null = null;
  clock = Date.parse('2026-10-03T09:00:00.000Z');
  contentVersion: number | null = null;

  private table(name: string) {
    let t = this.tables.get(name);
    if (!t) this.tables.set(name, (t = new Map()));
    return t;
  }

  async upsert(
    table: SyncTable,
    rows: Record<string, unknown>[],
    opts: { onConflict: string; ignoreDuplicates: boolean },
  ): Promise<RemoteError | null> {
    if (table === this.failTable) return { message: 'new row violates row-level security policy', code: '42501' };
    this.calls.push({ table, rows: rows.length, ignoreDuplicates: opts.ignoreDuplicates });
    const keys = rows.map((r) => String(r[opts.onConflict]));
    if (new Set(keys).size !== keys.length) {
      return { message: 'ON CONFLICT DO UPDATE command cannot affect row a second time' };
    }
    const t = this.table(table);
    for (const r of rows) {
      const key = String(r[opts.onConflict]);
      if (t.has(key) && opts.ignoreDuplicates) continue;
      this.clock += 1000;
      t.set(key, { ...r, updated_at: new Date(this.clock).toISOString(), deleted_at: null });
    }
    return null;
  }

  async pullSince(table: SyncTable, since: string | null, limit: number) {
    const rows = [...this.table(table).values()]
      .filter((r) => !since || Date.parse(String(r.updated_at)) > Date.parse(since))
      .sort((a, b) => Date.parse(String(a.updated_at)) - Date.parse(String(b.updated_at)))
      .slice(0, limit);
    return { rows, error: null } as const;
  }

  async getContentVersion() {
    return this.contentVersion;
  }

  async fetchContent() {
    const { version: _v, ...tables } = content;
    return tables;
  }

  /** Simulates another device writing a row. */
  serverWrite(table: string, key: string, row: Record<string, unknown>) {
    this.clock += 1000;
    this.table(table).set(key, { ...row, updated_at: new Date(this.clock).toISOString(), deleted_at: null });
  }
}

let db: Db;
let remote: FakeRemote;

beforeEach(async () => {
  db = await createTestDb();
  remote = new FakeRemote();
});

describe('records', () => {
  it('saving a record also queues it for sync, atomically', async () => {
    await saveRecord(db, 'profiles', 'me', profile);
    expect(await getRecord(db, 'profiles', 'me')).toEqual(profile);
    expect(await pendingChangeCount(db)).toBe(1);
  });

  it('rejects invalid data before writing anything', async () => {
    await expect(
      saveRecords(db, [
        { table: 'consents', id: id(1), data: consent },
        { table: 'profiles', id: 'me', data: { ...profile, days_per_week: 9 } },
      ]),
    ).rejects.toThrow();
    expect(await pendingChangeCount(db)).toBe(0);
    expect(await listRecords(db, 'consents')).toEqual([]);
  });
});

describe('pushOutbox', () => {
  it('pushes in order, keyed correctly, and empties the outbox', async () => {
    await saveRecords(db, [
      { table: 'consents', id: id(1), data: consent },
      { table: 'profiles', id: 'me', data: profile },
    ]);
    const result = await pushOutbox(db, remote, USER);

    expect(result).toEqual({ pushed: 2, error: null });
    expect(remote.calls).toEqual([
      { table: 'consents', rows: 1, ignoreDuplicates: true },
      { table: 'profiles', rows: 1, ignoreDuplicates: false },
    ]);
    expect(remote.tables.get('consents')?.get(id(1))).toMatchObject({ id: id(1), user_id: USER, kind: 'popia' });
    // Profiles are keyed by user_id on the server, not by the local "me" id.
    expect(remote.tables.get('profiles')?.get(USER)).toMatchObject({ user_id: USER, goal: 'get_fit' });
    expect(remote.tables.get('profiles')?.get(USER)).not.toHaveProperty('id');
    expect(await pendingChangeCount(db)).toBe(0);
  });

  it('sends only the latest version of a record edited several times offline', async () => {
    await saveRecord(db, 'profiles', 'me', profile);
    await saveRecord(db, 'profiles', 'me', { ...profile, days_per_week: 4 });
    await saveRecord(db, 'profiles', 'me', { ...profile, days_per_week: 5 });
    await pushOutbox(db, remote, USER);
    expect(remote.calls).toEqual([{ table: 'profiles', rows: 1, ignoreDuplicates: false }]);
    expect(remote.tables.get('profiles')?.get(USER)?.days_per_week).toBe(5);
  });

  it('stops at the first failure and keeps that change and everything after it queued', async () => {
    await saveRecords(db, [
      { table: 'consents', id: id(1), data: consent },
      { table: 'health_screens', id: id(2), data: { version: 'v1', answers: allNo, flagged: false } },
      { table: 'profiles', id: 'me', data: profile },
    ]);
    remote.failTable = 'health_screens';
    const result = await pushOutbox(db, remote, USER);

    expect(result.pushed).toBe(1);
    expect(result.error).toMatch(/health_screens: new row violates row-level security/);
    expect(await pendingChangeCount(db)).toBe(2);
    expect(remote.tables.has('profiles')).toBe(false);
    const failed = await db.first<{ attempts: number; last_error: string }>(
      "select attempts, last_error from outbox where tbl = 'health_screens'",
    );
    expect(failed).toMatchObject({ attempts: 1 });

    remote.failTable = null;
    expect(await pushOutbox(db, remote, USER)).toEqual({ pushed: 2, error: null });
    expect(await pendingChangeCount(db)).toBe(0);
  });
});

describe('pullTable', () => {
  it('stores server rows locally and advances the cursor', async () => {
    remote.serverWrite('profiles', USER, { user_id: USER, ...profile, goal: 'build_muscle' });
    remote.serverWrite('consents', id(7), { id: id(7), user_id: USER, ...consent });

    expect(await pullTable(db, remote, 'profiles')).toEqual({ pulled: 1, error: null });
    expect(await pullTable(db, remote, 'consents')).toEqual({ pulled: 1, error: null });
    expect((await getRecord(db, 'profiles', 'me'))?.goal).toBe('build_muscle');
    expect(await listRecords(db, 'consents')).toEqual([{ id: id(7), data: consent }]);
    expect(await getMeta(db, 'cursor:profiles')).not.toBeNull();
    // Nothing pulled is queued back for upload.
    expect(await pendingChangeCount(db)).toBe(0);
  });

  it('never overwrites a local change that has not been pushed yet', async () => {
    await saveRecord(db, 'profiles', 'me', { ...profile, days_per_week: 6 });
    remote.serverWrite('profiles', USER, { user_id: USER, ...profile, days_per_week: 2 });
    await pullTable(db, remote, 'profiles');
    expect((await getRecord(db, 'profiles', 'me'))?.days_per_week).toBe(6);
  });

  it('skips rows that fail validation instead of crashing', async () => {
    remote.serverWrite('profiles', USER, { user_id: USER, ...profile, language: 'fr' });
    expect(await pullTable(db, remote, 'profiles')).toEqual({ pulled: 0, error: null });
    expect(await getRecord(db, 'profiles', 'me')).toBeNull();
  });

  it('marks rows soft-deleted on the server as deleted locally', async () => {
    await saveRecord(db, 'consents', id(3), consent);
    await pushOutbox(db, remote, USER);
    const row = remote.tables.get('consents')!.get(id(3))!;
    remote.serverWrite('consents', id(3), { ...row });
    remote.tables.get('consents')!.get(id(3))!.deleted_at = '2026-10-03T10:00:00.000Z';
    await pullTable(db, remote, 'consents');
    expect(await listRecords(db, 'consents')).toEqual([]);
  });
});

describe('runSync', () => {
  it('round-trips a full onboarding batch and is a no-op the second time', async () => {
    await saveRecords(db, [
      { table: 'consents', id: id(1), data: consent },
      { table: 'profiles', id: 'me', data: profile },
    ]);
    const first = await runSync(db, remote, USER);
    expect(first).toMatchObject({ ok: true, pushed: 2 });
    const second = await runSync(db, remote, USER);
    expect(second).toMatchObject({ ok: true, pushed: 0 });
    expect(await getRecord(db, 'profiles', 'me')).toEqual(profile);
  });

  it('re-queues local data when the device ends up on a new account', async () => {
    await saveRecord(db, 'profiles', 'me', profile);
    await runSync(db, remote, USER);
    const NEW_USER = '22222222-2222-4222-8222-222222222222';
    const result = await runSync(db, remote, NEW_USER);
    expect(result).toMatchObject({ ok: true, pushed: 1 });
    expect(remote.tables.get('profiles')?.get(NEW_USER)).toMatchObject({ user_id: NEW_USER });
  });

  it('pulls new content when the server version differs', async () => {
    await applyContentSnapshot(db, { ...content, version: 1, exercises: content.exercises.slice(0, 3) });
    remote.contentVersion = content.version;
    const result = await runSync(db, remote, USER);
    expect(result).toMatchObject({ ok: true, contentUpdated: true });
    expect(await getContentVersion(db)).toBe(content.version);
    expect(await listExercises(db)).toHaveLength(40);
  });

  it('reports failures instead of throwing', async () => {
    await saveRecord(db, 'consents', id(1), consent);
    remote.failTable = 'consents';
    const result = await runSync(db, remote, USER);
    expect(result).toMatchObject({ ok: false });
    expect(await pendingChangeCount(db)).toBe(1);
  });
});
