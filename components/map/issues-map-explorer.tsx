'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Crosshair,
  Flame,
  Layers,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  HotspotPairRow,
  IssueCategory,
  IssueRow,
  IssueStatus,
} from '@/lib/types/database';
import {
  ISSUE_CATEGORIES,
  isOpenStatus,
  formatRelativeTime,
} from '@/lib/constants/issues';
import {
  computeAreaBreakdowns,
  computeDepartmentBreakdowns,
} from '@/lib/constants/area-analytics';
import {
  formatTrackingCode,
  getDaysOpen,
  getHoursOpen,
  trackCivicEvent,
} from '@/lib/constants/tracking';
import { useI18n } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
import { UrgencyTicks } from '@/components/ui/urgency-ticks';
import { EvidencePlate } from '@/components/issues/evidence-plate';
import { MapSkeleton } from '@/components/ui/skeleton-register';
import { Button } from '@/components/ui/button';

const KarachiLeafletMap = dynamic(() => import('./karachi-leaflet-map'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

interface IssuesMapExplorerProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  fetchError: string | null;
}

type StatusFilter = 'open' | 'all' | IssueStatus;
type SortMode = 'newest' | 'urgent' | 'oldest' | 'confirmed';

const DEPARTMENTS = [
  'police',
  'roads',
  'power',
  'water_sewerage',
  'sanitation',
] as const;

const CACHE_KEY = 'meramohalla-cached-issues-v1';
const PAGE_SIZE = 30;
const EMPTY_ISSUES: IssueRow[] = [];
const subscribeNoop = () => () => {};

let cachedIssuesRaw: string | null = null;
let cachedIssuesParsed: IssueRow[] = EMPTY_ISSUES;

function readCachedIssuesSnapshot(): IssueRow[] {
  if (typeof window === 'undefined') return EMPTY_ISSUES;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return EMPTY_ISSUES;
    if (raw === cachedIssuesRaw) return cachedIssuesParsed;
    const parsed = JSON.parse(raw) as IssueRow[];
    cachedIssuesRaw = raw;
    cachedIssuesParsed = Array.isArray(parsed) ? parsed : EMPTY_ISSUES;
    return cachedIssuesParsed;
  } catch {
    return EMPTY_ISSUES;
  }
}

