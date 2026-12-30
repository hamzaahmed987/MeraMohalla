import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/types/database';
import { getSecretSupabaseEnv } from './env';

/**
 * Server-only Supabase admin client using SUPABASE_SECRET_KEY (sb_secret_...).
 * Bypasses RLS for controlled server routes after explicit auth + role verification.
 */
export function createAdminClient() {
  const { url, secretKey } = getSecretSupabaseEnv();
  return createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

// Vizara naming: serviceDb() is the service-role Supabase client (server only).
export const serviceDb = createAdminClient;
