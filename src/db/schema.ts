import type { Db } from './types';

/**
 * On-device schema. Each entry is one migration; never edit a shipped one,
 * append a new entry instead. Tracked with PRAGMA user_version.
 *
 * Content tables mirror Postgres with a few indexed columns plus the full
 * row as JSON in `data` (validated with Zod when read).
 * User data lives in `records` (one row per synced row) and every local write
 * is queued in `outbox` until the sync engine pushes it.
 */
export const MIGRATIONS: readonly string[] = [
  `
  create table meta (
    key text primary key not null,
    value text not null
  );

  create table exercises (
    id text primary key not null,
    slug text not null unique,
    name text not null,
    pattern text not null,
    level text not null,
    data text not null
  );
  create table exercise_variations (
    id text primary key not null,
    from_exercise_id text not null,
    to_exercise_id text not null,
    kind text not null,
    data text not null
  );
  create index exercise_variations_from on exercise_variations (from_exercise_id);
  create table skill_nodes (
    id text primary key not null,
    exercise_id text not null,
    data text not null
  );
  create table programmes (
    id text primary key not null,
    slug text not null unique,
    data text not null
  );
  create table programme_workouts (
    id text primary key not null,
    programme_id text not null,
    week integer not null,
    day_index integer not null,
    data text not null
  );
  create index programme_workouts_lookup on programme_workouts (programme_id, week, day_index);
  create table programme_workout_exercises (
    id text primary key not null,
    workout_id text not null,
    position integer not null,
    exercise_id text not null,
    data text not null
  );
  create index pwe_workout on programme_workout_exercises (workout_id, position);
  create table lessons (
    id text primary key not null,
    slug text not null unique,
    position integer not null,
    data text not null
  );

  create table records (
    tbl text not null,
    id text not null,
    data text not null,
    server_updated_at text,
    deleted integer not null default 0,
    primary key (tbl, id)
  );
  create table outbox (
    seq integer primary key autoincrement,
    tbl text not null,
    record_id text not null,
    data text not null,
    created_at text not null,
    attempts integer not null default 0,
    last_error text
  );
  `,
];

export async function migrate(db: Db): Promise<void> {
  const row = await db.first<{ user_version: number }>('pragma user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.transaction(async (tx) => {
      await tx.exec(MIGRATIONS[v]!);
      await tx.exec(`pragma user_version = ${v + 1}`);
    });
  }
}

export async function getMeta(db: Db, key: string): Promise<string | null> {
  const row = await db.first<{ value: string }>('select value from meta where key = ?', [key]);
  return row?.value ?? null;
}

export async function setMeta(db: Db, key: string, value: string): Promise<void> {
  await db.run(
    'insert into meta (key, value) values (?, ?) on conflict (key) do update set value = excluded.value',
    [key, value],
  );
}
