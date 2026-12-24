import type { Metadata } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { ReportRow } from '@/lib/types/database';
import { ReportForm } from '@/components/forms/report-form';

export const metadata: Metadata = {
  title: 'File a Civic Report',
  description:
    'Report an open manhole, dead streetlight, broken road, garbage, water leak, or street safety hazard in Karachi without creating an account.',
};

export const dynamic = 'force-dynamic';

export default async function ReportPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] p-6 shadow-[2px_2px_0_rgba(26,29,26,0.12)]">
          <h1 className="font-display text-[21px] font-bold text-[var(--ink)]">
            Reporting is temporarily unavailable
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-soft)]">
            Please try again shortly. For immediate emergencies in Karachi, call
            Police 15 or Rescue 1122.
          </p>
        </div>
      </div>
    );
  }

  const auth = await getServerAuthContext();
  let ownReports: ReportRow[] = [];

  if (auth) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(15);

      if (data) {
        ownReports = data;
      }
    } catch {
      ownReports = [];
    }
  }

  return <ReportForm initialAuth={auth} initialReports={ownReports} />;
}
