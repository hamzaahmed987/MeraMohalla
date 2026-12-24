import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { IssuesMapExplorer } from '@/components/map/issues-map-explorer';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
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
              Add your Supabase credentials to{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                .env.local
              </code>{' '}
              and restart the server to load the live Karachi civic map.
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
        : 'Unexpected error loading issues from Supabase.';
  }

  return (
    <IssuesMapExplorer
      initialIssues={issues}
      initialHotspots={hotspots}
      fetchError={fetchError}
    />
  );
}
