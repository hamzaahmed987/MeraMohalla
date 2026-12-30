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
      className="no-print border-b border-hairline/60 bg-surface/70 text-ink"
    >
      <div className="mx-auto flex max-w-[1440px] items-stretch overflow-hidden">
        <div className="z-10 flex shrink-0 items-center gap-2 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-teal-dark">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-ok"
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
                  className="inline-flex items-center gap-2 px-4 font-mono text-[12px] text-body transition duration-200 ease-out hover:text-teal-dark"
                >
                  <span
                    className={
                      item.urgency >= 5
                        ? 'font-bold text-alert'
                        : 'font-semibold text-teal-dark'
                    }
                  >
                    {code}
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    ·
                  </span>
                  <span className="font-sans font-semibold">{item.area}</span>
                  <span aria-hidden="true" className="text-muted">
                    ·
                  </span>
                  <span className="font-sans text-body">
                    {categoryLabel}
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    ·
                  </span>
                  <span
                    className={
                      days >= 14
                        ? 'font-semibold text-alert'
                        : days >= 7
                          ? 'font-semibold text-warn'
                          : 'text-muted'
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
