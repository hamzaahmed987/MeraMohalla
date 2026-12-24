'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { Check, Copy, Flag, Share2 } from 'lucide-react';
import type { IssueStatus } from '@/lib/types/database';
import { useI18n } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function DaysOpenCounter({
  days,
  hours,
  isFixed,
}: {
  days: number;
  hours: number;
  isFixed: boolean;
}) {
  const { dict } = useI18n();
  const [displayDays, setDisplayDays] = React.useState(days);

  React.useEffect(() => {
    if (days <= 1) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let current = 0;
    const step = Math.max(1, Math.ceil(days / 16));
    const timer = window.setInterval(() => {
      current = Math.min(days, current + step);
      setDisplayDays(current);
      if (current >= days) window.clearInterval(timer);
    }, 28);
    return () => window.clearInterval(timer);
  }, [days]);

  const toneClass = isFixed
    ? 'border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] text-[var(--fixed-green)]'
    : days >= 14
      ? 'border-[var(--signal-red)] bg-[var(--signal-red-tint)] text-[var(--signal-red)]'
      : days >= 7
        ? 'border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] text-[var(--haldi-amber-dark)]'
        : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)]';

  return (
    <div
      className={cn(
        'inline-flex items-baseline gap-2 rounded-[4px] border px-3 py-1.5 font-mono tabular-nums',
        toneClass
      )}
    >
      <span className="text-[20px] font-extrabold leading-none">
        {days >= 1 ? displayDays : hours}
      </span>
      <span className="text-[12px] font-semibold">
        {isFixed
          ? dict.home.resolvedInLabel(days, hours)
          : dict.home.daysOpenLabel(days, hours)}
      </span>
    </div>
  );
}

export function IssueShareBar({
  trackingCode,
  title,
  area,
}: {
  trackingCode: string;
  title: string;
  area: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [abuseOpen, setAbuseOpen] = React.useState(false);
  const [abuseSent, setAbuseSent] = React.useState(false);

  const issueUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/issues/${trackingCode}`
      : `/issues/${trackingCode}`;

  const whatsappText = `MeraMohalla Karachi Register (${trackingCode}): ${title} — ${area}. Tasdeeq karein aur track karein: ${issueUrl}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(issueUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? 'Link Copied' : 'Copy Link'}
        </Button>

        <Button asChild variant="outline" size="sm">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            WhatsApp Share
          </a>
        </Button>

        <button
          type="button"
          onClick={() => setAbuseOpen((prev) => !prev)}
          className="ms-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] px-2.5 text-[12px] font-semibold text-[var(--ink-muted)] hover:text-[var(--signal-red)] cursor-pointer"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          Report abuse / wrong info
        </button>
      </div>

      {abuseOpen && (
        <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] p-3.5 text-[13px]">
          {abuseSent ? (
            <p className="font-semibold text-[var(--register-green)]">
              Noted — thank you for helping keep the Karachi civic register
              accurate and free of personal information.
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[var(--ink-soft)]">
                Does this slip contain private phone numbers, names, spam, or
                false information?
              </p>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setAbuseSent(true)}
              >
                Flag for Review
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DrawingTimeline({
  entries,
}: {
  entries: Array<{
    id: number;
    status: IssueStatus;
    note: string | null;
    created_at: string;
  }>;
}) {
  const { dict } = useI18n();

  if (entries.length === 0) {
    return (
      <p className="text-[14px] text-[var(--ink-muted)]">
        No status entries recorded yet.
      </p>
    );
  }

  return (
    <div className="relative ps-6">
      {/* Scroll-drawn vertical ledger rule */}
      <motion.span
        aria-hidden="true"
        initial={{ scaleY: 0 }}
        whileInView={{ scaleY: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: 'top' }}
        className="absolute bottom-2 start-2 top-2 w-[2px] bg-[var(--register-green)]"
      />

      <ol className="space-y-5">
        {entries.map((entry, idx) => {
          const stampText = dict.stamps[entry.status];
          const dotTone =
            entry.status === 'fixed'
              ? 'bg-[var(--fixed-green)]'
              : entry.status === 'in_progress'
                ? 'bg-[var(--haldi-amber)]'
                : entry.status === 'rejected'
                  ? 'bg-[var(--signal-red)]'
                  : 'bg-[var(--register-green)]';

          return (
            <motion.li
              key={entry.id}
              initial={{ opacity: 0, x: -6 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{
                duration: 0.22,
                delay: Math.min(idx * 0.06, 0.3),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute -start-[21px] top-1.5 h-3 w-3 rounded-full border-2 border-[var(--paper-card)]',
                  dotTone
                )}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[3px] border border-[var(--ink)] bg-[var(--paper)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
                  {stampText.primary}
                </span>
                <span className="font-mono text-[12px] text-[var(--ink-muted)]">
                  {new Date(entry.created_at).toLocaleString('en-PK', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
              </div>
              {entry.note && (
                <p className="mt-1 text-[14px] leading-[1.55] text-[var(--ink-soft)]">
                  {entry.note}
                </p>
              )}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
