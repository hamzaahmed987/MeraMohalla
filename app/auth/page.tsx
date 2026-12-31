import type { Metadata } from "next";
import Image from "next/image";
import { MapPin, ShieldCheck, BellRing } from "lucide-react";
import { getServerAuthContext } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthPanel } from "@/app/auth/auth-panel";

export const metadata: Metadata = {
  title: "Sign In & Account",
  description:
    "Sign in to your MeraMohalla account — residents, area councilors, department officers and admins.",
};

export const dynamic = "force-dynamic";

// Vizara-style split auth screen: brand panel on the left, one clean form
// card on the right. On phones the brand panel becomes a compact header.
export default async function AuthPage() {
  const configured = isSupabaseConfigured();
  const authContext = await getServerAuthContext();

  return (
    <div className="mx-auto grid w-full max-w-[1040px] overflow-hidden rounded-[24px] border border-hairline bg-surface shadow-panel lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="relative bg-teal-deep px-6 py-8 text-white sm:px-10 lg:py-12">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white p-0.5">
            <Image src="/logo.png" alt="MeraMohalla logo" width={40} height={40} className="h-full w-full object-contain" />
          </span>
          <p className="font-display text-[20px] font-extrabold tracking-[-.03em]">MeraMohalla</p>
        </div>
        <h1 className="mt-8 font-display text-[30px] font-extrabold leading-[1.15] tracking-[-.03em] sm:text-[38px]">
          Gali ka masla,
          <br />
          sab ke saamne.
        </h1>
        <p className="mt-3 max-w-[420px] text-[15px] leading-relaxed text-white/80">
          Report karo, track karo, fix karwao. Sign in karke apni reports sync
          karein — ya staff hain to apne area ke issues dekhein.
        </p>
        <ul className="mt-8 space-y-4 text-[14px] font-medium">
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
            Karachi ke har area ke issues ek live map par
          </li>
          <li className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
            Status badle to tracking code se foran pata chale
          </li>
          <li className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
            Councilor aur officer access admin assign karta hai
          </li>
        </ul>
        <p className="mt-10 hidden text-[13px] text-white/60 lg:block">
          Report karne ke liye account zaroori nahi — bina sign in ke bhi report ho sakti hai.
        </p>
      </section>

      <section className="px-6 py-8 sm:px-10 lg:py-12">
        <p className="text-[12px] font-extrabold uppercase tracking-[.15em] text-teal-dark">
          MeraMohalla Account
        </p>
        <h2 className="mt-1.5 font-display text-[26px] font-extrabold tracking-[-.03em] text-ink sm:text-[30px]">
          {authContext && !authContext.isAnonymous
            ? "Your account"
            : "Sign in or create an account"}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-body">
          {authContext && !authContext.isAnonymous
            ? "Aap signed in hain. Neeche aap ki account details hain."
            : "Residents apni reports sync karein. Staff apne email se sign in karke seedha Admin Panel par jayenge."}
        </p>
        <div className="mt-6">
          <AuthPanel initialUser={authContext} isConfigured={configured} />
        </div>
      </section>
    </div>
  );
}
