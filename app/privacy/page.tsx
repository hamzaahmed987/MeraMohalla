import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/app/ui/action-button';

export const metadata: Metadata = {
  title: 'Privacy & Public Data Policy',
  description:
    'What stays public and what stays private on MeraMohalla, including ~100 m location rounding for crime reports and private evidence photos.',
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-3xl border border-hairline bg-surface p-8 shadow-panel">
        <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.12em] text-teal-dark">
          PRIVACY &amp; SAFETY RULES
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold leading-tight text-ink sm:text-[40px] tracking-[-.03em]">
          What is public, and what stays private.
        </h1>
        <p className="mt-3 text-[16px] leading-[1.6] text-body">
          Karachi residents should be able to report street problems without
          exposing their name, phone number, or home address.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-panel">
          <h2 className="font-display text-[17px] font-bold text-teal-dark tracking-[-.02em]">
            Shown on the Public Register
          </h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-[14px] text-body">
            <li>Tracking slip number (e.g. MM-KHI-0042)</li>
            <li>Issue category, short title, and cleaned summary</li>
            <li>Neighbourhood area and assigned municipal department</li>
            <li>Map pin (rounded to ~100 m for snatching and theft reports)</li>
            <li>Confirmation count, open duration, and status timeline</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-hairline bg-surface p-5 shadow-panel">
          <h2 className="font-display text-[17px] font-bold text-alert tracking-[-.02em]">
            Kept Private &amp; Protected
          </h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-[14px] text-body">
            <li>Reporter identity — guest sessions use anonymous IDs</li>
            <li>Raw submitted text and any accidental phone numbers or names</li>
            <li>
              Uploaded evidence photos — visible only to the reporter and
              assigned department officers via short-lived secure links
            </li>
            <li>
              Exact street coordinates for snatching/theft — never published on
              the public map or detail page
            </li>
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/report">File an Anonymous Report</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Back to Public Map</Link>
        </Button>
      </div>
    </div>
  );
}
