import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[4px] text-[14px] font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'border border-[var(--register-green)] bg-[var(--register-green)] text-[var(--paper-surface)] shadow-[2px_2px_0_rgba(26,29,26,0.18)] hover:bg-[var(--ink)] hover:border-[var(--ink)]',
        ink: 'border border-[var(--ink)] bg-[var(--ink)] text-[var(--paper-surface)] shadow-[2px_2px_0_rgba(26,29,26,0.18)] hover:bg-[var(--register-green)] hover:border-[var(--register-green)]',
        secondary:
          'border border-[var(--hairline)] bg-[var(--paper-ruled)] text-[var(--ink)] hover:border-[var(--ink)]',
        outline:
          'border border-[var(--ink)] bg-[var(--paper-surface)] text-[var(--ink)] shadow-[2px_2px_0_rgba(26,29,26,0.12)] hover:bg-[var(--ink)] hover:text-[var(--paper-surface)]',
        ghost: 'text-[var(--ink)] hover:bg-[var(--paper-ruled)]',
        destructive:
          'border border-[var(--signal-red)] bg-[var(--signal-red)] text-[var(--paper-surface)] shadow-[2px_2px_0_rgba(26,29,26,0.18)] hover:bg-[#992d22]',
        danger:
          'border border-[var(--signal-red)] bg-[var(--signal-red)] text-[var(--paper-surface)] shadow-[2px_2px_0_rgba(26,29,26,0.18)] hover:bg-[#992d22]',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2',
        sm: 'min-h-[38px] px-3 text-[13px]',
        lg: 'min-h-[48px] px-6 text-[15px]',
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
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }));

    if (asChild && React.isValidElement<{ className?: string }>(children)) {
      return React.cloneElement(children, {
        className: cn(classes, children.props.className),
      });
    }

    return (
      <button className={classes} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
