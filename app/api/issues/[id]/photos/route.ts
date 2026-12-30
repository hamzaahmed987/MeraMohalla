import { NextResponse } from 'next/server';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SIGNED_URL_TTL_SECONDS = 120; // Short-lived 2-minute signed URLs

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  // Strictly verify caller via getClaims() + profiles role
  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Authentication required to view private report photos.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid issue ID.' }, { status: 400 });
  }

  const admin = createAdminClient();
  let query = admin
    .from('reports')
    .select('id, user_id, photo_path, created_at')
    .eq('issue_id', id)
    .not('photo_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(10);

  // Citizens see only their own photo(s). Admins/officers inspect all;
  // councilors inspect all photos only for issues in their assigned area.
  let canInspectAll = auth.role === 'admin' || auth.role === 'authority';
  if (auth.role === 'councilor' && auth.area) {
    const { data: issueRow } = await admin
      .from('issues')
      .select('area')
      .eq('id', id)
      .maybeSingle();
    canInspectAll = issueRow?.area === auth.area;
  }
  if (!canInspectAll) {
    query = query.eq('user_id', auth.userId);
  }

  const { data: rows, error } = await query;
  if (error) {
    console.error('[GET /api/issues/[id]/photos] Query error:', error);
    return NextResponse.json(
      { error: 'Could not load photo metadata.' },
      { status: 500 }
    );
  }

  const signedPhotos: Array<{
    reportId: string;
    signedUrl: string;
    createdAt: string;
    isOwn: boolean;
  }> = [];

  for (const row of rows ?? []) {
    if (!row.photo_path) continue;
    const { data: signed, error: signError } = await admin.storage
      .from('report-photos')
      .createSignedUrl(row.photo_path, SIGNED_URL_TTL_SECONDS);

    if (!signError && signed?.signedUrl) {
      signedPhotos.push({
        reportId: row.id,
        signedUrl: signed.signedUrl,
        createdAt: row.created_at,
        isOwn: row.user_id === auth.userId,
      });
    }
  }

  return NextResponse.json(
    {
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      photos: signedPhotos,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
      },
    }
  );
}
