import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

const simulatedRoleSchema = z.object({
  role: z.enum(['citizen', 'authority']),
  department: z
    .enum(['all', 'police', 'roads', 'power', 'water_sewerage', 'sanitation'])
    .nullable()
    .optional(),
});

/**
 * Hackathon Simulated Role/Department Switcher.
 * Verifies the caller via supabase.auth.getClaims() (never getSession)
 * and updates ONLY the caller's own row in public.profiles.
 */
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY) {
    return NextResponse.json(
      { error: 'Supabase is not fully configured.' },
      { status: 503 }
    );
  }

  const auth = await getServerAuthContext();
  if (!auth) {
    return NextResponse.json(
      { error: 'Please sign in first.' },
      { status: 401 }
    );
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

  const parsed = simulatedRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid role selection.' },
      { status: 400 }
    );
  }

  const nextRole = parsed.data.role;
  const nextDepartment =
    nextRole === 'authority' ? parsed.data.department ?? 'all' : null;

  const admin = createAdminClient();
  const { error } = await admin.from('profiles').upsert({
    id: auth.userId,
    role: nextRole,
    department: nextDepartment,
  });

  if (error) {
    console.error('[POST /api/auth/simulated-role] Upsert error:', error);
    return NextResponse.json(
      { error: 'Could not update role/department.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      userId: auth.userId,
      role: nextRole,
      department: nextDepartment,
    },
    { status: 200 }
  );
}
