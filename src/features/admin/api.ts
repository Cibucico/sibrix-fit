import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { supabase } from '../../lib/supabase';

const StatsSchema = z.object({
  users: z.number(),
  signed_up: z.number(),
  workouts_7d: z.number(),
  bookings_upcoming: z.number(),
  slots_upcoming: z.number(),
});
const AdminBookingSchema = z.object({ id: z.uuid(), starts_at: z.string(), trainer: z.string(), email: z.string(), status: z.string() });
const TrainerRowSchema = z.object({ id: z.uuid(), name: z.string(), gym: z.string(), user_id: z.uuid().nullable(), active: z.boolean() });
const ConfigSchema = z.object({ key: z.string(), value: z.record(z.string(), z.unknown()) });

export type AdminStats = z.infer<typeof StatsSchema>;

/** True only for rows in public.admins (checked by Postgres, not the app). */
export function useIsAdmin() {
  return useQuery({
    queryKey: ['isAdmin'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      if (!supabase) return false;
      const { data, error } = await supabase.rpc('is_admin');
      return !error && data === true;
    },
  });
}

export function useAdminData() {
  return useQuery({
    queryKey: ['admin'],
    queryFn: async () => {
      if (!supabase) throw new Error('offline');
      const [stats, bookings, trainers, config] = await Promise.all([
        supabase.rpc('admin_stats'),
        supabase.rpc('admin_bookings'),
        supabase.from('trainers').select('id,name,gym,user_id,active').order('created_at'),
        supabase.from('app_config').select('key,value').order('key'),
      ]);
      const err = stats.error ?? bookings.error ?? trainers.error ?? config.error;
      if (err) throw new Error(err.message);
      return {
        stats: StatsSchema.parse(stats.data),
        bookings: z.array(AdminBookingSchema).parse(bookings.data ?? []),
        trainers: z.array(TrainerRowSchema).parse(trainers.data ?? []),
        config: z.array(ConfigSchema).parse(config.data ?? []),
      };
    },
  });
}

function useAdminMutation<T>(fn: (arg: T) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['trainer'] });
    },
  });
}

async function check(p: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await p;
  if (error) throw new Error(error.message);
}

export const useLinkTrainer = () =>
  useAdminMutation(({ trainerId, email }: { trainerId: string; email: string }) =>
    check(supabase!.rpc('admin_link_trainer', { p_trainer: trainerId, p_email: email })),
  );

export const useAddTrainer = () =>
  useAdminMutation(({ name, gym }: { name: string; gym: string }) => check(supabase!.from('trainers').insert({ name, gym })));

export const useSetTrainerActive = () =>
  useAdminMutation(({ id, active }: { id: string; active: boolean }) => check(supabase!.from('trainers').update({ active }).eq('id', id)));

export const useCancelAnyBooking = () =>
  useAdminMutation((id: string) =>
    check(supabase!.from('bookings').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', id)),
  );

export const useSetFlag = () =>
  useAdminMutation(({ key, enabled }: { key: string; enabled: boolean }) =>
    check(supabase!.from('app_config').update({ value: { enabled } }).eq('key', key)),
  );
