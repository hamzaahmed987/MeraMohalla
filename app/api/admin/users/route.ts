import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { KARACHI_AREAS } from '@/lib/constants/karachi-areas';
import { ADMIN_MIGRATION_HINT, getTeamUsers } from '@/lib/admin/team-users';

export const dynamic = 'force-dynamic';

const MIGRATION_HINT = ADMIN_MIGRATION_HINT;

async function requireAdmin() {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY) {
    return {
      error: NextResponse.json(
        { error: 'Supabase is not fully configured.' },
        { status: 503 }
      ),
      auth: null,
    };
  }
  const auth = await getServerAuthContext();
  if (!auth) {
    return {
      error: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 }
      ),
      auth: null,
    };
  }
  if (auth.role !== 'admin') {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: only admins can manage team roles.' },
        { status: 403 }
      ),
      auth: null,
    };
  }
  return { error: null, auth };
}

/** Admin-only: registered users with their role / area / department. */
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const { users, error: loadError } = await getTeamUsers();
  if (loadError) {
    return NextResponse.json(
      { error: loadError },
      { status: loadError === MIGRATION_HINT ? 503 : 500 }
    );
  }
  return NextResponse.json({ users }, { status: 200 });
}

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['citizen', 'councilor', 'authority', 'admin']),
  area: z.string().trim().max(80).nullable().optional(),
  department: z
    .enum(['all', 'police', 'roads', 'power', 'water_sewerage', 'sanitation'])
    .nullable()
    .optional(),
  displayName: z.string().trim().max(80).nullable().optional(),
});

/** Admin-only: assign a role (+ councilor area / officer department). */
export async function PATCH(request: NextRequest) {
  const { error, auth } = await requireAdmin();
  if (error || !auth) return error!;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid role update.' },
      { status: 400 }
    );
  }

  const { userId, role } = parsed.data;

  // An admin cannot demote themselves and lock everyone out.
  if (userId === auth.userId && role !== 'admin') {
    return NextResponse.json(
      { error: 'You cannot remove your own admin role.' },
      { status: 400 }
    );
  }

  const knownAreas = new Set<string>(KARACHI_AREAS.map((a) => a.name));
  let area: string | null = null;
  if (role === 'councilor') {
    area = parsed.data.area?.trim() || null;
    if (!area) {
      return NextResponse.json(
        { error: 'Assign an area for a councilor.' },
        { status: 400 }
      );
    }
    if (!knownAreas.has(area)) {
      return NextResponse.json(
        {
          error: `Unknown area "${area}". Pick one of the Karachi areas so it matches issue areas.`,
        },
        { status: 400 }
      );
    }
  }

  const department =
    role === 'authority' ? parsed.data.department ?? 'all' : null;

  const admin = createAdminClient();
  const { data, error: upsertError } = await admin
    .from('profiles')
    .upsert({
      id: userId,
      role,
      department,
      area,
      display_name: parsed.data.displayName?.trim() || null,
    })
    .select('id, role, department, area, display_name')
    .single();

  if (upsertError || !data) {
    console.error('[PATCH /api/admin/users] Upsert error:', upsertError);
    const msg = upsertError?.message ?? '';
    const looksLikeMissingColumn =
      msg.includes('area') || msg.includes('display_name') || msg.includes('role');
    return NextResponse.json(
      { error: looksLikeMissingColumn ? MIGRATION_HINT : 'Could not update role.' },
      { status: looksLikeMissingColumn ? 503 : 500 }
    );
  }

  return NextResponse.json(
    {
      user: {
        userId: data.id,
        role: data.role,
        department: data.department,
        area: data.area,
        displayName: data.display_name,
      },
    },
    { status: 200 }
  );
}
