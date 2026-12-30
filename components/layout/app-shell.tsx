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
  ShieldCheck,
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

const LOCALE_OPTIONS: Array<{ value: Locale; label: string; title: string }> = [
  { value: 'roman', label: 'Roman', title: 'Roman Urdu' },
  { value: 'en', label: 'EN', title: 'English' },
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
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--register-green)] focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-bold focus:text-[var(--paper)]"
      >
        Skip to main content
      </a>

      {/* Emergency Civic Strip (Police 15 / Rescue 1122) */}
      <div
        role="note"
        className="no-print bg-[var(--signal-red-tint)] px-4 py-1.5 text-center text-[12px] text-[var(--ink-soft)]"
      >
        <span className="inline-flex flex-wrap items-center justify-center gap-1.5 font-medium">
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 text-[var(--signal-red)]"
            aria-hidden="true"
          />
          <span>{dict.emergencyBanner}</span>
        </span>
      </div>

      {/* Light sticky header — wordmark in Display, green as accent only */}
      <header className="no-print sticky top-0 z-40 border-b border-ink/8 bg-cloud/92 text-ink shadow-[0_1px_0_#071c2d08,0_8px_24px_-18px_#071c2d33] backdrop-blur-[14px]">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-2 px-3 max-[600px]:h-16 sm:gap-3 sm:px-6">
          {/* Wordmark */}
          <Link
            href="/"
            className="flex items-center gap-2.5 py-1 text-[var(--register-green)] transition duration-200 ease-out hover:opacity-80"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-0.5 shadow-[var(--shadow-soft)]">
              <Image src="/logo.png" alt="MeraMohalla logo" width={36} height={36} priority className="h-full w-full object-contain" />
            </span>
            <span className="font-display text-[16px] font-extrabold uppercase tracking-[-0.02em] min-[380px]:text-[18px] sm:text-[22px]">
              MeraMohalla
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
                    'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-4 text-[14px] font-semibold tracking-tight transition duration-200 ease-out',
                    active
                      ? 'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                      : 'text-[var(--ink-soft)] hover:bg-[var(--register-green-tint)] hover:text-[var(--register-green)]'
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
                'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-4 text-[14px] font-semibold tracking-tight transition duration-200 ease-out',
                pathname.startsWith('/track')
                  ? 'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                  : 'text-[var(--ink-soft)] hover:bg-[var(--register-green-tint)] hover:text-[var(--register-green)]'
              )}
            >
              {dict.nav.track}
            </Link>
            <Link
              href="/admin"
              aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold tracking-tight transition duration-200 ease-out',
                pathname.startsWith('/admin')
                  ? 'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                  : 'text-[var(--ink-soft)] hover:bg-[var(--register-green-tint)] hover:text-[var(--register-green)]'
              )}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {dict.nav.admin}
            </Link>
          </nav>

          {/* Right Cluster: Language Switcher + Quiet Utility Links */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Roman Urdu | English language switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] p-1 shadow-[var(--shadow-soft)]"
            >
              {LOCALE_OPTIONS.map((opt) => {
                const active = locale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.title}
                    aria-label={opt.title}
                    aria-pressed={active}
                    onClick={() => setLocale(opt.value)}
                    className={cn(
                      'min-h-[36px] rounded-full px-2.5 text-[12px] font-semibold transition duration-200 ease-out cursor-pointer sm:px-3',
                      active
                        ? 'bg-[var(--register-green)] text-white'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Admin Panel entry — visible on phones/tablets too, not buried */}
            <Link
              href="/admin"
              aria-label={dict.nav.admin}
              aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition duration-200 ease-out lg:hidden',
                pathname.startsWith('/admin')
                  ? 'border-[var(--register-green)] bg-[var(--register-green)] text-white'
                  : 'border-[var(--hairline)] bg-[var(--paper-surface)] text-[var(--register-green)] shadow-[var(--shadow-soft)]'
              )}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span className="hidden min-[430px]:inline">Admin</span>
            </Link>

            {/* Quiet right-side links on desktop */}
            <div className="hidden items-center gap-4 ps-1 text-[13px] md:flex">
              <Link
                href="/dashboard"
                className={cn(
                  'whitespace-nowrap underline-offset-4 transition duration-200 ease-out hover:underline',
                  pathname.startsWith('/dashboard')
                    ? 'font-bold text-[var(--register-green)] underline'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                )}
              >
                {dict.nav.authority}
              </Link>
              <Link
                href="/auth"
                className={cn(
                  'whitespace-nowrap underline-offset-4 transition duration-200 ease-out hover:underline',
                  pathname.startsWith('/auth')
                    ? 'font-bold text-[var(--register-green)] underline'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                )}
              >
                {authContext
                  ? authContext.role !== 'citizen'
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
        key={pathname}
        id="main-content"
        tabIndex={-1}
        className={cn(
          'page-rise w-full min-w-0 flex-1 pb-28 outline-none lg:pb-16',
          isHome ? '' : 'mx-auto max-w-[1200px] px-3.5 py-6 min-[400px]:px-4 sm:px-6 sm:py-10'
        )}
      >
        {children}
      </main>

      {/* Municipal Register Footer */}
      <footer className="no-print border-t border-[var(--hairline)]/70 bg-[var(--paper-surface)] text-[var(--ink)] pb-28 lg:pb-0">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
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
              <span className="font-display text-[17px] font-extrabold uppercase tracking-[-0.01em] text-[var(--register-green)]">
                MeraMohalla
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
              LINKS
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
                  href="/admin"
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--register-green)] underline-offset-4 hover:underline"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {dict.footer.admin}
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
        className="no-print pb-safe fixed inset-x-3 bottom-3 z-40 lg:hidden"
      >
        <div className="mx-auto grid w-full max-w-md grid-cols-5 items-end rounded-full border border-[var(--hairline)]/80 bg-[var(--paper-surface)]/92 px-2 shadow-[var(--shadow-soft-hover)] backdrop-blur-md">
          <Link
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition duration-200 ease-out',
              pathname === '/'
                ? 'text-[var(--register-green)]'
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
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition duration-200 ease-out',
              pathname.startsWith('/track')
                ? 'text-[var(--register-green)]'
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
            <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--register-green)] text-white shadow-[var(--shadow-soft-hover)] transition duration-200 ease-out active:scale-95">
              <Plus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>{dict.nav.report}</span>
          </Link>

          <Link
            href="/scorecard"
            aria-current={pathname.startsWith('/scorecard') ? 'page' : undefined}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition duration-200 ease-out',
              pathname.startsWith('/scorecard')
                ? 'text-[var(--register-green)]'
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
              'flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition duration-200 ease-out',
              pathname.startsWith('/assistant')
                ? 'text-[var(--register-green)]'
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
