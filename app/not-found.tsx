import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Page Not Found',
  description: 'This record or page was not found in the MeraMohalla register.',
};

const POPULAR_AREAS = [
  'Gulshan-e-Iqbal',
  'DHA',
  'Clifton',
  'PECHS',
  'North Nazimabad',
  'Saddar',
  'Korangi',
  'Lyari',
];

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] p-8 shadow-[var(--shadow-soft)] sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
          <div>
            <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--signal-red)]">
              ERROR 404 · RECORD MISSING
            </p>
            <h1 className="mt-1 font-display text-[28px] font-extrabold text-[var(--ink)] sm:text-[40px]">
              Yeh safha register mein nahi mila.
            </h1>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 -rotate-3 rounded-lg border-2 border-[var(--signal-red)] px-2.5 py-1 font-mono text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--signal-red)]"
          >
            404
          </span>
        </div>

        <p className="mt-4 text-[15px] leading-[1.6] text-[var(--ink-soft)]">
          The page or tracking slip you opened does not exist or may have moved.
          Search for a tracking code (like{' '}
          <span className="font-mono font-semibold text-[var(--ink)]">
            MM-KHI-0001
          </span>
          ) or jump straight to a Karachi neighbourhood below.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/track">Track a Report</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/report">File a New Report</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/">Open Karachi Map</Link>
          </Button>
        </div>

        <div className="mt-6 border-t border-[var(--hairline)] pt-5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
            POPULAR KARACHI AREAS
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {POPULAR_AREAS.map((area) => (
              <Link
                key={area}
                href={`/?area=${encodeURIComponent(area)}`}
                className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--hairline)] bg-[var(--paper)] px-3.5 text-[13px] font-medium text-[var(--ink)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:bg-[var(--register-green)] hover:text-[var(--paper)]"
              >
                {area}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
