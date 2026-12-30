import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold tracking-tight transition duration-200 ease-out',
  {
    variants: {
      variant: {
        default:
          'bg-teal-dark text-white',
        secondary:
          'bg-tint text-body',
        outline:
          'border border-hairline bg-surface text-body',
        warning:
          'bg-warn-soft text-warn',
        danger:
          'bg-alert-soft text-alert',
        fixed:
          'bg-ok-soft text-ok',
        info:
          'bg-brand-soft text-teal-dark',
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
