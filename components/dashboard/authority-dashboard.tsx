'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Loader2,
  Save,
  Search,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  HotspotPairRow,
  IssueRow,
  IssueStatus,
} from '@/lib/types/database';
import {
  ALL_AUTHORITY_DEPARTMENTS,
  DEPARTMENT_LABELS,
  ISSUE_STATUSES,
  OPERATIONAL_DEPARTMENTS,
  isOpenStatus,
} from '@/lib/constants/issues';
import {
  formatTrackingCode,
  getDaysOpen,
} from '@/lib/constants/tracking';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
import { UrgencyTicks } from '@/components/ui/urgency-ticks';
import { IssuePhotosCard } from '@/components/issues/issue-photos-card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AuthorityDashboardProps {
  initialIssues: IssueRow[];
  initialHotspots: HotspotPairRow[];
  authorityDepartment: string | null;
  authorityEmail: string | null;
  fetchError: string | null;
}

const QUICK_NOTES = [
  'Field crew dispatched to site.',
  'Site inspection completed by area engineer.',
  'Repair completed and verified on site.',
  'Joint Police + Streetlight team notified.',
] as const;

/**
 * Priority sort: urgency * (daysOpen + 1) descending, open issues first.
 */
function sortByPriorityWeight(list: IssueRow[]): IssueRow[] {
  return [...list].sort((a, b) => {
    const aOpen = isOpenStatus(a.status) ? 1 : 0;
    const bOpen = isOpenStatus(b.status) ? 1 : 0;
    if (bOpen !== aOpen) return bOpen - aOpen;

    const aWeight = a.urgency * (getDaysOpen(a.created_at) + 1);
    const bWeight = b.urgency * (getDaysOpen(b.created_at) + 1);
    if (bWeight !== aWeight) return bWeight - aWeight;
    return b.report_count - a.report_count;
  });
}

