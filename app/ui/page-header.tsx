import type { ReactNode } from "react";
import { Button } from "./button";

// The one page header every admin screen uses (Vizara app/admin-panel/page-header.tsx pattern):
// optional eyebrow, title, short intro, actions on the right.
export function PageHeader({ eyebrow, title, intro, actions, compact = false }: { eyebrow?: string; title: string; intro?: ReactNode; actions?: ReactNode; compact?: boolean }) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-x-5 gap-y-2 border-b border-hairline ${compact ? "mb-3 pb-3" : "mb-6 gap-y-3 pb-5"}`}>
      <div className="min-w-0">
        {eyebrow && <p className="m-0 mb-1 text-[12px] font-extrabold uppercase tracking-[.12em] text-teal-dark">{eyebrow}</p>}
        <h1 className={`m-0 font-display font-bold leading-[1.2] tracking-[-.03em] text-heading ${compact ? "text-[clamp(22px,2.4vw,28px)]" : "text-[clamp(26px,3vw,34px)]"}`}>{title}</h1>
        {intro && <p className={`m-0 max-w-[760px] text-[14px] leading-relaxed text-body ${compact ? "mt-0.5" : "mt-1.5"}`}>{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

export function RefreshButton({ busy = false, onClick }: { busy?: boolean; onClick: () => void }) {
  return <Button variant="ghost" disabled={busy} onClick={onClick}>{busy ? "Refreshing…" : "Refresh"}</Button>;
}
