'use client';

import * as React from 'react';
import Link from 'next/link';
import type { IssueCategory } from '@/lib/types/database';
import { formatTrackingCode, getDaysOpen, getHoursOpen } from '@/lib/constants/tracking';
import { useI18n } from '@/lib/i18n/context';

export interface TickerIssueItem {
  id: string;
  area: string;
  category: IssueCategory;
  urgency: number;
  created_at: string;
}

interface MohallaTickerProps {
  items: TickerIssueItem[];
}

export function MohallaTicker({ items }: MohallaTickerProps) {
  const { dict } = useI18n();

  if (items.length === 0) return null;

  // Duplicate list for seamless marquee loop
  const trackItems = [...items, ...items];

  return (
    <div
      aria-label="Latest open mohalla reports"
      className="no-print border-b border-[var(--hairline)] bg-[var(--paper-dark)] text-[var(--ink)]"
    >
      <div className="mx-auto flex max-w-[1440px] items-stretch overflow-hidden">
        <div className="z-10 flex shrink-0 items-center gap-2 border-e border-[var(--hairline)] bg-[var(--ink)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--paper)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--haldi-amber)]"
          />
          <span className="font-mono whitespace-nowrap">{dict.ticker.label}</span>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <div className="ticker-track flex w-max items-center py-1.5">
            {trackItems.map((item, idx) => {
              const code = formatTrackingCode(item.id);
              const days = getDaysOpen(item.created_at);
              const hours = getHoursOpen(item.created_at);
              const ageText =
                days >= 1
                  ? `${days}d ${dict.ticker.pending}`
                  : `${hours}h ${dict.ticker.pending}`;
              const categoryLabel = dict.categories[item.category] ?? item.category;

              return (
                <Link
                  key={`${item.id}-${idx}`}
                  href={`/issues/${code}`}
                  className="inline-flex items-center gap-2 border-e border-[var(--hairline)] px-4 font-mono text-[12px] text-[var(--ink)] transition-colors hover:bg-[var(--paper-card)] hover:text-[var(--register-green)]"
                >
                  <span
                    className={
                      item.urgency >= 5
                        ? 'font-bold text-[var(--signal-red)]'
                        : 'font-semibold text-[var(--register-green)]'
                    }
                  >
                    {code}
                  </span>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span className="font-sans font-semibold">{item.area}</span>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span className="font-sans text-[var(--ink-soft)]">
                    {categoryLabel}
                  </span>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span
                    className={
                      days >= 14
                        ? 'font-semibold text-[var(--signal-red)]'
                        : days >= 7
                          ? 'font-semibold text-[var(--haldi-amber-dark)]'
                          : 'text-[var(--ink-muted)]'
                    }
                  >
                    {ageText}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
