import { z } from 'zod';

import {
  type ContentSnapshot,
  type Exercise,
  ExerciseSchema,
  type ExerciseVariation,
  ExerciseVariationSchema,
  type Lesson,
  LessonSchema,
  type Programme,
  ProgrammeSchema,
  type ProgrammeWorkout,
  type ProgrammeWorkoutExercise,
  ProgrammeWorkoutExerciseSchema,
  ProgrammeWorkoutSchema,
} from '../lib/schemas/content';
import { getMeta } from './schema';
import type { Db } from './types';

const CONTENT_VERSION_KEY = 'content_version';

const CONTENT_TABLES = [
  'exercises',
  'exercise_variations',
  'skill_nodes',
  'programmes',
  'programme_workouts',
  'programme_workout_exercises',
  'lessons',
] as const;

export async function getContentVersion(db: Db): Promise<number | null> {
  const v = await getMeta(db, CONTENT_VERSION_KEY);
  return v === null ? null : Number(v);
}

/** Replaces all on-device content with a validated snapshot, atomically. */
export async function applyContentSnapshot(db: Db, s: ContentSnapshot): Promise<void> {
  await db.transaction(async (tx) => {
    for (const t of CONTENT_TABLES) await tx.run(`delete from ${t}`);
    for (const e of s.exercises) {
      await tx.run(
        'insert into exercises (id, slug, name, pattern, level, data) values (?, ?, ?, ?, ?, ?)',
        [e.id, e.slug, e.name, e.pattern, e.level, JSON.stringify(e)],
      );
    }
    for (const v of s.exercise_variations) {
      await tx.run(
        'insert into exercise_variations (id, from_exercise_id, to_exercise_id, kind, data) values (?, ?, ?, ?, ?)',
        [v.id, v.from_exercise_id, v.to_exercise_id, v.kind, JSON.stringify(v)],
      );
    }
    for (const n of s.skill_nodes) {
      await tx.run('insert into skill_nodes (id, exercise_id, data) values (?, ?, ?)', [
        n.id, n.exercise_id, JSON.stringify(n),
      ]);
    }
    for (const p of s.programmes) {
      await tx.run('insert into programmes (id, slug, data) values (?, ?, ?)', [
        p.id, p.slug, JSON.stringify(p),
      ]);
    }
    for (const w of s.programme_workouts) {
      await tx.run(
        'insert into programme_workouts (id, programme_id, week, day_index, data) values (?, ?, ?, ?, ?)',
        [w.id, w.programme_id, w.week, w.day_index, JSON.stringify(w)],
      );
    }
    for (const x of s.programme_workout_exercises) {
      await tx.run(
        'insert into programme_workout_exercises (id, workout_id, position, exercise_id, data) values (?, ?, ?, ?, ?)',
        [x.id, x.workout_id, x.position, x.exercise_id, JSON.stringify(x)],
      );
    }
    for (const l of s.lessons) {
      await tx.run('insert into lessons (id, slug, position, data) values (?, ?, ?, ?)', [
        l.id, l.slug, l.position, JSON.stringify(l),
      ]);
    }
    await tx.run(
      'insert into meta (key, value) values (?, ?) on conflict (key) do update set value = excluded.value',
      [CONTENT_VERSION_KEY, String(s.version)],
    );
  });
}

/** First launch: load the snapshot bundled with the app so everything works offline. */
export async function ensureContent(db: Db, bundled: ContentSnapshot): Promise<void> {
  if ((await getContentVersion(db)) === null) await applyContentSnapshot(db, bundled);
}

// ---------- reads ----------

function parseRows<T>(rows: { data: string }[], schema: z.ZodType<T>): T[] {
  const out: T[] = [];
  for (const r of rows) {
    const parsed = schema.safeParse(JSON.parse(r.data));
    if (parsed.success) out.push(parsed.data);
    else console.warn('Skipping invalid content row', z.prettifyError(parsed.error));
  }
  return out;
}

export async function listExercises(db: Db): Promise<Exercise[]> {
  return parseRows(await db.all('select data from exercises order by name'), ExerciseSchema);
}

export async function getExerciseBySlug(db: Db, slug: string): Promise<Exercise | null> {
  const rows = await db.all<{ data: string }>('select data from exercises where slug = ?', [slug]);
  return parseRows(rows, ExerciseSchema)[0] ?? null;
}

export async function getExercisesByIds(db: Db, ids: readonly string[]): Promise<Exercise[]> {
  if (ids.length === 0) return [];
  const rows = await db.all<{ data: string }>(
    `select data from exercises where id in (${ids.map(() => '?').join(', ')})`,
    [...ids],
  );
  const byId = new Map(parseRows(rows, ExerciseSchema).map((e) => [e.id, e]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function listVariationsFrom(db: Db, exerciseId: string): Promise<ExerciseVariation[]> {
  return parseRows(
    await db.all('select data from exercise_variations where from_exercise_id = ?', [exerciseId]),
    ExerciseVariationSchema,
  );
}

/** Every "harder" skill-tree edge, keyed by the easier exercise (one per move). */
export async function listHarderEdges(db: Db): Promise<Map<string, ExerciseVariation>> {
  const edges = parseRows(
    await db.all("select data from exercise_variations where kind = 'harder' order by id"),
    ExerciseVariationSchema,
  );
  const out = new Map<string, ExerciseVariation>();
  for (const e of edges) if (!out.has(e.from_exercise_id)) out.set(e.from_exercise_id, e);
  return out;
}

export async function listProgrammes(db: Db): Promise<Programme[]> {
  return parseRows(await db.all('select data from programmes order by slug'), ProgrammeSchema);
}

export async function getProgramme(db: Db, id: string): Promise<Programme | null> {
  return parseRows(await db.all('select data from programmes where id = ?', [id]), ProgrammeSchema)[0] ?? null;
}

export type WorkoutWithExercises = {
  workout: ProgrammeWorkout;
  items: { item: ProgrammeWorkoutExercise; exercise: Exercise }[];
};

export async function getProgrammeWorkout(
  db: Db,
  programmeId: string,
  week: number,
  dayIndex: number,
): Promise<WorkoutWithExercises | null> {
  const workout = parseRows(
    await db.all(
      'select data from programme_workouts where programme_id = ? and week = ? and day_index = ?',
      [programmeId, week, dayIndex],
    ),
    ProgrammeWorkoutSchema,
  )[0];
  if (!workout) return null;
  const items = parseRows(
    await db.all('select data from programme_workout_exercises where workout_id = ? order by position', [
      workout.id,
    ]),
    ProgrammeWorkoutExerciseSchema,
  );
  const exercises = await getExercisesByIds(db, items.map((i) => i.exercise_id));
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return {
    workout,
    items: items.flatMap((item) => {
      const exercise = byId.get(item.exercise_id);
      return exercise ? [{ item, exercise }] : [];
    }),
  };
}

export async function listLessons(db: Db): Promise<Lesson[]> {
  return parseRows(await db.all('select data from lessons order by position'), LessonSchema);
}

export async function getLessonBySlug(db: Db, slug: string): Promise<Lesson | null> {
  return parseRows(await db.all('select data from lessons where slug = ?', [slug]), LessonSchema)[0] ?? null;
}
