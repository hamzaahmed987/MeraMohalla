"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ListChecks, Users, Globe } from "lucide-react";
import { cn } from "@/lib/utils";

// Vizara admin-shell pattern: one sidebar nav for every admin route, so each
// screen gets its own page instead of everything compressed into one.
const LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/issues", label: "Issues", icon: ListChecks, exact: false },
  { href: "/admin/team", label: "Team & Areas", icon: Users, exact: false, adminOnly: true },
];

export function AdminShell({
  role,
  children,
}: {
  role: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const links = LINKS.filter((l) => !l.adminOnly || role === "admin");
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <nav
          aria-label="Admin"
          className="flex gap-1.5 overflow-x-auto rounded-2xl border border-hairline bg-surface p-2 shadow-panel lg:flex-col lg:overflow-visible"
        >
          {links.map((link) => {
            const active = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] px-3.5 text-[14px] font-semibold transition-colors",
                  active
                    ? "bg-teal-dark text-white"
                    : "text-body hover:bg-brand-soft hover:text-teal-dark"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] px-3.5 text-[14px] font-semibold text-body transition-colors hover:bg-brand-soft hover:text-teal-dark lg:mt-2 lg:border-t lg:border-hairline lg:pt-3"
          >
            <Globe className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            View site
          </Link>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
