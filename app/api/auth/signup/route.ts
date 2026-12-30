import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.')
    .max(72, 'Password must be 72 characters or fewer.'),
  // Accepted for backward compatibility but IGNORED: public sign-up is
  // always a citizen. Admin/councilor/officer roles are assigned by an
  // admin in the Admin Panel (first admin via SQL, see README).
  role: z.string().optional(),
  department: z.string().nullable().optional(),
});

/**
 * Public sign-up route: creates a confirmed Supabase Auth user as a
 * citizen. Staff roles (admin/councilor/authority) can never be
 * self-selected here; an admin assigns them in /admin.
 */
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY) {
    return NextResponse.json(
      { error: 'Supabase is not fully configured.' },
      { status: 503 }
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

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Invalid sign-up details.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const role = 'citizen' as const;
  const department = null;

  const admin = createAdminClient();

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createError || !created.user) {
    const msg = createError?.message ?? 'Could not create account.';
    const isDuplicate = msg.toLowerCase().includes('already');
    return NextResponse.json(
      {
        error: isDuplicate
          ? 'An account with this email already exists. Switch to Sign In instead.'
          : msg,
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }

  const { error: profileError } = await admin.from('profiles').upsert({
    id: created.user.id,
    role,
    department,
  });

  if (profileError) {
    console.error('[POST /api/auth/signup] Profile upsert error:', profileError);
    return NextResponse.json(
      { error: 'Account created, but failed to assign role/department.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      userId: created.user.id,
      email: created.user.email,
      role,
      department,
    },
    { status: 201 }
  );
}
