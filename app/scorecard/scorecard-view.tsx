'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpDown,
  Download,
  Printer,
} from 'lucide-react';
import type { HotspotPairRow, IssueRow } from '@/lib/types/database';
import { isOpenStatus } from '@/lib/constants/issues';
import {
  computeAreaBreakdowns,
  computeDepartmentBreakdowns,
} from '@/lib/constants/area-analytics';
import { useI18n } from '@/lib/i18n/context';
import { Button } from '@/app/ui/action-button';
import { cn } from '@/lib/utils';

interface ScorecardViewProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  fetchError: string | null;
  referenceNowMs: number;
}

type DateRange = 'all' | '30d' | '7d';
type DeptSortKey = 'label' | 'openCount' | 'fixedCount' | 'medianDaysToFix' | 'oldestOpenDays';
type AreaSortKey = 'area' | 'openCount' | 'fixedCount' | 'resolutionRate' | 'oldestOpenDays';

function Sparkline7d({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const width = 76;
  const height = 22;
  const barWidth = 8;
  const gap = 3;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`7-day report trend for ${label}`}
      className="inline-block align-middle"
    >
      <line
        x1={0}
        y1={height - 1}
        x2={width}
        y2={height - 1}
        stroke="var(--hairline)"
        strokeWidth={1}
      />
      {values.map((val, idx) => {
        const barH = val === 0 ? 2 : Math.max(4, Math.round((val / max) * (height - 4)));
        const x = idx * (barWidth + gap);
        const y = height - 1 - barH;
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={barWidth}
            height={barH}
            rx={1}
            fill={val > 0 ? 'var(--register-green)' : 'var(--hairline)'}
          />
        );
      })}
    </svg>
  );
}

