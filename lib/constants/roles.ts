import type { UserRole } from '@/lib/types/database';

/**
 * Staff roles that may open the Admin Panel (/admin).
 * - admin:     full access, every area + team role assignment
 * - councilor: area representative, scoped to their assigned area
 * - authority: department officer, scoped by department filter
 * Staff roles are ASSIGNED by an admin (or once via SQL for the first
 * admin) — they can never be self-selected at public sign-up.
 */
export const STAFF_ROLES: readonly UserRole[] = [
  'admin',
  'councilor',
  'authority',
] as const;

export const ALL_ROLES: readonly UserRole[] = [
  'citizen',
  'councilor',
  'authority',
  'admin',
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  citizen: 'Karachi Resident',
  councilor: 'Area Councilor',
  authority: 'Department Officer',
  admin: 'Admin',
};

export function isStaffRole(role: UserRole | null | undefined): boolean {
  return role === 'admin' || role === 'councilor' || role === 'authority';
}

/**
 * Who may stamp a status update on an issue.
 * Councilors only inside their assigned area; admin/authority anywhere.
 */
export function canUpdateIssue(
  role: UserRole,
  assignedArea: string | null,
  issueArea: string
): boolean {
  if (role === 'admin' || role === 'authority') return true;
  if (role === 'councilor') {
    return Boolean(assignedArea) && assignedArea === issueArea;
  }
  return false;
}
