import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold tracking-tight transition duration-200 ease-out',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--register-green)] text-white',
        secondary:
          'bg-[var(--paper-ruled)] text-[var(--ink-soft)]',
        outline:
          'border border-[var(--hairline)] bg-[var(--paper-surface)] text-[var(--ink-soft)]',
        warning:
          'bg-[var(--haldi-amber-tint)] text-[var(--haldi-amber-dark)]',
        danger:
          'bg-[var(--signal-red-tint)] text-[var(--signal-red)]',
        fixed:
          'bg-[var(--fixed-green-tint)] text-[var(--fixed-green)]',
        info:
          'bg-[var(--register-green-tint)] text-[var(--register-green)]',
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
