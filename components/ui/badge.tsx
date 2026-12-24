import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-[4px] border px-2 py-0.5 text-[12px] font-semibold tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-[var(--register-green)] bg-[var(--register-green)] text-[var(--paper)]',
        secondary:
          'border-[var(--hairline)] bg-[var(--paper-dark)] text-[var(--ink)]',
        outline:
          'border-[var(--ink-soft)] bg-[var(--paper-card)] text-[var(--ink)]',
        warning:
          'border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] text-[var(--haldi-amber-dark)]',
        danger:
          'border-[var(--signal-red)] bg-[var(--signal-red-tint)] text-[var(--signal-red)]',
        fixed:
          'border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] text-[var(--fixed-green)]',
        info:
          'border-[var(--register-green)] bg-[var(--register-green-tint)] text-[var(--register-green)]',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
