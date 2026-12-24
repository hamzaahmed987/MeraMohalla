'use client';

import * as React from 'react';
import type { IssueCategory } from '@/lib/types/database';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { useI18n } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface EvidencePlateProps {
  category: IssueCategory;
  area: string;
  trackingCode: string;
  createdAt: string;
  photoUrl?: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Newspaper-style evidence photo plate (when a photo is available) or a
 * designed hatched-paper architectural plate with large category glyph
 * when no photo exists — never a grey box or stock photo.
 */
export function EvidencePlate({
  category,
  area,
  trackingCode,
  createdAt,
  photoUrl,
  compact = false,
  className,
}: EvidencePlateProps) {
  const { t } = useI18n();
  const formattedDate = React.useMemo(() => {
    try {
      return new Date(createdAt).toLocaleDateString('en-PK', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  }, [createdAt]);

  return (
    <figure
      className={cn(
        'overflow-hidden rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)]',
        className
      )}
    >
      {photoUrl ? (
        <div
          className={cn(
            'relative w-full overflow-hidden bg-[var(--paper-ruled)]',
            compact ? 'aspect-[16/9]' : 'aspect-[16/10]'
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={`${t.categories[category]} in ${area} (${trackingCode})`}
            loading="lazy"
            className="h-full w-full object-cover contrast-[1.04] sepia-[0.08]"
          />
        </div>
      ) : (
        <div
          className={cn(
            'paper-hatch relative flex flex-col items-center justify-center gap-2 px-4 text-center',
            compact ? 'h-24' : 'h-44'
          )}
        >
          <CategoryGlyph
            category={category}
            size={compact ? 28 : 44}
            className="text-[var(--ink)] opacity-45"
            aria-hidden="true"
          />
          <p className="max-w-[240px] text-[12px] font-medium leading-snug text-[var(--ink-muted)]">
            {t.home.noPhotoCaption}
          </p>
        </div>
      )}

      <figcaption className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] bg-[var(--paper-ruled)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
        <span className="truncate font-semibold text-[var(--ink)]">{area}</span>
        <span className="shrink-0">
          {formattedDate} · {trackingCode}
        </span>
      </figcaption>
    </figure>
  );
}
