import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { useDb } from '../../db/DbProvider';
import { getMeta, setMeta } from '../../db/schema';
import { APP_CONFIG_KEY } from '../../db/sync/engine';
import type { DemoGender } from '../../demo/characters';

const FormCoachConfigSchema = z.object({ enabled: z.boolean() });
const BETA_FORM_COACH = 'beta_form_coach';

/** Remote flags, as last synced. Defaults are used offline before the first sync. */
export function useAppConfig() {
  const db = useDb();
  return useQuery({
    queryKey: ['settings', 'appConfig'],
    queryFn: async () => {
      const raw = await getMeta(db, APP_CONFIG_KEY);
      let parsed: Record<string, unknown> = {};
      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        parsed = {};
      }
      const formCoach = FormCoachConfigSchema.safeParse(parsed.form_coach);
      return { formCoachEnabled: formCoach.success ? formCoach.data.enabled : true };
    },
  });
}

/** This device's opt-in to the camera form coach beta (a local setting, never synced). */
export function useBetaFormCoach() {
  const db = useDb();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['settings', BETA_FORM_COACH],
    queryFn: async () => (await getMeta(db, BETA_FORM_COACH)) === '1',
  });
  const mutation = useMutation({
    mutationFn: (on: boolean) => setMeta(db, BETA_FORM_COACH, on ? '1' : '0'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings', BETA_FORM_COACH] }),
  });
  return { enabled: query.data ?? false, set: mutation.mutate };
}

const DEMO_GENDER = 'demo_gender';

/** Which coach demonstrates the exercises (a local setting, never synced). */
export function useDemoGender() {
  const db = useDb();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['settings', DEMO_GENDER],
    queryFn: async (): Promise<DemoGender> => ((await getMeta(db, DEMO_GENDER)) === 'male' ? 'male' : 'female'),
  });
  const mutation = useMutation({
    mutationFn: (gender: DemoGender) => setMeta(db, DEMO_GENDER, gender),
    onMutate: (gender) => queryClient.setQueryData(['settings', DEMO_GENDER], gender),
  });
  return { gender: query.data ?? 'female', set: mutation.mutate };
}

const WELCOME_SEEN = 'welcome_seen';

/** Whether this device has seen the first-launch welcome (then the app opens straight to Today). */
export function useWelcomeSeen() {
  const db = useDb();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['settings', WELCOME_SEEN],
    queryFn: async () => (await getMeta(db, WELCOME_SEEN)) === '1',
  });
  const mutation = useMutation({
    mutationFn: () => setMeta(db, WELCOME_SEEN, '1'),
    onMutate: () => queryClient.setQueryData(['settings', WELCOME_SEEN], true),
  });
  return { seen: query.data, isPending: query.isPending, markSeen: mutation.mutateAsync };
}
