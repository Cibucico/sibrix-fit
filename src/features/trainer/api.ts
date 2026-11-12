import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { ensureUserId, supabase } from '../../lib/supabase';
import { type BookingErrorKind, bookingErrorKind } from './logic';

const TrainerSchema = z.object({ id: z.uuid(), user_id: z.uuid().nullable(), name: z.string(), bio: z.string(), gym: z.string() });
const SlotSchema = z.object({
  id: z.uuid(),
  trainer_id: z.uuid(),
  starts_at: z.string(),
  minutes: z.number().int(),
  capacity: z.number().int(),
  location: z.string(),
  spots_left: z.number().int(),
});
const BookingSchema = z.object({
  id: z.uuid(),
  slot_id: z.uuid(),
  user_id: z.uuid(),
  status: z.enum(['booked', 'cancelled']),
  slot: z.object({ starts_at: z.string(), minutes: z.number().int(), location: z.string() }),
});

export type Trainer = z.infer<typeof TrainerSchema>;
export type Slot = z.infer<typeof SlotSchema>;
export type Booking = z.infer<typeof BookingSchema>;

export class BookingError extends Error {
  constructor(public readonly kind: BookingErrorKind) {
    super(kind);
  }
}

function client() {
  if (!supabase) throw new BookingError('offline');
  return supabase;
}

export type TrainerData = { trainer: Trainer; slots: Slot[]; mine: Booking[]; me: string | null; isTrainer: boolean };

async function loadTrainer(): Promise<TrainerData | null> {
  const c = client();
  const me = await ensureUserId(c);
  if (!me) throw new BookingError('offline');
  const t = await c.from('trainers').select('id,user_id,name,bio,gym').eq('active', true).order('created_at').limit(1).maybeSingle();
  if (t.error) throw new BookingError('error');
  if (!t.data) return null;
  const trainer = TrainerSchema.parse(t.data);
  const s = await c
    .from('trainer_slots')
    .select('id,trainer_id,starts_at,minutes,capacity,location')
    .eq('trainer_id', trainer.id)
    .gt('starts_at', new Date().toISOString())
    .order('starts_at')
    .limit(60);
  if (s.error) throw new BookingError('error');
  const slots = await Promise.all(
    (s.data ?? []).map(async (row) => {
      const left = await c.rpc('slot_spots_left', { p_slot: row.id });
      return SlotSchema.parse({ ...row, spots_left: typeof left.data === 'number' ? left.data : 0 });
    }),
  );
  const b = await c
    .from('bookings')
    .select('id,slot_id,user_id,status,slot:trainer_slots(starts_at,minutes,location)')
    .eq('user_id', me)
    .eq('status', 'booked');
  if (b.error) throw new BookingError('error');
  const mine = z.array(BookingSchema).parse(b.data ?? []);
  return { trainer, slots, mine, me, isTrainer: trainer.user_id === me };
}

export function useTrainer() {
  return useQuery({ queryKey: ['trainer'], queryFn: loadTrainer, retry: 1 });
}

function useTrainerMutation<T>(fn: (arg: T) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: ['trainer'] }) });
}

export function useBookSlot() {
  return useTrainerMutation(async (slotId: string) => {
    const { error } = await client().rpc('book_slot', { p_slot: slotId });
    if (error) throw new BookingError(bookingErrorKind(error.message));
  });
}

export function useCancelBooking() {
  return useTrainerMutation(async (bookingId: string) => {
    const { error } = await client().rpc('cancel_booking', { p_booking: bookingId });
    if (error) throw new BookingError(bookingErrorKind(error.message));
  });
}

/** Trainer only (RLS checks it): add a slot. */
export function useAddSlot() {
  return useTrainerMutation(async (slot: { trainer_id: string; starts_at: string; minutes: number; capacity: number; location: string }) => {
    const { error } = await client().from('trainer_slots').insert(slot);
    if (error) throw new BookingError('error');
  });
}

export function useDeleteSlot() {
  return useTrainerMutation(async (slotId: string) => {
    const { error } = await client().from('trainer_slots').delete().eq('id', slotId);
    if (error) throw new BookingError('error');
  });
}
