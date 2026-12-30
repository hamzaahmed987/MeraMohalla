'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Search,
  Share2,
} from 'lucide-react';
import type { IssueRow, IssueStatus } from '@/lib/types/database';
import { DEPARTMENT_LABELS } from '@/lib/constants/issues';
import {
  formatTrackingCode,
  getDaysOpen,
  getHoursOpen,
  trackCivicEvent,
} from '@/lib/constants/tracking';
import { useI18n } from '@/lib/i18n/context';
import { StatusStamp } from '@/components/ui/status-stamp';
import { UrgencyTicks } from '@/components/ui/urgency-ticks';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface TimelineEntry {
  id: number;
  status: IssueStatus;
  note: string | null;
  created_at: string;
}

interface StoredSlipRecord {
  code: string;
  issueId: string;
  title: string;
  area: string;
  department: string;
  createdAt: string;
}

interface TrackLookupProps {
  initialSessionIssues: IssueRow[];
}

const MY_REPORTS_KEY = 'meramohalla-my-reports-v1';

const EMPTY_SLIPS: StoredSlipRecord[] = [];
let cachedSlipsRaw: string | null = null;
let cachedSlipsParsed: StoredSlipRecord[] = EMPTY_SLIPS;

/**
 * useSyncExternalStore requires a CACHED snapshot: returning a fresh array
 * on every call makes React re-render forever (error #185, maximum update
 * depth). Cache by the raw localStorage string, same as the map explorer.
 */
function readStoredSlips(): StoredSlipRecord[] {
  if (typeof window === 'undefined') return EMPTY_SLIPS;
  try {
    const raw = window.localStorage.getItem(MY_REPORTS_KEY);
    if (!raw) return EMPTY_SLIPS;
    if (raw === cachedSlipsRaw) return cachedSlipsParsed;
    const parsed = JSON.parse(raw) as StoredSlipRecord[];
    cachedSlipsRaw = raw;
    cachedSlipsParsed = Array.isArray(parsed) ? parsed : EMPTY_SLIPS;
    return cachedSlipsParsed;
  } catch {
    return EMPTY_SLIPS;
  }
}

