import { useQuery } from '@tanstack/react-query';

import {
  getExerciseBySlug,
  getExercisesByIds,
  getLessonBySlug,
  listExercises,
  listLessons,
  listProgrammes,
} from './content';
import { useDb } from './DbProvider';

/** Query keys. Content keys are invalidated when a newer content version is pulled. */
export const qk = {
  content: ['content'] as const,
  exercises: ['content', 'exercises'] as const,
  exercise: (slug: string) => ['content', 'exercise', slug] as const,
  exercisesByIds: (ids: readonly string[]) => ['content', 'exercisesByIds', ...ids] as const,
  programmes: ['content', 'programmes'] as const,
  lessons: ['content', 'lessons'] as const,
  lesson: (slug: string) => ['content', 'lesson', slug] as const,
  user: ['user'] as const,
};

export function useExercises() {
  const db = useDb();
  return useQuery({ queryKey: qk.exercises, queryFn: () => listExercises(db) });
}

export function useExercise(slug: string) {
  const db = useDb();
  return useQuery({ queryKey: qk.exercise(slug), queryFn: () => getExerciseBySlug(db, slug) });
}

export function useExercisesByIds(ids: readonly string[]) {
  const db = useDb();
  return useQuery({ queryKey: qk.exercisesByIds(ids), queryFn: () => getExercisesByIds(db, ids) });
}

export function useProgrammes() {
  const db = useDb();
  return useQuery({ queryKey: qk.programmes, queryFn: () => listProgrammes(db) });
}

export function useLessons() {
  const db = useDb();
  return useQuery({ queryKey: qk.lessons, queryFn: () => listLessons(db) });
}

export function useLesson(slug: string) {
  const db = useDb();
  return useQuery({ queryKey: qk.lesson(slug), queryFn: () => getLessonBySlug(db, slug) });
}
