import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { IssueRow } from '@/lib/types/database';
import { TrackLookup } from '@/components/track/track-lookup';

export const metadata: Metadata = {
  title: 'Track a Report',
  description:
    'Enter your MM-KHI tracking slip number to check live repair status, days open, confirmations, and department updates.',
};

export const dynamic = 'force-dynamic';

export default async function TrackPage() {
  let sessionIssues: IssueRow[] = [];

  if (isSupabaseConfigured()) {
    try {
      const auth = await getServerAuthContext();
      if (auth) {
        const supabase = await createClient();
        const { data: ownReports } = await supabase
          .from('reports')
          .select('issue_id')
          .eq('user_id', auth.userId)
          .not('issue_id', 'is', null)
          .order('created_at', { ascending: false })
          .limit(15);

        const issueIds = Array.from(
          new Set(
            (ownReports ?? [])
              .map((r) => r.issue_id)
              .filter((id): id is string => Boolean(id))
          )
        );

        if (issueIds.length > 0) {
          const { data: matchedIssues } = await supabase
            .from('issues')
            .select('*')
            .in('id', issueIds)
            .order('created_at', { ascending: false });

          if (matchedIssues) {
            sessionIssues = matchedIssues;
          }
        }
      }
    } catch {
      sessionIssues = [];
    }
  }

  return <TrackLookup initialSessionIssues={sessionIssues} />;
}
