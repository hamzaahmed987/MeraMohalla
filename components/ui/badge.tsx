import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#0E8A3E]/30 bg-[#E6F2EA] text-[#0A4D2A]',
        orange: 'border-orange-300 bg-[#FFF4E8] text-[#B84A00]',
        secondary: 'border-[#D5E4DA] bg-[#F4F8F4] text-[#06331C]',
        outline: 'border-[#C7DDD0] bg-white text-[#06331C]',
        warning: 'border-orange-300 bg-orange-50 text-orange-950',
        danger: 'border-red-300 bg-red-50 text-red-900',
        info: 'border-emerald-300 bg-emerald-50 text-emerald-900',
      },
    },
    defaultVariants: {
      variant: 'default',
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