export function AuthorityDashboard({
  initialIssues,
  initialHotspots,
  authorityDepartment,
  authorityEmail,
  fetchError,
}: AuthorityDashboardProps) {
  const defaultDept =
    authorityDepartment &&
    (OPERATIONAL_DEPARTMENTS as readonly string[]).includes(authorityDepartment)
      ? authorityDepartment
      : 'all';

  const [issues, setIssues] = React.useState<IssueRow[]>(() =>
    sortByPriorityWeight(initialIssues)
  );
  const [departmentFilter, setDepartmentFilter] =
    React.useState<string>(defaultDept);
  const [statusFilter, setStatusFilter] = React.useState<'open' | 'all' | IssueStatus>('open');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [selectedId, setSelectedId] = React.useState<string | null>(
    () => sortByPriorityWeight(initialIssues)[0]?.id ?? null
  );
  const [draftStatus, setDraftStatus] = React.useState<IssueStatus>('in_progress');
  const [draftNote, setDraftNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [stampKey, setStampKey] = React.useState(0);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  // Realtime sync
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('meramohalla-desk-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'issues' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const inserted = payload.new as IssueRow;
            setIssues((prev) =>
              sortByPriorityWeight(
                prev.some((i) => i.id === inserted.id) ? prev : [inserted, ...prev]
              )
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as IssueRow;
            setIssues((prev) =>
              sortByPriorityWeight(
                prev.map((i) => (i.id === updated.id ? updated : i))
              )
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const hotspotIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const pair of initialHotspots) {
      set.add(pair.crime_issue_id);
      set.add(pair.streetlight_issue_id);
    }
    return set;
  }, [initialHotspots]);

  const queue = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      if (departmentFilter !== 'all' && issue.department !== departmentFilter) {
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
      if (q) {
        const code = formatTrackingCode(issue.id).toLowerCase();
        const hay = `${code} ${issue.title} ${issue.area} ${issue.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [issues, departmentFilter, statusFilter, searchQuery]);

  const selectedIssue = React.useMemo(
    () => queue.find((i) => i.id === selectedId) ?? queue[0] ?? null,
    [queue, selectedId]
  );

  function selectIssue(issue: IssueRow) {
    setSelectedId(issue.id);
    setDraftStatus(issue.status);
    setDraftNote('');
    setSaveMessage(null);
    setSaveError(null);
  }

  async function handleSaveStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedIssue) return;

    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);

    try {
      const res = await fetch(`/api/issues/${selectedIssue.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: draftStatus,
          note: draftNote.trim() || undefined,
        }),
      });

      const payload = (await res.json()) as {
        issue?: IssueRow;
        error?: string;
      };

      if (!res.ok || !payload.issue) {
        setSaveError(payload.error ?? 'Could not update report status.');
        return;
      }

      const updated = payload.issue;
      setIssues((prev) =>
        sortByPriorityWeight(
          prev.map((i) => (i.id === updated.id ? updated : i))
        )
      );
      setStampKey((k) => k + 1);
      setDraftNote('');
      setSaveMessage(
        `Updated ${formatTrackingCode(updated.id)} to ${updated.status.replace('_', ' ')} and logged on the public timeline.`
      );
    } catch {
      setSaveError('Network error — please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[var(--ink)] pb-4">
        <div>
          <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
            DEPARTMENT OPERATIONS DESK
          </p>
          <h1 className="mt-1 font-display text-[26px] font-extrabold text-[var(--ink)] sm:text-[32px]">
            Priority Dispatch Queue
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--ink-soft)]">
            Sorted by Urgency × Days Open · Signed in as{' '}
            <span className="font-mono font-semibold text-[var(--ink)]">
              {authorityEmail ?? 'Department Officer'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="min-h-[40px] rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] px-3 text-[13px] font-semibold text-[var(--ink)]"
          >
            {ALL_AUTHORITY_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'open' | 'all' | IssueStatus)
            }
            className="min-h-[40px] rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] px-3 text-[13px] font-semibold text-[var(--ink)]"
          >
            <option value="open">Open Queue</option>
            <option value="all">All Records</option>
            {ISSUE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </header>

      {fetchError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[4px] border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search queue by tracking code, area, or title"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search MM-KHI code, area, or issue…"
          className="min-h-[42px] w-full rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] pe-3 ps-9 text-[14px] text-[var(--ink)]"
        />
      </div>

      {/* Split Workspace: Queue Table + Selected Slip Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Queue Column */}
        <section className="rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] shadow-[2px_2px_0_rgba(26,29,26,0.12)] lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
            <span>QUEUE ({queue.length})</span>
            <span>URGENCY × DAYS</span>
          </div>

          {queue.length === 0 ? (
            <p className="p-6 text-center text-[14px] text-[var(--ink-soft)]">
              No slips match this queue filter.
            </p>
          ) : (
            <ul className="max-h-[640px] divide-y divide-[var(--hairline)] overflow-y-auto">
              {queue.map((issue) => {
                const code = formatTrackingCode(issue.id);
                const days = getDaysOpen(issue.created_at, issue.resolved_at);
                const active = selectedIssue?.id === issue.id;
                const isHotspot = hotspotIds.has(issue.id);

                return (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => selectIssue(issue)}
                      className={cn(
                        'w-full px-4 py-3 text-start transition-colors cursor-pointer',
                        active
                          ? 'bg-[var(--register-green-tint)]'
                          : 'hover:bg-[var(--paper-dark)]/60'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-bold text-[var(--register-green)]">
                          <CategoryGlyph
                            category={issue.category}
                            className="h-3.5 w-3.5"
                          />
                          {code}
                          {isHotspot && (
                            <Flame
                              className="h-3.5 w-3.5 text-[var(--haldi-amber)]"
                              aria-label="Police and Power hotspot"
                            />
                          )}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
                          U{issue.urgency} · {days}d
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[14px] font-bold text-[var(--ink)]">
                        {issue.title}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[12px] text-[var(--ink-soft)]">
                        <span>
                          {issue.area} ·{' '}
                          {DEPARTMENT_LABELS[issue.department] ??
                            issue.department}
                        </span>
                        <span className="font-mono text-[11px] uppercase">
                          {issue.status.replace('_', ' ')}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Action & Stamp Inspector Column */}
        <section className="lg:col-span-6">
          {!selectedIssue ? (
            <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] p-6 text-center text-[14px] text-[var(--ink-soft)]">
              Select a slip from the queue to inspect and update its status.
            </div>
          ) : (
            <div className="space-y-4 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--paper-card)] p-5 shadow-[3px_3px_0_rgba(26,29,26,0.16)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
                <div>
                  <p className="font-mono text-[12px] font-bold text-[var(--register-green)]">
                    {formatTrackingCode(selectedIssue.id)} ·{' '}
                    {selectedIssue.area}
                  </p>
                  <h2 className="mt-1 font-display text-[20px] font-extrabold text-[var(--ink)]">
                    {selectedIssue.title}
                  </h2>
                </div>
                <StatusStamp
                  key={`${selectedIssue.id}-${selectedIssue.status}-${stampKey}`}
                  status={selectedIssue.status}
                  animateIn
                />
              </div>

              <p className="text-[14px] leading-[1.55] text-[var(--ink-soft)]">
                {selectedIssue.summary}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[var(--hairline)] py-3 text-[13px]">
                <UrgencyTicks urgency={selectedIssue.urgency} showLabel />
                <span className="font-mono font-semibold text-[var(--ink)]">
                  {selectedIssue.report_count} confirmations ·{' '}
                  {getDaysOpen(
                    selectedIssue.created_at,
                    selectedIssue.resolved_at
                  )}
                  d open
                </span>
                <Link
                  href={`/issues/${formatTrackingCode(selectedIssue.id)}`}
                  className="font-mono text-[12px] font-bold text-[var(--register-green)] underline-offset-4 hover:underline"
                >
                  Public slip →
                </Link>
              </div>

              {/* Status Update & Stamp Form */}
              <form onSubmit={handleSaveStatus} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="desk-status-select"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    STAMP NEW STATUS
                  </label>
                  <select
                    id="desk-status-select"
                    value={draftStatus}
                    onChange={(e) =>
                      setDraftStatus(e.target.value as IssueStatus)
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[14px] font-bold text-[var(--ink)]"
                  >
                    {ISSUE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace('_', ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="desk-note"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]"
                  >
                    PUBLIC AUDIT NOTE (OPTIONAL)
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {QUICK_NOTES.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() => setDraftNote(note)}
                        className="rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-soft)] hover:border-[var(--register-green)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {note}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="desk-note"
                    rows={3}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Record crew dispatch, inspection note, or resolution verification…"
                    className="mt-2 w-full rounded-[4px] border border-[var(--hairline)] bg-[var(--paper)] p-3 text-[14px] text-[var(--ink)]"
                  />
                </div>

                {saveMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-[4px] border border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] p-3 text-[13px] font-semibold text-[var(--fixed-green)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                {saveError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[4px] border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{saveError}</span>
                  </div>
                )}

                <Button type="submit" disabled={saving} className="w-full">
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Apply Status Stamp
                </Button>
              </form>

              {/* Private Evidence Photo Viewer for Officers */}
              <IssuePhotosCard
                issueId={selectedIssue.id}
                authorizedPhotoCount={1}
                viewerRole="authority"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
