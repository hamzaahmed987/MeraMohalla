import { createClient } from "@/lib/supabase/server";
import type { AuthContext } from "@/lib/supabase/auth";
import type { HotspotPairRow, IssueRow } from "@/lib/types/database";

export type AdminQueue = {
  issues: IssueRow[];
  hotspots: HotspotPairRow[];
  fetchError: string | null;
};

// The staff queue, scoped on the server: councilors only ever receive their
// assigned area. Used to seed /admin on the server and by /api/admin/issues
// for SWR revalidation (Vizara server-seed + SWR pattern).
export async function getAdminQueue(auth: AuthContext): Promise<AdminQueue> {
  if (auth.role === "councilor" && !auth.area) {
    return { issues: [], hotspots: [], fetchError: null };
  }
  try {
    const supabase = await createClient();
    let issuesQuery = supabase
      .from("issues")
      .select("*")
      .order("urgency", { ascending: false })
      .order("report_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500);
    if (auth.role === "councilor" && auth.area) {
      issuesQuery = issuesQuery.eq("area", auth.area);
    }
    const [issuesRes, hotspotsRes] = await Promise.all([
      issuesQuery,
      supabase.rpc("get_hotspot_pairs"),
    ]);
    return {
      issues: issuesRes.error ? [] : (issuesRes.data ?? []),
      hotspots: hotspotsRes.error ? [] : (hotspotsRes.data ?? []),
      fetchError: issuesRes.error
        ? "Queue load nahi ho saki. Dobara try karein."
        : null,
    };
  } catch {
    return {
      issues: [],
      hotspots: [],
      fetchError: "Queue load nahi ho saki. Dobara try karein.",
    };
  }
}
