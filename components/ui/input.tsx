import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        'flex min-h-[48px] w-full rounded-2xl border border-[var(--hairline)] bg-[var(--paper-surface)] px-4 py-2.5 text-[15px] text-[var(--ink)] shadow-[var(--shadow-soft)] transition duration-200 ease-out placeholder:text-[var(--ink-muted)] hover:border-[var(--ink-muted)] focus-visible:border-[var(--register-green)] focus-visible:outline-2 focus-visible:outline-[var(--register-green)] focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
