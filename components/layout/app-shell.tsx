'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Download,
  MapPin,
  MessageSquareText,
  PlusCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AuthContext } from '@/lib/supabase/auth';
import { usePwaInstall } from '@/components/pwa/install-app-prompt';
import { cn, shortUserId } from '@/lib/utils';

interface AppShellProps {
  children: React.ReactNode;
  authContext: AuthContext | null;
}

const CITIZEN_NAV_ITEMS = [
  { href: '/', label: 'Map', icon: MapPin },
  { href: '/report', label: 'Report', icon: PlusCircle },
  { href: '/scorecard', label: 'City Stats', icon: BarChart3 },
  { href: '/assistant', label: 'Assistant', icon: MessageSquareText },
] as const;

export function AppShell({ children, authContext }: AppShellProps) {
  const pathname = usePathname();
  const isAuthorityPortal = pathname.startsWith('/dashboard');
  const { isInstalled, triggerInstall } = usePwaInstall();

  // Dedicated Authority Operations Console (Dark Forest OLED + Orange Accents)
  if (isAuthorityPortal) {
    return (
      <div
        data-theme="ops"
        className="flex min-h-dvh flex-col bg-[#061A12] text-[#F4FBF7]"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#F97316] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-[#061A12] focus:shadow-lg"
        >
          Skip to main content
        </a>

        <header className="sticky top-0 z-40 border-b border-[#1E4735] bg-[#061A12]/95 backdrop-blur-md">
          <div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-3 px-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 rounded-xl py-1"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#275842] bg-white p-0.5 shadow-xs">
                <Image
                  src="/logo.png"
                  alt="MeraMohalla logo"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-2">
                  <span className="truncate font-mono text-sm font-bold tracking-tight text-[#F4FBF7]">
                    MeraMohalla Ops
                  </span>
                  <span className="hidden whitespace-nowrap rounded-full border border-[#F97316]/50 bg-[#F97316]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDBA74] sm:inline-block">
                    Simulated Authority
                  </span>
                </div>
                <span className="hidden text-xs text-[#9BC0AD] sm:block">
                  Karachi Civic Dispatch &amp; Resolution Console
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#275842] bg-[#0B261B] px-3.5 text-xs font-semibold text-[#F4FBF7] transition-colors duration-150 hover:bg-[#173F2E]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Public Citizen Map</span>
                <span className="sm:hidden">Public App</span>
              </Link>

              <Link
                href="/auth"
                aria-label="Account and officer session"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#22C55E]/40 bg-[#103224] px-3.5 text-xs font-semibold text-[#F4FBF7] transition-colors duration-150 hover:bg-[#173F2E]"
              >
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]"
                  aria-hidden="true"
                />
                <span className="max-w-[130px] truncate">
                  {authContext?.role === 'authority'
                    ? authContext.email ?? 'Authority Officer'
                    : authContext
                      ? `Citizen #${shortUserId(authContext.userId)}`
                      : 'Sign in'}
                </span>
              </Link>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-12 outline-none"
        >
          {children}
        </main>

        <footer className="border-t border-[#1E4735] bg-[#04120C] py-4 text-xs text-[#9BC0AD]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4">
            <p>
              <strong className="text-[#F4FBF7]">
                MeraMohalla Authority Console
              </strong>{' '}
              — Simulated department portal for hackathon demonstration.
            </p>
            <p>
              Not an emergency dispatch — for emergencies in Karachi, call
              Police <strong className="text-[#FDBA74]">15</strong>.
            </p>
          </div>
        </footer>
      </div>
    );
  }

  // Public Citizen App Shell (Botanical Sage-Cream + Forest Green + Warm Karachi Orange)
  return (
    <div className="flex min-h-dvh flex-col bg-[#F4F8F4] text-[#062E1B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#0A4D2A] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Forest Green + Orange Non-Emergency Civic Strip */}
      <div
        role="note"
        className="border-b border-[#06331C] bg-[#06331C] px-4 py-1.5 text-center text-xs text-[#E6F2EA]"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-[#FB923C]"
            aria-hidden="true"
          />
          <span>
            Independent Karachi civic platform — not an emergency service. Call
            Police on <strong className="text-[#FDBA74]">15</strong> for
            emergencies.
          </span>
        </span>
      </div>

      {/* Crisp White Header with Official MeraMohalla Logo */}
      <header className="sticky top-0 z-40 border-b border-[#D5E4DA] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[68px] max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/" className="flex items-center gap-2.5 rounded-xl py-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D5E4DA] bg-white p-0.5 shadow-2xs">
              <Image
                src="/logo.png"
                alt="MeraMohalla logo"
                width={42}
                height={42}
                priority
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight">
                <span className="text-[#0A4D2A]">Mera</span>
                <span className="text-[#0E8A3E]">Mohalla</span>
              </span>
              <span className="hidden text-[11px] font-semibold text-[#3F584A] sm:block">
                Karachi Civic Tracker · میرا محلہ
              </span>
            </div>
          </Link>

          {/* Center Rounded-Full Pill Nav */}
          <nav
            aria-label="Primary citizen navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {CITIZEN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors duration-150',
                    active
                      ? 'bg-[#0A4D2A] text-white shadow-2xs'
                      : 'text-[#062E1B] hover:bg-[#E6F2EA]'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      active ? 'text-[#FDBA74]' : 'text-[#0E8A3E]'
                    )}
                    aria-hidden="true"
                  />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster: Orange Install Pill + Forest Authority Ops + Session */}
          <div className="flex items-center gap-2">
            {!isInstalled && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                aria-label="Add MeraMohalla to Home Screen or Desktop"
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#D95B00] px-3.5 text-xs font-extrabold text-white shadow-xs transition-colors duration-150 hover:bg-[#B84A00] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Add to Home</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            <Link
              href="/dashboard"
              className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-full bg-[#06331C] px-3.5 text-xs font-bold text-white transition-colors duration-150 hover:bg-[#0A4D2A]"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[#FB923C]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Authority Ops</span>
              <span className="sm:hidden">Ops</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 shrink-0 text-[#9BC0AD]"
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/auth"
              aria-label={
                authContext
                  ? `Signed in as ${authContext.role}`
                  : 'Sign in to MeraMohalla'
              }
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-colors duration-150',
                authContext
                  ? authContext.role === 'authority'
                    ? 'border-orange-300 bg-[#FFF4E8] text-[#B84A00] hover:bg-orange-100'
                    : 'border-[#0E8A3E]/40 bg-[#E6F2EA] text-[#0A4D2A] hover:bg-[#D5E9DC]'
                  : 'border-[#D5E4DA] bg-[#F4F8F4] text-[#062E1B] hover:bg-[#E6F2EA]'
              )}
            >
              {authContext?.role === 'authority' ? (
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#D95B00]"
                  aria-hidden="true"
                />
              ) : (
                <UserCheck
                  className="h-4 w-4 shrink-0 text-[#0E8A3E]"
                  aria-hidden="true"
                />
              )}
              <span className="hidden md:inline">
                {authContext
                  ? authContext.role === 'authority'
                    ? 'Authority'
                    : `Citizen #${shortUserId(authContext.userId)}`
                  : 'Sign in'}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-36 outline-none md:pb-12"
      >
        {children}
      </main>

      {/* Forest Green Footer with Logo */}
      <footer className="hidden border-t border-[#D5E4DA] bg-[#06331C] py-6 text-xs text-[#D5E4DA] md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5">
              <Image
                src="/logo.png"
                alt="MeraMohalla logo"
                width={28}
                height={28}
                className="h-full w-full object-contain"
              />
            </div>
            <p>
              <strong className="text-white">MeraMohalla</strong> — Independent
              Karachi civic reporting &amp; accountability tracker.
            </p>
          </div>
          <p className="text-[#9BC0AD]">
            No resident profiling or public reporter PII. Authority accounts are
            simulated for hackathon demo.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (Forest Green + Warm Orange Active Bar) */}
      <nav
        aria-label="Mobile citizen navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#D5E4DA] bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-4">
          {CITIZEN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs font-bold transition-colors duration-150',
                  active ? 'text-[#0A4D2A]' : 'text-[#3F584A] hover:text-[#0A4D2A]'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[3px] w-12 rounded-b-full bg-[#EA580C]"
                  />
                )}
                <Icon
                  className={cn(
                    'h-5 w-5',
                    active ? 'stroke-[2.25] text-[#0A4D2A]' : 'text-[#3F584A]'
                  )}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
