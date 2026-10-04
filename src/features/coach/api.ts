import { z } from 'zod';

import { supabase } from '../../lib/supabase';

const ReplySchema = z.object({
  reply: z.string().min(1),
  remaining: z.number().int().nonnegative(),
  safety: z.enum(['urgent', 'pain', 'nutrition']).optional(),
});
export type CoachReply = z.infer<typeof ReplySchema>;

export type CoachErrorKind = 'offline' | 'dailyLimit' | 'notConfigured' | 'busy' | 'error';

export class CoachError extends Error {
  constructor(public readonly kind: CoachErrorKind) {
    super(kind);
  }
}

/** Sends one message to the coach Edge Function (the only place the AI is called). */
export async function askCoach(message: string): Promise<CoachReply> {
  if (!supabase) throw new CoachError('offline');
  const { data, error } = await supabase.functions.invoke('coach', { body: { message } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 429) throw new CoachError('dailyLimit');
    if (status === 503) throw new CoachError('busy');
    if (status === 500 || status === 404) throw new CoachError('notConfigured');
    // No status: the request never got an answer. Real offline is detected by the
    // screen from the sync status, so treat this as a (retryable) error.
    throw new CoachError('error');
  }
  const parsed = ReplySchema.safeParse(data);
  if (!parsed.success) throw new CoachError('error');
  return parsed.data;
}
