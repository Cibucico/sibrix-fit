import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

import { listHarderEdges, listLessons } from '../../db/content';
import { useDb } from '../../db/DbProvider';
import { qk } from '../../db/queries';
import { listRecords, saveRecord } from '../../db/records';
import type { BodyStat, LessonProgress } from '../../lib/schemas/user';
import { exerciseMap } from '../workout/repo';

export const progressKeys = {
  all: [...qk.user, 'progress'] as const,
  lessons: [...qk.user, 'lessonProgress'] as const,
  skills: [...qk.user, 'skills'] as const,
};

/** Everything the Progress tab and recap read, from the device. */
export function useProgressData() {
  const db = useDb();
  return useQuery({
    queryKey: progressKeys.all,
    queryFn: async () => {
      const [workouts, sets, exercises, body] = await Promise.all([
        listRecords(db, 'workout_logs'),
        listRecords(db, 'set_logs'),
        exerciseMap(db),
        listRecords(db, 'body_stats'),
      ]);
      return {
        workouts,
        sets: sets.map((s) => s.data),
        exercises,
        body: body.map((b) => ({ id: b.id, ...b.data })).sort((a, b) => a.measured_on.localeCompare(b.measured_on)),
      };
    },
  });
}

export function useSkillTree() {
  const db = useDb();
  return useQuery({
    queryKey: progressKeys.skills,
    queryFn: async () => {
      const [exercises, edges, progress, nodes] = await Promise.all([
        exerciseMap(db),
        listHarderEdges(db),
        listRecords(db, 'user_skill_progress'),
        db.all<{ data: string }>('select data from skill_nodes'),
      ]);
      return {
        exercises,
        edges,
        progress: new Map(progress.map((p) => [p.data.exercise_id, p.data])),
        depth: new Map(
          nodes.map((n) => {
            const node = JSON.parse(n.data) as { exercise_id: string; depth: number };
            return [node.exercise_id, node.depth] as const;
          }),
        ),
      };
    },
  });
}

export function useLessonProgress() {
  const db = useDb();
  return useQuery({
    queryKey: progressKeys.lessons,
    queryFn: async () => {
      const [rows, lessons] = await Promise.all([listRecords(db, 'lesson_progress'), listLessons(db)]);
      return { byLesson: new Map(rows.map((r) => [r.data.lesson_id, r])), count: lessons.length };
    },
  });
}

/** Keeps the best quiz score for a lesson. */
export function useSaveQuiz() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { existing: { id: string; data: LessonProgress } | undefined; result: LessonProgress }) => {
      const best = input.existing && input.existing.data.best_score >= input.result.best_score
        ? { ...input.result, best_score: input.existing.data.best_score }
        : input.result;
      await saveRecord(db, 'lesson_progress', input.existing?.id ?? randomUUID(), best);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}

/** One weigh-in per day: logging again the same day replaces it. */
export function useLogWeight() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { existingId: string | undefined; stat: BodyStat }) =>
      saveRecord(db, 'body_stats', input.existingId ?? randomUUID(), input.stat),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}
