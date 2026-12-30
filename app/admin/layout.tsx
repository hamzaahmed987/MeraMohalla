import type { ReactNode } from "react";
import { DM_Sans, Manrope } from "next/font/google";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { isStaffRole } from "@/lib/constants/roles";
import { AdminShell } from "./admin-shell";

// Vizara pattern: the admin panel keeps its own colours and fonts (.admin-theme
// in app/theme.css) and its own shell with a sidebar; each admin screen is a
// separate route (Overview / Issues / Team & Areas).
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await getServerAuthContext();
  const staff = auth && isStaffRole(auth.role);
  return (
    <div className={`admin-theme ${dmSans.variable} ${manrope.variable}`}>
      {staff ? <AdminShell role={auth.role}>{children}</AdminShell> : children}
    </div>
  );
}
