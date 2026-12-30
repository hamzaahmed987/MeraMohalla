import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { UserRole } from '@/lib/types/database';

export interface TeamUser {
  userId: string;
  email: string;
  role: UserRole;
  department: string | null;
  area: string | null;
  displayName: string | null;
  createdAt: string;
}

export const ADMIN_MIGRATION_HINT =
  'Admin roles migration is not applied yet. Run supabase/migrations/20261230000002_admin_roles.sql in the Supabase SQL Editor, then reload.';

/**
 * Registered email users merged with their profile role/area/department.
 * Caller must already have verified the admin role.
 */
export async function getTeamUsers(): Promise<{
  users: TeamUser[];
  error: string | null;
}> {
  const admin = createAdminClient();
  const [usersRes, profilesRes] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
    admin.from('profiles').select('id, role, department, area, display_name'),
  ]);

  if (profilesRes.error) {
    console.error('[getTeamUsers] Profiles error:', profilesRes.error);
    return { users: [], error: ADMIN_MIGRATION_HINT };
  }
  if (usersRes.error) {
    console.error('[getTeamUsers] List users error:', usersRes.error);
    return { users: [], error: 'Could not load registered users.' };
  }

  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const users = usersRes.data.users
    .filter((u) => Boolean(u.email))
    .map((u) => {
      const profile = profileById.get(u.id);
      return {
        userId: u.id,
        email: u.email as string,
        role: (profile?.role ?? 'citizen') as UserRole,
        department: profile?.department ?? null,
        area: profile?.area ?? null,
        displayName: profile?.display_name ?? null,
        createdAt: u.created_at,
      };
    })
    .sort((a, b) => a.email.localeCompare(b.email));

  return { users, error: null };
}
