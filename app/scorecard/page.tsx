import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { ScorecardView } from '@/app/scorecard/scorecard-view';

export const metadata: Metadata = {
  title: 'Karachi City Stats & Department Ledger',
  description:
    'Sortable Karachi civic scorecard comparing open backlog, resolved reports, median days to fix, oldest open slips, and 7-day activity by department and area.',
};

export const dynamic = 'force-dynamic';

function getServerTimestampMs(): number {
  return new Date().getTime();
}

export default async function ScorecardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-3xl border border-hairline bg-surface p-8 shadow-panel">
          <h1 className="font-display text-[21px] font-bold text-ink tracking-[-.03em]">
            City Stats ledger is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-body">
            Please try again shortly.
          </p>
        </div>
      </div>
    );
  }

  let issues: IssueRow[] = [];
  let hotspots: HotspotPairRow[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = await createClient();
    const [issuesRes, hotspotRes] = await Promise.all([
      supabase
        .from('issues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase.rpc('get_hotspot_pairs'),
    ]);

    if (issuesRes.error) {
      fetchError = issuesRes.error.message;
    } else if (issuesRes.data) {
      issues = issuesRes.data;
    }

    if (!hotspotRes.error && hotspotRes.data) {
      hotspots = hotspotRes.data;
    }
  } catch (err) {
    fetchError =
      err instanceof Error ? err.message : 'Unable to load city stats.';
  }

  const referenceNowMs = getServerTimestampMs();

  return (
    <ScorecardView
      initialIssues={issues}
      initialHotspots={hotspots}
      fetchError={fetchError}
      referenceNowMs={referenceNowMs}
    />
  );
}
