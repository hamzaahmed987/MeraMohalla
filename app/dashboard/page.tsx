import { redirect } from 'next/navigation';

/**
 * The old Department Desk now lives in the unified Admin Panel
 * (/admin), which serves admins, area councilors, and officers.
 */
export default function DashboardPage() {
  redirect('/admin-panel');
}