export function ScorecardView({
  initialIssues,
  initialHotspots,
  fetchError,
  referenceNowMs,
}: ScorecardViewProps) {
  const { dict } = useI18n();
  const [dateRange, setDateRange] = React.useState<DateRange>('all');

  const [deptSort, setDeptSort] = React.useState<{
    key: DeptSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'openCount', dir: 'desc' });

  const [areaSort, setAreaSort] = React.useState<{
    key: AreaSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'openCount', dir: 'desc' });

  const scopedIssues = React.useMemo(() => {
    if (dateRange === 'all') return initialIssues;
    const days = dateRange === '7d' ? 7 : 30;
    const cutoff = referenceNowMs - days * 24 * 60 * 60 * 1000;
    return initialIssues.filter(
      (i) => new Date(i.created_at).getTime() >= cutoff
    );
  }, [initialIssues, dateRange, referenceNowMs]);

  const totals = React.useMemo(() => {
    let open = 0;
    let fixed = 0;
    let urgent = 0;
    let demoCount = 0;
    for (const issue of scopedIssues) {
      if (isOpenStatus(issue.status)) {
        open += 1;
        if (issue.urgency >= 4) urgent += 1;
      } else if (issue.status === 'fixed') {
        fixed += 1;
      }
      if (issue.is_demo) demoCount += 1;
    }
    const base = open + fixed;
    return {
      total: scopedIssues.length,
      open,
      fixed,
      urgent,
      demoCount,
      rate: base > 0 ? Math.round((fixed / base) * 100) : 0,
    };
  }, [scopedIssues]);

  const deptStats = React.useMemo(() => {
    const base = computeDepartmentBreakdowns(scopedIssues);
    return [...base].sort((a, b) => {
      const mult = deptSort.dir === 'asc' ? 1 : -1;
      if (deptSort.key === 'label') {
        return mult * a.label.localeCompare(b.label);
      }
      const aVal = a[deptSort.key] ?? -1;
      const bVal = b[deptSort.key] ?? -1;
      return mult * (aVal - bVal);
    });
  }, [scopedIssues, deptSort]);

  const areaStats = React.useMemo(() => {
    const base = computeAreaBreakdowns(scopedIssues);
    return [...base].sort((a, b) => {
      const mult = areaSort.dir === 'asc' ? 1 : -1;
      if (areaSort.key === 'area') {
        return mult * a.area.localeCompare(b.area);
      }
      return mult * (a[areaSort.key] - b[areaSort.key]);
    });
  }, [scopedIssues, areaSort]);

  function toggleDeptSort(key: DeptSortKey) {
    setDeptSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
        : { key, dir: key === 'label' ? 'asc' : 'desc' }
    );
  }

  function toggleAreaSort(key: AreaSortKey) {
    setAreaSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
        : { key, dir: key === 'area' ? 'asc' : 'desc' }
    );
  }

  function exportCsv() {
    const headers = [
      'Type',
      'Name',
      'Total',
      'Open',
      'Fixed',
      'ResolutionRatePct',
      'MedianDaysToFix',
      'OldestOpenDays',
    ];
    const rows = [
      ...deptStats.map((d) => [
        'Department',
        d.label,
        d.totalCount,
        d.openCount,
        d.fixedCount,
        d.resolutionRate,
        d.medianDaysToFix ?? '',
        d.oldestOpenDays,
      ]),
      ...areaStats.map((a) => [
        'Area',
        a.area,
        a.totalCount,
        a.openCount,
        a.fixedCount,
        a.resolutionRate,
        a.medianDaysToFix ?? '',
        a.oldestOpenDays,
      ]),
    ];

    const csv = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meramohalla-karachi-scorecard-${dateRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* Newspaper Masthead Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-teal-dark">
            KARACHI PUBLIC ACCOUNTABILITY LEDGER
          </p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold leading-tight text-ink sm:text-[38px] tracking-[-.03em]">
            City Stats &amp; Department Ledger
          </h1>
          <p className="mt-1 text-[14px] text-body">
            Open backlog, resolved repairs, median fix duration, and oldest open
            slips across Karachi.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Date range filter"
            className="inline-flex rounded-2xl border border-hairline bg-surface p-0.5"
          >
            {(
              [
                { value: 'all' as const, label: 'All Time' },
                { value: '30d' as const, label: '30 Days' },
                { value: '7d' as const, label: '7 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={dateRange === opt.value}
                onClick={() => setDateRange(opt.value)}
                className={cn(
                  'min-h-[36px] rounded-lg px-3 font-mono text-[12px] font-bold transition duration-200 ease-out cursor-pointer',
                  dateRange === opt.value
                    ? 'bg-teal-dark text-cloud'
                    : 'text-ink hover:bg-brand-soft'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </Button>
        </div>
      </header>

      {fetchError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-alert bg-alert-soft p-3 text-[13px] font-semibold text-alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Single Ledger Summary Band (tabular-nums) */}
      <section
        aria-label="City summary figures"
        className="grid grid-cols-2 divide-x divide-hairline rounded-2xl border border-hairline bg-surface shadow-panel sm:grid-cols-5"
      >
        <div className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">
            TOTAL FILED
          </p>
          <p className="mt-1 font-mono text-[26px] font-extrabold text-ink tabular-nums">
            {totals.total}
          </p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">
            OPEN BACKLOG
          </p>
          <p className="mt-1 font-mono text-[26px] font-extrabold text-warn tabular-nums">
            {totals.open}
          </p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">
            FIXED
          </p>
          <p className="mt-1 font-mono text-[26px] font-extrabold text-ok tabular-nums">
            {totals.fixed}
          </p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">
            RESOLUTION RATE
          </p>
          <p className="mt-1 font-mono text-[26px] font-extrabold text-teal-dark tabular-nums">
            {totals.rate}%
          </p>
        </div>
        <div className="col-span-2 border-t border-hairline p-4 sm:col-span-1 sm:border-t-0">
          <p className="font-mono text-[11px] uppercase text-muted">
            POLICE + POWER
          </p>
          <p className="mt-1 font-mono text-[26px] font-extrabold text-alert tabular-nums">
            {initialHotspots.length}
          </p>
        </div>
      </section>

      {/* Department Ledger Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[21px] font-extrabold text-ink tracking-[-.02em]">
            Department Accountability Table
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
            CLICK HEADERS TO SORT
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-hairline bg-surface shadow-panel">
          <table className="w-full border-collapse text-start text-[14px]">
            <thead>
              <tr className="border-b border-hairline bg-brand-soft font-mono text-[11px] uppercase tracking-wider text-ink">
                <th
                  scope="col"
                  aria-sort={
                    deptSort.key === 'label'
                      ? deptSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeptSort('label')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Department
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    deptSort.key === 'openCount'
                      ? deptSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeptSort('openCount')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Open
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    deptSort.key === 'fixedCount'
                      ? deptSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeptSort('fixedCount')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Fixed
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    deptSort.key === 'medianDaysToFix'
                      ? deptSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeptSort('medianDaysToFix')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Median Fix
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    deptSort.key === 'oldestOpenDays'
                      ? deptSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleDeptSort('oldestOpenDays')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Oldest Open
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 text-end">
                  7-Day Activity
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {deptStats.map((dept) => (
                <tr
                  key={dept.department}
                  className="transition duration-200 ease-out hover:bg-brand-soft/50"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/?dept=${encodeURIComponent(dept.department)}`}
                      className="font-bold text-ink underline-offset-4 hover:text-teal-dark hover:underline"
                    >
                      {dict.departments[dept.department] ?? dept.label}
                    </Link>
                    {dept.topOpenAreas.length > 0 && (
                      <p className="mt-0.5 text-[12px] text-muted">
                        Top open:{' '}
                        {dept.topOpenAreas
                          .slice(0, 3)
                          .map((a) => `${a.area} (${a.count})`)
                          .join(', ')}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-bold text-warn tabular-nums">
                    {dept.openCount}
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-bold text-ok tabular-nums">
                    {dept.fixedCount}
                  </td>
                  <td className="px-4 py-3 text-end font-mono text-ink tabular-nums">
                    {dept.medianDaysToFix !== null
                      ? `${dept.medianDaysToFix}d`
                      : '—'}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 text-end font-mono font-semibold tabular-nums',
                      dept.oldestOpenDays >= 14
                        ? 'text-alert'
                        : dept.oldestOpenDays >= 7
                          ? 'text-warn'
                          : 'text-body'
                    )}
                  >
                    {dept.openCount > 0 ? `${dept.oldestOpenDays}d` : '—'}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Sparkline7d
                      values={dept.sparkline7d}
                      label={dept.label}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Area Scorecard Table */}
      <section className="space-y-3">
        <h2 className="font-display text-[21px] font-extrabold text-ink tracking-[-.02em]">
          Karachi Neighbourhood Table
        </h2>

        <div className="overflow-x-auto rounded-2xl border border-hairline bg-surface shadow-panel">
          <table className="w-full border-collapse text-start text-[14px]">
            <thead>
              <tr className="border-b border-hairline bg-brand-soft font-mono text-[11px] uppercase tracking-wider text-ink">
                <th
                  scope="col"
                  aria-sort={
                    areaSort.key === 'area'
                      ? areaSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-start"
                >
                  <button
                    type="button"
                    onClick={() => toggleAreaSort('area')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Area
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    areaSort.key === 'openCount'
                      ? areaSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleAreaSort('openCount')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Open
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    areaSort.key === 'fixedCount'
                      ? areaSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleAreaSort('fixedCount')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Fixed
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    areaSort.key === 'resolutionRate'
                      ? areaSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleAreaSort('resolutionRate')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Solved %
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    areaSort.key === 'oldestOpenDays'
                      ? areaSort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-4 py-3 text-end"
                >
                  <button
                    type="button"
                    onClick={() => toggleAreaSort('oldestOpenDays')}
                    className="inline-flex items-center gap-1 font-bold hover:text-teal-dark cursor-pointer"
                  >
                    Oldest Open
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 text-start">
                  Pending Departments
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {areaStats.map((area) => (
                <tr
                  key={area.area}
                  className="transition duration-200 ease-out hover:bg-brand-soft/50"
                >
                  <td className="px-4 py-3 font-bold text-ink">
                    <Link
                      href={`/?area=${encodeURIComponent(area.area)}`}
                      className="underline-offset-4 hover:text-teal-dark hover:underline"
                    >
                      {area.area}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-bold text-warn tabular-nums">
                    {area.openCount}
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-bold text-ok tabular-nums">
                    {area.fixedCount}
                  </td>
                  <td className="px-4 py-3 text-end font-mono font-semibold text-ink tabular-nums">
                    {area.resolutionRate}%
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 text-end font-mono tabular-nums',
                      area.oldestOpenDays >= 14
                        ? 'font-bold text-alert'
                        : 'text-body'
                    )}
                  >
                    {area.openCount > 0 ? `${area.oldestOpenDays}d` : '—'}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-body">
                    {area.openDepartments.length > 0
                      ? area.openDepartments
                          .map((d) => `${d.label} (${d.openCount})`)
                          .join(' · ')
                      : 'All resolved'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {totals.demoCount > 0 && (
        <p className="text-[12px] text-muted">
          Note: Current totals include sample Karachi reports for demonstration
          alongside live citizen filings.
        </p>
      )}
    </div>
  );
}
