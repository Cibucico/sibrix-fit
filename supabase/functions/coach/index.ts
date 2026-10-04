// Sibrix Fit AI coach. The ONLY place the Anthropic API is called (CLAUDE.md).
// Secrets: ANTHROPIC_API_KEY (set with `supabase secrets set`), plus the
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY Supabase provides.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4';

import {
  type CoachContext,
  DAILY_LIMIT,
  detectRedFlag,
  MAX_MESSAGE_CHARS,
  renderContext,
  SAFE_REPLIES,
  SYSTEM_PROMPT,
} from './safety.ts';

const MODEL = 'claude-sonnet-5-5';
const HISTORY_TURNS = 10;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const BodySchema = z.object({ message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS) });

const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // The caller's own JWT: every read below goes through RLS as that user.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'unauthorized' });
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: auth, error: authError } = await asUser.auth.getUser();
  if (authError || !auth.user) return json(401, { error: 'unauthorized' });
  const userId = auth.user.id;

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, { error: 'invalid_message' });
  const message = parsed.data.message;

  // Only the service role may write assistant messages (RLS blocks users from doing it).
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Rate limit: user messages in the last 24 hours.
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await asUser
    .from('coach_messages')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'user')
    .gte('created_at', since);
  const used = count ?? 0;
  if (used >= DAILY_LIMIT) return json(429, { error: 'daily_limit', limit: DAILY_LIMIT, remaining: 0 });

  const save = async (role: 'user' | 'assistant', content: string) => {
    const { error } = await admin
      .from('coach_messages')
      .insert({ id: crypto.randomUUID(), user_id: userId, role, content });
    if (error) console.error('coach_messages insert failed', error.message);
  };

  // Red flags never reach the model: answer with a fixed, safe referral.
  const flag = detectRedFlag(message);
  if (flag) {
    await save('user', message);
    await save('assistant', SAFE_REPLIES[flag]);
    return json(200, { reply: SAFE_REPLIES[flag], safety: flag, remaining: DAILY_LIMIT - used - 1 });
  }

  const context = await loadContext(asUser);
  const { data: historyRows } = await asUser
    .from('coach_messages')
    .select('role, content')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(HISTORY_TURNS);
  const history: Anthropic.Beta.BetaMessageParam[] = (historyRows ?? [])
    .reverse()
    .map((r: { role: 'user' | 'assistant'; content: string }) => ({ role: r.role, content: r.content }));
  // The API needs the conversation to start with a user turn.
  while (history[0]?.role === 'assistant') history.shift();

  let reply: string;
  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      // Chat: low effort keeps replies quick and cheap.
      output_config: { effort: 'low' },
      // On a safety decline, the API retries on a fallback model in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [
        // Identical for every user and request -> cached.
        { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        // Per-user data comes after the cache breakpoint.
        { type: 'text', text: renderContext(context) },
      ],
      messages: [...history, { role: 'user', content: message }],
    });

    if (response.stop_reason === 'refusal') {
      reply = SAFE_REPLIES.pain;
    } else {
      reply = response.content
        .flatMap((b) => (b.type === 'text' ? [b.text] : []))
        .join('\n')
        .trim();
      if (!reply) reply = "Sorry, I couldn't come up with an answer. Please try asking another way.";
    }
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json(503, { error: 'busy' });
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic key missing or invalid');
      return json(500, { error: 'not_configured' });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${error.status}`, error.message);
      return json(502, { error: 'upstream' });
    }
    console.error('coach failed', error);
    return json(500, { error: 'internal' });
  }

  await save('user', message);
  await save('assistant', reply);
  return json(200, { reply, remaining: DAILY_LIMIT - used - 1 });
});


/** What the coach knows about the user, read as that user (RLS applies). */
async function loadContext(db: SupabaseClient): Promise<CoachContext> {
  const [{ data: profile }, { data: screen }, { data: workouts }, { data: changes }] = await Promise.all([
    db.from('profiles')
      .select('goal, level, days_per_week, session_minutes, equipment, injuries, language')
      .maybeSingle(),
    db.from('health_screens').select('flagged').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('workout_logs')
      .select('id, started_at')
      .eq('status', 'completed')
      .order('started_at', { ascending: false })
      .limit(5),
    db.from('plan_changes')
      .select('created_at, reason_key, reason_params')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const ids = (workouts ?? []).map((w: { id: string }) => w.id);
  const { data: sets } = ids.length
    ? await db.from('set_logs').select('workout_log_id, exercise_id, completed').in('workout_log_id', ids)
    : { data: [] };
  const exerciseIds = [...new Set((sets ?? []).map((s: { exercise_id: string }) => s.exercise_id))];
  const { data: names } = exerciseIds.length
    ? await db.from('exercises').select('id, name').in('id', exerciseIds)
    : { data: [] };
  const nameOf = new Map((names ?? []).map((n: { id: string; name: string }) => [n.id, n.name]));

  return {
    profile: profile ?? null,
    healthFlagged: screen?.flagged === true,
    recentWorkouts: (workouts ?? []).map((w: { id: string; started_at: string }) => {
      const mine = (sets ?? []).filter((s: { workout_log_id: string; completed: boolean }) => s.workout_log_id === w.id && s.completed);
      return {
        date: w.started_at.slice(0, 10),
        sets: mine.length,
        exercises: [...new Set(mine.map((s: { exercise_id: string }) => nameOf.get(s.exercise_id) ?? 'exercise'))],
      };
    }),
    planChanges: (changes ?? []).map((c: { created_at: string; reason_key: string; reason_params: Record<string, unknown> }) => ({
      date: c.created_at.slice(0, 10),
      reason_key: c.reason_key,
      reason_params: c.reason_params,
    })),
  };
}
