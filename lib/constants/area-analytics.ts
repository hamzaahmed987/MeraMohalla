import type { IssueRow } from '@/lib/types/database';
import {
  DEPARTMENT_LABELS,
  OPERATIONAL_DEPARTMENTS,
  isOpenStatus,
} from '@/lib/constants/issues';
import { getDaysOpen } from '@/lib/constants/tracking';

export interface DepartmentOpenStat {
  department: string;
  label: string;
  openCount: number;
  fixedCount: number;
  urgentOpenCount: number;
}

export interface AreaSummaryStat {
  area: string;
  totalCount: number;
  openCount: number;
  fixedCount: number;
  rejectedCount: number;
  resolutionRate: number;
  medianDaysToFix: number | null;
  oldestOpenDays: number;
  centerLat: number;
  centerLng: number;
  openDepartments: DepartmentOpenStat[];
}

export interface DepartmentAccountabilityStat {
  department: string;
  label: string;
  totalCount: number;
  openCount: number;
  fixedCount: number;
  urgentOpenCount: number;
  resolutionRate: number;
  medianDaysToFix: number | null;
  oldestOpenDays: number;
  sparkline7d: number[];
  topOpenAreas: Array<{ area: string; count: number }>;
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
  }
  return Math.round(sorted[mid] * 10) / 10;
}

function compute7DaySparkline(rows: IssueRow[]): number[] {
  const buckets = [0, 0, 0, 0, 0, 0, 0];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  for (const row of rows) {
    const createdMs = new Date(row.created_at).getTime();
    const daysAgo = Math.floor((now - createdMs) / dayMs);
    if (daysAgo >= 0 && daysAgo < 7) {
      buckets[6 - daysAgo] += 1;
    }
  }
  return buckets;
}

/**
 * Computes per-area issue load, resolution counts, median days to fix,
 * oldest open age, centroid, and responsible departments.
 */
export function computeAreaBreakdowns(issues: IssueRow[]): AreaSummaryStat[] {
  const byArea = new Map<string, IssueRow[]>();

  for (const issue of issues) {
    const list = byArea.get(issue.area) ?? [];
    list.push(issue);
    byArea.set(issue.area, list);
  }

  const summaries: AreaSummaryStat[] = [];

  for (const [area, rows] of byArea.entries()) {
    let openCount = 0;
    let fixedCount = 0;
    let rejectedCount = 0;
    let latSum = 0;
    let lngSum = 0;
    let oldestOpenDays = 0;
    const fixDurations: number[] = [];

    const deptMap = new Map<
      string,
      { openCount: number; fixedCount: number; urgentOpenCount: number }
    >();

    for (const row of rows) {
      latSum += row.lat;
      lngSum += row.lng;

      const deptEntry = deptMap.get(row.department) ?? {
        openCount: 0,
        fixedCount: 0,
        urgentOpenCount: 0,
      };

      if (isOpenStatus(row.status)) {
        openCount += 1;
        deptEntry.openCount += 1;
        const age = getDaysOpen(row.created_at);
        if (age > oldestOpenDays) oldestOpenDays = age;
        if (row.urgency >= 4) {
          deptEntry.urgentOpenCount += 1;
        }
      } else if (row.status === 'fixed') {
        fixedCount += 1;
        deptEntry.fixedCount += 1;
        if (row.resolved_at) {
          const days = Math.max(
            0.2,
            (new Date(row.resolved_at).getTime() -
              new Date(row.created_at).getTime()) /
              (1000 * 60 * 60 * 24)
          );
          fixDurations.push(days);
        }
      } else if (row.status === 'rejected') {
        rejectedCount += 1;
      }

      deptMap.set(row.department, deptEntry);
    }

    const openDepartments: DepartmentOpenStat[] = Array.from(deptMap.entries())
      .filter(([, counts]) => counts.openCount > 0)
      .map(([department, counts]) => ({
        department,
        label: DEPARTMENT_LABELS[department] ?? department,
        openCount: counts.openCount,
        fixedCount: counts.fixedCount,
        urgentOpenCount: counts.urgentOpenCount,
      }))
      .sort((a, b) => {
        if (b.openCount !== a.openCount) return b.openCount - a.openCount;
        return b.urgentOpenCount - a.urgentOpenCount;
      });

    const activeBase = openCount + fixedCount;
    const resolutionRate =
      activeBase > 0 ? Math.round((fixedCount / activeBase) * 100) : 0;

    summaries.push({
      area,
      totalCount: rows.length,
      openCount,
      fixedCount,
      rejectedCount,
      resolutionRate,
      medianDaysToFix: computeMedian(fixDurations),
      oldestOpenDays,
      centerLat: latSum / rows.length,
      centerLng: lngSum / rows.length,
      openDepartments,
    });
  }

  return summaries.sort((a, b) => {
    if (b.openCount !== a.openCount) return b.openCount - a.openCount;
    if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
    return a.area.localeCompare(b.area);
  });
}

/**
 * Computes department-level accountability: unresolved issues, resolved issues,
 * median days-to-fix, oldest open age, 7-day sparkline, and top open areas.
 */
export function computeDepartmentBreakdowns(
  issues: IssueRow[]
): DepartmentAccountabilityStat[] {
  const byDept = new Map<string, IssueRow[]>();

  for (const dept of OPERATIONAL_DEPARTMENTS) {
    byDept.set(dept, []);
  }

  for (const issue of issues) {
    const list = byDept.get(issue.department) ?? [];
    list.push(issue);
    byDept.set(issue.department, list);
  }

  const stats: DepartmentAccountabilityStat[] = [];

  for (const [department, rows] of byDept.entries()) {
    let openCount = 0;
    let fixedCount = 0;
    let urgentOpenCount = 0;
    let oldestOpenDays = 0;
    const fixDurations: number[] = [];
    const areaOpenCounts = new Map<string, number>();

    for (const row of rows) {
      if (isOpenStatus(row.status)) {
        openCount += 1;
        const age = getDaysOpen(row.created_at);
        if (age > oldestOpenDays) oldestOpenDays = age;
        if (row.urgency >= 4) urgentOpenCount += 1;
        areaOpenCounts.set(row.area, (areaOpenCounts.get(row.area) ?? 0) + 1);
      } else if (row.status === 'fixed') {
        fixedCount += 1;
        if (row.resolved_at) {
          const days = Math.max(
            0.2,
            (new Date(row.resolved_at).getTime() -
              new Date(row.created_at).getTime()) /
              (1000 * 60 * 60 * 24)
          );
          fixDurations.push(days);
        }
      }
    }

    const activeBase = openCount + fixedCount;
    const resolutionRate =
      activeBase > 0 ? Math.round((fixedCount / activeBase) * 100) : 0;

    const topOpenAreas = Array.from(areaOpenCounts.entries())
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count || a.area.localeCompare(b.area))
      .slice(0, 4);

    stats.push({
      department,
      label: DEPARTMENT_LABELS[department] ?? department,
      totalCount: rows.length,
      openCount,
      fixedCount,
      urgentOpenCount,
      resolutionRate,
      medianDaysToFix: computeMedian(fixDurations),
      oldestOpenDays,
      sparkline7d: compute7DaySparkline(rows),
      topOpenAreas,
    });
  }

  return stats.sort((a, b) => {
    if (b.openCount !== a.openCount) return b.openCount - a.openCount;
    if (b.urgentOpenCount !== a.urgentOpenCount) {
      return b.urgentOpenCount - a.urgentOpenCount;
    }
    return a.label.localeCompare(b.label);
  });
}
