import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { canUpdateIssue, isStaffRole, ROLE_LABELS } from '@/lib/constants/roles';

export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'in_progress', 'fixed', 'rejected']),
  note: z
    .string()
    .trim()
    .max(500, 'Note must be 500 characters or fewer.')
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503 }
    );
  }

  // 1. Verify caller via getClaims() + authoritative role from public.profiles
  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }

  if (!isStaffRole(auth.role)) {
    return NextResponse.json(
      {
        error:
          'Forbidden: only admin, councilor, or department officer accounts can update issue status.',
      },
      { status: 403 }
    );
  }

  // 2. Validate ID and JSON payload
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid issue ID.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid status update.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // 3. Load existing issue
  const { data: existing, error: fetchError } = await admin
    .from('issues')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Issue not found.' }, { status: 404 });
  }

  // Councilors may only act inside their assigned area.
  if (!canUpdateIssue(auth.role, auth.area, existing.area)) {
    return NextResponse.json(
      {
        error: auth.area
          ? `Forbidden: this issue is in ${existing.area}, outside your assigned area (${auth.area}).`
          : 'Forbidden: no area is assigned to your councilor account yet. Ask an admin to assign your area.',
      },
      { status: 403 }
    );
  }

  const nextStatus = parsed.data.status;
  const cleanNote = parsed.data.note?.trim() || null;

  // Preserve original resolved_at if already fixed; clear if reopened
  const nextResolvedAt =
    nextStatus === 'fixed'
      ? existing.resolved_at ?? new Date().toISOString()
      : null;

  // 4. Update public.issues (triggers Supabase Realtime broadcast)
  const { data: updatedIssue, error: updateError } = await admin
    .from('issues')
    .update({
      status: nextStatus,
      resolved_at: nextResolvedAt,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (updateError || !updatedIssue) {
    console.error('[PATCH /api/issues/[id]/status] Update error:', updateError);
    return NextResponse.json(
      { error: 'Could not update issue status.' },
      { status: 500 }
    );
  }

  // 5. Append status_history audit entry
  const historyNote =
    cleanNote ??
    `Status updated to ${nextStatus.replace('_', ' ')} by ${ROLE_LABELS[auth.role]}${auth.role === 'councilor' && auth.area ? ` (${auth.area})` : auth.department ? ` (${auth.department})` : ''}.`;

  const { data: historyEntry, error: historyError } = await admin
    .from('status_history')
    .insert({
      issue_id: id,
      status: nextStatus,
      note: historyNote,
      changed_by: auth.userId,
    })
    .select('id, issue_id, status, note, created_at')
    .single();

  if (historyError) {
    console.error(
      '[PATCH /api/issues/[id]/status] History insert error:',
      historyError
    );
  }

  return NextResponse.json(
    {
      issue: updatedIssue,
      historyEntry: historyEntry ?? null,
    },
    { status: 200 }
  );
}
