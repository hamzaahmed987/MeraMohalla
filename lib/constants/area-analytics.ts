import type { IssueRow } from '@/lib/types/database';
import { DEPARTMENT_LABELS, isOpenStatus } from '@/lib/constants/issues';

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
  topOpenAreas: Array<{ area: string; count: number }>;
}

/**
 * Computes per-area issue load, resolution counts, centroid, and responsible
 * departments for unresolved issues directly from live public.issues rows.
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
        if (row.urgency >= 4) {
          deptEntry.urgentOpenCount += 1;
        }
      } else if (row.status === 'fixed') {
        fixedCount += 1;
        deptEntry.fixedCount += 1;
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
 * urgent backlog, and which areas still await action from each department.
 */
export function computeDepartmentBreakdowns(
  issues: IssueRow[]
): DepartmentAccountabilityStat[] {
  const byDept = new Map<string, IssueRow[]>();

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
    const areaOpenCounts = new Map<string, number>();

    for (const row of rows) {
      if (isOpenStatus(row.status)) {
        openCount += 1;
        if (row.urgency >= 4) urgentOpenCount += 1;
        areaOpenCounts.set(row.area, (areaOpenCounts.get(row.area) ?? 0) + 1);
      } else if (row.status === 'fixed') {
        fixedCount += 1;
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
