'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  Inbox,
  Loader2,
  MapPin,
  Radio,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  HotspotPairRow,
  IssueCategory,
  IssueRow,
  IssueStatus,
} from '@/lib/types/database';
import {
  CATEGORY_META,
  DEPARTMENT_LABELS,
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  STATUS_META,
  formatRelativeTime,
  isOpenStatus,
} from '@/lib/constants/issues';
import { computeDepartmentBreakdowns } from '@/lib/constants/area-analytics';
import { cn } from '@/lib/utils';

interface AuthorityDashboardProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  authorityDepartment: string | null;
  authorityEmail: string | null;
  fetchError: string | null;
}

type ConsoleTab = 'queue' | 'hotspots' | 'departments' | 'archive';

const DEPARTMENTS = [
  'police',
  'roads',
  'power',
  'water_sewerage',
  'sanitation',
] as const;

const QUICK_NOTES = [
  'Field crew dispatched to site.',
  'Inspection started by area supervisor.',
  'Repair completed and verified on site.',
  'Joint Police + Power coordination scheduled.',
] as const;

const PIPELINE_STEPS: IssueStatus[] = [
  'pending',
  'confirmed',
  'in_progress',
  'fixed',
];

function sortPriorityQueue(list: IssueRow[]): IssueRow[] {
  return [...list].sort((a, b) => {
    if (b.urgency !== a.urgency) return b.urgency - a.urgency;
    if (b.report_count !== a.report_count) return b.report_count - a.report_count;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

function urgencyStripColor(urgency: number): string {
  if (urgency >= 5) return 'bg-[#EF4444]';
  if (urgency === 4) return 'bg-orange-500';
  if (urgency === 3) return 'bg-amber-400';
  return 'bg-[#64748B]';
}

function urgencyDarkBadge(urgency: number): string {
  if (urgency >= 5) return 'border-red-400/60 bg-[#EF4444] text-[#061A12]';
  if (urgency === 4) return 'border-orange-400/60 bg-orange-400 text-[#061A12]';
  if (urgency === 3) return 'border-amber-400/50 bg-amber-400/20 text-amber-200';
  return 'border-[#275842] bg-[#173F2E] text-[#F8FAFC]';
}

function statusDarkBadge(status: IssueStatus): string {
  if (status === 'fixed') return 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#4ADE80]';
  if (status === 'in_progress') return 'border-sky-400/50 bg-sky-400/15 text-sky-200';
  if (status === 'confirmed') return 'border-amber-400/50 bg-amber-400/15 text-amber-200';
  if (status === 'rejected') return 'border-red-400/50 bg-red-500/15 text-red-200';
  return 'border-[#275842] bg-[#173F2E] text-[#F8FAFC]';
}

export function AuthorityDashboard({
  initialIssues,
  initialHotspots,
  authorityDepartment,
  authorityEmail,
  fetchError,
}: AuthorityDashboardProps) {
  const [issues, setIssues] = React.useState<IssueRow[]>(() =>
    sortPriorityQueue(initialIssues)
  );
  const [hotspots, setHotspots] =
    React.useState<HotspotPairRow[]>(initialHotspots);
  const [realtimeConnected, setRealtimeConnected] = React.useState(false);

  const [activeTab, setActiveTab] = React.useState<ConsoleTab>('queue');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [departmentFilter, setDepartmentFilter] = React.useState<string>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<
    'all' | IssueCategory
  >('all');
  const [criticalOnly, setCriticalOnly] = React.useState(false);

  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(
    () =>
      sortPriorityQueue(initialIssues).find((i) => isOpenStatus(i.status))
        ?.id ??
      initialIssues[0]?.id ??
      null
  );

  const [draftStatus, setDraftStatus] =
    React.useState<IssueStatus>('in_progress');
  const [draftNote, setDraftNote] = React.useState('');
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    issueId: string;
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const inspectorRef = React.useRef<HTMLDivElement | null>(null);

  // Live Realtime updates on public.issues + SQL hotspot refresh
  React.useEffect(() => {
    const supabase = createClient();

    async function refreshHotspots() {
      const { data } = await supabase.rpc('get_hotspot_pairs');
      if (data) setHotspots(data);
    }

    const channel = supabase
      .channel('meramohalla-ops-oled')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as IssueRow;
            setIssues((prev) => {
              if (prev.some((i) => i.id === inserted.id)) return prev;
              return sortPriorityQueue([inserted, ...prev]);
            });
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as IssueRow;
            setIssues((prev) =>
              sortPriorityQueue(
                prev.map((i) => (i.id === updated.id ? updated : i))
              )
            );
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id?: string };
            if (removed.id) {
              setIssues((prev) => prev.filter((i) => i.id !== removed.id));
            }
          }
          void refreshHotspots();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const issueById = React.useMemo(() => {
    const map = new Map<string, IssueRow>();
    for (const item of issues) map.set(item.id, item);
    return map;
  }, [issues]);

  const hotspotIssueIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const pair of hotspots) {
      set.add(pair.crime_issue_id);
      set.add(pair.streetlight_issue_id);
    }
    return set;
  }, [hotspots]);

  const enrichedHotspots = React.useMemo(() => {
    return hotspots
      .map((pair) => {
        const crime = issueById.get(pair.crime_issue_id);
        const streetlight = issueById.get(pair.streetlight_issue_id);
        if (!crime || !streetlight) return null;
        return { ...pair, crime, streetlight };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.distance_meters - b.distance_meters);
  }, [hotspots, issueById]);

  const departmentStats = React.useMemo(
    () => computeDepartmentBreakdowns(issues),
    [issues]
  );

  const metrics = React.useMemo(() => {
    let open = 0;
    let critical = 0;
    let inProgress = 0;
    let fixed = 0;
    let rejected = 0;

    for (const issue of issues) {
      if (isOpenStatus(issue.status)) {
        open += 1;
        if (issue.urgency >= 4) critical += 1;
        if (issue.status === 'in_progress') inProgress += 1;
      } else if (issue.status === 'fixed') {
        fixed += 1;
      } else if (issue.status === 'rejected') {
        rejected += 1;
      }
    }

    return {
      open,
      critical,
      inProgress,
      fixed,
      archived: fixed + rejected,
      hotspotPairs: enrichedHotspots.length,
    };
  }, [issues, enrichedHotspots.length]);

  const filteredList = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (activeTab === 'queue' && !isOpenStatus(issue.status)) return false;
      if (activeTab === 'archive' && isOpenStatus(issue.status)) return false;
      if (departmentFilter !== 'all' && issue.department !== departmentFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) {
        return false;
      }
      if (criticalOnly && issue.urgency < 4) return false;
      if (q) {
        const hay =
          `${issue.title} ${issue.summary} ${issue.area} ${issue.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    issues,
    activeTab,
    departmentFilter,
    categoryFilter,
    criticalOnly,
    searchQuery,
  ]);

  const selectedIssue = React.useMemo(() => {
    if (selectedIssueId) {
      const exact = filteredList.find((i) => i.id === selectedIssueId);
      if (exact) return exact;
    }
    return filteredList[0] ?? null;
  }, [filteredList, selectedIssueId]);

  function selectIssueForDispatch(issue: IssueRow, scrollMobile = false) {
    setSelectedIssueId(issue.id);
    setDraftStatus(issue.status);
    setDraftNote('');
    setFeedback(null);
    if (scrollMobile && window.innerWidth < 1024) {
      setTimeout(() => {
        inspectorRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    }
  }

  function resetFilters() {
    setSearchQuery('');
    setDepartmentFilter('all');
    setCategoryFilter('all');
    setCriticalOnly(false);
  }

  const hasFilters =
    searchQuery.trim() !== '' ||
    departmentFilter !== 'all' ||
    categoryFilter !== 'all' ||
    criticalOnly;

  async function submitStatusUpdate(
    issue: IssueRow,
    targetStatus: IssueStatus,
    noteText?: string
  ) {
    setSavingId(issue.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/issues/${issue.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          note: noteText?.trim() || undefined,
        }),
      });

      const payload = (await response.json()) as {
        issue?: IssueRow;
        error?: string;
      };

      if (!response.ok || !payload.issue) {
        throw new Error(payload.error ?? 'Failed to update issue status.');
      }

      const updated = payload.issue;
      setIssues((prev) =>
        sortPriorityQueue(prev.map((i) => (i.id === updated.id ? updated : i)))
      );
      setDraftStatus(updated.status);
      setDraftNote('');
      setFeedback({
        issueId: updated.id,
        type: 'success',
        text: `Updated to "${STATUS_META[updated.status].label}" — broadcast live to public map & scorecard.`,
      });
    } catch (err) {
      setFeedback({
        issueId: issue.id,
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not update issue status.',
      });
    } finally {
      setSavingId(null);
    }
  }

  const NAV_TABS: Array<{
    id: ConsoleTab;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    accent?: 'amber' | 'green';
  }> = [
    { id: 'queue', label: 'Priority Queue', count: metrics.open, icon: Inbox },
    {
      id: 'hotspots',
      label: 'Police + Power',
      count: metrics.hotspotPairs,
      icon: Flame,
      accent: 'amber',
    },
    {
      id: 'departments',
      label: 'Departments',
      count: departmentStats.length,
      icon: Building2,
    },
    {
      id: 'archive',
      label: 'Resolved & Archive',
      count: metrics.archived,
      icon: Archive,
      accent: 'green',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Dense KPI Command Strip (Density 8 Dark Mode OLED) */}
      <div className="rounded-2xl border border-[#1E4735] bg-[#103224] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-0.5 text-xs font-bold text-[#4ADE80]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Simulated Authority Mode (Hackathon Demo)
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  realtimeConnected
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#4ADE80]'
                    : 'border-[#275842] bg-[#173F2E] text-[#9BC0AD]'
                )}
              >
                <Radio
                  className={cn(
                    'h-3 w-3 shrink-0',
                    realtimeConnected && 'animate-pulse text-[#22C55E]'
                  )}
                  aria-hidden="true"
                />
                {realtimeConnected ? 'Realtime sync active' : 'Connecting…'}
              </span>
            </div>
            <h1 className="mt-2 font-mono text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
              Civic Dispatch &amp; Priority Queue
            </h1>
            <p className="mt-1 text-sm text-[#9BC0AD]">
              Officer:{' '}
              <strong className="text-[#F8FAFC]">
                {authorityEmail ?? 'Simulated Authority'}
              </strong>
              {authorityDepartment
                ? ` · ${DEPARTMENT_LABELS[authorityDepartment] ?? authorityDepartment}`
                : ''}{' '}
              — updates write to audit history and broadcast live.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[#1E4735] bg-[#061A12] px-3.5 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9BC0AD]">
                Open
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-[#F8FAFC]">
                {metrics.open}
              </p>
            </div>
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-red-300">
                Urgent 4–5
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-red-200">
                {metrics.critical}
              </p>
            </div>
            <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 px-3.5 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-300">
                In Progress
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-sky-200">
                {metrics.inProgress}
              </p>
            </div>
            <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4ADE80]">
                Fixed
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-[#4ADE80]">
                {metrics.fixed}
              </p>
            </div>
          </div>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 p-4 text-sm text-red-100"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
          <div>
            <p className="font-bold">Error loading operations data</p>
            <p className="text-xs text-red-200">{fetchError}</p>
          </div>
        </div>
      )}

      {/* App Shell: Left Sidebar + Filterable Queue + Detail Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Sidebar / Mobile Tablist */}
        <aside className="lg:col-span-3">
          <div
            role="tablist"
            aria-label="Authority console views"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#1E4735] bg-[#103224] p-2 lg:flex-col lg:gap-1 lg:overflow-visible"
          >
            <p className="hidden px-2.5 pb-1 pt-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9BC0AD] lg:block">
              Operations Views
            </p>
            {NAV_TABS.map(({ id, label, count, icon: Icon, accent }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={cn(
                    'flex min-h-[44px] shrink-0 items-center justify-between gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors duration-150 cursor-pointer lg:w-full',
                    active
                      ? 'bg-[#22C55E] text-[#061A12]'
                      : 'text-[#F8FAFC] hover:bg-[#173F2E]'
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        active
                          ? 'text-[#061A12]'
                          : accent === 'amber'
                            ? 'text-amber-400'
                            : 'text-[#9BC0AD]'
                      )}
                      aria-hidden="true"
                    />
                    {label}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold',
                      active
                        ? 'bg-[#061A12]/20 text-[#061A12]'
                        : accent === 'amber' && count > 0
                          ? 'bg-amber-400/20 text-amber-200'
                          : 'bg-[#173F2E] text-[#F8FAFC]'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* Live Department Backlog Shortcuts (Desktop) */}
            <div className="mt-3 hidden border-t border-[#1E4735] pt-3 lg:block">
              <p className="px-2.5 pb-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9BC0AD]">
                Department Backlog
              </p>
              <div className="space-y-1">
                {departmentStats.map((dept) => {
                  const isActiveDept =
                    activeTab === 'queue' &&
                    departmentFilter === dept.department;
                  return (
                    <button
                      key={dept.department}
                      type="button"
                      aria-pressed={isActiveDept}
                      onClick={() => {
                        setActiveTab('queue');
                        setDepartmentFilter((prev) =>
                          prev === dept.department ? 'all' : dept.department
                        );
                      }}
                      className={cn(
                        'flex min-h-[38px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors duration-150 cursor-pointer',
                        isActiveDept
                          ? 'border border-[#22C55E]/50 bg-[#22C55E]/15 font-bold text-[#4ADE80]'
                          : 'text-[#9BC0AD] hover:bg-[#173F2E] hover:text-[#F8FAFC]'
                      )}
                    >
                      <span className="min-w-0 truncate">{dept.label}</span>
                      <span className="ml-2 shrink-0 rounded-full bg-[#173F2E] px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        {dept.openCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <div className="lg:col-span-9">
          {(activeTab === 'queue' || activeTab === 'archive') && (
            <div className="space-y-3.5">
              {/* Filter & Search Toolbar */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#1E4735] bg-[#103224] p-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#9BC0AD]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search priority queue"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, area, summary…"
                    className="min-h-[42px] w-full rounded-lg border border-[#275842] bg-[#061A12] pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#9BC0AD]"
                  />
                </div>

                <select
                  aria-label="Filter by department"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="min-h-[42px] rounded-lg border border-[#275842] bg-[#061A12] px-3 text-xs font-semibold text-[#F8FAFC]"
                >
                  <option value="all">All departments</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {DEPARTMENT_LABELS[dept]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'all' | IssueCategory)
                  }
                  className="min-h-[42px] rounded-lg border border-[#275842] bg-[#061A12] px-3 text-xs font-semibold text-[#F8FAFC]"
                >
                  <option value="all">All categories</option>
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>

                {activeTab === 'queue' && (
                  <button
                    type="button"
                    aria-pressed={criticalOnly}
                    onClick={() => setCriticalOnly((prev) => !prev)}
                    className={cn(
                      'inline-flex min-h-[42px] items-center whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors duration-150 cursor-pointer',
                      criticalOnly
                        ? 'border-[#EF4444] bg-[#EF4444] text-[#061A12]'
                        : 'border-[#275842] bg-[#061A12] text-[#F8FAFC] hover:bg-[#173F2E]'
                    )}
                  >
                    Urgent 4–5 only
                  </button>
                )}

                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold text-[#9BC0AD] hover:bg-[#173F2E] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>

              {/* Master–Detail Split */}
              {filteredList.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#1E4735] bg-[#103224] py-12 text-center">
                  <CheckCircle2
                    className="h-9 w-9 text-[#22C55E]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 font-mono text-sm font-bold text-[#F8FAFC]">
                    No issues in this view
                  </p>
                  <p className="mt-1 text-xs text-[#9BC0AD]">
                    {hasFilters
                      ? 'Try clearing your search or filters.'
                      : activeTab === 'queue'
                        ? 'All reported issues have been resolved.'
                        : 'No archived issues yet.'}
                  </p>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-[#275842] bg-[#173F2E] px-4 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1E4735] cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Left: Dense Priority Queue */}
                  <div className="overflow-hidden rounded-2xl border border-[#1E4735] bg-[#103224] lg:col-span-6 lg:max-h-[680px] lg:overflow-y-auto">
                    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#1E4735] bg-[#0B261B] px-4 py-2.5">
                      <span className="font-mono text-xs font-bold text-[#F8FAFC]">
                        {activeTab === 'queue'
                          ? `PRIORITY QUEUE (${filteredList.length})`
                          : `ARCHIVE (${filteredList.length})`}
                      </span>
                      <span className="font-mono text-[11px] text-[#9BC0AD]">
                        URGENCY → REPORTS
                      </span>
                    </div>

                    <div className="divide-y divide-[#1E4735]/70">
                      {filteredList.map((issue) => {
                        const cat = CATEGORY_META[issue.category];
                        const st = STATUS_META[issue.status];
                        const isHotspot = hotspotIssueIds.has(issue.id);
                        const isSelected = selectedIssue?.id === issue.id;

                        return (
                          <button
                            key={issue.id}
                            type="button"
                            aria-current={isSelected ? 'true' : undefined}
                            onClick={() => selectIssueForDispatch(issue, true)}
                            className={cn(
                              'relative flex w-full items-start gap-3 p-3.5 pl-4 text-left transition-colors duration-150 cursor-pointer',
                              isSelected
                                ? 'bg-[#173F2E]'
                                : 'bg-[#103224] hover:bg-[#222C42]'
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute inset-y-0 left-0 w-1',
                                urgencyStripColor(issue.urgency)
                              )}
                            />

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    'inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold',
                                    urgencyDarkBadge(issue.urgency)
                                  )}
                                >
                                  U{issue.urgency}
                                </span>
                                <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#275842] bg-[#061A12] px-2 py-0.5 text-[11px] font-semibold text-[#F8FAFC]">
                                  {cat.shortLabel}
                                </span>
                                <span
                                  className={cn(
                                    'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                                    statusDarkBadge(issue.status)
                                  )}
                                >
                                  {st.label}
                                </span>
                                {isHotspot && (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                    <Flame
                                      className="h-3 w-3 shrink-0 text-amber-400"
                                      aria-hidden="true"
                                    />
                                    Hotspot
                                  </span>
                                )}
                              </div>

                              <p className="text-sm font-bold leading-snug text-[#F8FAFC]">
                                {issue.title}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BC0AD]">
                                <span className="min-w-0 truncate">
                                  <strong className="text-[#F8FAFC]">
                                    {issue.area}
                                  </strong>{' '}
                                  ·{' '}
                                  {DEPARTMENT_LABELS[issue.department] ??
                                    issue.department}
                                </span>
                                <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[11px]">
                                  <span className="inline-flex items-center gap-1 font-bold text-[#F8FAFC]">
                                    <Users
                                      className="h-3.5 w-3.5 text-[#9BC0AD]"
                                      aria-hidden="true"
                                    />
                                    {issue.report_count}
                                  </span>
                                  <span>{formatRelativeTime(issue.created_at)}</span>
                                </span>
                              </div>
                            </div>

                            <ChevronRight
                              className={cn(
                                'mt-1 h-4 w-4 shrink-0',
                                isSelected ? 'text-[#22C55E]' : 'text-[#64748B]'
                              )}
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Sticky Dispatch Detail Panel */}
                  <div ref={inspectorRef} className="lg:col-span-6">
                    {selectedIssue && (
                      <div className="sticky top-20 overflow-hidden rounded-2xl border border-[#275842] bg-[#103224]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E4735] bg-[#0B261B] px-5 py-3">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#4ADE80]">
                            Dispatch Inspector
                          </span>
                          <Link
                            href={`/issues/${selectedIssue.id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#F8FAFC] underline-offset-4 hover:underline"
                          >
                            Full timeline &amp; private photos
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>

                        <div className="space-y-4 p-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                'inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold',
                                urgencyDarkBadge(selectedIssue.urgency)
                              )}
                            >
                              Urgency {selectedIssue.urgency}/5
                            </span>
                            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#275842] bg-[#061A12] px-2.5 py-0.5 text-xs font-semibold text-[#F8FAFC]">
                              {CATEGORY_META[selectedIssue.category].label}
                            </span>
                            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#275842] bg-[#173F2E] px-2.5 py-0.5 text-xs font-semibold text-[#F8FAFC]">
                              {DEPARTMENT_LABELS[selectedIssue.department] ??
                                selectedIssue.department}
                            </span>
                            {selectedIssue.is_demo && (
                              <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#275842] bg-[#061A12] px-2 py-0.5 font-mono text-[11px] text-[#9BC0AD]">
                                DEMO
                              </span>
                            )}
                          </div>

                          {hotspotIssueIds.has(selectedIssue.id) && (
                            <div className="flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3.5 py-2.5 text-xs font-semibold text-amber-100">
                              <Flame
                                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                                aria-hidden="true"
                              />
                              <span>
                                Priority: police + power — within 150 m of an
                                open paired crime/streetlight issue.
                              </span>
                            </div>
                          )}

                          <div>
                            <h2 className="text-lg font-bold leading-snug text-[#F8FAFC]">
                              {selectedIssue.title}
                            </h2>
                            <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">
                              {selectedIssue.summary}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#1E4735] bg-[#061A12] p-3 text-xs">
                            <div className="flex items-center gap-2">
                              <MapPin
                                className="h-4 w-4 shrink-0 text-[#9BC0AD]"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="text-[11px] text-[#9BC0AD]">Area</p>
                                <p className="font-bold text-[#F8FAFC]">
                                  {selectedIssue.area}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Users
                                className="h-4 w-4 shrink-0 text-[#9BC0AD]"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="text-[11px] text-[#9BC0AD]">
                                  Reports
                                </p>
                                <p className="font-mono font-bold text-[#F8FAFC]">
                                  {selectedIssue.report_count}{' '}
                                  {selectedIssue.report_count === 1
                                    ? 'citizen'
                                    : 'citizens'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock
                                className="h-4 w-4 shrink-0 text-[#9BC0AD]"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="text-[11px] text-[#9BC0AD]">
                                  Reported
                                </p>
                                <p className="font-mono font-semibold text-[#F8FAFC]">
                                  {formatRelativeTime(selectedIssue.created_at)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Building2
                                className="h-4 w-4 shrink-0 text-[#9BC0AD]"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="text-[11px] text-[#9BC0AD]">
                                  Status
                                </p>
                                <p className="font-bold text-[#4ADE80]">
                                  {STATUS_META[selectedIssue.status].label}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Resolution Lifecycle */}
                          <div>
                            <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9BC0AD]">
                              Resolution Lifecycle
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                              {PIPELINE_STEPS.map((step, idx) => {
                                const currentIndex = PIPELINE_STEPS.indexOf(
                                  selectedIssue.status
                                );
                                const reached =
                                  currentIndex >= idx &&
                                  selectedIssue.status !== 'rejected';
                                const isCurrent = selectedIssue.status === step;
                                return (
                                  <div
                                    key={step}
                                    className={cn(
                                      'rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold',
                                      isCurrent
                                        ? 'border-[#22C55E] bg-[#22C55E]/20 text-[#4ADE80]'
                                        : reached
                                          ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                                          : 'border-[#1E4735] bg-[#061A12] text-[#9BC0AD]'
                                    )}
                                  >
                                    {STATUS_META[step].label}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Fast 1-Tap Dispatch Actions */}
                          {isOpenStatus(selectedIssue.status) && (
                            <div className="flex flex-wrap gap-2 border-t border-[#1E4735] pt-3">
                              {selectedIssue.status !== 'in_progress' && (
                                <button
                                  type="button"
                                  disabled={savingId === selectedIssue.id}
                                  onClick={() =>
                                    submitStatusUpdate(
                                      selectedIssue,
                                      'in_progress',
                                      draftNote ||
                                        'Field crew dispatched to site.'
                                    )
                                  }
                                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 text-xs font-bold text-sky-100 transition-colors duration-150 hover:bg-sky-500/25 disabled:opacity-50 cursor-pointer"
                                >
                                  <Wrench
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  Mark In Progress
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={savingId === selectedIssue.id}
                                onClick={() =>
                                  submitStatusUpdate(
                                    selectedIssue,
                                    'fixed',
                                    draftNote ||
                                      'Repair completed and verified on site.'
                                  )
                                }
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#22C55E] px-3 text-xs font-bold text-[#061A12] transition-colors duration-150 hover:bg-[#16A34A] disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                Mark Fixed
                              </button>
                            </div>
                          )}

                          {/* Custom Status & Official Note Form */}
                          <div className="space-y-3 rounded-xl border border-[#1E4735] bg-[#061A12] p-4">
                            <label
                              htmlFor="ops-status-select"
                              className="block font-mono text-xs font-bold text-[#F8FAFC]"
                            >
                              Custom Status &amp; Official Note
                            </label>

                            <select
                              id="ops-status-select"
                              value={draftStatus}
                              disabled={savingId === selectedIssue.id}
                              onChange={(e) =>
                                setDraftStatus(e.target.value as IssueStatus)
                              }
                              className="min-h-[42px] w-full rounded-lg border border-[#275842] bg-[#103224] px-3 text-xs font-bold text-[#F8FAFC]"
                            >
                              {ISSUE_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_META[st].label}
                                </option>
                              ))}
                            </select>

                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_NOTES.map((template) => (
                                <button
                                  key={template}
                                  type="button"
                                  onClick={() => setDraftNote(template)}
                                  className="rounded-md border border-[#275842] bg-[#103224] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-[#22C55E] hover:text-[#F8FAFC] cursor-pointer"
                                >
                                  + {template}
                                </button>
                              ))}
                            </div>

                            <label
                              htmlFor="ops-note-input"
                              className="sr-only"
                            >
                              Official department note
                            </label>
                            <textarea
                              id="ops-note-input"
                              rows={2}
                              maxLength={500}
                              value={draftNote}
                              disabled={savingId === selectedIssue.id}
                              onChange={(e) => setDraftNote(e.target.value)}
                              placeholder="Write an official department note for the public timeline…"
                              className="w-full rounded-lg border border-[#275842] bg-[#103224] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9BC0AD]"
                            />

                            <button
                              type="button"
                              disabled={savingId === selectedIssue.id}
                              onClick={() =>
                                submitStatusUpdate(
                                  selectedIssue,
                                  draftStatus,
                                  draftNote
                                )
                              }
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#22C55E] px-4 text-sm font-bold text-[#061A12] transition-colors duration-150 hover:bg-[#16A34A] disabled:opacity-50 cursor-pointer"
                            >
                              {savingId === selectedIssue.id ? (
                                <>
                                  <Loader2
                                    className="h-4 w-4 animate-spin"
                                    aria-hidden="true"
                                  />
                                  Saving update…
                                </>
                              ) : (
                                <>
                                  <Save className="h-4 w-4" aria-hidden="true" />
                                  Save Status &amp; Broadcast Live
                                </>
                              )}
                            </button>

                            <div aria-live="polite">
                              {feedback &&
                                feedback.issueId === selectedIssue.id && (
                                  <div
                                    role={
                                      feedback.type === 'error'
                                        ? 'alert'
                                        : 'status'
                                    }
                                    className={cn(
                                      'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium',
                                      feedback.type === 'success'
                                        ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#4ADE80]'
                                        : 'border-[#EF4444]/50 bg-[#EF4444]/15 text-red-200'
                                    )}
                                  >
                                    {feedback.type === 'success' ? (
                                      <CheckCircle2
                                        className="mt-0.5 h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <AlertCircle
                                        className="mt-0.5 h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>{feedback.text}</span>
                                  </div>
                                )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Police + Power Hotspots */}
          {activeTab === 'hotspots' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
                <div className="flex items-center gap-2">
                  <Flame
                    className="h-5 w-5 shrink-0 text-amber-400"
                    aria-hidden="true"
                  />
                  <h2 className="font-mono text-base font-bold text-amber-100">
                    Joint Police + Power Hotspots ({enrichedHotspots.length})
                  </h2>
                </div>
                <p className="mt-1 text-sm text-amber-200/90">
                  PostGIS SQL rule: open snatching/theft reports within 150 m of
                  an open streetlight outage. Resolving the streetlight clears
                  the overlap immediately.
                </p>
              </div>

              {enrichedHotspots.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-[#1E4735] bg-[#103224] py-12 text-center">
                  <CheckCircle2
                    className="h-9 w-9 text-[#22C55E]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 font-mono text-sm font-bold text-[#F8FAFC]">
                    Zero active Police + Power hotspot overlaps
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {enrichedHotspots.map((pair) => (
                    <div
                      key={`${pair.crime_issue_id}-${pair.streetlight_issue_id}`}
                      className="space-y-3 rounded-2xl border border-amber-400/40 bg-[#103224] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                          Priority: police + power
                        </span>
                        <span className="font-mono text-xs font-bold text-amber-200">
                          {pair.distance_meters} m · {pair.crime.area}
                        </span>
                      </div>

                      <div className="space-y-2 rounded-xl border border-red-400/40 bg-[#061A12] p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-red-300">
                            Karachi Police ·{' '}
                            {CATEGORY_META[pair.crime.category].label} (U
                            {pair.crime.urgency})
                          </span>
                          <span className="font-mono text-[#9BC0AD]">
                            {STATUS_META[pair.crime.status].label}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#F8FAFC]">
                          {pair.crime.title}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={savingId === pair.crime.id}
                            onClick={() =>
                              submitStatusUpdate(
                                pair.crime,
                                'in_progress',
                                'Increased police patrol assigned to hotspot corridor.'
                              )
                            }
                            className="inline-flex min-h-[38px] items-center rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 text-xs font-bold text-sky-100 hover:bg-sky-500/25 cursor-pointer"
                          >
                            Dispatch Patrol
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('queue');
                              selectIssueForDispatch(pair.crime, true);
                            }}
                            className="inline-flex min-h-[38px] items-center rounded-lg border border-[#275842] bg-[#173F2E] px-3 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1E4735] cursor-pointer"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 rounded-xl border border-amber-400/40 bg-[#061A12] p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-amber-300">
                            Streetlights &amp; Power (U
                            {pair.streetlight.urgency})
                          </span>
                          <span className="font-mono text-[#9BC0AD]">
                            {STATUS_META[pair.streetlight.status].label}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#F8FAFC]">
                          {pair.streetlight.title}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={savingId === pair.streetlight.id}
                            onClick={() =>
                              submitStatusUpdate(
                                pair.streetlight,
                                'fixed',
                                'Streetlight repaired and illuminated to clear hotspot.'
                              )
                            }
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#22C55E] px-3 text-xs font-bold text-[#061A12] hover:bg-[#16A34A] cursor-pointer"
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Mark Light Fixed
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('queue');
                              selectIssueForDispatch(pair.streetlight, true);
                            }}
                            className="inline-flex min-h-[38px] items-center rounded-lg border border-[#275842] bg-[#173F2E] px-3 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1E4735] cursor-pointer"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Department Accountability Matrix */}
          {activeTab === 'departments' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {departmentStats.map((dept) => (
                <div
                  key={dept.department}
                  className="space-y-3 rounded-2xl border border-[#1E4735] bg-[#103224] p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[#F8FAFC]">
                      {dept.label}
                    </h2>
                    <span
                      className={cn(
                        'whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold',
                        dept.openCount > 0
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                          : 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#4ADE80]'
                      )}
                    >
                      {dept.openCount} open
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#061A12]">
                      <div
                        className="h-full rounded-full bg-[#22C55E]"
                        style={{ width: `${dept.resolutionRate}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#4ADE80]">
                      {dept.resolutionRate}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg border border-[#1E4735] bg-[#061A12] p-2">
                      <p className="text-[11px] text-[#9BC0AD]">Total</p>
                      <p className="font-mono text-sm font-bold text-[#F8FAFC]">
                        {dept.totalCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-red-400/40 bg-red-500/10 p-2">
                      <p className="text-[11px] text-red-300">Urgent 4–5</p>
                      <p className="font-mono text-sm font-bold text-red-200">
                        {dept.urgentOpenCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 p-2">
                      <p className="text-[11px] text-[#4ADE80]">Fixed</p>
                      <p className="font-mono text-sm font-bold text-[#4ADE80]">
                        {dept.fixedCount}
                      </p>
                    </div>
                  </div>

                  {dept.topOpenAreas.length > 0 && (
                    <p className="text-xs text-[#9BC0AD]">
                      Pending in:{' '}
                      <strong className="text-[#F8FAFC]">
                        {dept.topOpenAreas
                          .map((a) => `${a.area} (${a.count})`)
                          .join(', ')}
                      </strong>
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDepartmentFilter(dept.department);
                      setActiveTab('queue');
                    }}
                    className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#275842] bg-[#173F2E] px-4 text-xs font-bold text-[#F8FAFC] transition-colors duration-150 hover:bg-[#1E4735] cursor-pointer"
                  >
                    Open {dept.label} Queue →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
