import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { AreaScorecardRow, HotspotPairRow } from '@/lib/types/database';
import {
  ScorecardView,
  type CompactIssue,
} from '@/components/scorecard/scorecard-view';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function ScorecardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-6">
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-5 w-5" />
              <CardTitle className="text-amber-950">
                Supabase environment variables required
              </CardTitle>
            </div>
            <CardDescription className="text-amber-900">
              Configure <code className="font-mono text-xs">.env.local</code> to
              view the Karachi Area Scorecard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/auth"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Open Account &amp; Setup →
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  let scorecard: AreaScorecardRow[] = [];
  let hotspots: HotspotPairRow[] = [];
  let issues: CompactIssue[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = await createClient();
    const [scoreRes, hotspotRes, issuesRes] = await Promise.all([
      supabase.rpc('get_area_scorecard'),
      supabase.rpc('get_hotspot_pairs'),
      supabase
        .from('issues')
        .select(
          'id, title, category, status, area, urgency, report_count, is_demo, department, created_at'
        )
        .limit(500),
    ]);

    if (scoreRes.error) {
      fetchError = scoreRes.error.message;
    } else if (scoreRes.data) {
      scorecard = scoreRes.data;
    }

    if (!hotspotRes.error && hotspotRes.data) {
      hotspots = hotspotRes.data;
    }

    if (!issuesRes.error && issuesRes.data) {
      issues = issuesRes.data;
    }
  } catch (err) {
    fetchError =
      err instanceof Error ? err.message : 'Unable to load scorecard data.';
  }

  return (
    <ScorecardView
      initialScorecard={scorecard}
      initialHotspots={hotspots}
      initialIssues={issues}
      fetchError={fetchError}
    />
  );
}
