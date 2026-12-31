import type { Metadata } from "next";
import Link from "next/link";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { isStaffRole } from "@/lib/constants/roles";
import { getTeamUsers } from "@/lib/admin/team-users";
import { PageHeader } from "@/app/ui/page-header";
import { Notice } from "@/app/ui/notice";
import { TeamManagement } from "../team-management";
import { AdminSignInWall } from "../admin-sign-in-wall";

export const metadata: Metadata = {
  title: "Team & Areas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
  const auth = await getServerAuthContext();
  if (!auth || !isStaffRole(auth.role)) {
    return <AdminSignInWall signedInAsCitizen={Boolean(auth)} />;
  }
  if (auth.role !== "admin") {
    return (
      <div>
        <PageHeader eyebrow="MeraMohalla Admin" title="Team & Areas" />
        <Notice tone="warn">
          Team assignments sirf admin kar sakta hai. Apni queue ke liye{" "}
          <Link href="/admin-panel/issues" className="font-bold underline">Issues</Link> par jayein.
        </Notice>
      </div>
    );
  }
  const team = process.env.SUPABASE_SECRET_KEY
    ? await getTeamUsers()
    : { users: [], error: "Team list is unavailable right now." };
  return (
    <div>
      <PageHeader
        eyebrow="MeraMohalla Admin"
        title="Team & Areas"
        intro="Councilors ko unka area aur officers ko unka department assign karein. Change ke baad woh dobara sign in karein."
      />
      <TeamManagement currentUserId={auth.userId} initialUsers={team.users} initialError={team.error} />
    </div>
  );
}
