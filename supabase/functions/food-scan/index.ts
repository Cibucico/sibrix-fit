// Food photo -> estimated calories and macros. The photo is sent here only when
// the user taps "Estimate"; it is passed to Claude and never stored.
// Secrets: ANTHROPIC_API_KEY, plus SUPABASE_URL / SUPABASE_ANON_KEY (provided).
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4';

const MODEL = 'claude-sonnet-5-5';
const DAILY_LIMIT = 20;
const MAX_BASE64 = 2_800_000; // ~2 MB jpeg

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const BodySchema = z.object({
  image: z.string().min(100).max(MAX_BASE64),
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

const ResultSchema = z.object({
  is_food: z.boolean(),
  items: z.array(
    z.object({ name: z.string(), grams: z.number(), kcal: z.number(), protein_g: z.number(), carbs_g: z.number(), fat_g: z.number() }),
  ),
  confidence: z.enum(['low', 'medium', 'high']),
  note: z.string(),
});

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_food', 'items', 'confidence', 'note'],
  properties: {
    is_food: { type: 'boolean' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g'],
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          kcal: { type: 'number' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
        },
      },
    },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    note: { type: 'string' },
  },
};

const SYSTEM = `You estimate the food in a photo for a South African fitness app's food diary.
List each distinct food or drink you can see with an estimated portion in grams, kcal, protein, carbs and fat.
Know South African foods well (pap, chakalaka, boerewors, vetkoek, bunny chow, samp and beans, biltong, Weet-Bix, Ouma rusks, amasi).
If the photo shows no food, set is_food to false and return no items.
"note" is one short, neutral sentence about what was hard to judge (e.g. hidden oil, portion depth). Never judge the meal, never give diet advice or calorie targets.`;

const anthropic = new Anthropic();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'unauthorized' });
  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: auth, error: authError } = await asUser.auth.getUser();
  if (authError || !auth.user) return json(401, { error: 'unauthorized' });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, { error: 'invalid_image' });

  // Rate limit: photo entries the user saved in the last 24 hours (RLS: own rows only).
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await asUser.from('food_entries').select('id', { count: 'exact', head: true }).eq('source', 'photo').gte('created_at', since);
  if ((count ?? 0) >= DAILY_LIMIT) return json(429, { error: 'daily_limit' });

  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: parsed.data.mediaType, data: parsed.data.image } },
            { type: 'text', text: 'Estimate the food in this photo.' },
          ],
        },
      ],
    });
    if (response.stop_reason === 'refusal') return json(422, { error: 'not_food' });
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const result = ResultSchema.safeParse(JSON.parse(text));
    if (!result.success) return json(502, { error: 'bad_result' });
    return json(200, result.data);
  } catch (error) {
    console.error('food-scan failed', error instanceof Error ? error.message : error);
    return json(503, { error: 'busy' });
  }
});
