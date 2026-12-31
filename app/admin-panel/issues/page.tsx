import type { Metadata } from "next";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { getStaffPageData, staffAuthProp } from "@/lib/admin/page-data";
import { AdminPanel } from "../admin-panel";
import { AdminSignInWall } from "../admin-sign-in-wall";

export const metadata: Metadata = {
  title: "Admin Issues",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminIssuesPage() {
  const data = await getStaffPageData();
  if (!data) {
    const auth = await getServerAuthContext();
    return <AdminSignInWall signedInAsCitizen={Boolean(auth)} />;
  }
  return (
    <AdminPanel
      initialIssues={data.issues}
      initialHotspots={data.hotspots}
      auth={staffAuthProp(data.auth)}
      fetchError={data.fetchError}
      photoCounts={data.photoCounts}
      councilorsByArea={data.councilorsByArea}
    />
  );
}
