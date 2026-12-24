'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { IssueStatus } from '@/lib/types/database';
import { isOpenStatus } from '@/lib/constants/issues';
import { trackCivicEvent } from '@/lib/constants/tracking';
import { StampCheckGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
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
  const [justConfirmedStamp, setJustConfirmedStamp] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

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
      if (!signedIn) {
        const supabase = createClient();
        const { error: authError } = await supabase.auth.signInAnonymously();
        if (authError) {
          throw new Error(
            'Unable to start a guest verification session right now.'
          );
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
        throw new Error(payload.error ?? 'Could not confirm this report.');
      }

      trackCivicEvent('confirm_clicked', { source: 'issue_detail' });

      const prevStatus = status;
      if (payload.status) setStatus(payload.status);
      if (typeof payload.reportCount === 'number') {
        setReportCount(payload.reportCount);
      }
      setAlreadyConfirmed(true);

      if (payload.alreadyConfirmed) {
        setMessage('Aap is report ki tasdeeq pehle hi kar chuke hain.');
      } else if (prevStatus === 'pending' && payload.status === 'confirmed') {
        setJustConfirmedStamp(true);
        setMessage(
          'Tasdeeq mukammal! 3 parosiyon ki tasdeeq ke baad yeh report "Tasdeeq Shuda / Confirmed" ho gayi hai.'
        );
      } else {
        setMessage(
          `Shukriya! Aapki tasdeeq darj ho gayi (${payload.reportCount ?? reportCount} total).`
        );
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to confirm right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const open = isOpenStatus(status);
  const progressCount = Math.min(reportCount, 3);
  const progressPercent = Math.round((progressCount / 3) * 100);

  return (
    <div className="space-y-3 rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users
            className="h-4 w-4 text-[var(--register-green)]"
            aria-hidden="true"
          />
          <p className="font-display text-[15px] font-bold text-[var(--ink)]">
            Parosi Tasdeeq · Neighbour Confirmation
          </p>
        </div>
        <span className="font-mono text-[12px] font-bold text-[var(--ink)] tabular-nums">
          {reportCount} {reportCount === 1 ? 'report' : 'confirmations'}
        </span>
      </div>

      {status === 'pending' && (
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-[2px] border border-[var(--hairline)] bg-[var(--paper-card)]">
            <div
              className="h-full bg-[var(--register-green)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[13px] text-[var(--ink-soft)]">
            <strong>3 tasdeeq ke baad report &ldquo;Confirmed&rdquo; ho jati hai.</strong>{' '}
            ({progressCount}/3 ab tak)
          </p>
        </div>
      )}

      {justConfirmedStamp && (
        <div className="flex items-center justify-center py-2">
          <StatusStamp status="confirmed" animateIn />
        </div>
      )}

      {!open ? (
        <div className="flex items-center gap-2 rounded-[4px] border border-[var(--hairline)] bg-[var(--paper-card)] px-3 py-2 text-[13px] text-[var(--ink-soft)]">
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-[var(--fixed-green)]"
            aria-hidden="true"
          />
          <span>This slip is closed and no longer takes new confirmations.</span>
        </div>
      ) : alreadyConfirmed ? (
        <div className="flex items-center gap-2 rounded-[4px] border border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] px-3 py-2.5 text-[13px] font-semibold text-[var(--fixed-green)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Aapki tasdeeq is browser se darj ho chuki hai.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-[var(--ink-soft)]">
            Qareeb rehte hain aur yeh masla abhi maujood hai? Ek tap mein
            tasdeeq karein — account ki zaroorat nahi.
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
                Tasdeeq ho rahi hai…
              </>
            ) : (
              <>
                <StampCheckGlyph className="h-4 w-4" />
                Main Ne Dekha Hai (Confirm)
              </>
            )}
          </Button>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[4px] border border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] px-3 py-2 text-[13px] font-medium text-[var(--fixed-green)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[4px] border border-[var(--signal-red)] bg-[var(--signal-red-tint)] px-3 py-2 text-[13px] font-medium text-[var(--signal-red)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
