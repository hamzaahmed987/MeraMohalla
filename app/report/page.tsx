import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { ReportRow } from '@/lib/types/database';
import { ReportForm } from '@/components/forms/report-form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function ReportPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-6">
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-5 w-5" />
              <CardTitle className="text-amber-950">
                Supabase environment variables required
              </CardTitle>
            </div>
            <CardDescription className="text-amber-900">
              Configure <code className="font-mono text-xs">.env.local</code>{' '}
              before submitting reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/auth"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Open Account &amp; Setup →
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const auth = await getServerAuthContext();
  let ownReports: ReportRow[] = [];

  if (auth) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (data) {
      ownReports = data;
    }
  }

  return <ReportForm initialAuth={auth} initialReports={ownReports} />;
}
