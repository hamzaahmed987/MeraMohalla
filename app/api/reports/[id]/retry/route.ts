import { NextResponse } from 'next/server';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { runReportTriage } from '@/lib/reports/triage-service';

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

  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid report ID.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: report, error } = await admin
    .from('reports')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !report) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }

  // Ownership check: only the reporter (or an authority) can retry their pending report
  if (report.user_id !== auth.userId && auth.role !== 'authority' && auth.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  if (report.triage_state !== 'pending_triage') {
    return NextResponse.json(
      { error: `Report is already ${report.triage_state}.` },
      { status: 409 }
    );
  }

  const outcome = await runReportTriage({
    reportId: report.id,
    userId: report.user_id,
    rawText: report.raw_text,
    lat: report.lat,
    lng: report.lng,
  });

  return NextResponse.json(
    {
      reportId: report.id,
      triageState: outcome.triageState,
      linkedToExisting: outcome.linkedToExisting,
      issue: outcome.issue,
      error: outcome.error ?? null,
    },
    { status: outcome.ok ? 200 : 202 }
  );
}
