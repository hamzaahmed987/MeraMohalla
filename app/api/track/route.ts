import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { IssueRow, IssueStatus } from '@/lib/types/database';
import {
  formatTrackingCode,
  matchIssueByCodeOrId,
  parseTrackingQuery,
} from '@/lib/constants/tracking';

export const dynamic = 'force-dynamic';

/**
 * GET /api/track?code=MM-KHI-0009
 * Resolves a human tracking code (or UUID) to a public issue record + public status timeline.
 */
export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Register lookup is temporarily unavailable.' },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code')?.trim() ?? '';

  if (!code) {
    return NextResponse.json(
      { error: 'Please enter a tracking code such as MM-KHI-0009.' },
      { status: 400 }
    );
  }

  const parsed = parseTrackingQuery(code);
  if (!parsed.uuid && !parsed.hexTail) {
    return NextResponse.json(
      {
        error:
          'Invalid tracking code format. Use MM-KHI-XXXX (for example MM-KHI-0009).',
      },
      { status: 400 }
    );
  }

  try {
    const supabase = await createClient();
    let issue: IssueRow | null = null;

    if (parsed.uuid) {
      const { data } = await supabase
        .from('issues')
        .select('*')
        .eq('id', parsed.uuid)
        .maybeSingle();
      issue = data ?? null;
    } else if (parsed.hexTail) {
      const { data } = await supabase
        .from('issues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (data) {
        issue = matchIssueByCodeOrId(data, code);
      }
    }

    if (!issue) {
      return NextResponse.json(
        { error: 'No report found with that tracking code.' },
        { status: 404 }
      );
    }

    let timeline: Array<{
      id: number;
      status: IssueStatus;
      note: string | null;
      created_at: string;
    }> = [];

    if (process.env.SUPABASE_SECRET_KEY) {
      const admin = createAdminClient();
      const { data: historyData } = await admin
        .from('status_history')
        .select('id, status, note, created_at')
        .eq('issue_id', issue.id)
        .order('created_at', { ascending: true });
      if (historyData) {
        timeline = historyData;
      }
    }

    return NextResponse.json({
      trackingCode: formatTrackingCode(issue.id),
      issue,
      timeline,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to look up that tracking code right now.' },
      { status: 500 }
    );
  }
}
