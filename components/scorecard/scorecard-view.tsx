'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Info,
  Radio,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  AreaScorecardRow,
  HotspotPairRow,
  IssueRow,
} from '@/lib/types/database';
import { CATEGORY_META, STATUS_META } from '@/lib/constants/issues';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export type CompactIssue = Pick<
  IssueRow,
  | 'id'
  | 'title'
  | 'category'
  | 'status'
  | 'area'
  | 'urgency'
  | 'report_count'
  | 'is_demo'
  | 'department'
  | 'created_at'
>;

interface ScorecardViewProps {
  initialScorecard: AreaScorecardRow[];
  initialHotspots: HotspotPairRow[];
  initialIssues: CompactIssue[];
  fetchError: string | null;
}

type SortKey = 'area' | 'open_count' | 'fixed_count' | 'avg_fix_hours' | 'fixed_last_7_days';

function formatHours(hours: number | null): string {
  if (hours === null || Number.isNaN(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d (${hours.toFixed(0)}h)`;
}

export function ScorecardView({
  initialScorecard,
  initialHotspots,
  initialIssues,
  fetchError,
}: ScorecardViewProps) {
  const [scorecard, setScorecard] =
    React.useState<AreaScorecardRow[]>(initialScorecard);
  const [hotspots, setHotspots] =
    React.useState<HotspotPairRow[]>(initialHotspots);
  const [issues, setIssues] = React.useState<CompactIssue[]>(initialIssues);
  const [realtimeConnected, setRealtimeConnected] = React.useState(false);

  const [search, setSearch] = React.useState('');
  const [sortBy, setSortBy] = React.useState<SortKey>('fixed_last_7_days');

  // Re-fetch SQL RPCs whenever issues change via Realtime so numbers always match DB
  React.useEffect(() => {
    const supabase = createClient();

    async function refreshFromDatabase() {
      const [scoreRes, hotspotRes, issuesRes] = await Promise.all([
        supabase.rpc('get_area_scorecard'),
        supabase.rpc('get_hotspot_pairs'),
        supabase
          .from('issues')
          .select(
            'id, title, category, status, area, urgency, report_count, is_demo, department, created_at'
          )
          .limit(500),
      ]);

      if (!scoreRes.error && scoreRes.data) setScorecard(scoreRes.data);
      if (!hotspotRes.error && hotspotRes.data) setHotspots(hotspotRes.data);
      if (!issuesRes.error && issuesRes.data) setIssues(issuesRes.data);
    }

    const channel = supabase
      .channel('meramohalla-scorecard-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        () => {
          void refreshFromDatabase();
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
    const map = new Map<string, CompactIssue>();
    for (const item of issues) {
      map.set(item.id, item);
    }
    return map;
  }, [issues]);

  const enrichedHotspots = React.useMemo(() => {
    return hotspots
      .map((pair) => {
        const crime = issueById.get(pair.crime_issue_id);
        const streetlight = issueById.get(pair.streetlight_issue_id);
        if (!crime || !streetlight) return null;
        return {
          ...pair,
          crime,
          streetlight,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.distance_meters - b.distance_meters);
  }, [hotspots, issueById]);

  const hotspotAreas = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const pair of enrichedHotspots) {
      const area = pair.crime.area;
      counts.set(area, (counts.get(area) ?? 0) + 1);
    }
    return counts;
  }, [enrichedHotspots]);

  const totals = React.useMemo(() => {
    let total = 0;
    let open = 0;
    let fixed = 0;
    let weightedFixHours = 0;
    let fixedWithTime = 0;

    for (const row of scorecard) {
      total += Number(row.total_count);
      open += Number(row.open_count);
      fixed += Number(row.fixed_count);
      if (row.avg_fix_hours !== null && Number(row.fixed_count) > 0) {
        weightedFixHours += row.avg_fix_hours * Number(row.fixed_count);
        fixedWithTime += Number(row.fixed_count);
      }
    }

    const demoCount = issues.filter((i) => i.is_demo).length;
    const avgFixHours =
      fixedWithTime > 0 ? weightedFixHours / fixedWithTime : null;
    const resolvedBase = open + fixed;
    const resolutionRate =
      resolvedBase > 0 ? Math.round((fixed / resolvedBase) * 100) : 0;

    return {
      total,
      open,
      fixed,
      avgFixHours,
      resolutionRate,
      demoCount,
    };
  }, [scorecard, issues]);

  // Constructive "Most Improved" highlights (highest fixes in last 7 days, then fix rate, then fastest fix time)
  const mostImproved = React.useMemo(() => {
    return [...scorecard]
      .filter((row) => Number(row.fixed_count) > 0)
      .sort((a, b) => {
        if (Number(b.fixed_last_7_days) !== Number(a.fixed_last_7_days)) {
          return Number(b.fixed_last_7_days) - Number(a.fixed_last_7_days);
        }
        const rateA =
          Number(a.fixed_count) /
          Math.max(1, Number(a.open_count) + Number(a.fixed_count));
        const rateB =
          Number(b.fixed_count) /
          Math.max(1, Number(b.open_count) + Number(b.fixed_count));
        if (rateB !== rateA) return rateB - rateA;
        return (a.avg_fix_hours ?? Infinity) - (b.avg_fix_hours ?? Infinity);
      })
      .slice(0, 3);
  }, [scorecard]);

  const sortedAreas = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? scorecard.filter((row) => row.area.toLowerCase().includes(q))
      : scorecard;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'area') return a.area.localeCompare(b.area);
      if (sortBy === 'open_count') {
        return Number(b.open_count) - Number(a.open_count);
      }
      if (sortBy === 'fixed_count') {
        return Number(b.fixed_count) - Number(a.fixed_count);
      }
      if (sortBy === 'fixed_last_7_days') {
        if (Number(b.fixed_last_7_days) !== Number(a.fixed_last_7_days)) {
          return Number(b.fixed_last_7_days) - Number(a.fixed_last_7_days);
        }
        return Number(b.fixed_count) - Number(a.fixed_count);
      }
      // Fastest fix time first (nulls last)
      const aVal = a.avg_fix_hours ?? Infinity;
      const bVal = b.avg_fix_hours ?? Infinity;
      return aVal - bVal;
    });
  }, [scorecard, search, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Karachi Civic Scorecard &amp; Hotspots
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                realtimeConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-100 text-slate-600'
              )}
            >
              <Radio
                className={cn(
                  'h-3 w-3',
                  realtimeConnected && 'animate-pulse text-emerald-600'
                )}
              />
              {realtimeConnected ? 'Live SQL sync' : 'Connecting…'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Transparent tracking of open issues, completed repairs, average fix
            times, and priority street-lighting coordination zones.
          </p>
        </div>

        <Link
          href="/"
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          View on live map →
        </Link>
      </div>

      {/* Demo Data Notice */}
      {totals.demoCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs text-sky-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <p className="leading-relaxed">
            <strong>Includes demo data:</strong> Metrics below are computed
            directly from Postgres SQL queries and currently include{' '}
            <strong>{totals.demoCount}</strong> sample Karachi issues alongside
            any live citizen reports.
          </p>
        </div>
      )}

      {fetchError && (
        <Card className="border-red-200 bg-red-50/60">
          <CardContent className="flex items-start gap-2.5 p-4 text-sm text-red-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <p className="font-semibold">Unable to load scorecard data</p>
              <p className="text-xs text-red-800">{fetchError}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Citywide Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Tracked Issues
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {totals.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Across {scorecard.length} Karachi areas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Open Issues</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {totals.open}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Pending, confirmed, or in progress
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Fixed Issues</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {totals.fixed}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-700 font-medium">
              {totals.resolutionRate}% resolution rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Avg Fix Time</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatHours(totals.avgFixHours)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              From report to verified fix
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Most Improved Neighborhoods (Positive civic progress — no negative rankings) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-emerald-700" />
          <h2 className="text-base font-bold text-slate-900">
            Most Improved Neighborhoods
          </h2>
          <Badge variant="default" className="text-[11px]">
            <Sparkles className="h-3 w-3" />
            Recent fixes
          </Badge>
        </div>

        {mostImproved.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-slate-500">
              No resolved issues recorded yet. Once an authority marks an issue
              fixed, most improved areas will appear here.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {mostImproved.map((area, index) => {
              const rate = Math.round(
                (Number(area.fixed_count) /
                  Math.max(
                    1,
                    Number(area.open_count) + Number(area.fixed_count)
                  )) *
                  100
              );
              return (
                <Card
                  key={area.area}
                  className="border-emerald-200/80 bg-emerald-50/30"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="default">#{index + 1} Progress</Badge>
                      <span className="text-xs font-semibold text-emerald-800">
                        {rate}% resolved
                      </span>
                    </div>
                    <CardTitle className="mt-1 text-base">{area.area}</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div className="rounded-lg bg-white/90 p-2 border border-emerald-100">
                      <p className="text-[10px] text-slate-500">Fixed (7d)</p>
                      <p className="mt-0.5 font-bold text-emerald-800">
                        {area.fixed_last_7_days}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/90 p-2 border border-emerald-100">
                      <p className="text-[10px] text-slate-500">Total Fixed</p>
                      <p className="mt-0.5 font-bold text-slate-900">
                        {area.fixed_count}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/90 p-2 border border-emerald-100">
                      <p className="text-[10px] text-slate-500">Avg Fix</p>
                      <p className="mt-0.5 font-bold text-slate-900">
                        {formatHours(area.avg_fix_hours)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Priority Coordination Hotspots (SQL PostGIS 150 m rule) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              Priority Hotspots: Police + Power
            </h2>
            <Badge variant="warning">
              {enrichedHotspots.length}{' '}
              {enrichedHotspots.length === 1 ? 'pair' : 'pairs'}
            </Badge>
          </div>
          <span className="text-xs text-slate-500">
            Computed in PostGIS SQL (open crime within 150 m of an open
            streetlight outage)
          </span>
        </div>

        {enrichedHotspots.length === 0 ? (
          <Card className="border-emerald-200 bg-emerald-50/40">
            <CardContent className="flex items-center gap-2.5 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
              <span>
                No active Police + Power hotspot overlaps right now.
              </span>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {enrichedHotspots.map((pair) => (
              <Card
                key={`${pair.crime_issue_id}-${pair.streetlight_issue_id}`}
                className="border-amber-200 bg-amber-50/30"
              >
                <CardHeader className="pb-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="warning">
                      <Flame className="h-3 w-3" />
                      Priority: police + power
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-amber-900">
                      {pair.distance_meters} m apart · {pair.crime.area}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  <Link
                    href={`/issues/${pair.crime.id}`}
                    className="block rounded-lg border border-red-200/80 bg-white p-2.5 transition-colors hover:bg-red-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-red-800">
                        {CATEGORY_META[pair.crime.category].label} (Urgency{' '}
                        {pair.crime.urgency}/5)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        {STATUS_META[pair.crime.status].label}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-900">
                      {pair.crime.title}
                    </p>
                  </Link>

                  <Link
                    href={`/issues/${pair.streetlight.id}`}
                    className="block rounded-lg border border-amber-200/90 bg-white p-2.5 transition-colors hover:bg-amber-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-900">
                        Streetlight Outage (Urgency {pair.streetlight.urgency}/5)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        {STATUS_META[pair.streetlight.status].label}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-900">
                      {pair.streetlight.title}
                    </p>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Per-Area Breakdown Table / Cards */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              Neighborhood Breakdown ({sortedAreas.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search area…"
                className="h-9 pl-8 text-xs"
              />
            </div>

            <div className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort areas"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="fixed_last_7_days">Most improved (7d)</option>
                <option value="fixed_count">Most fixed</option>
                <option value="avg_fix_hours">Fastest fix time</option>
                <option value="open_count">Open issues</option>
                <option value="area">Area (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {scorecard.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              No civic issues found in the database yet.
            </CardContent>
          </Card>
        ) : sortedAreas.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              No neighborhood matches &ldquo;{search}&rdquo;.
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3 text-right">Open</th>
                    <th className="px-4 py-3 text-right">Fixed</th>
                    <th className="px-4 py-3 text-right">Fixed (7d)</th>
                    <th className="px-4 py-3 text-right">Avg Fix Time</th>
                    <th className="px-4 py-3">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedAreas.map((row) => {
                    const open = Number(row.open_count);
                    const fixed = Number(row.fixed_count);
                    const rate = Math.round(
                      (fixed / Math.max(1, open + fixed)) * 100
                    );
                    const areaHotspotCount = hotspotAreas.get(row.area) ?? 0;

                    return (
                      <tr key={row.area} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {row.area}
                            </span>
                            {areaHotspotCount > 0 && (
                              <Badge
                                variant="warning"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                <Flame className="h-2.5 w-2.5" />
                                Police + Power ({areaHotspotCount})
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-amber-800">
                          {open}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          {fixed}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {row.fixed_last_7_days}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                          {formatHours(row.avg_fix_hours)}
                        </td>
                        <td className="px-4 py-3 w-44">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${rate}%` }}
                              />
                            </div>
                            <span className="w-9 text-right text-xs font-medium text-slate-600">
                              {rate}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {sortedAreas.map((row) => {
                const open = Number(row.open_count);
                const fixed = Number(row.fixed_count);
                const rate = Math.round(
                  (fixed / Math.max(1, open + fixed)) * 100
                );
                const areaHotspotCount = hotspotAreas.get(row.area) ?? 0;

                return (
                  <div key={row.area} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {row.area}
                      </span>
                      {areaHotspotCount > 0 && (
                        <Badge
                          variant="warning"
                          className="px-2 py-0.5 text-[10px]"
                        >
                          <Flame className="h-2.5 w-2.5" />
                          Police + Power
                        </Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500">Open</p>
                        <p className="font-bold text-amber-800">{open}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Fixed</p>
                        <p className="font-bold text-emerald-700">
                          {fixed}{' '}
                          <span className="font-normal text-slate-500">
                            ({row.fixed_last_7_days} in 7d)
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Avg Fix</p>
                        <p className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {formatHours(row.avg_fix_hours)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${rate}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {rate}% resolved
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
