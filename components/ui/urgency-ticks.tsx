import * as React from 'react';
import { cn } from '@/lib/utils';

interface UrgencyTicksProps {
  urgency: number;
  showLabel?: boolean;
  className?: string;
}

/**
 * Displays urgency 1-5 as 5 physical register tick marks instead of "4/5" text.
 * Signal red strictly reserved for urgency 5; Haldi amber for 4; Ink for 1-3.
 */
export function UrgencyTicks({
  urgency,
  showLabel = false,
  className,
}: UrgencyTicksProps) {
  const clamped = Math.max(1, Math.min(5, Math.round(urgency)));
  const activeColor =
    clamped >= 5
      ? 'bg-[var(--signal-red)]'
      : clamped === 4
        ? 'bg-[var(--haldi-amber)]'
        : 'bg-[var(--ink)]';

  return (
    <span
      role="img"
      aria-label={`Urgency ${clamped} of 5`}
      title={`Urgency ${clamped} of 5`}
      className={cn('inline-flex items-center gap-2', className)}
    >
      <span className="inline-flex items-end gap-[2.5px]">
        {[1, 2, 3, 4, 5].map((level) => (
          <span
            key={level}
            aria-hidden="true"
            className={cn(
              'w-[3.5px] rounded-[1px]',
              level === 1 && 'h-[6px]',
              level === 2 && 'h-[8px]',
              level === 3 && 'h-[10px]',
              level === 4 && 'h-[12px]',
              level === 5 && 'h-[14px]',
              level <= clamped ? activeColor : 'bg-[var(--hairline)]'
            )}
          />
        ))}
      </span>
      {showLabel && (
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-soft)]">
          Urgency {clamped}/5
        </span>
      )}
    </span>
  );
}
