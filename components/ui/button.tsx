import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] font-semibold transition duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--register-green)] focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)] hover:bg-[var(--register-green-dark)] hover:shadow-[var(--shadow-soft-hover)]',
        ink: 'bg-[var(--ink)] text-white shadow-[var(--shadow-soft)] hover:bg-[var(--register-green)] hover:shadow-[var(--shadow-soft-hover)]',
        secondary:
          'bg-[var(--paper-ruled)] text-[var(--ink)] hover:bg-[var(--register-green-tint)] hover:text-[var(--register-green)]',
        outline:
          'border border-[var(--hairline)] bg-[var(--paper-surface)] text-[var(--ink)] shadow-[var(--shadow-soft)] hover:border-[var(--register-green)] hover:text-[var(--register-green)]',
        ghost: 'text-[var(--ink-soft)] hover:bg-[var(--paper-ruled)] hover:text-[var(--ink)]',
        destructive:
          'bg-[var(--signal-red)] text-white shadow-[var(--shadow-soft)] hover:bg-[#992d22]',
        danger:
          'bg-[var(--signal-red)] text-white shadow-[var(--shadow-soft)] hover:bg-[#992d22]',
      },
      size: {
        default: 'min-h-[44px] px-5 py-2',
        sm: 'min-h-[40px] px-3 text-[13px]',
        lg: 'min-h-[50px] px-7 text-[15px]',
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
