import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';

import { useDb } from '../../db/DbProvider';
import { qk } from '../../db/queries';
import { getRecord, listRecords, saveRecords } from '../../db/records';
import type { PlanChange, ReadinessInput } from '../../engine';
import type { PlannedItem, SetLog, WorkoutLog } from '../../lib/schemas/user';
import { useConsents, useProfile } from '../profile/hooks';
import {
  changesForWorkout,
  exerciseMap,
  finishWorkout,
  inProgressWorkout,
  loadTodayPlan,
  logSet,
  planChangeWrite,
  setLogsFor,
  startWorkout,
  updateWorkout,
} from './repo';

export const workoutKeys = {
  today: [...qk.user, 'today'] as const,
  inProgress: [...qk.user, 'inProgress'] as const,
  workout: (id: string) => [...qk.user, 'workout', id] as const,
};

/** Today's planned session (before any readiness check-in). */
export function useTodayPlan() {
  const db = useDb();
  const { data: profile } = useProfile();
  return useQuery({
    queryKey: [...workoutKeys.today, profile?.equipment.join(',')],
    queryFn: () => loadTodayPlan(db, null, profile?.equipment ?? ['none']),
  });
}

export function useInProgressWorkout() {
  const db = useDb();
  return useQuery({ queryKey: workoutKeys.inProgress, queryFn: () => inProgressWorkout(db) });
}

export function useWorkout(id: string) {
  const db = useDb();
  return useQuery({
    queryKey: workoutKeys.workout(id),
    queryFn: async () => {
      const log = await getRecord(db, 'workout_logs', id);
      if (!log) return null;
      const [sets, exercises, changes, allSets] = await Promise.all([
        setLogsFor(db, id),
        exerciseMap(db),
        changesForWorkout(db, id),
        listRecords(db, 'set_logs'),
      ]);
      return {
        log,
        sets: sets.map((s) => s.data),
        exercises,
        changes: changes.map((c) => c.data),
        /** Every set ever logged, for personal bests. */
        allSets: allSets.map((s) => s.data),
      };
    },
  });
}

export function useHasHealthConsent(): boolean {
  const { data: consents = [] } = useConsents();
  return consents.some((c) => c.data.kind === 'popia');
}

export function useStartWorkout() {
  const db = useDb();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const consent = useHasHealthConsent();
  return useMutation({
    mutationFn: (readiness: ReadinessInput | null) =>
      startWorkout(db, {
        readiness,
        storeReadiness: consent,
        equipment: profile?.equipment ?? ['none'],
        newId: randomUUID,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}

export function useLogSet(workoutId: string) {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (set: SetLog) => logSet(db, randomUUID(), set),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutKeys.workout(workoutId) }),
  });
}

export function useUpdateWorkout(workoutId: string) {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: WorkoutLog) => updateWorkout(db, workoutId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutKeys.workout(workoutId) }),
  });
}

/** Replaces one planned exercise for today and records why, atomically. */
export function useSwapExercise(workoutId: string) {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { log: WorkoutLog; plan: PlannedItem[]; change: PlanChange }) => {
      await saveRecords(db, [
        { table: 'workout_logs', id: workoutId, data: { ...input.log, plan: input.plan } },
        planChangeWrite(input.change, workoutId, randomUUID(), new Date()),
      ]);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workoutKeys.workout(workoutId) }),
  });
}

export function useFinishWorkout(workoutId: string) {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => finishWorkout(db, workoutId, randomUUID),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}

/**
 * Seconds left until `endsAt` (epoch ms), from the wall clock so it stays
 * right after the app has been in the background. Calls `onSecond` once per
 * new value (including 0). Returns null when not running.
 */
export function useCountdown(
  endsAt: number | null,
  onSecond?: (remaining: number) => void,
): number | null {
  const [left, setLeft] = useState<number | null>(null);
  const callback = useRef(onSecond);
  useEffect(() => {
    callback.current = onSecond;
  });
  useEffect(() => {
    if (endsAt === null) return;
    let last: number | null = null;
    const tick = () => {
      const r = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (r === last) return;
      last = r;
      setLeft(r);
      callback.current?.(r);
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [endsAt]);
  return endsAt === null ? null : left;
}
