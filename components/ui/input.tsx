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
        'flex min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-[#020617] placeholder:text-[#475569] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0F172A] focus-visible:border-[#0F172A] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
