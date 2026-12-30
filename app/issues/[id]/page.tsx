import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Flame,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import type { IssueRow, IssueStatus } from '@/lib/types/database';
import {
  CATEGORY_META,
  DEPARTMENT_LABELS,
  formatRelativeTime,
} from '@/lib/constants/issues';
import {
  formatTrackingCode,
  getDaysOpen,
  getHoursOpen,
  matchIssueByCodeOrId,
  parseTrackingQuery,
} from '@/lib/constants/tracking';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
import { UrgencyTicks } from '@/components/ui/urgency-ticks';
import { EvidencePlate } from '@/components/issues/evidence-plate';
import { IssueConfirmCard } from '@/components/issues/issue-confirm-card';
import { IssuePhotosCard } from '@/components/issues/issue-photos-card';
import {
  DaysOpenCounter,
  DrawingTimeline,
  IssueShareBar,
} from '@/components/issues/issue-detail-client';

export const dynamic = 'force-dynamic';

async function resolveIssueByParam(param: string): Promise<IssueRow | null> {
  if (!isSupabaseConfigured()) return null;
  const parsed = parseTrackingQuery(param);
  if (!parsed.uuid && !parsed.hexTail) return null;

  const supabase = await createClient();

  if (parsed.uuid) {
    const { data } = await supabase
      .from('issues')
      .select('*')
      .eq('id', parsed.uuid)
      .maybeSingle();
    return data ?? null;
  }

  const { data } = await supabase
    .from('issues')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);

  if (!data) return null;
  return matchIssueByCodeOrId(data, param);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const issue = await resolveIssueByParam(id);
  if (!issue) {
    return {
      title: 'Record Not Found',
      description: 'This civic report could not be found in the Karachi register.',
    };
  }
  const code = formatTrackingCode(issue.id);
  return {
    title: `${code} — ${issue.title}`,
    description: `${issue.area} · ${issue.summary}`,
  };
}

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const issue = await resolveIssueByParam(id);

  if (!issue) {
    notFound();
  }

  const supabase = await createClient();
  const [auth, { data: hotspots }, { data: nearbyAreaIssues }] =
    await Promise.all([
      getServerAuthContext(),
      supabase.rpc('get_hotspot_pairs'),
      supabase
        .from('issues')
        .select('*')
        .eq('area', issue.area)
        .neq('id', issue.id)
        .neq('status', 'fixed')
        .order('urgency', { ascending: false })
        .limit(4),
    ]);

  const isHotspot = (hotspots ?? []).some(
    (pair) =>
      pair.crime_issue_id === issue.id ||
      pair.streetlight_issue_id === issue.id
  );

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

    const canInspectPhotos =
      auth?.role === 'admin' ||
      auth?.role === 'authority' ||
      (auth?.role === 'councilor' && auth.area === issue.area);
    if (photoCountQuery && auth && !canInspectPhotos) {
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

  const code = formatTrackingCode(issue.id);
  const cat = CATEGORY_META[issue.category];
  const deptLabel = DEPARTMENT_LABELS[issue.department] ?? issue.department;
  const days = getDaysOpen(issue.created_at, issue.resolved_at);
  const hours = getHoursOpen(issue.created_at, issue.resolved_at);
  const isFixed = issue.status === 'fixed';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 font-mono text-[13px] font-bold text-[var(--register-green)] underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Karachi Map
        </Link>

        {auth &&
          (auth.role === 'admin' ||
            auth.role === 'councilor' ||
            auth.role === 'authority') && (
          <Link
            href="/admin"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--paper-card)] px-3 font-mono text-[12px] font-bold text-[var(--ink)] hover:bg-[var(--paper-dark)]"
          >
            <ShieldCheck
              className="h-4 w-4 text-[var(--register-green)]"
              aria-hidden="true"
            />
            Open in Admin Panel →
          </Link>
        )}
      </div>

      {/* Main Municipal Complaint Slip */}
      <article className="relative rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-7">
        {/* Top Register Header + Overlapping Rubber Stamp */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[12px]">
              <span className="font-bold text-[var(--register-green)]">
                {code}
              </span>
              <span aria-hidden="true" className="text-[var(--ink-muted)]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-[var(--ink-soft)]">
                <CategoryGlyph
                  category={issue.category}
                  className="h-4 w-4 shrink-0"
                />
                {cat.label}
              </span>
              {issue.is_demo && (
                <>
                  <span aria-hidden="true" className="text-[var(--ink-muted)]">
                    ·
                  </span>
                  <span className="text-[11px] uppercase text-[var(--ink-muted)]">
                    Sample Report
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-[24px] font-extrabold leading-tight text-[var(--ink)] sm:text-[30px]">
              {issue.title}
            </h1>
          </div>

          <StatusStamp status={issue.status} animateIn />
        </div>

        {/* Hotspot Warning Strip */}
        {isHotspot && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--haldi-amber-dark)]">
            <Flame className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Police + Power dark zone — an open safety incident is within 150 m
              of an unlit streetlight here.
            </span>
          </div>
        )}

        {/* Summary & Days Open Counter */}
        <div className="mt-4 space-y-4">
          <p className="text-[16px] leading-[1.6] text-[var(--ink)]">
            {issue.summary}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <DaysOpenCounter days={days} hours={hours} isFixed={isFixed} />
            <UrgencyTicks urgency={issue.urgency} showLabel />
          </div>
        </div>

        {/* Evidence Plate (Newspaper Photo Frame or Architectural Hatched Plate) */}
        <div className="mt-5">
          <EvidencePlate
            category={issue.category}
            area={issue.area}
            createdAt={issue.created_at}
            trackingCode={code}
          />
        </div>

        {/* Structured Register Fields — NEVER display exact coords for crime */}
        <dl className="mt-5 grid grid-cols-1 gap-3 border-y border-[var(--hairline)] py-4 text-[14px] sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--register-green)]"
              aria-hidden="true"
            />
            <div>
              <dt className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                AREA &amp; LOCATION
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--ink)]">
                {issue.area}
              </dd>
              {cat.isCrime ? (
                <dd className="text-[12px] text-[var(--ink-muted)]">
                  Area-level location only (exact coordinates hidden for safety)
                </dd>
              ) : (
                <dd className="font-mono text-[12px] text-[var(--ink-muted)]">
                  {issue.lat.toFixed(4)}, {issue.lng.toFixed(4)}
                </dd>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Building2
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--register-green)]"
              aria-hidden="true"
            />
            <div>
              <dt className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                RESPONSIBLE DEPARTMENT
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--ink)]">
                {deptLabel}
              </dd>
              <dd className="text-[12px] text-[var(--ink-muted)]">
                Filed {formatRelativeTime(issue.created_at)}
              </dd>
            </div>
          </div>
        </dl>

        {/* Share / Copy / WhatsApp / Abuse Flag */}
        <div className="mt-4">
          <IssueShareBar
            trackingCode={code}
            title={issue.title}
            area={issue.area}
          />
        </div>

        {/* Community Confirmation Section */}
        <div className="mt-5">
          <IssueConfirmCard
            issueId={issue.id}
            initialStatus={issue.status}
            initialReportCount={issue.report_count}
            initialAlreadyConfirmed={alreadyConfirmed}
            isSignedIn={Boolean(auth)}
          />
        </div>
      </article>

      {/* Private Photos Viewer (Reporter + Staff only) */}
      <IssuePhotosCard
        issueId={issue.id}
        authorizedPhotoCount={authorizedPhotoCount}
        viewerRole={auth ? auth.role : 'visitor'}
      />

      {/* Scroll-Drawing Public Timeline */}
      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <div className="mb-4 border-b border-[var(--hairline)] pb-3">
          <h2 className="font-display text-[19px] font-bold text-[var(--ink)]">
            Public Record Timeline
          </h2>
          <p className="text-[13px] text-[var(--ink-soft)]">
            Every confirmation and department update stays permanently dated.
          </p>
        </div>
        <DrawingTimeline entries={timeline} />
      </section>

      {/* Nearby Open Issues in Same Area */}
      {nearbyAreaIssues && nearbyAreaIssues.length > 0 && (
        <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)]">
          <div className="border-b border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-2.5">
            <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">
              Other Open Reports in {issue.area}
            </h2>
          </div>
          <ul className="divide-y divide-[var(--hairline)]">
            {nearbyAreaIssues.map((other) => {
              const otherCode = formatTrackingCode(other.id);
              return (
                <li key={other.id}>
                  <Link
                    href={`/issues/${otherCode}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition duration-200 ease-out hover:bg-[var(--paper-dark)]/60"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-bold text-[var(--register-green)]">
                        {otherCode}
                      </p>
                      <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                        {other.title}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[12px] text-[var(--ink-muted)]">
                      {getDaysOpen(other.created_at)}d open →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
