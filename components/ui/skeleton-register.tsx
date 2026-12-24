import * as React from 'react';

export function MapSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Karachi map"
      className="paper-skeleton flex h-full w-full items-center justify-center border border-[var(--hairline)]"
    >
      <span className="rounded-xl border border-[var(--hairline)] bg-[var(--paper-card)] px-3 py-1.5 font-mono text-[12px] font-semibold text-[var(--ink-muted)]">
        Karachi map loading…
      </span>
    </div>
  );
}

export function RegisterPageSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1200px] space-y-6 px-4 py-6"
      aria-busy="true"
      aria-label="Loading register"
    >
      <div className="space-y-2 border-b border-[var(--hairline)] pb-4">
        <div className="paper-skeleton h-3 w-36 rounded-md" />
        <div className="paper-skeleton h-9 w-2/3 max-w-md rounded-md" />
        <div className="paper-skeleton h-4 w-full max-w-xl rounded-md" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="paper-skeleton h-[420px] rounded-xl border border-[var(--hairline)] lg:col-span-8" />
        <div className="space-y-3 lg:col-span-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="space-y-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--paper-surface)] p-4"
            >
              <div className="flex justify-between">
                <div className="paper-skeleton h-3 w-24 rounded-md" />
                <div className="paper-skeleton h-5 w-20 rounded-md" />
              </div>
              <div className="paper-skeleton h-5 w-4/5 rounded-md" />
              <div className="paper-skeleton h-3 w-full rounded-md" />
              <div className="paper-skeleton h-20 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
