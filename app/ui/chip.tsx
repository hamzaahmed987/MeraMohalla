import type { ReactNode } from "react";
import { toneSoft, type Tone } from "./tone";

export function Chip({ tone = "neutral", className = "", children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold leading-relaxed ${toneSoft[tone]} ${className}`}>{children}</span>;
}
