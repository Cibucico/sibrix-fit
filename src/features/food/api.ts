import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { ensureUserId, supabase } from '../../lib/supabase';

export const FoodItemSchema = z.object({
  name: z.string(),
  grams: z.number(),
  kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
});
export type FoodItem = z.infer<typeof FoodItemSchema>;

const ScanSchema = z.object({
  is_food: z.boolean(),
  items: z.array(FoodItemSchema),
  confidence: z.enum(['low', 'medium', 'high']),
  note: z.string(),
});
export type ScanResult = z.infer<typeof ScanSchema>;

const EntrySchema = FoodItemSchema.extend({
  id: z.uuid(),
  eaten_at: z.string(),
  source: z.enum(['photo', 'barcode', 'manual']),
  grams: z.number().nullable(),
});
export type FoodEntry = z.infer<typeof EntrySchema>;

export type FoodErrorKind = 'offline' | 'dailyLimit' | 'notFood' | 'notFound' | 'error';
export class FoodError extends Error {
  constructor(public readonly kind: FoodErrorKind) {
    super(kind);
  }
}

function client() {
  if (!supabase) throw new FoodError('offline');
  return supabase;
}

/** Start of today in SA time, as an ISO string. */
function todayStart(): string {
  const ymd = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
  return new Date(`${ymd}T00:00:00+02:00`).toISOString();
}

export function useTodayFood() {
  return useQuery({
    queryKey: ['food', 'today'],
    queryFn: async () => {
      const c = client();
      if (!(await ensureUserId(c))) throw new FoodError('offline');
      const { data, error } = await c
        .from('food_entries')
        .select('id,eaten_at,name,grams,kcal,protein_g,carbs_g,fat_g,source')
        .gte('eaten_at', todayStart())
        .order('eaten_at', { ascending: false });
      if (error) throw new FoodError('error');
      return z.array(EntrySchema).parse(data ?? []);
    },
  });
}

/** Sends one photo to the food-scan Edge Function (the photo is not stored). */
export async function scanPhoto(base64: string, mediaType: string): Promise<ScanResult> {
  const c = client();
  if (!(await ensureUserId(c))) throw new FoodError('offline');
  const { data, error } = await c.functions.invoke('food-scan', { body: { image: base64, mediaType } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 429) throw new FoodError('dailyLimit');
    if (status === 422) throw new FoodError('notFood');
    throw new FoodError('error');
  }
  const parsed = ScanSchema.safeParse(data);
  if (!parsed.success) throw new FoodError('error');
  if (!parsed.data.is_food || parsed.data.items.length === 0) throw new FoodError('notFood');
  return parsed.data;
}

const OffSchema = z.object({
  status: z.number(),
  product: z
    .object({
      product_name: z.string().optional(),
      nutriments: z
        .object({
          'energy-kcal_100g': z.number().optional(),
          proteins_100g: z.number().optional(),
          carbohydrates_100g: z.number().optional(),
          fat_100g: z.number().optional(),
        })
        .optional(),
      serving_quantity: z.union([z.number(), z.string()]).optional(),
    })
    .optional(),
});

/** Looks a barcode up on Open Food Facts (free, open data). Values per serving, or per 100 g. */
export async function lookupBarcode(code: string): Promise<FoodItem> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) throw new FoodError('notFound');
  let json: unknown;
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,nutriments,serving_quantity`);
    json = await res.json();
  } catch {
    throw new FoodError('offline');
  }
  const parsed = OffSchema.safeParse(json);
  const p = parsed.success ? parsed.data.product : undefined;
  const n = p?.nutriments;
  if (!parsed.success || parsed.data.status !== 1 || !p || n?.['energy-kcal_100g'] === undefined) throw new FoodError('notFound');
  const grams = Number(p.serving_quantity) > 0 ? Number(p.serving_quantity) : 100;
  const f = grams / 100;
  const r = (v: number | undefined) => Math.round((v ?? 0) * f * 10) / 10;
  return { name: p.product_name || clean, grams, kcal: Math.round(n['energy-kcal_100g'] * f), protein_g: r(n.proteins_100g), carbs_g: r(n.carbohydrates_100g), fat_g: r(n.fat_100g) };
}

export function useAddFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ items, source, barcode }: { items: FoodItem[]; source: FoodEntry['source']; barcode?: string }) => {
      const c = client();
      if (!(await ensureUserId(c))) throw new FoodError('offline');
      const { error } = await c.from('food_entries').insert(items.map((i) => ({ ...i, source, barcode: barcode ?? null })));
      if (error) throw new FoodError('error');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['food'] }),
  });
}

export function useDeleteFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client().from('food_entries').delete().eq('id', id);
      if (error) throw new FoodError('error');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['food'] }),
  });
}

/** Sum of a list of foods. */
export function totals(items: readonly Pick<FoodItem, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>[]) {
  return items.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, protein_g: t.protein_g + i.protein_g, carbs_g: t.carbs_g + i.carbs_g, fat_g: t.fat_g + i.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}
