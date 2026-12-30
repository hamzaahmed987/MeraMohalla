'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Flame,
  Loader2,
  LogOut,
  MapPin,
  Navigation,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type {
  HotspotPairRow,
  IssueCategory,
  IssueRow,
  IssueStatus,
  UserRole,
} from '@/lib/types/database';
import {
  ALL_AUTHORITY_DEPARTMENTS,
  CATEGORY_META,
  DEPARTMENT_LABELS,
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  OPERATIONAL_DEPARTMENTS,
  isOpenStatus,
} from '@/lib/constants/issues';
import { KARACHI_AREAS } from '@/lib/constants/karachi-areas';
import { ROLE_LABELS } from '@/lib/constants/roles';
import { formatTrackingCode, getDaysOpen } from '@/lib/constants/tracking';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
import { UrgencyTicks } from '@/components/ui/urgency-ticks';
import { IssuePhotosCard } from '@/components/issues/issue-photos-card';
import {
  TeamManagement,
  type TeamUser,
} from '@/components/admin/team-management';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface AdminPanelAuth {
  userId: string;
  email: string | null;
  role: UserRole;
  department: string | null;
  area: string | null;
  displayName: string | null;
}

interface AdminPanelProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  auth: AdminPanelAuth;
  fetchError: string | null;
  teamUsers?: TeamUser[];
  teamError?: string | null;
  photoCounts?: Record<string, number>;
  councilorsByArea?: Record<string, string>;
}

const QUICK_NOTES = [
  'Area visit kiya, masla confirm hai.',
  'Field crew dispatched to site.',
  'Site inspection completed.',
  'Repair completed and verified on site.',
  'Department ko escalate kar diya hai.',
] as const;

const selectClass =
  'min-h-[44px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper-card)] px-3 text-[13px] font-semibold text-[var(--ink)]';

function sortByPriorityWeight(list: IssueRow[]): IssueRow[] {
  return [...list].sort((a, b) => {
    const aOpen = isOpenStatus(a.status) ? 1 : 0;
    const bOpen = isOpenStatus(b.status) ? 1 : 0;
    if (bOpen !== aOpen) return bOpen - aOpen;
    const aWeight = a.urgency * (getDaysOpen(a.created_at) + 1);
    const bWeight = b.urgency * (getDaysOpen(b.created_at) + 1);
    if (bWeight !== aWeight) return bWeight - aWeight;
    return b.report_count - a.report_count;
  });
}

