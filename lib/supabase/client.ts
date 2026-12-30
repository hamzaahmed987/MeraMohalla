import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/lib/types/database';
import { getPublicSupabaseEnv } from './env';

export function createClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}

// Vizara naming: browserDb() is the browser Supabase client.
export const browserDb = createClient;
