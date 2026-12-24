'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Flame,
  Info,
  Layers,
  Loader2,
  MapPin,
  PlusCircle,
  Radio,
  RotateCcw,
  Users,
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
  STATUS_META,
  formatRelativeTime,
  isOpenStatus,
} from '@/lib/constants/issues';
import {
  computeAreaBreakdowns,
  computeDepartmentBreakdowns,
} from '@/lib/constants/area-analytics';
import { cn } from '@/lib/utils';
import { InstallAppButton } from '@/components/pwa/install-app-prompt';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const KarachiLeafletMap = dynamic(() => import('./karachi-leaflet-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
      <p className="text-xs font-medium">Loading Karachi map tiles…</p>
    </div>
  ),
});

interface IssuesMapExplorerProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  fetchError: string | null;
}

type StatusFilter = 'open' | 'all' | IssueStatus;

const DEPARTMENTS = [
  'police',
  'roads',
  'power',
  'water_sewerage',
  'sanitation',
] as const;

export function IssuesMapExplorer({
  initialIssues,
  initialHotspots,
  fetchError,
}: IssuesMapExplorerProps) {
  const [issues, setIssues] = React.useState<IssueRow[]>(initialIssues);
  const [hotspots, setHotspots] =
    React.useState<HotspotPairRow[]>(initialHotspots);
  const [realtimeConnected, setRealtimeConnected] = React.useState(false);

  const [categoryFilter, setCategoryFilter] = React.useState<
    'all' | IssueCategory
  >('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [areaFilter, setAreaFilter] = React.useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = React.useState<string>('all');
  const [hotspotsOnly, setHotspotsOnly] = React.useState(false);
  const [showAreaOverlays, setShowAreaOverlays] = React.useState(true);
  const [insightsTab, setInsightsTab] = React.useState<'areas' | 'departments'>(
    'areas'
  );
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(
    null
  );

  // Subscribe to Supabase Realtime updates on public.issues
  React.useEffect(() => {
    const supabase = createClient();

    async function refreshHotspots() {
      const { data } = await supabase.rpc('get_hotspot_pairs');
      if (data) {
        setHotspots(data);
      }
    }

    const channel = supabase
      .channel('meramohalla-issues-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as IssueRow;
            setIssues((prev) => {
              if (prev.some((item) => item.id === inserted.id)) return prev;
              return [inserted, ...prev];
            });
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as IssueRow;
            setIssues((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id?: string };
            if (removed.id) {
              setIssues((prev) => prev.filter((item) => item.id !== removed.id));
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
    for (const pair of hotspots) {
      set.add(pair.crime_issue_id);
    }
    return set;
  }, [hotspots]);

  const areas = React.useMemo(() => {
    const unique = new Set(issues.map((item) => item.area));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [issues]);

  // Live area & department accountability summaries
  const areaSummaries = React.useMemo(
    () => computeAreaBreakdowns(issues),
    [issues]
  );

  const scopedIssuesForDepartments = React.useMemo(
    () =>
      areaFilter === 'all'
        ? issues
        : issues.filter((item) => item.area === areaFilter),
    [issues, areaFilter]
  );

  const departmentSummaries = React.useMemo(
    () => computeDepartmentBreakdowns(scopedIssuesForDepartments),
    [scopedIssuesForDepartments]
  );

  const filteredIssues = React.useMemo(() => {
    return issues.filter((issue) => {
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
      return true;
    });
  }, [
    issues,
    categoryFilter,
    statusFilter,
    areaFilter,
    departmentFilter,
    hotspotsOnly,
    hotspotIssueIds,
  ]);

  const stats = React.useMemo(() => {
    let open = 0;
    let fixed = 0;
    let demo = 0;
    for (const issue of issues) {
      if (isOpenStatus(issue.status)) open += 1;
      if (issue.status === 'fixed') fixed += 1;
      if (issue.is_demo) demo += 1;
    }
    return {
      total: issues.length,
      open,
      fixed,
      demo,
      hotspotZones: hotspotCrimeIds.size,
    };
  }, [issues, hotspotCrimeIds]);

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    areaFilter !== 'all' ||
    departmentFilter !== 'all' ||
    hotspotsOnly;

  function resetFilters() {
    setCategoryFilter('all');
    setStatusFilter('all');
    setAreaFilter('all');
    setDepartmentFilter('all');
    setHotspotsOnly(false);
  }

  function handleSelectArea(areaName: string) {
    setAreaFilter((prev) => (prev === areaName ? 'all' : areaName));
    setSelectedIssueId(null);
  }

  function handleSelectDepartment(deptKey: string) {
    setDepartmentFilter((prev) => (prev === deptKey ? 'all' : deptKey));
    setSelectedIssueId(null);
  }

  return (
    <div className="space-y-6">
      {/* MeraMohalla Forest Green & Warm Orange Hero with Official Logo */}
      <section className="relative overflow-hidden rounded-3xl border border-[#145A34] bg-gradient-to-br from-[#06331C] via-[#0A4D2A] to-[#0D5D33] px-5 py-7 text-white shadow-md sm:px-8 sm:py-9">
        {/* Warm orange & emerald ambient glows echoing the MeraMohalla logo swoosh */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#F97316]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-[#22C55E]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-[#0E8A3E] via-[#F97316] to-[#F59E0B]"
        />

        <div className="relative space-y-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FB923C]/50 bg-[#F97316]/20 px-3 py-1 text-xs font-bold text-[#FED7AA]">
                  Karachi Civic Record · میرا محلہ
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold',
                    realtimeConnected
                      ? 'border-[#4ADE80]/50 bg-[#22C55E]/20 text-emerald-100'
                      : 'border-white/20 bg-white/10 text-emerald-100'
                  )}
                >
                  <Radio
                    className={cn(
                      'h-3 w-3 shrink-0',
                      realtimeConnected && 'animate-pulse text-[#4ADE80]'
                    )}
                    aria-hidden="true"
                  />
                  {realtimeConnected ? 'Live map synced' : 'Connecting…'}
                </span>
              </div>

              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  See a problem. Report it.{' '}
                  <span className="text-[#FDBA74]">Track what happens.</span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#D8EBE0] sm:text-base">
                  Report broken roads, dead streetlights, open manholes,
                  garbage, water/sewage leaks, and safety hazards across Karachi
                  in Urdu, Roman Urdu, or English. See which areas have open
                  issues, what gets resolved, and which departments owe action.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/report"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#EA580C] px-5 text-sm font-extrabold text-white shadow-sm transition-colors duration-150 hover:bg-[#C2410C]"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Report an Issue
                </Link>
                <Link
                  href="/scorecard"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/35 bg-white/10 px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-white/20"
                >
                  See City Stats
                </Link>
                <InstallAppButton variant="outline" label="Add to Home Screen" />
              </div>
            </div>

            {/* Official MeraMohalla Crest Medallion */}
            <div className="hidden shrink-0 lg:block">
              <div className="rounded-3xl border-2 border-[#FB923C]/50 bg-white p-3.5 shadow-xl">
                <Image
                  src="/logo.png"
                  alt="MeraMohalla — Karachi Civic Tracker Logo"
                  width={168}
                  height={168}
                  priority
                  className="h-40 w-40 object-contain"
                />
              </div>
            </div>
          </div>

          {/* Inline Live Citywide KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <p className="text-xs font-medium text-[#D8EBE0]">Total Reports</p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                {stats.total}
              </p>
            </div>
            <div className="rounded-2xl border border-[#FB923C]/45 bg-[#F97316]/20 px-4 py-3 backdrop-blur-xs">
              <p className="text-xs font-medium text-[#FED7AA]">Unresolved</p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold text-[#FDBA74]">
                {stats.open}
              </p>
            </div>
            <div className="rounded-2xl border border-[#4ADE80]/45 bg-[#22C55E]/20 px-4 py-3 backdrop-blur-xs">
              <p className="text-xs font-medium text-emerald-100">Resolved</p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold text-[#86EFAC]">
                {stats.fixed}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={hotspotsOnly}
              onClick={() => setHotspotsOnly((prev) => !prev)}
              className={cn(
                'rounded-2xl border px-4 py-3 text-left transition-colors duration-150 cursor-pointer',
                hotspotsOnly
                  ? 'border-[#FDBA74] bg-[#EA580C]/45 ring-2 ring-[#FDBA74]'
                  : 'border-[#FB923C]/45 bg-[#EA580C]/25 hover:bg-[#EA580C]/35'
              )}
            >
              <p className="flex items-center gap-1 text-xs font-bold text-[#FED7AA]">
                <Flame
                  className="h-3.5 w-3.5 shrink-0 text-[#FDBA74]"
                  aria-hidden="true"
                />
                Police + Power
              </p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                {stats.hotspotZones}{' '}
                <span className="font-sans text-xs font-semibold text-[#FED7AA]">
                  {stats.hotspotZones === 1 ? 'hotspot' : 'hotspots'}
                </span>
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Demo Data Notice */}
      {stats.demo > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#D5E4DA] bg-[#E6F2EA] px-4 py-3 text-xs text-[#062E1B]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#0A4D2A]"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong>Demo dataset active:</strong> Currently displaying{' '}
            <strong>{stats.demo}</strong> sample Karachi issues (
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
              is_demo = true
            </code>
            ) alongside live citizen reports. Crime pins are rounded to ~100 m
            for privacy.
          </p>
        </div>
      )}

      {/* Error State */}
      {fetchError && (
        <Card className="border-red-300 bg-red-50/70">
          <CardContent className="flex items-start gap-3 p-4 text-sm text-red-950">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-bold">Unable to load Karachi issues</p>
              <p className="mt-0.5 text-xs text-red-900">{fetchError}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-[#D5E4DA] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="all">All statuses</option>
            <option value="open">Unresolved only</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_progress">In Progress</option>
            <option value="fixed">Resolved (Fixed)</option>
          </select>

          <select
            aria-label="Filter by area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="all">All Karachi areas</option>
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by responsible department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="all">All departments</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {DEPARTMENT_LABELS[dept]}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={hotspotsOnly}
            onClick={() => setHotspotsOnly((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 cursor-pointer',
              hotspotsOnly
                ? 'border-amber-500 bg-amber-100 text-amber-950'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            )}
          >
            <Flame className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            Priority: police + power
          </button>

          <button
            type="button"
            aria-pressed={showAreaOverlays}
            onClick={() => setShowAreaOverlays((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 cursor-pointer',
              showAreaOverlays
                ? 'border-[#0369A1] bg-sky-50 text-[#0369A1]'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            )}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Area labels on map
          </button>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="ml-auto h-9 text-xs text-slate-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        {/* Category Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
              categoryFilter === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            )}
          >
            All ({issues.length})
          </button>
          {ISSUE_CATEGORIES.map((category) => {
            const meta = CATEGORY_META[category];
            const count = issues.filter((i) => i.category === category).length;
            const active = categoryFilter === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.shortLabel}
                <span className={active ? 'text-slate-300' : 'text-slate-400'}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Interactive Map + Synchronized Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Map Panel */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="h-[420px] w-full sm:h-[520px] lg:h-[580px]">
            <KarachiLeafletMap
              issues={filteredIssues}
              areaSummaries={areaSummaries}
              showAreaOverlays={showAreaOverlays}
              hotspotIssueIds={hotspotIssueIds}
              hotspotCrimeIds={hotspotCrimeIds}
              selectedIssueId={selectedIssueId}
              focusedArea={areaFilter}
              onSelectIssue={setSelectedIssueId}
              onFocusArea={(area) => setAreaFilter(area)}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-3.5 py-2 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" />
                Number = Urgency (1–5)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-amber-500 bg-amber-100" />
                150 m ring = Police + Power hotspot
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-600" />
                ✓ = Resolved
              </span>
            </div>
            <span className="font-medium text-slate-700">
              Showing {filteredIssues.length} of {issues.length} pins
            </span>
          </div>
        </div>

        {/* Synchronized Issue List */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-4 lg:max-h-[622px]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Visible Issues ({filteredIssues.length})
            </h2>
            <span className="text-[11px] text-slate-500">
              Click to focus pin
            </span>
          </div>

          {issues.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <MapPin className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                No issues in the database yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Run{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">
                  supabase/seed.sql
                </code>{' '}
                in your Supabase SQL Editor to load the 30 Karachi demo issues.
              </p>
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <CheckCircle2 className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                No issues match these filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing one of your filters to see more Karachi pins.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetFilters}
                className="mt-3"
              >
                Reset filters
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-y-auto">
              {filteredIssues.map((issue) => {
                const cat = CATEGORY_META[issue.category];
                const status = STATUS_META[issue.status];
                const isHotspot = hotspotIssueIds.has(issue.id);
                const isSelected = selectedIssueId === issue.id;

                return (
                  <div
                    key={issue.id}
                    onClick={() => setSelectedIssueId(issue.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedIssueId(issue.id);
                      }
                    }}
                    className={cn(
                      'w-full cursor-pointer p-3.5 text-left transition-colors hover:bg-slate-50',
                      isSelected && 'bg-emerald-50/60'
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          cat.bgClass,
                          cat.textClass,
                          cat.borderClass
                        )}
                      >
                        {cat.shortLabel}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          status.bgClass,
                          status.textClass,
                          status.borderClass
                        )}
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            status.dotClass
                          )}
                        />
                        {status.label}
                      </span>
                      {isHotspot && (
                        <Badge
                          variant="warning"
                          className="px-1.5 py-0 text-[10px]"
                        >
                          <Flame className="h-2.5 w-2.5" />
                          Police + Power
                        </Badge>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">
                      {issue.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {issue.summary}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate">
                        <strong className="text-slate-700">{issue.area}</strong>{' '}
                        · {DEPARTMENT_LABELS[issue.department] ?? issue.department}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-700">
                        <Users className="h-3 w-3 text-slate-400" />
                        {issue.report_count}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        Urgency {issue.urgency}/5 ·{' '}
                        {formatRelativeTime(issue.created_at)}
                      </span>
                      <Link
                        href={`/issues/${issue.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        Details →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Area Issue Volume & Department Accountability Section */}
      {issues.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Karachi Area Load &amp; Department Accountability
              </h2>
              <p className="text-xs text-slate-600">
                Tap any neighborhood or responsible department to filter pins on
                the map above.
              </p>
            </div>

            {/* Mobile Tab Switcher (Desktop shows both side-by-side) */}
            <div
              role="tablist"
              aria-label="Accountability breakdown view"
              className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 bg-white p-1 lg:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={insightsTab === 'areas'}
                onClick={() => setInsightsTab('areas')}
                className={cn(
                  'min-h-[40px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                  insightsTab === 'areas'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#334155] hover:text-[#020617]'
                )}
              >
                By Area ({areaSummaries.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={insightsTab === 'departments'}
                onClick={() => setInsightsTab('departments')}
                className={cn(
                  'min-h-[40px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                  insightsTab === 'departments'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#334155] hover:text-[#020617]'
                )}
              >
                By Department ({departmentSummaries.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Areas by Open Issues + Resolved + Responsible Departments */}
            <Card
              className={cn(
                'lg:col-span-7',
                insightsTab !== 'areas' && 'hidden lg:block'
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    <CardTitle className="text-base">
                      Issues by Area &amp; Responsible Departments
                    </CardTitle>
                  </div>
                  <span className="text-xs text-slate-500">
                    Sorted by unresolved count
                  </span>
                </div>
                <CardDescription>
                  Shows where more issues are currently open, how many have been
                  resolved, and which departments owe action on unresolved cases.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {areaSummaries.map((area) => {
                  const isActiveArea = areaFilter === area.area;
                  return (
                    <div
                      key={area.area}
                      onClick={() => handleSelectArea(area.area)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectArea(area.area);
                        }
                      }}
                      className={cn(
                        'cursor-pointer rounded-xl border p-3.5 transition-all',
                        isActiveArea
                          ? 'border-emerald-400 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {area.area}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({area.totalCount} total)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-900">
                            {area.openCount} unresolved
                          </span>
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                            {area.fixedCount} resolved
                          </span>
                        </div>
                      </div>

                      {/* Resolution Progress Bar */}
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-100">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all"
                            style={{ width: `${area.resolutionRate}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {area.resolutionRate}% resolved
                        </span>
                      </div>

                      {/* Responsible Departments for Unresolved Issues */}
                      {area.openDepartments.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-500">
                            Responsible for unresolved:
                          </span>
                          {area.openDepartments.map((dept) => (
                            <button
                              key={dept.department}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAreaFilter(area.area);
                                setDepartmentFilter(dept.department);
                                setStatusFilter('open');
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-800 transition-colors hover:border-amber-300 hover:bg-amber-50 cursor-pointer"
                            >
                              <span>{dept.label}</span>
                              <span className="text-amber-800">
                                ({dept.openCount})
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] font-medium text-emerald-700">
                          All reported issues in this area have been resolved.
                        </p>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Department Accountability Panel */}
            <Card
              className={cn(
                'lg:col-span-5',
                insightsTab !== 'departments' && 'hidden lg:block'
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-emerald-700" />
                  <CardTitle className="text-base">
                    Department Accountability
                  </CardTitle>
                </div>
                <CardDescription>
                  {areaFilter === 'all'
                    ? 'Departments with unresolved vs resolved issues across Karachi. Click to filter pins.'
                    : `Responsible departments in ${areaFilter}. Click to filter pins.`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {departmentSummaries.map((dept) => {
                  const isSelectedDept = departmentFilter === dept.department;
                  return (
                    <div
                      key={dept.department}
                      onClick={() => handleSelectDepartment(dept.department)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectDepartment(dept.department);
                        }
                      }}
                      className={cn(
                        'cursor-pointer rounded-xl border p-3.5 transition-all space-y-2',
                        isSelectedDept
                          ? 'border-emerald-400 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {dept.label}
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-950">
                            {dept.openCount} open
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">
                            {dept.fixedCount} fixed
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-100">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all"
                            style={{ width: `${dept.resolutionRate}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {dept.resolutionRate}% solved
                        </span>
                      </div>

                      {dept.urgentOpenCount > 0 && (
                        <p className="text-[11px] font-semibold text-red-700">
                          {dept.urgentOpenCount} high-urgency (4–5){' '}
                          {dept.urgentOpenCount === 1 ? 'issue' : 'issues'}{' '}
                          awaiting action
                        </p>
                      )}

                      {dept.topOpenAreas.length > 0 ? (
                        <p className="text-[11px] leading-relaxed text-slate-600">
                          Pending in:{' '}
                          <strong className="text-slate-800">
                            {dept.topOpenAreas
                              .map((a) => `${a.area} (${a.count})`)
                              .join(', ')}
                          </strong>
                        </p>
                      ) : (
                        <p className="text-[11px] font-medium text-emerald-700">
                          No open backlog in this view.
                        </p>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* MeraMohalla Green & Orange "How It Works" 3-Step Civic Strip */}
      <section className="rounded-3xl border border-[#D5E4DA] bg-white p-6 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#062E1B]">
              How MeraMohalla works
            </h2>
            <p className="mt-0.5 text-sm text-[#3F584A]">
              Built for Karachi residents — clear evidence, community
              verification, and public accountability.
            </p>
          </div>
          <Link
            href="/report"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EA580C] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#C2410C]"
          >
            Submit a report →
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#D5E4DA] bg-[#F4F8F4] p-4">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0A4D2A] font-mono text-sm font-extrabold text-[#FDBA74]">
              1
            </span>
            <h3 className="mt-3 text-sm font-extrabold text-[#062E1B]">
              Report in Urdu, Roman Urdu, or English
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#3F584A]">
              Drop a pin in Karachi, describe the problem naturally, and attach
              an optional private photo. AI strips personal info and links
              duplicates within 200 m.
            </p>
          </div>

          <div className="rounded-2xl border border-orange-200 bg-[#FFF4E8] p-4">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EA580C] font-mono text-sm font-extrabold text-white">
              2
            </span>
            <h3 className="mt-3 text-sm font-extrabold text-[#062E1B]">
              Neighbours confirm what they see
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#3F584A]">
              Nearby citizens verify open issues with one tap. At 3
              confirmations, an issue is automatically upgraded to Confirmed and
              rises in the priority queue.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D5E4DA] bg-[#F4F8F4] p-4">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0E8A3E] font-mono text-sm font-extrabold text-white">
              3
            </span>
            <h3 className="mt-3 text-sm font-extrabold text-[#062E1B]">
              Public record until fixed
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#3F584A]">
              Every department status update and official note is logged to a
              public timeline and reflected live on the map and Karachi City
              Stats scorecard.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
