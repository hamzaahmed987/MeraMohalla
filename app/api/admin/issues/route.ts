import { NextResponse } from "next/server";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { isStaffRole } from "@/lib/constants/roles";
import { getAdminQueue } from "@/lib/admin/queue";

// SWR revalidation endpoint for the admin queue. Staff only, scoped on the
// server, never cached (Vizara route-handler rule: private, no-store).
export async function GET() {
  const auth = await getServerAuthContext();
  if (!auth || !isStaffRole(auth.role)) {
    return NextResponse.json(
      { error: "Staff sign-in required." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  const queue = await getAdminQueue(auth);
  return NextResponse.json(queue, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
