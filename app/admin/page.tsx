import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { isStaffRole } from '@/lib/constants/roles';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { AdminPanel } from '@/components/admin/admin-panel';
import { AdminSignInWall } from '@/components/admin/admin-sign-in-wall';
import { getTeamUsers, type TeamUser } from '@/lib/admin/team-users';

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
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-6">
          <h1 className="font-display text-[21px] font-bold text-[var(--ink)]">
            Admin Panel is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-soft)]">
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

  let issues: IssueRow[] = [];
  let hotspots: HotspotPairRow[] = [];
  let fetchError: string | null = null;

  // Councilors are scoped server-side to their assigned area. With no
  // area assigned they get an empty queue plus an in-panel notice.
  const councilorWithoutArea = auth.role === 'councilor' && !auth.area;

  if (!councilorWithoutArea) {
    try {
      const supabase = await createClient();
      let issuesQuery = supabase
        .from('issues')
        .select('*')
        .order('urgency', { ascending: false })
        .order('report_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500);

      if (auth.role === 'councilor' && auth.area) {
        issuesQuery = issuesQuery.eq('area', auth.area);
      }

      const [issuesRes, hotspotsRes] = await Promise.all([
        issuesQuery,
        supabase.rpc('get_hotspot_pairs'),
      ]);

      if (issuesRes.error) {
        fetchError = issuesRes.error.message;
      } else if (issuesRes.data) {
        issues = issuesRes.data;
      }

      if (!hotspotsRes.error && hotspotsRes.data) {
        hotspots = hotspotsRes.data;
      }
    } catch (err) {
      fetchError =
        err instanceof Error ? err.message : 'Unable to load admin queue.';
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
    />
  );
}
