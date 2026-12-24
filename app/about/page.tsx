import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'About MeraMohalla',
  description:
    'How Karachi residents report street hazards, confirm neighbourhood issues, and keep municipal departments accountable on a public civic register.',
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] p-6 shadow-[2px_2px_0_rgba(26,29,26,0.12)]">
        <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--register-green)]">
          ABOUT THE REGISTER
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold leading-tight text-[var(--ink)] sm:text-[40px]">
          Gali ka masla, sab ke saamne.
        </h1>
        <p className="mt-3 text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          MeraMohalla is an independent public noticeboard and civic record
          register built for Karachi neighbourhoods. Residents log open
          manholes, dead streetlights, broken roads, garbage piles, water or
          sewage leaks, and street safety incidents in Urdu, Roman Urdu, or
          English.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            num: '01',
            title: 'No account needed',
            body: 'Anyone in Karachi can file a complaint slip in under a minute and receive an MM-KHI tracking code immediately.',
          },
          {
            num: '02',
            title: 'Neighbour confirmation',
            body: 'Residents nearby confirm what they see. Three confirmations stamp the issue as Confirmed and move it up the queue.',
          },
          {
            num: '03',
            title: 'Open public ledger',
            body: 'Every status change and department note stays on the public timeline with a live days-open counter until resolved.',
          },
        ].map((item) => (
          <div
            key={item.num}
            className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] p-4 shadow-[2px_2px_0_rgba(26,29,26,0.12)]"
          >
            <p className="font-mono text-[13px] font-bold text-[var(--register-green)]">
              {item.num}
            </p>
            <h2 className="mt-1 font-display text-[17px] font-bold text-[var(--ink)]">
              {item.title}
            </h2>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--ink-soft)]">
              {item.body}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] p-6 shadow-[2px_2px_0_rgba(26,29,26,0.12)]">
        <h2 className="font-display text-[21px] font-bold text-[var(--ink)]">
          Independent platform — not an emergency line
        </h2>
        <p className="mt-2 text-[15px] leading-[1.6] text-[var(--ink-soft)]">
          MeraMohalla is not affiliated with any government agency and does not
          dispatch emergency responders. If someone is in immediate danger,
          call <strong className="text-[var(--signal-red)]">Police 15</strong>{' '}
          or <strong>Rescue 1122</strong> right away.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/report">File a Report</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Return to Map</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