export function TrackLookup({ initialSessionIssues }: TrackLookupProps) {
  const { dict } = useI18n();
  const [query, setQuery] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    trackingCode: string;
    issue: IssueRow;
    timeline: TimelineEntry[];
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const deviceSlips = React.useSyncExternalStore(
    () => () => {},
    readStoredSlips,
    () => EMPTY_SLIPS
  );

  // Merge server session issues with device localStorage slips
  const mySlips = React.useMemo(() => {
    const map = new Map<string, StoredSlipRecord>();
    for (const issue of initialSessionIssues) {
      const code = formatTrackingCode(issue.id);
      map.set(code, {
        code,
        issueId: issue.id,
        title: issue.title,
        area: issue.area,
        department: issue.department,
        createdAt: issue.created_at,
      });
    }
    for (const slip of deviceSlips) {
      if (!map.has(slip.code)) {
        map.set(slip.code, slip);
      }
    }
    return Array.from(map.values());
  }, [initialSessionIssues, deviceSlips]);

  async function lookupCode(codeToSearch: string) {
    const cleaned = codeToSearch.trim();
    if (!cleaned) {
      setError('Apna tracking code (e.g. MM-KHI-0009) likhein.');
      return;
    }

    setLoading(true);
    setError(null);
    trackCivicEvent('track_lookup', { queryLength: cleaned.length });

    try {
      const res = await fetch(
        `/api/track?code=${encodeURIComponent(cleaned)}`,
        { cache: 'no-store' }
      );
      const data = (await res.json()) as {
        trackingCode?: string;
        issue?: IssueRow;
        timeline?: TimelineEntry[];
        error?: string;
      };

      if (!res.ok || !data.issue || !data.trackingCode) {
        setResult(null);
        setError(data.error ?? dict.track.notFound);
        return;
      }

      setResult({
        trackingCode: data.trackingCode,
        issue: data.issue,
        timeline: data.timeline ?? [],
      });
    } catch {
      setError('Network error — please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookupCode(query);
  }

  const issueUrl =
    result && typeof window !== 'undefined'
      ? `${window.location.origin}/issues/${result.trackingCode}`
      : result
        ? `/issues/${result.trackingCode}`
        : '';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <header className="border-b border-[var(--hairline)] pb-4">
        <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
          PUBLIC SLIP LOOKUP · KARACHI REGISTER
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold text-[var(--ink)] sm:text-[36px]">
          {dict.track.title}
        </h1>
        <p className="mt-1.5 text-[15px] text-[var(--ink-soft)]">
          {dict.track.subtitle}
        </p>
      </header>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-4 shadow-[var(--shadow-soft)] sm:p-5"
      >
        <label
          htmlFor="track-code-input"
          className="block font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]"
        >
          Tracking Slip Number (MM-KHI-XXXX)
        </label>
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
          <Input
            id="track-code-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.track.placeholder}
            className="font-mono text-[16px] uppercase tracking-wider"
          />
          <Button type="submit" disabled={loading} className="shrink-0">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            {dict.track.searchBtn}
          </Button>
        </div>

        {/* Quick example codes so any visitor can test tracking immediately */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-[var(--ink-muted)]">
          <span>Try a sample code:</span>
          {['MM-KHI-0001', 'MM-KHI-0009', 'MM-KHI-0014'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuery(sample);
                void lookupCode(sample);
              }}
              className="rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--register-green)] hover:border-[var(--register-green)] cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Tracked Result Slip */}
      {result && (
        <motion.section
          key={result.trackingCode}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-[12px]">
                <span className="font-bold text-[var(--register-green)]">
                  {result.trackingCode}
                </span>
                <span aria-hidden="true" className="text-[var(--ink-muted)]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-sans font-semibold text-[var(--ink-soft)]">
                  <CategoryGlyph
                    category={result.issue.category}
                    className="h-3.5 w-3.5"
                  />
                  {dict.categories[result.issue.category]}
                </span>
              </div>
              <h2 className="break-words font-display text-[21px] font-extrabold leading-tight text-[var(--ink)]">
                {result.issue.title}
              </h2>
              <p className="text-[14px] text-[var(--ink-soft)]">
                {result.issue.summary}
              </p>
            </div>
            <StatusStamp status={result.issue.status} animateIn />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 border-b border-[var(--hairline)] pb-4 text-[13px] sm:grid-cols-4">
            <div>
              <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                AREA
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--ink)]">
                {result.issue.area}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                DEPARTMENT
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--register-green)]">
                {DEPARTMENT_LABELS[result.issue.department] ??
                  result.issue.department}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                DURATION
              </dt>
              <dd
                className={cn(
                  'mt-0.5 font-mono font-bold tabular-nums',
                  result.issue.status === 'fixed'
                    ? 'text-[var(--fixed-green)]'
                    : getDaysOpen(result.issue.created_at) >= 14
                      ? 'text-[var(--signal-red)]'
                      : getDaysOpen(result.issue.created_at) >= 7
                        ? 'text-[var(--haldi-amber-dark)]'
                        : 'text-[var(--ink)]'
                )}
              >
                {result.issue.status === 'fixed'
                  ? dict.home.resolvedInLabel(
                      getDaysOpen(
                        result.issue.created_at,
                        result.issue.resolved_at
                      ),
                      getHoursOpen(
                        result.issue.created_at,
                        result.issue.resolved_at
                      )
                    )
                  : dict.home.daysOpenLabel(
                      getDaysOpen(result.issue.created_at),
                      getHoursOpen(result.issue.created_at)
                    )}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                URGENCY
              </dt>
              <dd className="mt-1">
                <UrgencyTicks urgency={result.issue.urgency} />
              </dd>
            </div>
          </dl>

          {/* Compact Timeline */}
          {result.timeline.length > 0 && (
            <div className="mt-4 space-y-2 border-b border-[var(--hairline)] pb-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                PUBLIC TIMELINE ({result.timeline.length})
              </p>
              <ol className="space-y-2 border-s-2 border-[var(--register-green)] ps-3.5 text-[13px]">
                {result.timeline.map((entry) => (
                  <li key={entry.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase text-[var(--register-green)]">
                        {dict.stamps[entry.status].primary}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {new Date(entry.created_at).toLocaleDateString('en-PK', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-[13px] text-[var(--ink-soft)]">
                        {entry.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-center">
            <Button asChild>
              <Link href={`/issues/${result.trackingCode}`}>
                Open Full Record →
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(issueUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? 'Copied' : 'Copy Link'}
            </Button>
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`MeraMohalla (${result.trackingCode}): ${result.issue.title} — ${issueUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Share2 className="h-4 w-4" />
                WhatsApp
              </a>
            </Button>
          </div>
        </motion.section>
      )}

      {/* Meri Reports (Current Device + Session) */}
      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-3">
          <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">
            {dict.track.myReportsTitle}
          </h2>
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            {mySlips.length} saved
          </span>
        </div>

        {mySlips.length === 0 ? (
          <div className="p-5 text-center">
            <p className="text-[14px] text-[var(--ink-soft)]">
              {dict.track.myReportsEmpty}
            </p>
            <Button asChild variant="outline" className="mt-3">
              <Link href="/report">File Your First Report</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">
            {mySlips.map((slip) => (
              <li
                key={slip.code}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[12px] font-bold text-[var(--register-green)]">
                    {slip.code}
                  </p>
                  <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                    {slip.title}
                  </p>
                  <p className="text-[12px] text-[var(--ink-muted)]">
                    {slip.area} ·{' '}
                    {DEPARTMENT_LABELS[slip.department] ?? slip.department}
                  </p>
                </div>
                <Link
                  href={`/issues/${slip.code}`}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-3 font-mono text-[12px] font-bold text-[var(--ink)] hover:border-[var(--register-green)] hover:text-[var(--register-green)]"
                >
                  Open →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
