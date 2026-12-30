'use client';

import * as React from 'react';
import { AlertCircle, CheckCircle2, Loader2, Search, Users } from 'lucide-react';
import { ALL_AUTHORITY_DEPARTMENTS } from '@/lib/constants/issues';
import { KARACHI_AREAS } from '@/lib/constants/karachi-areas';
import { ALL_ROLES, ROLE_LABELS } from '@/lib/constants/roles';
import type { UserRole } from '@/lib/types/database';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface TeamUser {
  userId: string;
  email: string;
  role: UserRole;
  department: string | null;
  area: string | null;
  displayName: string | null;
  createdAt: string;
}

function draftsFrom(users: TeamUser[]): Record<string, Draft> {
  return Object.fromEntries(
    users.map((u) => [
      u.userId,
      {
        role: u.role,
        area: u.area ?? KARACHI_AREAS[0].name,
        department: u.department ?? 'all',
      },
    ])
  );
}

interface Draft {
  role: UserRole;
  area: string;
  department: string;
}

const selectClass =
  'min-h-[44px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-3 text-[13px] font-semibold text-[var(--ink)]';

/**
 * Admin-only team management: assign councilor areas and officer
 * departments to people who already created a resident account.
 */
export function TeamManagement({
  currentUserId,
  initialUsers,
  initialError,
}: {
  currentUserId: string;
  initialUsers: TeamUser[];
  initialError: string | null;
}) {
  const [users, setUsers] = React.useState<TeamUser[]>(initialUsers);
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>(() =>
    draftsFrom(initialUsers)
  );
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(initialError);
  const [message, setMessage] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'all' | UserRole>('all');

  const visibleUsers = users.filter((user) => {
    if (roleFilter !== 'all' && user.role !== roleFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${user.email} ${user.area ?? ''} ${user.department ?? ''}`
      .toLowerCase()
      .includes(q);
  });

  async function reload() {
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = (await res.json()) as {
        users?: TeamUser[];
        error?: string;
      };
      if (!res.ok || !data.users) {
        setError(data.error ?? 'Could not load team members.');
        return;
      }
      setUsers(data.users);
      setDrafts(draftsFrom(data.users));
    } catch {
      setError('Network error — please try again.');
    }
  }

  async function save(user: TeamUser) {
    const draft = drafts[user.userId];
    if (!draft) return;
    setSavingId(user.userId);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.userId,
          role: draft.role,
          area: draft.role === 'councilor' ? draft.area : null,
          department:
            draft.role === 'authority' ? draft.department : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Could not update role.');
        return;
      }
      setMessage(
        `${user.email} is now ${ROLE_LABELS[draft.role]}${
          draft.role === 'councilor' ? ` for ${draft.area}` : ''
        }. They should sign in again to see the change.`
      );
      await reload();
    } catch {
      setError('Network error — please try again.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)]">
      <div className="border-b border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-3 sm:px-5">
        <h2 className="flex items-center gap-2 font-display text-[17px] font-extrabold text-[var(--ink)]">
          <Users className="h-5 w-5 text-[var(--register-green)]" aria-hidden="true" />
          Team &amp; Area Assignments
        </h2>
        <p className="mt-0.5 text-[13px] text-[var(--ink-soft)]">
          Councilors aur officers pehle resident account banayein, phir yahan
          se un ko role aur area assign karein. Councilor sirf apne area ke
          issues dekhega aur update karega.
        </p>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {message && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] p-3 text-[13px] font-semibold text-[var(--fixed-green)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        {users.length > 0 && (
          <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search team members by email or area"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email ya area…"
                className="min-h-[44px] w-full rounded-xl border border-[var(--hairline)] bg-[var(--paper)] pe-3 ps-9 text-[14px] text-[var(--ink)]"
              />
            </div>
            <select
              aria-label="Filter team by role"
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as 'all' | UserRole)
              }
              className={selectClass}
            >
              <option value="all">All Roles ({users.length})</option>
              {ALL_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]} (
                  {users.filter((u) => u.role === role).length})
                </option>
              ))}
            </select>
          </div>
        )}

        {users.length === 0 ? (
          <p className="py-4 text-[14px] text-[var(--ink-soft)]">
            No registered email users yet. Ask councilors/officers to create an
            account first, then assign their role here.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">
            {visibleUsers.map((user) => {
              const draft = drafts[user.userId] ?? {
                role: user.role,
                area: user.area ?? KARACHI_AREAS[0].name,
                department: user.department ?? 'all',
              };
              const dirty =
                draft.role !== user.role ||
                (draft.role === 'councilor' && draft.area !== user.area) ||
                (draft.role === 'authority' &&
                  draft.department !== (user.department ?? 'all'));
              return (
                <li key={user.userId} className="space-y-2.5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[var(--ink)]">
                        {user.email}
                        {user.userId === currentUserId && (
                          <span className="ms-2 rounded-full bg-[var(--register-green-tint)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--register-green)]">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-[12px] text-[var(--ink-muted)]">
                        Current: {ROLE_LABELS[user.role]}
                        {user.role === 'councilor' && user.area
                          ? ` · ${user.area}`
                          : ''}
                        {user.role === 'authority' && user.department
                          ? ` · ${user.department}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-4">
                    <label className="space-y-1">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Role
                      </span>
                      <select
                        aria-label={`Role for ${user.email}`}
                        value={draft.role}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [user.userId]: {
                              ...draft,
                              role: e.target.value as UserRole,
                            },
                          }))
                        }
                        className={selectClass}
                      >
                        {ALL_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                    </label>

                    {draft.role === 'councilor' && (
                      <label className="space-y-1">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Assigned Area
                        </span>
                        <select
                          aria-label={`Area for ${user.email}`}
                          value={draft.area}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [user.userId]: { ...draft, area: e.target.value },
                            }))
                          }
                          className={selectClass}
                        >
                          {KARACHI_AREAS.map((area) => (
                            <option key={area.name} value={area.name}>
                              {area.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {draft.role === 'authority' && (
                      <label className="space-y-1">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Department
                        </span>
                        <select
                          aria-label={`Department for ${user.email}`}
                          value={draft.department}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [user.userId]: {
                                ...draft,
                                department: e.target.value,
                              },
                            }))
                          }
                          className={selectClass}
                        >
                          {ALL_AUTHORITY_DEPARTMENTS.map((dept) => (
                            <option key={dept.id} value={dept.id}>
                              {dept.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <div className="flex items-end">
                      <Button
                        type="button"
                        size="sm"
                        disabled={!dirty || savingId === user.userId}
                        onClick={() => void save(user)}
                        className={cn('min-h-[44px] w-full min-[480px]:w-auto')}
                      >
                        {savingId === user.userId && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        )}
                        Save Role
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {users.length > 0 && visibleUsers.length === 0 && (
          <p className="py-3 text-center text-[13px] text-[var(--ink-soft)]">
            Is search/filter mein koi team member nahi mila.
          </p>
        )}
      </div>
    </section>
  );
}
