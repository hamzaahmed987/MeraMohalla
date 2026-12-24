import { NextResponse } from 'next/server';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  // Verify user via getClaims() + profiles DB role (never getSession)
  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Please sign in anonymously to confirm this issue.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid issue ID.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc('confirm_issue', {
    p_issue_id: id,
    p_user_id: auth.userId,
  });

  if (error) {
    if (error.code === 'P0002') {
      return NextResponse.json({ error: 'Issue not found.' }, { status: 404 });
    }
    if (error.code === 'P0001') {
      return NextResponse.json(
        { error: 'This issue is already closed and cannot be confirmed.' },
        { status: 409 }
      );
    }
    console.error('[POST /api/issues/[id]/confirm] RPC error:', error);
    return NextResponse.json(
      { error: 'Could not confirm this issue. Please try again.' },
      { status: 500 }
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return NextResponse.json(
      { error: 'Unexpected empty response from confirmation.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      issueId: row.issue_id,
      status: row.status,
      reportCount: row.report_count,
      alreadyConfirmed: row.already_confirmed,
    },
    { status: 200 }
  );
}
