import * as React from 'react';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { IssuesMapExplorer } from '@/components/map/issues-map-explorer';
import { RegisterPageSkeleton } from '@/components/ui/skeleton-register';

export const metadata: Metadata = {
  title: 'Karachi Live Civic Map & Register',
  description:
    'Gali ka masla, sab ke saamne. Browse open manholes, dead streetlights, broken roads, garbage, and street safety reports across Karachi on the live register.',
};

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] p-6 shadow-[2px_2px_0_rgba(26,29,26,0.12)]">
          <h1 className="font-display text-[21px] font-bold text-[var(--ink)]">
            Live civic register is currently unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-soft)]">
            Please try again shortly. For urgent emergencies in Karachi, call
            Police 15 or Rescue 1122.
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

    const [issuesResult, hotspotsResult] = await Promise.all([
      supabase
        .from('issues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
      supabase.rpc('get_hotspot_pairs'),
    ]);

    if (issuesResult.error) {
      fetchError = issuesResult.error.message;
    } else if (issuesResult.data) {
      issues = issuesResult.data;
    }

    if (!hotspotsResult.error && hotspotsResult.data) {
      hotspots = hotspotsResult.data;
    }
  } catch (error) {
    fetchError =
      error instanceof Error
        ? error.message
        : 'Unable to load the live civic register right now.';
  }

  return (
    <React.Suspense fallback={<RegisterPageSkeleton />}>
      <IssuesMapExplorer
        initialIssues={issues}
        initialHotspots={hotspots}
        fetchError={fetchError}
      />
    </React.Suspense>
  );
}
