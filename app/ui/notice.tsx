import type { ReactNode } from "react";
import { toneSoft, type Tone } from "./tone";

// Inline message under a form or action. Alerts are announced immediately, the rest politely.
export function Notice({ tone = "info", className = "", children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <p role={tone === "alert" ? "alert" : "status"} className={`rounded-[10px] px-3 py-2.5 text-[13px] leading-normal ${toneSoft[tone]} ${className}`}>{children}</p>;
}
