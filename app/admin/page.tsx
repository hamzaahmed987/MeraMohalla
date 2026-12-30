import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isStaffRole } from '@/lib/constants/roles';
import { AdminPanel } from '@/app/admin/admin-panel';
import { AdminSignInWall } from '@/app/admin/admin-sign-in-wall';
import { getTeamUsers, type TeamUser } from '@/lib/admin/team-users';
import { getAdminQueue } from '@/lib/admin/queue';

export const metadata: Metadata = {
  title: 'Admin Panel',
  description:
    'MeraMohalla admin panel for admins, area councilors, and department officers to see where Karachi issues are and stamp status updates.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-hairline bg-surface p-6">
          <h1 className="font-display text-[21px] font-bold text-ink tracking-[-.03em]">
            Admin Panel is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-body">
            Please try again shortly.
          </p>
        </div>
      </div>
    );
  }

  const auth = await getServerAuthContext();

  // Signed-out or resident visitors see the staff sign-in wall only.
  if (!auth || !isStaffRole(auth.role)) {
    return <AdminSignInWall signedInAsCitizen={Boolean(auth)} />;
  }

  // Server seed (Vizara pattern): first screen renders with data, SWR
  // revalidates in the browser through /api/admin/issues.
  const { issues, hotspots, fetchError } = await getAdminQueue(auth);

  // Real photo counts per issue + who the councilor of each area is.
  const photoCounts: Record<string, number> = {};
  const councilorsByArea: Record<string, string> = {};
  if (process.env.SUPABASE_SECRET_KEY && issues.length > 0) {
    try {
      const { createAdminClient } = await import('@/lib/supabase/admin');
      const admin = createAdminClient();
      const [photoRes, councilorRes] = await Promise.all([
        admin
          .from('reports')
          .select('issue_id')
          .not('photo_path', 'is', null)
          .in(
            'issue_id',
            issues.map((i) => i.id)
          )
          .limit(2000),
        admin
          .from('profiles')
          .select('area, display_name')
          .eq('role', 'councilor')
          .not('area', 'is', null),
      ]);
      for (const row of photoRes.data ?? []) {
        if (row.issue_id) {
          photoCounts[row.issue_id] = (photoCounts[row.issue_id] ?? 0) + 1;
        }
      }
      // Pre-migration databases have no area column: councilorRes errors
      // and this simply stays empty.
      for (const row of councilorRes.data ?? []) {
        if (row.area && !councilorsByArea[row.area]) {
          councilorsByArea[row.area] = row.display_name ?? 'Area Councilor';
        }
      }
    } catch {
      // Photo counts / councilor names are enhancements, never blockers.
    }
  }

  let teamUsers: TeamUser[] = [];
  let teamError: string | null = null;
  if (auth.role === 'admin' && process.env.SUPABASE_SECRET_KEY) {
    const team = await getTeamUsers();
    teamUsers = team.users;
    teamError = team.error;
  }

  return (
    <AdminPanel
      initialIssues={issues}
      initialHotspots={hotspots}
      auth={{
        userId: auth.userId,
        email: auth.email,
        role: auth.role,
        department: auth.department,
        area: auth.area,
        displayName: auth.displayName,
      }}
      fetchError={fetchError}
      teamUsers={teamUsers}
      teamError={teamError}
      photoCounts={photoCounts}
      councilorsByArea={councilorsByArea}
    />
  );
}
