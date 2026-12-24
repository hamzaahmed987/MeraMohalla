import Image from 'next/image';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { AuthorityDashboard } from '@/components/dashboard/authority-dashboard';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-amber-500/40 bg-[#1B2336] p-6 text-[#F8FAFC]">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="font-mono text-lg font-bold">
              Supabase environment variables required
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Configure <code className="font-mono text-xs text-[#F8FAFC]">.env.local</code> to
            use the Authority Operations Console.
          </p>
        </div>
      </div>
    );
  }

  const auth = await getServerAuthContext();

  if (!auth || auth.role !== 'authority') {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <div className="overflow-hidden rounded-2xl border border-[#275842] bg-[#103224] shadow-lg">
          <div className="border-b border-[#1E4735] bg-[#0B261B] px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F97316]/50 bg-[#F97316]/15 px-2.5 py-0.5 text-xs font-bold text-[#FDBA74]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Simulated Authority Console (Hackathon Demo)
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#275842] bg-[#173F2E] px-2.5 py-0.5 text-xs font-semibold text-[#F4FBF7]">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Officer Sign-In Required
                </span>
              </div>
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white p-1">
                <Image
                  src="/logo.png"
                  alt="MeraMohalla logo"
                  width={40}
                  height={40}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <h1 className="mt-3 font-mono text-xl font-bold tracking-tight text-[#F4FBF7]">
              Karachi Municipal Dispatch Portal
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#9BC0AD]">
              Dedicated dark-forest operations workspace for prioritizing urgent
              issues, coordinating Police + Power hotspots, and publishing live
              status updates.
            </p>
          </div>

          <div className="space-y-5 p-6">
            <div className="rounded-xl border border-[#1E4735] bg-[#061A12] p-4 text-sm leading-relaxed text-[#F4FBF7]">
              {auth ? (
                <p>
                  You are currently signed in as a{' '}
                  <strong className="text-[#4ADE80]">citizen</strong> (
                  {auth.isAnonymous ? 'anonymous session' : auth.email}). Switch
                  to a simulated authority account with{' '}
                  <code className="rounded bg-[#173F2E] px-1.5 py-0.5 font-mono text-xs text-[#FDBA74]">
                    role = &apos;authority&apos;
                  </code>{' '}
                  to access the dispatch console.
                </p>
              ) : (
                <p>
                  Sign in with a simulated authority email and password account
                  to access the priority queue and update civic issue statuses.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/auth"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#C2410C]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sign in to Authority Console
              </Link>
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#275842] bg-[#173F2E] px-4 text-sm font-semibold text-[#F4FBF7] transition-colors duration-150 hover:bg-[#1E4F3A]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                Return to Public Map
              </Link>
            </div>

            <div className="space-y-2 rounded-xl border border-[#1E4735] bg-[#061A12] p-4 text-xs text-[#9BC0AD]">
              <p className="font-bold text-[#F4FBF7]">
                Setup a simulated authority user (15 seconds):
              </p>
              <ol className="list-decimal space-y-1 pl-4 leading-relaxed">
                <li>
                  In Supabase Dashboard → <strong className="text-[#F4FBF7]">Authentication → Users</strong>,
                  click <strong className="text-[#F4FBF7]">Add user → Create new user</strong> (check{' '}
                  <em>Auto Confirm User</em>).
                </li>
                <li>
                  Run in Supabase <strong className="text-[#F4FBF7]">SQL Editor</strong> with that email:
                </li>
              </ol>
              <pre className="overflow-x-auto rounded-lg border border-[#1E4735] bg-[#103224] p-3 font-mono text-xs text-[#4ADE80]">
{`update public.profiles
set role = 'authority', department = 'roads'
where id = (
  select id from auth.users where email = 'authority@meramohalla.demo'
);`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    );
  }

  let issues: IssueRow[] = [];
  let hotspots: HotspotPairRow[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = await createClient();
    const [issuesRes, hotspotsRes] = await Promise.all([
      supabase
        .from('issues')
        .select('*')
        .order('urgency', { ascending: false })
        .order('report_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(500),
      supabase.rpc('get_hotspot_pairs'),
    ]);

    if (issuesRes.error) {
      fetchError = issuesRes.error.message;
    } else if (issuesRes.data) {
      issues = issuesRes.data;
    }

    if (!hotspotsRes.error && hotspotsRes.data) {
      hotspots = hotspotsRes.data;
    }
  } catch (err) {
    fetchError =
      err instanceof Error ? err.message : 'Unable to load priority queue.';
  }

  return (
    <AuthorityDashboard
      initialIssues={issues}
      initialHotspots={hotspots}
      authorityDepartment={auth.department}
      authorityEmail={auth.email}
      fetchError={fetchError}
    />
  );
}
