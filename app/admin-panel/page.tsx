import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flame, MapPin } from "lucide-react";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getStaffPageData } from "@/lib/admin/page-data";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { PageHeader } from "@/app/ui/page-header";
import { Chip } from "@/app/ui/chip";
import { AdminSignInWall } from "./admin-sign-in-wall";

export const metadata: Metadata = {
  title: "Admin Overview",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// Vizara dashboard pattern: one clean overview screen. The working queue and
// team management live on their own routes (/admin/issues, /admin/team).
export default async function AdminOverviewPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-hairline bg-surface p-6">
          <h1 className="font-display text-[21px] font-bold text-ink tracking-[-.03em]">
            Admin Panel is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-body">Please try again shortly.</p>
        </div>
      </div>
    );
  }

  const data = await getStaffPageData();
  if (!data) {
    const auth = await getServerAuthContext();
    return <AdminSignInWall signedInAsCitizen={Boolean(auth)} />;
  }

  const { auth, issues } = data;
  const open = issues.filter((i) => i.status !== "fixed");
  const stats = [
    { label: "Open issues", value: open.length, href: "/admin-panel/issues" },
    { label: "Urgent (4-5)", value: open.filter((i) => i.urgency >= 4).length, href: "/admin-panel/issues" },
    { label: "Pending", value: issues.filter((i) => i.status === "pending").length, href: "/admin-panel/issues" },
    { label: "In progress", value: issues.filter((i) => i.status === "in_progress").length, href: "/admin-panel/issues" },
    { label: "Fixed", value: issues.filter((i) => i.status === "fixed").length, href: "/admin-panel/issues" },
  ];
  const urgent = [...open].sort((a, b) => b.urgency - a.urgency || b.report_count - a.report_count).slice(0, 5);
  const byArea = new Map<string, number>();
  for (const i of open) byArea.set(i.area, (byArea.get(i.area) ?? 0) + 1);
  const topAreas = [...byArea.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const scope = auth.role === "councilor" ? auth.area ?? "No area assigned" : auth.role === "authority" ? auth.department ?? "All departments" : "All Karachi";

  return (
    <div>
      <PageHeader
        eyebrow="MeraMohalla Admin"
        title="Overview"
        intro={`${ROLE_LABELS[auth.role]} · ${scope} · ${auth.displayName ?? auth.email ?? ""}`}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-[18px] border border-hairline bg-surface p-4 shadow-panel transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-line hover:shadow-float">
            <p className="text-[13px] font-bold uppercase tracking-[.08em] text-body">{s.label}</p>
            <p className="mt-2 font-display text-[32px] font-extrabold leading-none text-ink">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <section className="rounded-[18px] border border-hairline bg-surface p-5 shadow-panel">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-[18px] font-bold text-heading tracking-[-.02em]">
              <Flame className="h-5 w-5 text-alert" aria-hidden="true" /> Sab se urgent
            </h2>
            <Link href="/admin-panel/issues" className="inline-flex items-center gap-1 text-[13px] font-bold text-teal-dark hover:underline">
              Poori queue <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {urgent.length === 0 ? (
            <p className="mt-4 text-[14px] text-body">Koi open issue nahi. Sab clear hai.</p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline">
              {urgent.map((i) => (
                <li key={i.id}>
                  <Link href="/admin-panel/issues" className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-ink">{i.title}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-[12px] text-muted">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {i.area} · {i.report_count} reports
                      </span>
                    </span>
                    <Chip tone={i.urgency >= 4 ? "alert" : "warn"}>Urgency {i.urgency}</Chip>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[18px] border border-hairline bg-surface p-5 shadow-panel">
          <h2 className="font-display text-[18px] font-bold text-heading tracking-[-.02em]">Areas needing attention</h2>
          {topAreas.length === 0 ? (
            <p className="mt-4 text-[14px] text-body">No open issues in any area.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {topAreas.map(([area, count]) => (
                <li key={area} className="flex items-center justify-between gap-3 text-[14px]">
                  <span className="font-medium text-ink">{area}</span>
                  <Chip tone="neutral">{count} open</Chip>
                </li>
              ))}
            </ul>
          )}
          {auth.role === "admin" && (
            <Link href="/admin-panel/team" className="mt-5 inline-flex items-center gap-1 text-[13px] font-bold text-teal-dark hover:underline">
              Team &amp; area assignments <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
