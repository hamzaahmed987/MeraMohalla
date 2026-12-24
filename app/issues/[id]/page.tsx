import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Clock,
  Flame,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { IssueStatus } from '@/lib/types/database';
import {
  CATEGORY_META,
  DEPARTMENT_LABELS,
  STATUS_META,
  formatRelativeTime,
} from '@/lib/constants/issues';
import { IssueConfirmCard } from '@/components/issues/issue-confirm-card';
import { IssuePhotosCard } from '@/components/issues/issue-photos-card';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!UUID_REGEX.test(id) || !isSupabaseConfigured()) {
    notFound();
  }

  const supabase = await createClient();
  const [auth, { data: issue, error }, { data: hotspots }] = await Promise.all([
    getServerAuthContext(),
    supabase.from('issues').select('*').eq('id', id).maybeSingle(),
    supabase.rpc('get_hotspot_pairs'),
  ]);

  if (error || !issue) {
    notFound();
  }

  const isHotspot = (hotspots ?? []).some(
    (pair) =>
      pair.crime_issue_id === issue.id ||
      pair.streetlight_issue_id === issue.id
  );

  // Fetch public timeline rows, confirm status, and authorized private photo count (server-only)
  let timeline: Array<{
    id: number;
    status: IssueStatus;
    note: string | null;
    created_at: string;
  }> = [];
  let alreadyConfirmed = false;
  let authorizedPhotoCount = 0;

  if (process.env.SUPABASE_SECRET_KEY) {
    const admin = createAdminClient();

    let photoCountQuery = auth
      ? admin
          .from('reports')
          .select('id', { count: 'exact', head: true })
          .eq('issue_id', issue.id)
          .not('photo_path', 'is', null)
      : null;

    if (photoCountQuery && auth && auth.role !== 'authority') {
      photoCountQuery = photoCountQuery.eq('user_id', auth.userId);
    }

    const [historyRes, confirmRes, photoCountRes] = await Promise.all([
      admin
        .from('status_history')
        .select('id, status, note, created_at')
        .eq('issue_id', issue.id)
        .order('created_at', { ascending: true }),
      auth
        ? admin
            .from('confirmations')
            .select('issue_id')
            .eq('issue_id', issue.id)
            .eq('user_id', auth.userId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      photoCountQuery ?? Promise.resolve({ count: 0 }),
    ]);

    if (historyRes.data) {
      timeline = historyRes.data;
    }
    alreadyConfirmed = Boolean(confirmRes.data);
    authorizedPhotoCount = photoCountRes.count ?? 0;
  }

  const cat = CATEGORY_META[issue.category];
  const status = STATUS_META[issue.status];
  const deptLabel = DEPARTMENT_LABELS[issue.department] ?? issue.department;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Karachi map
        </Link>

        {auth?.role === 'authority' && (
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900 hover:bg-sky-100"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-sky-700" />
            Manage in Authority Dashboard →
          </Link>
        )}
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cat.bgClass} ${cat.textClass} ${cat.borderClass}`}
            >
              {cat.label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.bgClass} ${status.textClass} ${status.borderClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${status.dotClass}`} />
              {status.label}
            </span>
            <Badge variant="outline">Urgency {issue.urgency}/5</Badge>
            {issue.is_demo && <Badge variant="secondary">Demo data</Badge>}
          </div>

          {isHotspot && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
              <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Priority: police + power — An open crime report is within 150 m
                of an open streetlight outage here.
              </span>
            </div>
          )}

          <div>
            <CardTitle className="text-xl sm:text-2xl">{issue.title}</CardTitle>
            <CardDescription className="mt-2 text-sm text-slate-700">
              {issue.summary}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Neighborhood &amp; Coordinates
                </p>
                <p className="font-semibold text-slate-900">{issue.area}</p>
                <p className="font-mono text-xs text-slate-500">
                  {issue.lat.toFixed(cat.isCrime ? 3 : 4)},{' '}
                  {issue.lng.toFixed(cat.isCrime ? 3 : 4)}
                  {cat.isCrime ? ' (rounded ~100 m)' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Assigned Department
                </p>
                <p className="font-semibold text-slate-900">{deptLabel}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Community Reports / Confirmations
                </p>
                <p className="font-semibold text-slate-900">
                  {issue.report_count}{' '}
                  {issue.report_count === 1 ? 'person' : 'people'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="text-xs font-medium text-slate-500">Reported</p>
                <p className="font-semibold text-slate-900">
                  {formatRelativeTime(issue.created_at)}
                </p>
                {issue.resolved_at && (
                  <p className="text-xs text-emerald-700">
                    Fixed {formatRelativeTime(issue.resolved_at)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <IssueConfirmCard
            issueId={issue.id}
            initialStatus={issue.status}
            initialReportCount={issue.report_count}
            initialAlreadyConfirmed={alreadyConfirmed}
            isSignedIn={Boolean(auth)}
          />
        </CardContent>
      </Card>

      {/* Private Photos (Reporter & Authority only via short-lived signed URLs) */}
      <IssuePhotosCard
        issueId={issue.id}
        authorizedPhotoCount={authorizedPhotoCount}
        viewerRole={auth ? auth.role : 'visitor'}
      />

      {/* Status Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status Timeline</CardTitle>
          <CardDescription>
            Public audit trail of community confirmations and department
            updates.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className="text-sm text-slate-500">
              No status updates recorded yet.
            </p>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
              {timeline.map((entry) => {
                const entryStatus = STATUS_META[entry.status];
                return (
                  <li key={entry.id} className="relative">
                    <span
                      className={`absolute -left-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-white ${entryStatus.dotClass}`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {entryStatus.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(entry.created_at).toLocaleString('en-PK', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {entry.note}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
