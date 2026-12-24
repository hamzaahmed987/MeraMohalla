import { NextResponse } from 'next/server';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const configured = isSupabaseConfigured();

  if (!configured) {
    return NextResponse.json(
      {
        configured: false,
        user: null,
      },
      { status: 200 }
    );
  }

  try {
    const user = await getServerAuthContext();
    return NextResponse.json(
      {
        configured: true,
        user,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[GET /api/auth/me] Error verifying session:', error);
    return NextResponse.json(
      {
        configured: true,
        user: null,
        error: 'Unable to verify session on server.',
      },
      { status: 500 }
    );
  }
}
