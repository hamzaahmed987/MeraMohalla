'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ThumbsUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { IssueStatus } from '@/lib/types/database';
import { isOpenStatus } from '@/lib/constants/issues';
import { Button } from '@/components/ui/button';

interface IssueConfirmCardProps {
  issueId: string;
  initialStatus: IssueStatus;
  initialReportCount: number;
  initialAlreadyConfirmed: boolean;
  isSignedIn: boolean;
}

export function IssueConfirmCard({
  issueId,
  initialStatus,
  initialReportCount,
  initialAlreadyConfirmed,
  isSignedIn,
}: IssueConfirmCardProps) {
  const router = useRouter();
  const [status, setStatus] = React.useState<IssueStatus>(initialStatus);
  const [reportCount, setReportCount] = React.useState(initialReportCount);
  const [alreadyConfirmed, setAlreadyConfirmed] = React.useState(
    initialAlreadyConfirmed
  );
  const [signedIn, setSignedIn] = React.useState(isSignedIn);
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Live Realtime updates for this specific issue so status changes show immediately
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`issue-detail-${issueId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'issues',
          filter: `id=eq.${issueId}`,
        },
        (payload) => {
          const updated = payload.new as {
            status?: IssueStatus;
            report_count?: number;
          };
          if (updated.status) setStatus(updated.status);
          if (typeof updated.report_count === 'number') {
            setReportCount(updated.report_count);
          }
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [issueId, router]);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      // Frictionless one-tap anonymous sign-in if visitor isn't signed in yet
      if (!signedIn) {
        const supabase = createClient();
        const { error: authError } = await supabase.auth.signInAnonymously();
        if (authError) {
          throw new Error(authError.message);
        }
        setSignedIn(true);
      }

      const response = await fetch(`/api/issues/${issueId}/confirm`, {
        method: 'POST',
      });

      const payload = (await response.json()) as {
        status?: IssueStatus;
        reportCount?: number;
        alreadyConfirmed?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? 'Could not confirm this issue.');
      }

      const prevStatus = status;
      if (payload.status) setStatus(payload.status);
      if (typeof payload.reportCount === 'number') {
        setReportCount(payload.reportCount);
      }
      setAlreadyConfirmed(true);

      if (payload.alreadyConfirmed) {
        setMessage('You have already confirmed this issue from this account.');
      } else if (prevStatus === 'pending' && payload.status === 'confirmed') {
        setMessage(
          'Confirmed! This issue reached 3 community reports/confirmations and is now officially Confirmed.'
        );
      } else {
        setMessage(
          `Thank you! Confirmation recorded (${payload.reportCount ?? reportCount} total).`
        );
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to confirm this issue.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const open = isOpenStatus(status);
  const progressCount = Math.min(reportCount, 3);
  const progressPercent = Math.round((progressCount / 3) * 100);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-700" />
          <p className="text-sm font-semibold text-slate-900">
            Community Verification
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-700">
          {reportCount} {reportCount === 1 ? 'person' : 'people'} reported /
          confirmed
        </span>
      </div>

      {status === 'pending' && (
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-600">
            <strong>{progressCount} of 3</strong> confirmations — reaching 3
            automatically upgrades this issue to <strong>Confirmed</strong>.
          </p>
        </div>
      )}

      {!open ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            This issue is marked <strong className="capitalize">{status}</strong>{' '}
            and no longer accepts new confirmations.
          </span>
        </div>
      ) : alreadyConfirmed ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>You confirmed this issue from this session.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600">
            Nearby and seeing this problem too? Confirm it once to help raise
            its priority.
          </p>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="shrink-0"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Confirming…
              </>
            ) : signedIn ? (
              <>
                <ThumbsUp className="h-4 w-4" />
                I See This Too (Confirm)
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" />
                Sign in Anonymously &amp; Confirm
              </>
            )}
          </Button>
        </div>
      )}

      {message && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
