import { getServerAuthContext, type AuthContext } from "@/lib/supabase/auth";
import { isStaffRole } from "@/lib/constants/roles";
import { getAdminQueue } from "@/lib/admin/queue";
import type { HotspotPairRow, IssueRow } from "@/lib/types/database";

export type StaffPageData = {
  auth: AuthContext;
  issues: IssueRow[];
  hotspots: HotspotPairRow[];
  fetchError: string | null;
  photoCounts: Record<string, number>;
  councilorsByArea: Record<string, string>;
};

// One server-side load for every admin route (Vizara: page seeds, client view
// revalidates). Returns null when the visitor is not staff.
export async function getStaffPageData(): Promise<StaffPageData | null> {
  const auth = await getServerAuthContext();
  if (!auth || !isStaffRole(auth.role)) return null;

  const { issues, hotspots, fetchError } = await getAdminQueue(auth);

  const photoCounts: Record<string, number> = {};
  const councilorsByArea: Record<string, string> = {};
  if (process.env.SUPABASE_SECRET_KEY && issues.length > 0) {
    try {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const admin = createAdminClient();
      const [photoRes, councilorRes] = await Promise.all([
        admin
          .from("reports")
          .select("issue_id")
          .not("photo_path", "is", null)
          .in("issue_id", issues.map((i) => i.id))
          .limit(2000),
        admin
          .from("profiles")
          .select("area, display_name")
          .eq("role", "councilor")
          .not("area", "is", null),
      ]);
      for (const row of photoRes.data ?? []) {
        if (row.issue_id) photoCounts[row.issue_id] = (photoCounts[row.issue_id] ?? 0) + 1;
      }
      for (const row of councilorRes.data ?? []) {
        if (row.area && !councilorsByArea[row.area]) {
          councilorsByArea[row.area] = row.display_name ?? "Area Councilor";
        }
      }
    } catch {
      // Enhancements only; never block the panel.
    }
  }

  return { auth, issues, hotspots, fetchError, photoCounts, councilorsByArea };
}

export function staffAuthProp(auth: AuthContext) {
  return {
    userId: auth.userId,
    email: auth.email,
    role: auth.role,
    department: auth.department,
    area: auth.area,
    displayName: auth.displayName,
  };
}
