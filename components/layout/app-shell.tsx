'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  MapPin,
  MessageSquareText,
  Plus,
  Search,
} from 'lucide-react';
import type { AuthContext } from '@/lib/supabase/auth';
import { useI18n } from '@/lib/i18n/context';
import type { Locale } from '@/lib/i18n/translations';
import {
  MohallaTicker,
  type TickerIssueItem,
} from '@/components/layout/mohalla-ticker';
import { cn, shortUserId } from '@/lib/utils';

interface AppShellProps {
  children: React.ReactNode;
  authContext: AuthContext | null;
  tickerItems: TickerIssueItem[];
}

const LOCALE_OPTIONS: Array<{ value: Locale; label: string; isUrdu?: boolean }> = [
  { value: 'roman', label: 'Roman' },
  { value: 'en', label: 'EN' },
  { value: 'ur', label: 'اردو', isUrdu: true },
];

export function AppShell({
  children,
  authContext,
  tickerItems,
}: AppShellProps) {
  const pathname = usePathname();
  const { locale, setLocale, dict } = useI18n();
  const isHome = pathname === '/';

  const primaryNav = [
    { href: '/', label: dict.nav.map, icon: MapPin },
    { href: '/report', label: dict.nav.report, icon: Plus },
    { href: '/scorecard', label: dict.nav.stats, icon: BarChart3 },
    { href: '/assistant', label: dict.nav.assistant, icon: MessageSquareText },
  ] as const;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[4px] focus:border focus:border-[var(--paper)] focus:bg-[var(--register-green)] focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-bold focus:text-[var(--paper)]"
      >
        Skip to main content
      </a>

      {/* Emergency Civic Strip (Police 15 / Rescue 1122) */}
      <div
        role="note"
        className="no-print border-b border-[var(--ink)] bg-[var(--ink)] px-4 py-1.5 text-center text-[12px] text-[var(--paper)]"
      >
        <span className="inline-flex flex-wrap items-center justify-center gap-1.5 font-medium">
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-[var(--signal-red)]"
            aria-hidden="true"
          />
          <span>{dict.emergencyBanner}</span>
        </span>
      </div>

      {/* Slim Register-Green Header Band — wordmark set in Display + Nastaliq (no logo box) */}
      <header className="no-print sticky top-0 z-40 border-b-2 border-[var(--ink)] bg-[var(--register-green)] text-[var(--paper)]">
        <div className="mx-auto flex min-h-[60px] max-w-[1440px] items-center justify-between gap-3 px-4">
          {/* Logo + Wordmark */}
          <Link
            href="/"
            className="flex items-center gap-2.5 py-1 text-[var(--paper)] transition-opacity hover:opacity-90"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-[var(--ink)] bg-white p-0.5 shadow-[1px_1px_0_rgba(26,29,26,0.3)]">
              <Image
                src="/logo.png"
                alt="MeraMohalla logo"
                width={36}
                height={36}
                priority
                className="h-full w-full object-contain"
              />
            </span>
            <span className="flex items-baseline gap-2">
              <span className="font-display text-[19px] font-extrabold uppercase tracking-[-0.02em] sm:text-[21px]">
                MeraMohalla
              </span>
              <span
                lang="ur"
                dir="rtl"
                className="font-urdu text-[15px] leading-[1.8] text-[var(--paper)]/90 sm:text-[17px]"
              >
                میرا محلہ
              </span>
            </span>
          </Link>

          {/* Primary Nav (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {primaryNav.map(({ href, label }) => {
              const active =
                href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[4px] px-3.5 text-[14px] font-semibold tracking-tight transition-colors',
                    active
                      ? 'bg-[var(--paper)] text-[var(--ink)]'
                      : 'text-[var(--paper)]/90 hover:bg-[var(--register-green-dark)] hover:text-[var(--paper)]'
                  )}
                >
                  {label}
                </Link>
              );
            })}
            <Link
              href="/track"
              aria-current={pathname.startsWith('/track') ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-[4px] px-3.5 text-[14px] font-semibold tracking-tight transition-colors',
                pathname.startsWith('/track')
                  ? 'bg-[var(--paper)] text-[var(--ink)]'
                  : 'text-[var(--paper)]/90 hover:bg-[var(--register-green-dark)] hover:text-[var(--paper)]'
              )}
            >
              {dict.nav.track}
            </Link>
          </nav>

          {/* Right Cluster: Language Switcher + Quiet Utility Links */}
          <div className="flex items-center gap-3">
            {/* EN | اردو | Roman Language Switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-[4px] border border-[var(--paper)]/30 bg-[var(--register-green-dark)] p-0.5"
            >
              {LOCALE_OPTIONS.map((opt) => {
                const active = locale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLocale(opt.value)}
                    className={cn(
                      'min-h-[32px] rounded-[3px] px-2 text-[12px] font-semibold transition-colors cursor-pointer',
                      opt.isUrdu && 'font-urdu text-[13px] leading-[1.6]',
                      active
                        ? 'bg-[var(--paper)] text-[var(--ink)]'
                        : 'text-[var(--paper)]/85 hover:text-[var(--paper)]'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Quiet right-side links on desktop */}
            <div className="hidden items-center gap-3 border-s border-[var(--paper)]/25 ps-3 text-[13px] md:flex">
              <Link
                href="/dashboard"
                className={cn(
                  'whitespace-nowrap underline-offset-4 transition-colors hover:underline',
                  pathname.startsWith('/dashboard')
                    ? 'font-bold text-[var(--paper)] underline'
                    : 'text-[var(--paper)]/80 hover:text-[var(--paper)]'
                )}
              >
                {dict.nav.authority}
              </Link>
              <Link
                href="/auth"
                className={cn(
                  'whitespace-nowrap underline-offset-4 transition-colors hover:underline',
                  pathname.startsWith('/auth')
                    ? 'font-bold text-[var(--paper)] underline'
                    : 'text-[var(--paper)]/80 hover:text-[var(--paper)]'
                )}
              >
                {authContext
                  ? authContext.role === 'authority'
                    ? authContext.email?.split('@')[0] ?? dict.nav.account
                    : `#${shortUserId(authContext.userId)}`
                  : dict.nav.signIn}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Aaj ka Mohalla Live Register Ticker */}
      <MohallaTicker items={tickerItems} />

      {/* Main Content — home runs edge-to-edge for map-first layout */}
      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'w-full flex-1 pb-24 outline-none lg:pb-12',
          isHome ? '' : 'mx-auto max-w-[1200px] px-4 py-6 sm:px-6'
        )}
      >
        {children}
      </main>

      {/* Municipal Register Footer */}
      <footer className="no-print border-t-2 border-[var(--ink)] bg-[var(--paper-dark)] text-[var(--ink)] pb-24 lg:pb-0">
        <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-8 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-[var(--ink)] bg-white p-0.5">
                <Image
                  src="/logo.png"
                  alt="MeraMohalla logo"
                  width={32}
                  height={32}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="flex items-baseline gap-2">
                <span className="font-display text-[17px] font-extrabold uppercase tracking-[-0.01em] text-[var(--register-green)]">
                  MeraMohalla
                </span>
                <span
                  lang="ur"
                  dir="rtl"
                  className="font-urdu text-[15px] leading-[1.8] text-[var(--ink)]"
                >
                  میرا محلہ
                </span>
              </span>
            </div>
            <p className="max-w-md text-[14px] text-[var(--ink-soft)]">
              {dict.footer.tagline}
            </p>
            <p className="max-w-md text-[12px] text-[var(--ink-muted)]">
              {dict.footer.dataNote}
            </p>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              REGISTER LINKS
            </h2>
            <ul className="mt-2.5 space-y-2 text-[14px]">
              <li>
                <Link
                  href="/track"
                  className="text-[var(--ink)] underline-offset-4 hover:text-[var(--register-green)] hover:underline"
                >
                  {dict.footer.track}
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="text-[var(--ink)] underline-offset-4 hover:text-[var(--register-green)] hover:underline"
                >
                  {dict.footer.about}
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-[var(--ink)] underline-offset-4 hover:text-[var(--register-green)] hover:underline"
                >
                  {dict.footer.privacy}
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="text-[var(--ink)] underline-offset-4 hover:text-[var(--register-green)] hover:underline"
                >
                  {dict.footer.authority}
                </Link>
              </li>
              <li>
                <Link
                  href="/auth"
                  className="text-[var(--ink)] underline-offset-4 hover:text-[var(--register-green)] hover:underline"
                >
                  {dict.nav.signIn}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--signal-red)]">
              {dict.footer.emergencyHeading}
            </h2>
            <ul className="mt-2.5 space-y-1.5 font-mono text-[13px] text-[var(--ink)]">
              <li className="flex items-center justify-between border-b border-[var(--hairline)] pb-1">
                <span>Police Madadgar</span>
                <strong className="text-[var(--signal-red)]">15</strong>
              </li>
              <li className="flex items-center justify-between border-b border-[var(--hairline)] pb-1">
                <span>Rescue Ambulance</span>
                <strong>1122</strong>
              </li>
              <li className="flex items-center justify-between border-b border-[var(--hairline)] pb-1">
                <span>Edhi Foundation</span>
                <strong>115</strong>
              </li>
              <li className="flex items-center justify-between pb-1">
                <span>Chhipa Ambulance</span>
                <strong>1020</strong>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (56px targets, centre-raised Report CTA) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--ink)] bg-[var(--paper-card)] lg:hidden"
      >
        <div className="grid grid-cols-5 items-end">
          <Link
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
              pathname === '/'
                ? 'bg-[var(--paper-dark)] text-[var(--register-green)]'
                : 'text-[var(--ink-soft)]'
            )}
          >
            <MapPin className="h-5 w-5" aria-hidden="true" />
            <span>{dict.nav.map}</span>
          </Link>

          <Link
            href="/track"
            aria-current={pathname.startsWith('/track') ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
              pathname.startsWith('/track')
                ? 'bg-[var(--paper-dark)] text-[var(--register-green)]'
                : 'text-[var(--ink-soft)]'
            )}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>{dict.nav.track}</span>
          </Link>

          {/* Centre-raised Report CTA */}
          <Link
            href="/report"
            aria-current={pathname.startsWith('/report') ? 'page' : undefined}
            className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 pb-1 text-[11px] font-bold text-[var(--register-green)]"
          >
            <span className="-mt-4 flex h-11 w-11 items-center justify-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--register-green)] text-[var(--paper)] shadow-[2px_2px_0_rgba(26,29,26,0.22)]">
              <Plus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>{dict.nav.report}</span>
          </Link>

          <Link
            href="/scorecard"
            aria-current={pathname.startsWith('/scorecard') ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
              pathname.startsWith('/scorecard')
                ? 'bg-[var(--paper-dark)] text-[var(--register-green)]'
                : 'text-[var(--ink-soft)]'
            )}
          >
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
            <span>{dict.nav.stats}</span>
          </Link>

          <Link
            href="/assistant"
            aria-current={pathname.startsWith('/assistant') ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
              pathname.startsWith('/assistant')
                ? 'bg-[var(--paper-dark)] text-[var(--register-green)]'
                : 'text-[var(--ink-soft)]'
            )}
          >
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            <span>{dict.nav.assistant}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
