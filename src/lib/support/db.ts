import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Returns null (never throws) when Supabase isn't configured, so callers can carry on. */
export function db(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
export const daysAgo = (d: number) => hoursAgo(d * 24);
