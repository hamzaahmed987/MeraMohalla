import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] font-semibold transition duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-dark focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-teal-dark text-white shadow-panel hover:bg-teal-deep hover:shadow-float',
        ink: 'bg-ink text-white shadow-panel hover:bg-teal-dark hover:shadow-float',
        secondary:
          'bg-tint text-ink hover:bg-brand-soft hover:text-teal-dark',
        outline:
          'border border-hairline bg-surface text-ink shadow-panel hover:border-teal-dark hover:text-teal-dark',
        ghost: 'text-body hover:bg-tint hover:text-ink',
        destructive:
          'bg-alert text-white shadow-panel hover:bg-[#992d22]',
        danger:
          'bg-alert text-white shadow-panel hover:bg-[#992d22]',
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
