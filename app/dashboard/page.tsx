import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { AuthorityDashboard } from '@/components/dashboard/authority-dashboard';
import { AuthoritySignInWall } from '@/components/dashboard/authority-sign-in-wall';

export const metadata: Metadata = {
  title: 'Department Desk',
  description:
    'Karachi municipal department operations console for reviewing priority slips, private evidence photos, and status updates.',
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-6">
          <h1 className="font-display text-[21px] font-bold text-[var(--ink)]">
            Department Desk is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-soft)]">
            Please try again shortly.
          </p>
        </div>
      </div>
    );
  }

  const auth = await getServerAuthContext();

  // Signed-out or non-authority visitors see a clean sign-in wall ONLY
  if (!auth || auth.role !== 'authority') {
    return <AuthoritySignInWall signedInAsCitizen={Boolean(auth)} />;
  }

  let issues: IssueRow[] = [];
  let hotspots: HotspotPairRow[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = await createClient();
    const [issuesRes, hotspotsRes] = await Promise.all([
      supabase
        .from('issues')
        .select('*')
        .order('urgency', { ascending: false })
        .order('report_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500),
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
      err instanceof Error ? err.message : 'Unable to load department queue.';
  }

  return (
    <AuthorityDashboard
      initialIssues={issues}
      initialHotspots={hotspots}
      authorityDepartment={auth.department}
      authorityEmail={auth.email}
      fetchError={fetchError}
    />
  );
}
