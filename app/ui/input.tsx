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
        'flex min-h-[48px] w-full rounded-2xl border border-hairline bg-surface px-4 py-2.5 text-[15px] text-ink shadow-panel transition duration-200 ease-out placeholder:text-muted hover:border-muted focus-visible:border-teal-dark focus-visible:outline-2 focus-visible:outline-teal-dark focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
