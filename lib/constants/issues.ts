import type {
  Department,
  IssueCategory,
  IssueStatus,
} from '@/lib/types/database';

export const KARACHI_CENTER: [number, number] = [24.875, 67.065];
export const KARACHI_DEFAULT_ZOOM = 12;

export const KARACHI_BOUNDS = {
  minLat: 24.72,
  maxLat: 25.12,
  minLng: 66.85,
  maxLng: 67.38,
} as const;

export const ISSUE_CATEGORIES: readonly IssueCategory[] = [
  'snatching',
  'theft',
  'open_manhole',
  'streetlight',
  'broken_road',
  'water_sewage',
  'garbage',
  'other',
] as const;

export const ISSUE_STATUSES: readonly IssueStatus[] = [
  'pending',
  'confirmed',
  'in_progress',
  'fixed',
  'rejected',
] as const;

export const CATEGORY_META: Record<
  IssueCategory,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    isCrime: boolean;
  }
> = {
  snatching: {
    label: 'Snatching',
    shortLabel: 'Snatching',
    color: '#dc2626',
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    isCrime: true,
  },
  theft: {
    label: 'Theft',
    shortLabel: 'Theft',
    color: '#e11d48',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
    isCrime: true,
  },
  open_manhole: {
    label: 'Open Manhole',
    shortLabel: 'Manhole',
    color: '#ea580c',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
    isCrime: false,
  },
  streetlight: {
    label: 'Streetlight',
    shortLabel: 'Streetlight',
    color: '#d97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-200',
    isCrime: false,
  },
  broken_road: {
    label: 'Broken Road',
    shortLabel: 'Road',
    color: '#7c3aed',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-800',
    borderClass: 'border-violet-200',
    isCrime: false,
  },
  water_sewage: {
    label: 'Water & Sewage',
    shortLabel: 'Water/Sewage',
    color: '#0284c7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    isCrime: false,
  },
  garbage: {
    label: 'Garbage',
    shortLabel: 'Garbage',
    color: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    isCrime: false,
  },
  other: {
    label: 'Other',
    shortLabel: 'Other',
    color: '#475569',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    isCrime: false,
  },
};

export const STATUS_META: Record<
  IssueStatus,
  {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    dotClass: string;
  }
> = {
  pending: {
    label: 'Pending',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    dotClass: 'bg-slate-500',
  },
  confirmed: {
    label: 'Confirmed',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
  },
  in_progress: {
    label: 'In Progress',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    dotClass: 'bg-sky-600',
  },
  fixed: {
    label: 'Fixed',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
  },
  rejected: {
    label: 'Rejected',
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-500',
  },
};

export const DEPARTMENT_LABELS: Record<Department | string, string> = {
  all: 'All Departments (City Command)',
  police: 'Karachi Police',
  roads: 'Roads & Works (KMC)',
  power: 'Streetlights & Power',
  water_sewerage: 'Water & Sewerage (KWSC)',
  sanitation: 'Solid Waste & Sanitation',
};

export interface DepartmentInfo {
  id: Department | 'all';
  label: string;
  shortLabel: string;
  scope: string;
}

export const ALL_AUTHORITY_DEPARTMENTS: readonly DepartmentInfo[] = [
  {
    id: 'all',
    label: 'All Departments (City Command)',
    shortLabel: 'All Depts',
    scope: 'Full Karachi overview across every department',
  },
  {
    id: 'police',
    label: 'Karachi Police',
    shortLabel: 'Police',
    scope: 'Snatching, theft & joint dark-zone patrols',
  },
  {
    id: 'roads',
    label: 'Roads & Works (KMC)',
    shortLabel: 'Roads',
    scope: 'Broken roads, potholes & collapsed patches',
  },
  {
    id: 'power',
    label: 'Streetlights & Power',
    shortLabel: 'Power',
    scope: 'Dead streetlights, feeders & leaning poles',
  },
  {
    id: 'water_sewerage',
    label: 'Water & Sewerage (KWSC)',
    shortLabel: 'Water/Sewage',
    scope: 'Open manholes, burst pipes & choked drains',
  },
  {
    id: 'sanitation',
    label: 'Solid Waste & Sanitation',
    shortLabel: 'Sanitation',
    scope: 'Overflowing skips, garbage & illegal dumping',
  },
] as const;

export const OPERATIONAL_DEPARTMENTS: readonly Department[] = [
  'police',
  'roads',
  'power',
  'water_sewerage',
  'sanitation',
] as const;

export function isOpenStatus(status: IssueStatus): boolean {
  return status !== 'fixed' && status !== 'rejected';
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
