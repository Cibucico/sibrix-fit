// On native, give supabase-js a persistent localStorage backed by SQLite
// (the browser already has one). Must load before the client is created.
import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

// Only PUBLIC values: the URL and the anon/publishable key, which RLS protects.
const EnvSchema = z.object({
  url: z.url(),
  anonKey: z.string().min(20),
});

const env = EnvSchema.safeParse({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

if (!env.success && __DEV__) {
  console.warn('Supabase is not configured (.env missing or invalid). Running offline-only.');
}

/** null when the build has no Supabase config: the app then runs fully on-device. */
export const supabase: SupabaseClient | null = env.success
  ? createClient(env.data.url, env.data.anonKey, {
      auth: {
        storage: globalThis.localStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/**
 * Returns the current user id, creating an anonymous guest account the first
 * time. Returns null when Supabase is not configured or the device is offline.
 */
export async function ensureUserId(client: SupabaseClient): Promise<string | null> {
  const { data } = await client.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signedIn, error } = await client.auth.signInAnonymously();
  if (error) {
    console.warn('Anonymous sign-in failed', error.message);
    return null;
  }
  return signedIn.user?.id ?? null;
}
