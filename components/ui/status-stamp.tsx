'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { IssueStatus } from '@/lib/types/database';
import { useI18n } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface StatusStampProps {
  status: IssueStatus;
  animateIn?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const STAMP_COLORS: Record<IssueStatus, string> = {
  pending: 'border-[var(--ink-muted)] text-[var(--ink-muted)]',
  confirmed: 'border-[var(--register-green)] text-[var(--register-green)]',
  in_progress: 'border-[var(--haldi-amber)] text-[var(--haldi-amber)]',
  fixed: 'border-[var(--fixed-green)] text-[var(--fixed-green)]',
  rejected: 'border-[var(--signal-red)] text-[var(--signal-red)]',
};

/**
 * Signature MeraMohalla rubber stamp.
 * Rotated -2deg, single border, uppercase wide letter-spaced, ink-press opacity,
 * scales 1.35 -> 1 with spring settling -6deg -> -2deg on reveal or status change.
 */
export function StatusStamp({
  status,
  animateIn = false,
  size = 'sm',
  className,
}: StatusStampProps) {
  const { t } = useI18n();
  const prefersReduced = useReducedMotion();
  const copy = t.stamps[status];
  const shouldAnimate = animateIn && !prefersReduced;

  return (
    <motion.span
      key={`${status}-${animateIn ? 'anim' : 'static'}`}
      initial={
        shouldAnimate
          ? { scale: 1.35, rotate: -6, opacity: 0.3 }
          : { scale: 1, rotate: -2, opacity: 0.95 }
      }
      animate={{ scale: 1, rotate: -2, opacity: 0.95 }}
      transition={
        shouldAnimate
          ? { type: 'spring', stiffness: 320, damping: 28 }
          : { duration: 0.12 }
      }
      className={cn(
        'rubber-stamp-rotate inline-flex select-none flex-col items-center justify-center rounded-lg border-[1.5px] bg-[var(--paper-surface)]/90 font-display font-bold uppercase leading-none backdrop-blur-sm transition-transform duration-200',
        STAMP_COLORS[status],
        size === 'sm'
          ? 'px-2 py-1 text-[10px] tracking-[0.14em]'
          : 'px-3 py-1.5 text-[12px] tracking-[0.16em]',
        className
      )}
    >
      <span className="whitespace-nowrap">{copy.primary}</span>
    </motion.span>
  );
}
