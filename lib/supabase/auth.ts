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
  /** Assigned neighborhood for councilors; null for other roles. */
  area: string | null;
  displayName: string | null;
}

/**
 * Verifies the caller via supabase.auth.getClaims() (never getSession())
 * and fetches the authoritative role + department + area from public.profiles.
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

  // area/display_name arrive with the admin-roles migration. Until it is
  // applied on the live database, fall back to the original columns so
  // existing officer sign-in keeps working.
  let profile: ProfileRow | null = null;
  const full = await supabase
    .from('profiles')
    .select('id, role, department, area, display_name')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  if (!full.error) {
    profile = full.data;
  } else {
    const legacy = await supabase
      .from('profiles')
      .select('id, role, department')
      .eq('id', userId)
      .maybeSingle<Pick<ProfileRow, 'id' | 'role' | 'department'>>();
    if (legacy.data) {
      profile = { ...legacy.data, area: null, display_name: null };
    }
  }

  return {
    userId,
    isAnonymous,
    email,
    role: profile?.role ?? 'citizen',
    department: profile?.department ?? null,
    area: profile?.area ?? null,
    displayName: profile?.display_name ?? null,
  };
}
