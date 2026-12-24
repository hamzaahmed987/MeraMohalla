import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { ProfileRow, UserRole } from '@/lib/types/database';

export interface AuthContext {
  userId: string;
  isAnonymous: boolean;
  email: string | null;
  role: UserRole;
  department: string | null;
}

/**
 * Verifies the caller via supabase.auth.getClaims() (never getSession())
 * and fetches the authoritative role + department from public.profiles.
 */
export async function getServerAuthContext(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) {
    return null;
  }

  const claims = claimsData.claims;
  const userId = claims.sub;
  const isAnonymous = Boolean(claims.is_anonymous);
  const email = typeof claims.email === 'string' ? claims.email : null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, department')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  return {
    userId,
    isAnonymous,
    email,
    role: profile?.role ?? 'citizen',
    department: profile?.department ?? null,
  };
}
