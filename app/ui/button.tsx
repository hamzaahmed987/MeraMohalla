import type { ButtonHTMLAttributes } from "react";

const VARIANT = {
  primary: "border-teal-dark bg-teal-dark text-white enabled:hover:bg-teal-deep",
  ghost: "border-brand-line bg-surface text-teal-dark enabled:hover:bg-brand-soft",
  danger: "border-[#efc2b8] bg-surface text-alert enabled:hover:bg-alert-soft",
} as const;

// 44px tall on touch screens (pointer-coarse), 40px with a mouse. (Vizara app/ui/button.tsx)
export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANT }) {
  return <button type={type} className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3.5 py-2 text-[13px] font-semibold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-45 pointer-coarse:min-h-11 ${VARIANT[variant]} ${className}`} {...props} />;
}

export function LinkButton({ className = "", type = "button", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`cursor-pointer border-0 bg-transparent p-0 font-semibold text-teal-dark underline underline-offset-2 ${className}`} {...props} />;
}
