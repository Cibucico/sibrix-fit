import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useDb } from '../../db/DbProvider';
import { qk } from '../../db/queries';
import { getRecord, listRecords, saveRecord, saveRecords, type RecordWrite } from '../../db/records';
import type { Profile } from '../../lib/schemas/user';

export const userKeys = {
  profile: [...qk.user, 'profile'] as const,
  activeProgramme: [...qk.user, 'activeProgramme'] as const,
  consents: [...qk.user, 'consents'] as const,
};

export function useProfile() {
  const db = useDb();
  return useQuery({ queryKey: userKeys.profile, queryFn: () => getRecord(db, 'profiles', 'me') });
}

export function useActiveProgramme() {
  const db = useDb();
  return useQuery({
    queryKey: userKeys.activeProgramme,
    queryFn: async () =>
      (await listRecords(db, 'user_programmes')).find((r) => r.data.status === 'active') ?? null,
  });
}

export function useConsents() {
  const db = useDb();
  return useQuery({ queryKey: userKeys.consents, queryFn: () => listRecords(db, 'consents') });
}

/** Saves a batch of user records locally (queued for sync) and refreshes user queries. */
export function useSaveRecords() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (writes: RecordWrite[]) => saveRecords(db, writes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}

export function useUpdateProfile() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Profile>) => {
      const current = await getRecord(db, 'profiles', 'me');
      if (!current) throw new Error('No profile yet');
      await saveRecord(db, 'profiles', 'me', { ...current, ...patch });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.user }),
  });
}
