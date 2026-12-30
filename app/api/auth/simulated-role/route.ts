import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Retired: staff roles are no longer self-assigned. An admin assigns
 * admin/councilor/authority roles (and councilor areas) in the Admin
 * Panel; the first admin is promoted once via SQL (see README).
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        'Roles are assigned by an admin in the Admin Panel and cannot be self-selected.',
    },
    { status: 403 }
  );
}