export function AdminPanel({
  initialIssues,
  initialHotspots,
  auth,
  fetchError,
  teamUsers = [],
  teamError = null,
  photoCounts = {},
  councilorsByArea = {},
}: AdminPanelProps) {
  const router = useRouter();
  const isCouncilor = auth.role === 'councilor';
  const scopeLabel = isCouncilor
    ? auth.area
      ? `Your area: ${auth.area}`
      : 'No area assigned yet'
    : auth.role === 'authority' && auth.department && auth.department !== 'all'
      ? (DEPARTMENT_LABELS[auth.department] ?? auth.department)
      : 'All Karachi';

  const [issues, setIssues] = React.useState<IssueRow[]>(() =>
    sortByPriorityWeight(initialIssues)
  );
  const [searchQuery, setSearchQuery] = React.useState('');
  const [areaFilter, setAreaFilter] = React.useState<string>(
    isCouncilor && auth.area ? auth.area : 'all'
  );
  const [departmentFilter, setDepartmentFilter] = React.useState<string>(
    auth.role === 'authority' &&
      auth.department &&
      (OPERATIONAL_DEPARTMENTS as readonly string[]).includes(auth.department)
      ? auth.department
      : 'all'
  );
  const [categoryFilter, setCategoryFilter] = React.useState<
    'all' | IssueCategory
  >('all');
  const [statusFilter, setStatusFilter] = React.useState<
    'open' | 'all' | IssueStatus
  >('open');

  const [selectedId, setSelectedId] = React.useState<string | null>(
    () => sortByPriorityWeight(initialIssues)[0]?.id ?? null
  );
  const [draftStatus, setDraftStatus] =
    React.useState<IssueStatus>('in_progress');
  const [draftForId, setDraftForId] = React.useState<string | null>(null);
  const [draftNote, setDraftNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [stampKey, setStampKey] = React.useState(0);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = React.useState(false);
  const [urgencyOnly, setUrgencyOnly] = React.useState(false);
  const [mobileView, setMobileView] = React.useState<'queue' | 'detail'>(
    'queue'
  );
  const inspectorRef = React.useRef<HTMLElement | null>(null);

  // Live updates; councilors never receive other areas into their queue.
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('meramohalla-admin-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as IssueRow;
            if (isCouncilor && inserted.area !== auth.area) return;
            setIssues((prev) =>
              sortByPriorityWeight(
                prev.some((i) => i.id === inserted.id)
                  ? prev
                  : [inserted, ...prev]
              )
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as IssueRow;
            setIssues((prev) =>
              sortByPriorityWeight(
                prev.map((i) => (i.id === updated.id ? updated : i))
              )
            );
          }
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isCouncilor, auth.area]);

  const hotspotIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const pair of initialHotspots) {
      set.add(pair.crime_issue_id);
      set.add(pair.streetlight_issue_id);
    }
    return set;
  }, [initialHotspots]);

  const areaOptions = React.useMemo(() => {
    const names = new Set<string>(KARACHI_AREAS.map((a) => a.name));
    for (const issue of issues) names.add(issue.area);
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [issues]);

  const stats = React.useMemo(() => {
    const open = issues.filter((i) => isOpenStatus(i.status));
    return {
      open: open.length,
      urgent: open.filter((i) => i.urgency >= 4).length,
      pending: issues.filter((i) => i.status === 'pending').length,
      inProgress: issues.filter((i) => i.status === 'in_progress').length,
      fixed: issues.filter((i) => i.status === 'fixed').length,
    };
  }, [issues]);

  const topAreas = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of issues) {
      if (!isOpenStatus(issue.status)) continue;
      counts.set(issue.area, (counts.get(issue.area) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [issues]);

  const queue = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (areaFilter !== 'all' && issue.area !== areaFilter) return false;
      if (departmentFilter !== 'all' && issue.department !== departmentFilter)
        return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter)
        return false;
      if (urgencyOnly && issue.urgency < 4) return false;
      if (statusFilter === 'open' && !isOpenStatus(issue.status)) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'open' &&
        issue.status !== statusFilter
      )
        return false;
      if (q) {
        const hay =
          `${formatTrackingCode(issue.id)} ${issue.title} ${issue.area} ${issue.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, areaFilter, departmentFilter, categoryFilter, statusFilter, searchQuery, urgencyOnly]);

  const selectedIssue = React.useMemo(
    () => queue.find((i) => i.id === selectedId) ?? queue[0] ?? null,
    [queue, selectedId]
  );

  // Status dropdown follows the selected issue until the user edits it
  // for that specific issue (no stale status when filters change).
  const effectiveDraftStatus: IssueStatus =
    selectedIssue && draftForId === selectedIssue.id
      ? draftStatus
      : (selectedIssue?.status ?? 'in_progress');

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    await fetch('/api/auth/signout', { method: 'POST' });
    router.refresh();
  }

  function exportQueueCsv() {
    const header =
      'tracking_code,title,area,category,department,status,urgency,confirmations,days_open,lat,lng,reported_at';
    const escape = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;
    const rows = queue.map((issue) =>
      [
        formatTrackingCode(issue.id),
        issue.title,
        issue.area,
        issue.category,
        issue.department,
        issue.status,
        issue.urgency,
        issue.report_count,
        getDaysOpen(issue.created_at, issue.resolved_at),
        issue.lat,
        issue.lng,
        issue.created_at,
      ]
        .map(escape)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meramohalla-queue-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function selectIssue(issue: IssueRow) {
    setSelectedId(issue.id);
    setDraftStatus(issue.status);
    setDraftForId(issue.id);
    setDraftNote('');
    setSaveMessage(null);
    setSaveError(null);
    setMobileView('detail');
  }

  async function handleSaveStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedIssue) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch(`/api/issues/${selectedIssue.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: effectiveDraftStatus,
          note: draftNote.trim() || undefined,
        }),
      });
      const payload = (await res.json()) as {
        issue?: IssueRow;
        error?: string;
      };
      if (!res.ok || !payload.issue) {
        setSaveError(payload.error ?? 'Could not update report status.');
        return;
      }
      const updated = payload.issue;
      setIssues((prev) =>
        sortByPriorityWeight(prev.map((i) => (i.id === updated.id ? updated : i)))
      );
      setStampKey((k) => k + 1);
      setDraftNote('');
      setSaveMessage(
        `Updated ${formatTrackingCode(updated.id)} to ${updated.status.replace('_', ' ')} — public timeline par log ho gaya.`
      );
    } catch {
      setSaveError('Network error — please try again.');
    } finally {
      setSaving(false);
    }
  }

  const statCards = [
    {
      label: 'Open Issues',
      value: stats.open,
      active: statusFilter === 'open' && !urgencyOnly,
      onClick: () => {
        setStatusFilter('open');
        setUrgencyOnly(false);
      },
    },
    {
      label: 'Urgent (U4–U5)',
      value: stats.urgent,
      active: urgencyOnly,
      onClick: () => {
        setStatusFilter('open');
        setUrgencyOnly(true);
      },
    },
    {
      label: 'Pending',
      value: stats.pending,
      active: statusFilter === 'pending',
      onClick: () => {
        setStatusFilter('pending');
        setUrgencyOnly(false);
      },
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      active: statusFilter === 'in_progress',
      onClick: () => {
        setStatusFilter('in_progress');
        setUrgencyOnly(false);
      },
    },
    {
      label: 'Fixed',
      value: stats.fixed,
      active: statusFilter === 'fixed',
      onClick: () => {
        setStatusFilter('fixed');
        setUrgencyOnly(false);
      },
    },
  ] as const;

  const categoryBreakdown = React.useMemo(() => {
    const counts = new Map<IssueCategory, number>();
    for (const issue of issues) {
      if (!isOpenStatus(issue.status)) continue;
      counts.set(issue.category, (counts.get(issue.category) ?? 0) + 1);
    }
    return ISSUE_CATEGORIES.map((cat) => ({
      category: cat,
      count: counts.get(cat) ?? 0,
    })).filter((row) => row.count > 0);
  }, [issues]);
  const maxCategoryCount = Math.max(
    1,
    ...categoryBreakdown.map((row) => row.count)
  );

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <header className="border-b border-[var(--hairline)] pb-4">
        <p className="flex items-center gap-1.5 font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          ADMIN PANEL · {ROLE_LABELS[auth.role].toUpperCase()}
        </p>
        <h1 className="mt-1 font-display text-[26px] font-extrabold leading-tight text-[var(--ink)] sm:text-[32px]">
          {isCouncilor ? 'Mere Area ke Maslay' : 'Karachi Issue Queue'}
        </h1>
        <p className="mt-1 text-[14px] text-[var(--ink-soft)]">
          <span className="font-semibold text-[var(--ink)]">{scopeLabel}</span>
          {' · '}Signed in as{' '}
          <span className="break-all font-mono font-semibold text-[var(--ink)]">
            {auth.displayName ?? auth.email ?? ROLE_LABELS[auth.role]}
          </span>
          {' · '}Sorted by Urgency × Days Open
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void exportQueueCsv()}
            disabled={queue.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export Queue CSV ({queue.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </header>

      {isCouncilor && !auth.area && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] p-3.5 text-[13px] font-semibold text-[var(--haldi-amber-dark)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Aap ke councilor account ko abhi koi area assign nahi hua. Admin se
            kahein ke Team &amp; Area Assignments mein aap ka area set kare —
            us ke baad aap ke area ke tamam issues yahan nazar aayenge.
          </span>
        </div>
      )}

      {fetchError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-3 lg:grid-cols-5">
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            aria-pressed={card.active}
            title={`Filter queue: ${card.label}`}
            className={cn(
              'rounded-2xl border p-3.5 text-start shadow-[var(--shadow-soft)] transition duration-200 ease-out cursor-pointer',
              card.active
                ? 'border-[var(--register-green)] bg-[var(--register-green-tint)]'
                : 'border-[var(--hairline)] bg-[var(--paper-card)] hover:border-[var(--register-green)]'
            )}
          >
            <p className="font-display text-[24px] font-extrabold tabular-nums text-[var(--ink)]">
              {card.value}
            </p>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              {card.label}
            </p>
          </button>
        ))}
      </div>

      {/* Where are the issues? Top open areas */}
      {!isCouncilor && topAreas.length > 0 && (
        <section
          aria-label="Areas with most open issues"
          className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-4 shadow-[var(--shadow-soft)]"
        >
          <h2 className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Kahan maslay zyada hain? Open issues by area — tap to filter
          </h2>
          <div className="no-scrollbar -mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 pb-1">
            <button
              type="button"
              onClick={() => setAreaFilter('all')}
              aria-pressed={areaFilter === 'all'}
              className={cn(
                'min-h-[40px] shrink-0 rounded-full border px-3.5 text-[12px] font-bold cursor-pointer',
                areaFilter === 'all'
                  ? 'border-transparent bg-[var(--register-green)] text-white'
                  : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink-soft)]'
              )}
            >
              All Karachi
            </button>
            {topAreas.map(([area, count]) => (
              <button
                key={area}
                type="button"
                onClick={() => setAreaFilter(area)}
                aria-pressed={areaFilter === area}
                className={cn(
                  'min-h-[40px] shrink-0 rounded-full border px-3.5 text-[12px] font-bold cursor-pointer',
                  areaFilter === area
                    ? 'border-transparent bg-[var(--register-green)] text-white'
                    : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink-soft)]'
                )}
              >
                {area} · {count} open
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Open issues by category */}
      {categoryBreakdown.length > 0 && (
        <section
          aria-label="Open issues by category"
          className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-4 shadow-[var(--shadow-soft)]"
        >
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Open issues by category — tap to filter
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 lg:grid-cols-4">
            {categoryBreakdown.map(({ category, count }) => (
              <button
                key={category}
                type="button"
                aria-pressed={categoryFilter === category}
                onClick={() =>
                  setCategoryFilter(
                    categoryFilter === category ? 'all' : category
                  )
                }
                className={cn(
                  'rounded-xl border p-3 text-start cursor-pointer',
                  categoryFilter === category
                    ? 'border-[var(--register-green)] bg-[var(--register-green-tint)]'
                    : 'border-[var(--hairline)] bg-[var(--paper)] hover:border-[var(--register-green)]'
                )}
              >
                <span className="flex items-center justify-between gap-2 text-[13px] font-bold text-[var(--ink)]">
                  <span className="inline-flex items-center gap-1.5">
                    <CategoryGlyph category={category} className="h-4 w-4" />
                    {CATEGORY_META[category].label}
                  </span>
                  <span className="tabular-nums">{count}</span>
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--paper-dark)]">
                  <span
                    className="block h-full rounded-full bg-[var(--register-green)]"
                    style={{
                      width: `${Math.round((count / maxCategoryCount) * 100)}%`,
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <section
        aria-label="Queue filters"
        className="grid grid-cols-1 gap-2.5 min-[560px]:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative min-[560px]:col-span-2 lg:col-span-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search queue by tracking code, area, or title"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="MM-KHI code, area, issue…"
            className="min-h-[44px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper-card)] pe-3 ps-9 text-[14px] text-[var(--ink)]"
          />
        </div>

        <select
          aria-label="Filter by area"
          value={areaFilter}
          disabled={isCouncilor}
          onChange={(e) => setAreaFilter(e.target.value)}
          className={cn(selectClass, isCouncilor && 'opacity-70')}
        >
          {!isCouncilor && <option value="all">All Areas</option>}
          {areaOptions.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className={selectClass}
        >
          {ALL_AUTHORITY_DEPARTMENTS.map((dept) => (
            <option key={dept.id} value={dept.id}>
              {dept.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'all' | IssueCategory)
          }
          className={selectClass}
        >
          <option value="all">All Categories</option>
          {ISSUE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_META[cat].label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'open' | 'all' | IssueStatus)
          }
          className={selectClass}
        >
          <option value="open">Open Queue</option>
          <option value="all">All Records</option>
          {ISSUE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace('_', ' ')}
            </option>
          ))}
        </select>
      </section>

      {/* Mobile: Queue / Detail tabs (desktop shows both side by side) */}
      <div
        role="tablist"
        aria-label="Queue or issue detail"
        className="grid grid-cols-2 gap-1 rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] p-1 shadow-[var(--shadow-soft)] lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'queue'}
          onClick={() => setMobileView('queue')}
          className={cn(
            'min-h-[44px] rounded-full text-[13px] font-bold cursor-pointer',
            mobileView === 'queue'
              ? 'bg-[var(--register-green)] text-white'
              : 'text-[var(--ink-soft)]'
          )}
        >
          Queue ({queue.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'detail'}
          onClick={() => setMobileView('detail')}
          className={cn(
            'min-h-[44px] rounded-full text-[13px] font-bold cursor-pointer',
            mobileView === 'detail'
              ? 'bg-[var(--register-green)] text-white'
              : 'text-[var(--ink-soft)]'
          )}
        >
          Issue Detail
        </button>
      </div>

      {/* Queue + Inspector */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        <section
          className={cn(
            'min-w-0 rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)] lg:col-span-6',
            mobileView === 'detail' && 'hidden lg:block'
          )}
        >
          <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
            <span>QUEUE ({queue.length})</span>
            <span>URGENCY × DAYS</span>
          </div>

          {queue.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-[14px] text-[var(--ink-soft)]">
                {isCouncilor && !auth.area
                  ? 'Area assign honay ke baad aap ki queue yahan aayegi.'
                  : 'Is filter mein koi issue nahi hai.'}
              </p>
              {!(isCouncilor && !auth.area) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setDepartmentFilter('all');
                    setStatusFilter('open');
                    setUrgencyOnly(false);
                    if (!isCouncilor) setAreaFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <ul className="max-h-[70dvh] divide-y divide-[var(--hairline)] overflow-y-auto lg:max-h-[680px]">
              {queue.map((issue) => {
                const code = formatTrackingCode(issue.id);
                const days = getDaysOpen(issue.created_at, issue.resolved_at);
                const active = selectedIssue?.id === issue.id;
                const isHotspot = hotspotIds.has(issue.id);
                return (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => selectIssue(issue)}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'min-h-[56px] w-full px-4 py-3 text-start transition duration-200 ease-out cursor-pointer',
                        active
                          ? 'bg-[var(--register-green-tint)]'
                          : 'hover:bg-[var(--paper-dark)]/60'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[12px] font-bold text-[var(--register-green)]">
                          <CategoryGlyph
                            category={issue.category}
                            className="h-3.5 w-3.5 shrink-0"
                          />
                          {code}
                          {isHotspot && (
                            <Flame
                              className="h-3.5 w-3.5 shrink-0 text-[var(--haldi-amber)]"
                              aria-label="Police and Power hotspot"
                            />
                          )}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums',
                            isOpenStatus(issue.status) && days >= 14
                              ? 'bg-[var(--signal-red-tint)] text-[var(--signal-red)]'
                              : isOpenStatus(issue.status) && days >= 7
                                ? 'bg-[var(--haldi-amber-tint)] text-[var(--haldi-amber-dark)]'
                                : 'text-[var(--ink-muted)]'
                          )}
                          title={
                            isOpenStatus(issue.status) && days >= 7
                              ? `Open for ${days} days — needs attention`
                              : undefined
                          }
                        >
                          U{issue.urgency} · {days}d
                          {isOpenStatus(issue.status) && days >= 14
                            ? ' · purana'
                            : ''}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[14px] font-bold text-[var(--ink)]">
                        {issue.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[12px] text-[var(--ink-soft)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {issue.area} ·{' '}
                          {DEPARTMENT_LABELS[issue.department] ??
                            issue.department}
                        </span>
                        <span className="font-mono text-[11px] uppercase">
                          {issue.status.replace('_', ' ')}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          ref={inspectorRef}
          className={cn(
            'min-w-0 scroll-mt-24 lg:col-span-6',
            mobileView === 'queue' && 'hidden lg:block'
          )}
        >
          {!selectedIssue ? (
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-6 text-center text-[14px] text-[var(--ink-soft)]">
              Queue se ek issue select karein — location, photo evidence, aur
              status update yahan milega.
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-4 shadow-[var(--shadow-soft)] sm:p-5 lg:sticky lg:top-24">
              <button
                type="button"
                onClick={() => setMobileView('queue')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-bold text-[var(--register-green)] lg:hidden cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Queue
              </button>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
                <div className="min-w-0">
                  <p className="font-mono text-[12px] font-bold text-[var(--register-green)]">
                    {formatTrackingCode(selectedIssue.id)} ·{' '}
                    {selectedIssue.area}
                  </p>
                  <h2 className="mt-1 break-words font-display text-[20px] font-extrabold leading-tight text-[var(--ink)]">
                    {selectedIssue.title}
                  </h2>
                </div>
                <StatusStamp
                  key={`${selectedIssue.id}-${selectedIssue.status}-${stampKey}`}
                  status={selectedIssue.status}
                  animateIn
                />
              </div>

              <p className="text-[14px] leading-[1.55] text-[var(--ink-soft)]">
                {selectedIssue.summary}
              </p>

              {/* Exact location */}
              <div className="rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-3.5">
                <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Issue Location
                </p>
                <p className="mt-1 text-[14px] font-bold text-[var(--ink)]">
                  {selectedIssue.area}, Karachi
                </p>
                <p className="font-mono text-[12px] tabular-nums text-[var(--ink-soft)]">
                  {selectedIssue.lat.toFixed(5)}, {selectedIssue.lng.toFixed(5)}
                </p>
                <p className="mt-1 text-[12px] text-[var(--ink-soft)]">
                  Area Councilor:{' '}
                  <strong className="text-[var(--ink)]">
                    {councilorsByArea[selectedIssue.area] ??
                      'Not assigned yet'}
                  </strong>{' '}
                  · Reported{' '}
                  {new Date(selectedIssue.created_at).toLocaleDateString(
                    'en-PK',
                    { day: 'numeric', month: 'short', year: 'numeric' }
                  )}
                </p>
                <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--hairline)]">
                  <iframe
                    key={selectedIssue.id}
                    title={`Map of issue location in ${selectedIssue.area}`}
                    loading="lazy"
                    className="h-44 w-full border-0 sm:h-52"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${selectedIssue.lng - 0.008}%2C${selectedIssue.lat - 0.005}%2C${selectedIssue.lng + 0.008}%2C${selectedIssue.lat + 0.005}&layer=mapnik&marker=${selectedIssue.lat}%2C${selectedIssue.lng}`}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedIssue.lat},${selectedIssue.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation className="h-4 w-4" aria-hidden="true" />
                      Directions
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        `${selectedIssue.lat}, ${selectedIssue.lng}`
                      );
                      setCopiedCoords(true);
                      window.setTimeout(() => setCopiedCoords(false), 2000);
                    }}
                  >
                    {copiedCoords ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    {copiedCoords ? 'Copied' : 'Copy Coordinates'}
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={`/issues/${formatTrackingCode(selectedIssue.id)}`}
                    >
                      Public Slip →
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[var(--hairline)] py-3 text-[13px]">
                <UrgencyTicks urgency={selectedIssue.urgency} showLabel />
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {selectedIssue.report_count} confirmations ·{' '}
                  {getDaysOpen(selectedIssue.created_at, selectedIssue.resolved_at)}
                  d open
                </span>
              </div>

              <form onSubmit={handleSaveStatus} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="admin-status-select"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    STAMP NEW STATUS
                  </label>
                  <select
                    id="admin-status-select"
                    value={effectiveDraftStatus}
                    onChange={(e) => {
                      setDraftStatus(e.target.value as IssueStatus);
                      setDraftForId(selectedIssue.id);
                    }}
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-3 text-[14px] font-bold text-[var(--ink)]"
                  >
                    {ISSUE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace('_', ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-note"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    PUBLIC UPDATE NOTE (OPTIONAL)
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {QUICK_NOTES.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() => setDraftNote(note)}
                        className="min-h-[36px] rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-soft)] hover:border-[var(--register-green)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {note}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="admin-note"
                    rows={3}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Area visit, crew dispatch, ya repair verification likhein — ye public timeline par nazar aayega…"
                    className="mt-2 w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-3 text-[14px] text-[var(--ink)]"
                  />
                </div>

                {saveMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] p-3 text-[13px] font-semibold text-[var(--fixed-green)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveMessage}</span>
                  </div>
                )}
                {saveError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={saving}
                  className="min-h-[48px] w-full"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Apply Status Stamp
                </Button>
              </form>

              <IssuePhotosCard
                key={selectedIssue.id}
                issueId={selectedIssue.id}
                authorizedPhotoCount={photoCounts[selectedIssue.id] ?? 0}
                viewerRole={auth.role}
              />
            </div>
          )}
        </section>
      </div>

      {auth.role === 'admin' && (
        <TeamManagement
          currentUserId={auth.userId}
          initialUsers={teamUsers}
          initialError={teamError}
        />
      )}
    </div>
  );
}
