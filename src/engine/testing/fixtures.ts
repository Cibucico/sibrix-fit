// Test helpers: real seed exercises, looked up by slug.
import snapshot from '../../db/content-snapshot.json';
import { ContentSnapshotSchema } from '../../lib/schemas/content';
import type { EngineExercise, SetResult } from '../types';

const content = ContentSnapshotSchema.parse(snapshot);
export const ALL: EngineExercise[] = content.exercises;

export function ex(slug: string): EngineExercise {
  const found = content.exercises.find((e) => e.slug === slug);
  if (!found) throw new Error(`no exercise ${slug}`);
  return found;
}

export function reps(count: number, rpe: number | null = 7, loadKg: number | null = null): SetResult {
  return { reps: count, seconds: null, loadKg, rpe, completed: true };
}

export function hold(seconds: number, rpe: number | null = 7): SetResult {
  return { reps: null, seconds, loadKg: null, rpe, completed: true };
}
