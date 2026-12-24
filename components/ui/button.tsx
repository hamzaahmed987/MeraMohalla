import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0A4D2A] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:opacity-90',
  {
    variants: {
      variant: {
        // High-contrast MeraMohalla Forest Green primary & Warm Orange CTA
        default: 'bg-[#0A4D2A] text-white hover:bg-[#06331C] shadow-xs',
        orange: 'bg-[#D95B00] text-white hover:bg-[#B84A00] shadow-xs',
        secondary: 'bg-[#E6F2EA] text-[#06331C] hover:bg-[#D5E9DC]',
        outline:
          'border border-[#C7DDD0] bg-white text-[#06331C] hover:bg-[#F4F8F4]',
        ghost: 'text-[#06331C] hover:bg-[#E6F2EA]',
        destructive: 'bg-[#DC2626] text-white hover:bg-red-700 shadow-xs',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2',
        sm: 'min-h-[36px] rounded-lg px-3 text-xs',
        lg: 'min-h-[48px] rounded-xl px-6 text-base',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
