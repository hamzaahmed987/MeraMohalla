import type { ReactNode } from "react";
import { DM_Sans, Manrope } from "next/font/google";

// Vizara pattern: the admin panel keeps its own colours and fonts (.admin-theme in app/theme.css),
// so a redesign of the public site does not change it.
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className={`admin-theme ${dmSans.variable} ${manrope.variable}`}>{children}</div>;
}