export function IssuesMapExplorer({
  initialIssues,
  initialHotspots,
  fetchError,
}: IssuesMapExplorerProps) {
  const { dict } = useI18n();
  const searchParams = useSearchParams();

  // Offline fallback cache support
  const [liveIssues, setIssues] = React.useState<IssueRow[]>(initialIssues);
  const cachedOfflineIssues = React.useSyncExternalStore(
    subscribeNoop,
    readCachedIssuesSnapshot,
    () => EMPTY_ISSUES
  );
  const usingCachedOffline = Boolean(
    fetchError && liveIssues.length === 0 && cachedOfflineIssues.length > 0
  );
  const issues = usingCachedOffline ? cachedOfflineIssues : liveIssues;
  const [hotspots, setHotspots] =
    React.useState<HotspotPairRow[]>(initialHotspots);

  // URL-synced filters
  const [searchQuery, setSearchQuery] = React.useState(
    () => searchParams.get('q') ?? ''
  );
  const [categoryFilter, setCategoryFilter] = React.useState<
    'all' | IssueCategory
  >(() => {
    const val = searchParams.get('cat');
    return val && ISSUE_CATEGORIES.includes(val as IssueCategory)
      ? (val as IssueCategory)
      : 'all';
  });
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>(() => {
    const val = searchParams.get('status');
    if (
      val === 'open' ||
      val === 'pending' ||
      val === 'confirmed' ||
      val === 'in_progress' ||
      val === 'fixed' ||
      val === 'rejected'
    ) {
      return val;
    }
    return 'all';
  });
  const [areaFilter, setAreaFilter] = React.useState<string>(
    () => searchParams.get('area') ?? 'all'
  );
  const [departmentFilter, setDepartmentFilter] = React.useState<string>(
    () => searchParams.get('dept') ?? 'all'
  );
  const [sortMode, setSortMode] = React.useState<SortMode>(() => {
    const val = searchParams.get('sort');
    if (
      val === 'urgent' ||
      val === 'oldest' ||
      val === 'confirmed' ||
      val === 'newest'
    ) {
      return val;
    }
    return 'newest';
  });
  const [hotspotsOnly, setHotspotsOnly] = React.useState(
    () => searchParams.get('hotspot') === '1'
  );

  // Map UI state
  const [showAreaOverlays, setShowAreaOverlays] = React.useState(true);
  const [nightMode, setNightMode] = React.useState(false);
  const [mobileView, setMobileView] = React.useState<'map' | 'list'>('map');
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(
    null
  );
  const [highlightedCardId, setHighlightedCardId] = React.useState<
    string | null
  >(null);
  const [resetSignal, setResetSignal] = React.useState(0);
  const [userCoords, setUserCoords] = React.useState<[number, number] | null>(
    null
  );
  const [locating, setLocating] = React.useState(false);
  const [visibleLimit, setVisibleLimit] = React.useState(PAGE_SIZE);

  const cardRefs = React.useRef<Map<string, HTMLElement>>(new Map());

  // Persist successful issues to localStorage for offline fallback
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (initialIssues.length > 0 && !fetchError) {
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(initialIssues));
      } catch {
        // Ignore quota errors
      }
    }
  }, [initialIssues, fetchError]);

  // Sync filters to URL query params without triggering Next.js page remounts
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (categoryFilter !== 'all') params.set('cat', categoryFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (areaFilter !== 'all') params.set('area', areaFilter);
    if (departmentFilter !== 'all') params.set('dept', departmentFilter);
    if (sortMode !== 'newest') params.set('sort', sortMode);
    if (hotspotsOnly) params.set('hotspot', '1');

    const queryString = params.toString();
    const targetUrl = queryString ? `/?${queryString}` : '/';
    const currentUrl = window.location.pathname + window.location.search;
    if (currentUrl !== targetUrl) {
      window.history.replaceState(null, '', targetUrl);
    }
  }, [
    searchQuery,
    categoryFilter,
    statusFilter,
    areaFilter,
    departmentFilter,
    sortMode,
    hotspotsOnly,
  ]);

  // Subscribe to realtime updates
  React.useEffect(() => {
    const supabase = createClient();

    async function refreshHotspots() {
      const { data } = await supabase.rpc('get_hotspot_pairs');
      if (data) setHotspots(data);
    }

    const channel = supabase
      .channel('meramohalla-issues-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as IssueRow;
            setIssues((prev) =>
              prev.some((i) => i.id === inserted.id) ? prev : [inserted, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as IssueRow;
            setIssues((prev) =>
              prev.map((i) => (i.id === updated.id ? updated : i))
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
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const hotspotIssueIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const pair of hotspots) {
      set.add(pair.crime_issue_id);
      set.add(pair.streetlight_issue_id);
    }
    return set;
  }, [hotspots]);

  const hotspotCrimeIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const pair of hotspots) set.add(pair.crime_issue_id);
    return set;
  }, [hotspots]);

  const areas = React.useMemo(() => {
    return Array.from(new Set(issues.map((i) => i.area))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [issues]);

  const areaSummaries = React.useMemo(
    () => computeAreaBreakdowns(issues),
    [issues]
  );

  const departmentSummaries = React.useMemo(
    () => computeDepartmentBreakdowns(issues),
    [issues]
  );

  const categoryCounts = React.useMemo(() => {
    const map = new Map<IssueCategory, number>();
    for (const issue of issues) {
      map.set(issue.category, (map.get(issue.category) ?? 0) + 1);
    }
    return map;
  }, [issues]);

  const filteredIssues = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = issues.filter((issue) => {
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'open' && !isOpenStatus(issue.status)) {
        return false;
      }
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'open' &&
        issue.status !== statusFilter
      ) {
        return false;
      }
      if (areaFilter !== 'all' && issue.area !== areaFilter) {
        return false;
      }
      if (departmentFilter !== 'all' && issue.department !== departmentFilter) {
        return false;
      }
      if (hotspotsOnly && !hotspotIssueIds.has(issue.id)) {
        return false;
      }
      if (q) {
        const code = formatTrackingCode(issue.id).toLowerCase();
        const haystack =
          `${code} ${issue.title} ${issue.summary} ${issue.area} ${issue.department}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortMode === 'urgent') {
        if (b.urgency !== a.urgency) return b.urgency - a.urgency;
        return b.report_count - a.report_count;
      }
      if (sortMode === 'oldest') {
        const aOpen = isOpenStatus(a.status) ? 1 : 0;
        const bOpen = isOpenStatus(b.status) ? 1 : 0;
        if (bOpen !== aOpen) return bOpen - aOpen;
        return (
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }
      if (sortMode === 'confirmed') {
        if (b.report_count !== a.report_count) {
          return b.report_count - a.report_count;
        }
        return b.urgency - a.urgency;
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [
    issues,
    searchQuery,
    categoryFilter,
    statusFilter,
    areaFilter,
    departmentFilter,
    hotspotsOnly,
    hotspotIssueIds,
    sortMode,
  ]);

  const visibleIssues = React.useMemo(
    () => filteredIssues.slice(0, visibleLimit),
    [filteredIssues, visibleLimit]
  );

  const hasDemoData = React.useMemo(
    () => issues.some((item) => item.is_demo),
    [issues]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    areaFilter !== 'all' ||
    departmentFilter !== 'all' ||
    hotspotsOnly ||
    sortMode !== 'newest';

  function resetFilters() {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setAreaFilter('all');
    setDepartmentFilter('all');
    setHotspotsOnly(false);
    setSortMode('newest');
    setSelectedIssueId(null);
    setResetSignal((n) => n + 1);
  }

  function handleSelectPinFromMap(issueId: string) {
    setSelectedIssueId(issueId);
    setHighlightedCardId(issueId);
    const el = cardRefs.current.get(issueId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    setTimeout(() => {
      setHighlightedCardId((prev) => (prev === issueId ? null : prev));
    }, 1250);
  }

  function handleLocateMe() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords([pos.coords.latitude, pos.coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="space-y-0">
      {/* Compact Headline Band + Global Search (above the fold, map immediately below) */}
      <section className="px-3.5 pb-2 pt-6 min-[400px]:px-4 sm:px-6 sm:pt-12">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-2xl items-center gap-4">
            <div className="hidden h-16 w-16 shrink-0 overflow-hidden rounded-3xl bg-white p-1 shadow-[var(--shadow-soft)] sm:block">
              <Image src="/logo.png" alt="MeraMohalla Karachi logo" width={64} height={64} priority className="h-full w-full object-contain" />
            </div>
            <div>
            <h1 className="font-display text-[26px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[var(--ink)] min-[400px]:text-[30px] sm:text-[40px]">
              {dict.home.headline}
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-[1.6] text-[var(--ink-muted)] sm:text-[16px]">
              {dict.home.subheadline}
            </p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:min-w-[440px]">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search Karachi issues, areas, or tracking codes"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  trackCivicEvent('filter_used', { kind: 'search' });
                }}
                placeholder={dict.home.searchPlaceholder}
                className="min-h-[50px] w-full rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] pe-10 ps-11 text-[14px] text-[var(--ink)] shadow-[var(--shadow-soft)] transition duration-200 ease-out placeholder:text-[var(--ink-muted)] hover:border-[var(--ink-muted)] focus-visible:border-[var(--register-green)] focus-visible:outline-2 focus-visible:outline-[var(--register-green)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] transition duration-200 ease-out hover:bg-[var(--paper-ruled)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <Button asChild className="shrink-0">
              <Link href="/report">
                <Plus className="h-4 w-4" aria-hidden="true" />
                {dict.nav.report}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Sticky Filter Toolbar */}
      <section
        aria-label="Filter civic register"
        className="sticky top-[64px] z-30 bg-[var(--paper)]/85 px-3.5 py-3 backdrop-blur-md min-[400px]:px-4 sm:px-6"
      >
        <div className="mx-auto max-w-[1440px] space-y-2.5">
          {/* Category Chips (999px pill shape ONLY here + map pins) */}
          <div className="no-scrollbar -mx-3.5 flex items-center gap-1.5 overflow-x-auto px-3.5 pb-0.5 min-[400px]:-mx-4 min-[400px]:px-4 sm:-mx-6 sm:px-6">
            <button
              type="button"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => {
                setCategoryFilter('all');
                trackCivicEvent('filter_used', { category: 'all' });
              }}
              className={cn(
                'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition duration-200 ease-out cursor-pointer',
                categoryFilter === 'all'
                  ? 'border-[var(--register-green)] bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                  : 'border-[var(--hairline)] bg-[var(--paper-surface)] text-[var(--ink-soft)] hover:border-[var(--register-green)] hover:text-[var(--register-green)]'
              )}
            >
              <span>{dict.home.allCategories}</span>
              <span className="font-mono text-[11px] opacity-75">
                {issues.length}
              </span>
            </button>

            {ISSUE_CATEGORIES.map((category) => {
              const count = categoryCounts.get(category) ?? 0;
              const active = categoryFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategoryFilter(active ? 'all' : category);
                    trackCivicEvent('filter_used', { category });
                  }}
                  className={cn(
                    'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition duration-200 ease-out cursor-pointer',
                    active
                      ? 'border-[var(--register-green)] bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                      : 'border-[var(--hairline)] bg-[var(--paper-surface)] text-[var(--ink-soft)] hover:border-[var(--register-green)] hover:text-[var(--register-green)]'
                  )}
                >
                  <CategoryGlyph
                    category={category}
                    className="h-3.5 w-3.5 shrink-0"
                  />
                  <span>{dict.categories[category]}</span>
                  <span className="font-mono text-[11px] opacity-75">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Secondary Controls Row */}
          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                trackCivicEvent('filter_used', { status: e.target.value });
              }}
              className="min-h-[44px] w-full min-w-0 cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:text-[var(--register-green)] sm:w-auto"
            >
              <option value="all">{dict.home.allStatuses}</option>
              <option value="open">{dict.home.openOnly}</option>
              <option value="pending">{dict.stamps.pending.primary}</option>
              <option value="confirmed">{dict.stamps.confirmed.primary}</option>
              <option value="in_progress">
                {dict.stamps.in_progress.primary}
              </option>
              <option value="fixed">{dict.stamps.fixed.primary}</option>
            </select>

            <select
              aria-label="Filter by area"
              value={areaFilter}
              onChange={(e) => {
                setAreaFilter(e.target.value);
                trackCivicEvent('filter_used', { area: e.target.value });
              }}
              className="min-h-[44px] w-full min-w-0 cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:text-[var(--register-green)] sm:w-auto"
            >
              <option value="all">{dict.home.allAreas}</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                trackCivicEvent('filter_used', { department: e.target.value });
              }}
              className="min-h-[44px] w-full min-w-0 cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:text-[var(--register-green)] sm:w-auto"
            >
              <option value="all">{dict.home.allDepartments}</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dict.departments[dept]}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort reports"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="min-h-[44px] w-full min-w-0 cursor-pointer rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:text-[var(--register-green)] sm:w-auto"
            >
              <option value="newest">{dict.home.sortNewest}</option>
              <option value="urgent">{dict.home.sortUrgent}</option>
              <option value="oldest">{dict.home.sortOldest}</option>
              <option value="confirmed">{dict.home.sortConfirmed}</option>
            </select>

            <button
              type="button"
              aria-pressed={hotspotsOnly}
              onClick={() => setHotspotsOnly((prev) => !prev)}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition duration-200 ease-out cursor-pointer',
                hotspotsOnly
                  ? 'border-[var(--haldi-amber)] bg-[var(--haldi-amber)] text-[var(--paper)]'
                  : 'border-[var(--hairline)] bg-[var(--paper-card)] text-[var(--ink)] hover:border-[var(--haldi-amber)]'
              )}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{dict.home.hotspotsToggle}</span>
              <span className="font-mono text-[11px]">
                ({hotspotCrimeIds.size})
              </span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold text-[var(--signal-red)] underline-offset-4 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.home.resetFilters}</span>
              </button>
            )}

            <motion.span
              key={filteredIssues.length}
              initial={{ opacity: 0.4, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="ms-auto font-mono text-[12px] font-semibold text-[var(--ink-soft)] tabular-nums"
            >
              {dict.home.showingCount(filteredIssues.length, issues.length)}
            </motion.span>
          </div>
        </div>
      </section>

      {/* Error / Offline Banner */}
      {usingCachedOffline && (
        <div
          role="status"
          className="border-b border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] px-4 py-2 text-[13px] text-[var(--haldi-amber-dark)]"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Offline mode — showing last saved Karachi register from this
              device.
            </span>
          </div>
        </div>
      )}

      {fetchError && !usingCachedOffline && (
        <div
          role="alert"
          className="border-b border-[var(--signal-red)] bg-[var(--signal-red-tint)] px-4 py-3 text-[13px] text-[var(--signal-red)]"
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Could not load live reports right now.</span>
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[36px] rounded-xl border border-[var(--signal-red)] bg-[var(--paper-card)] px-3 text-[12px] font-bold text-[var(--signal-red)] hover:bg-[var(--signal-red)] hover:text-[var(--paper)] cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Mobile Map / Register List Toggle */}
      <div className="px-3.5 pb-1 pt-2 min-[400px]:px-4 lg:hidden">
        <div
          role="tablist"
          aria-label="Map or list view"
          className="grid grid-cols-2 gap-1 rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] p-1 shadow-[var(--shadow-soft)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === 'map'}
            onClick={() => setMobileView('map')}
            className={cn(
              'min-h-[44px] rounded-full text-[13px] font-bold transition duration-200 ease-out cursor-pointer',
              mobileView === 'map'
                ? 'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                : 'text-[var(--ink-soft)] hover:text-[var(--register-green)]'
            )}
          >
            {dict.home.mapTab} ({filteredIssues.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileView === 'list'}
            onClick={() => setMobileView('list')}
            className={cn(
              'min-h-[44px] rounded-full text-[13px] font-bold transition duration-200 ease-out cursor-pointer',
              mobileView === 'list'
                ? 'bg-[var(--register-green)] text-white shadow-[var(--shadow-soft)]'
                : 'text-[var(--ink-soft)] hover:text-[var(--register-green)]'
            )}
          >
            {dict.home.listTab} ({filteredIssues.length})
          </button>
        </div>
      </div>

      {/* Edge-to-Edge Live Map + Independent-Scroll Complaint Slips Split */}
      <section
        aria-label="Karachi live civic map and reports"
        className="px-2.5 pb-4 pt-2 min-[400px]:px-3 sm:px-6"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 overflow-hidden rounded-[24px] border border-[var(--hairline)] bg-[var(--paper-surface)] shadow-[var(--shadow-soft)] lg:grid-cols-12">
          {/* Map Column */}
          <div
            className={cn(
              'relative border-b border-[var(--hairline)] lg:col-span-7 lg:border-b-0 lg:border-e xl:col-span-8',
              mobileView !== 'map' && 'hidden lg:block'
            )}
          >
            <div className="relative isolate h-[min(460px,62dvh)] min-h-[340px] w-full sm:h-[540px] lg:h-[660px]">
              <KarachiLeafletMap
                issues={filteredIssues}
                areaSummaries={areaSummaries}
                showAreaOverlays={showAreaOverlays}
                nightMode={nightMode}
                hotspotIssueIds={hotspotIssueIds}
                hotspotCrimeIds={hotspotCrimeIds}
                selectedIssueId={selectedIssueId}
                focusedArea={areaFilter}
                resetSignal={resetSignal}
                userCoords={userCoords}
                ctrlScrollHint={dict.home.ctrlScrollHint}
                onSelectIssue={handleSelectPinFromMap}
                onFocusArea={(area) => setAreaFilter(area)}
              />

              {/* Map Action Plate (Top Right) */}
              <div className="absolute end-3 top-3 z-[400] flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)]/95 px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] backdrop-blur-sm transition duration-200 ease-out hover:text-[var(--register-green)] cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locating ? '…' : dict.home.nearMe}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAreaFilter('all');
                    setSelectedIssueId(null);
                    setResetSignal((n) => n + 1);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)]/95 px-3.5 text-[12px] font-semibold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] backdrop-blur-sm transition duration-200 ease-out hover:text-[var(--register-green)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dict.home.resetView}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={nightMode}
                  onClick={() => setNightMode((prev) => !prev)}
                  className={cn(
                    'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold shadow-[var(--shadow-soft)] backdrop-blur-sm transition duration-200 ease-out cursor-pointer',
                    nightMode
                      ? 'border-[var(--haldi-amber)] bg-[var(--ink)] text-[var(--haldi-amber)]'
                      : 'border-[var(--hairline)] bg-[var(--paper-surface)]/95 text-[var(--ink-soft)] hover:text-[var(--register-green)]'
                  )}
                >
                  {nightMode ? (
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {nightMode ? dict.home.dayMap : dict.home.nightMap}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={showAreaOverlays}
                  onClick={() => setShowAreaOverlays((prev) => !prev)}
                  className={cn(
                    'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold shadow-[var(--shadow-soft)] backdrop-blur-sm transition duration-200 ease-out cursor-pointer',
                    showAreaOverlays
                      ? 'border-[var(--register-green)] bg-[var(--register-green)] text-[var(--paper)]'
                      : 'border-[var(--hairline)] bg-[var(--paper-surface)]/95 text-[var(--ink-soft)] hover:text-[var(--register-green)]'
                  )}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Areas</span>
                </button>
              </div>

              {/* Compact Paper Legend Plate (Bottom Left) */}
              <div className="pointer-events-none absolute bottom-3 start-3 z-[400] hidden max-w-[320px] rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)]/92 px-4 py-2 text-[11px] text-[var(--ink-soft)] shadow-[var(--shadow-soft)] backdrop-blur-sm sm:block">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--signal-red)]" />
                    Danger / U5
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--register-green)]" />
                    Open
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--haldi-amber)]" />
                    Hotspot
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--fixed-green)]" />
                    Fixed
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Independent-Scroll Register Complaint Slips Column */}
          <div
            className={cn(
              'flex flex-col bg-[var(--paper)]/60 lg:col-span-5 lg:max-h-[660px] xl:col-span-4',
              mobileView !== 'list' && 'hidden lg:flex'
            )}
          >
            {filteredIssues.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="paper-hatch flex h-24 w-full max-w-[260px] items-center justify-center rounded-xl border border-[var(--hairline)]">
                  <CategoryGlyph
                    category="other"
                    className="h-10 w-10 text-[var(--ink-muted)]"
                  />
                </div>
                <h2 className="mt-4 font-display text-[18px] font-bold text-[var(--ink)]">
                  {dict.home.emptyTitle}
                </h2>
                <p className="mt-1 max-w-xs text-[14px] text-[var(--ink-soft)]">
                  {dict.home.emptyBody}
                </p>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={resetFilters}
                  >
                    {dict.home.resetFilters}
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5 sm:p-5">
                <AnimatePresence mode="popLayout">
                  {visibleIssues.map((issue, issueIndex) => {
                    const code = formatTrackingCode(issue.id);
                    const days = getDaysOpen(
                      issue.created_at,
                      issue.resolved_at
                    );
                    const hours = getHoursOpen(
                      issue.created_at,
                      issue.resolved_at
                    );
                    const isFixed = issue.status === 'fixed';
                    const isSelected = selectedIssueId === issue.id;
                    const isSweeping = highlightedCardId === issue.id;
                    const isHotspot = hotspotIssueIds.has(issue.id);
                    const deptLabel =
                      dict.departments[issue.department] ?? issue.department;

                    return (
                      <motion.article
                        key={issue.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{
                          duration: 0.28,
                          delay: Math.min(issueIndex, 8) * 0.035,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        ref={(el) => {
                          if (el) cardRefs.current.set(issue.id, el);
                          else cardRefs.current.delete(issue.id);
                        }}
                        className={cn(
                          'register-card register-card-interactive group relative rounded-2xl border bg-[var(--paper-card)] p-4 sm:p-5',
                          isSelected
                            ? 'border-[var(--register-green)] ring-1 ring-[var(--register-green)]'
                            : 'border-[var(--hairline)]',
                          isSweeping && 'animate-paper-sweep'
                        )}
                      >
                        {/* Overlapping Rubber Status Stamp (top-right) */}
                        <div className="pointer-events-none absolute -top-2.5 end-3.5 z-10">
                          <StatusStamp
                            status={issue.status}
                            size="sm"
                            animateIn={
                              issue.status === 'confirmed' ||
                              issue.status === 'fixed'
                            }
                          />
                        </div>

                        {/* Top Meta Line: Tracking Code + Category + Time */}
                        <div className="flex items-center gap-2 pe-24 font-mono text-[11px] text-[var(--ink-muted)]">
                          <span className="font-bold text-[var(--register-green)]">
                            {code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-sans font-semibold text-[var(--ink-soft)]">
                            <CategoryGlyph
                              category={issue.category}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            {dict.categories[issue.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(issue.created_at)}</span>
                        </div>

                        {/* Clickable Slip Link (strictly NO nested interactive elements) */}
                        <Link
                          href={`/issues/${code}`}
                          className="mt-2 block focus-visible:outline-2 focus-visible:outline-[var(--register-green)]"
                        >
                          <h2 className="font-display text-[16px] font-bold leading-snug text-[var(--ink)] group-hover:text-[var(--register-green)]">
                            {issue.title}
                          </h2>
                          <p className="mt-1 line-clamp-2 text-[13px] leading-[1.5] text-[var(--ink-soft)]">
                            {issue.summary}
                          </p>

                          <div className="mt-2.5">
                            <EvidencePlate
                              category={issue.category}
                              area={issue.area}
                              createdAt={issue.created_at}
                              trackingCode={code}
                              compact
                            />
                          </div>
                        </Link>

                        {/* Register Ledger Footer Strip */}
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)]/70 pt-3 text-[12px]">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--ink)]">
                              {issue.area}{' '}
                              <span className="font-normal text-[var(--ink-muted)]">
                                · {deptLabel}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--ink-soft)]">
                              {dict.home.confirmationsLabel(issue.report_count)}
                              {isHotspot && (
                                <span className="ms-1.5 font-semibold text-[var(--haldi-amber-dark)]">
                                  · Police+Power
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <UrgencyTicks urgency={issue.urgency} />
                            <span
                              className={cn(
                                'font-mono text-[11px] font-semibold tabular-nums',
                                isFixed
                                  ? 'text-[var(--fixed-green)]'
                                  : days >= 14
                                    ? 'text-[var(--signal-red)]'
                                    : days >= 7
                                      ? 'text-[var(--haldi-amber-dark)]'
                                      : 'text-[var(--ink-muted)]'
                              )}
                            >
                              {isFixed
                                ? dict.home.resolvedInLabel(days, hours)
                                : dict.home.daysOpenLabel(days, hours)}
                            </span>
                          </div>
                        </div>

                        {/* Secondary Focus Pin Action (sibling, not nested inside Link) */}
                        <div className="mt-2.5 flex items-center justify-between pt-1 text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIssueId(issue.id);
                              setMobileView('map');
                            }}
                            className="font-mono font-semibold text-[var(--ink-soft)] underline-offset-4 hover:text-[var(--register-green)] hover:underline cursor-pointer"
                          >
                            Show on map
                          </button>
                          <Link
                            href={`/issues/${code}`}
                            className="font-mono font-semibold text-[var(--register-green)] underline-offset-4 hover:underline"
                          >
                            Open slip →
                          </Link>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>

                {filteredIssues.length > visibleLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                    className="min-h-[48px] w-full rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] text-[13px] font-bold text-[var(--ink-soft)] shadow-[var(--shadow-soft)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:text-[var(--register-green)] cursor-pointer"
                  >
                    Load more slips ({filteredIssues.length - visibleLimit}{' '}
                    remaining)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Plain Citizen Sample Notice (zero developer terms) */}
      {hasDemoData && (
        <div className="px-4 py-2 text-center text-[12px] text-[var(--ink-muted)]">
          {dict.home.sampleNotice}
        </div>
      )}

      {/* Mohalla Scorecard & Departments Strip (Single Appearance — No Triple Repetition) */}
      <section className="mx-auto max-w-[1200px] space-y-12 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
            <div>
              <h2 className="font-display text-[21px] font-extrabold text-[var(--ink)] sm:text-[26px]">
                {dict.home.scorecardHeading}
              </h2>
              <p className="mt-0.5 text-[14px] text-[var(--ink-soft)]">
                {dict.home.scorecardSub}
              </p>
            </div>
            <Link
              href="/scorecard"
              className="font-mono text-[13px] font-bold text-[var(--register-green)] underline-offset-4 hover:underline"
            >
              {dict.home.fullScorecardLink}
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Areas by Open Issues */}
            <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)]">
              <div className="flex items-center justify-between border-b border-[var(--hairline)]/70 px-5 py-3.5">
                <h3 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">
                  Areas by Open Workload
                </h3>
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  OPEN / FIXED
                </span>
              </div>
              <div className="divide-y divide-[var(--hairline)]">
                {areaSummaries.slice(0, 6).map((area) => (
                  <button
                    key={area.area}
                    type="button"
                    onClick={() => {
                      setAreaFilter(area.area);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-start transition duration-200 ease-out hover:bg-[var(--register-green-tint)]/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                        {area.area}
                      </p>
                      <p className="truncate text-[12px] text-[var(--ink-muted)]">
                        {area.openDepartments
                          .slice(0, 2)
                          .map((d) => `${d.label} (${d.openCount})`)
                          .join(' · ') || 'All issues resolved'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono text-[13px] tabular-nums">
                      <span
                        className={cn(
                          'font-bold',
                          area.openCount >= 3
                            ? 'text-[var(--signal-red)]'
                            : area.openCount > 0
                              ? 'text-[var(--haldi-amber-dark)]'
                              : 'text-[var(--fixed-green)]'
                        )}
                      >
                        {area.openCount} open
                      </span>
                      <span className="text-[var(--ink-muted)]">/</span>
                      <span className="text-[var(--fixed-green)]">
                        {area.fixedCount} fixed
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Departments with Median Days-to-Fix */}
            <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)]">
              <div className="flex items-center justify-between border-b border-[var(--hairline)]/70 px-5 py-3.5">
                <h3 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]">
                  Department Queue &amp; Median Fix Time
                </h3>
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  OPEN · MEDIAN
                </span>
              </div>
              <div className="divide-y divide-[var(--hairline)]">
                {departmentSummaries.map((dept) => (
                  <button
                    key={dept.department}
                    type="button"
                    onClick={() => {
                      setDepartmentFilter(dept.department);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-start transition duration-200 ease-out hover:bg-[var(--register-green-tint)]/60 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                        {dict.departments[dept.department] ?? dept.label}
                      </p>
                      <p className="truncate text-[12px] text-[var(--ink-muted)]">
                        {dept.fixedCount} fixed · oldest open{' '}
                        {dept.oldestOpenDays}d
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono text-[13px] tabular-nums">
                      <span
                        className={cn(
                          'font-bold',
                          dept.openCount > 0
                            ? 'text-[var(--haldi-amber-dark)]'
                            : 'text-[var(--fixed-green)]'
                        )}
                      >
                        {dept.openCount} open
                      </span>
                      <span className="rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-2 py-0.5 text-[11px] text-[var(--ink-soft)]">
                        {dept.medianDaysToFix !== null
                          ? `${dept.medianDaysToFix}d med`
                          : '—'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Kaise Kaam Karta Hai — 3 Numbered Register Entries */}
        <div className="pt-2">
          <h2 className="font-display text-[21px] font-extrabold text-[var(--ink)]">
            {dict.home.howHeading}
          </h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-3">
            {dict.home.steps.map((step, idx) => (
              <li
                key={step.title}
                className="register-card register-card-interactive rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-6"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--register-green-tint)] font-mono text-[13px] font-bold text-[var(--register-green)]">
                  {idx + 1}
                </span>
                <h3 className="mt-4 font-display text-[17px] font-bold leading-snug text-[var(--ink)]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--ink-soft)]">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
