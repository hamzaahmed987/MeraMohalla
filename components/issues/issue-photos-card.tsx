'use client';

import * as React from 'react';
import {
  AlertCircle,
  Camera,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface SignedPhotoItem {
  reportId: string;
  signedUrl: string;
  createdAt: string;
  isOwn: boolean;
}

interface IssuePhotosCardProps {
  issueId: string;
  authorizedPhotoCount: number;
  viewerRole: 'admin' | 'councilor' | 'authority' | 'citizen' | 'visitor';
}

export function IssuePhotosCard({
  issueId,
  authorizedPhotoCount,
  viewerRole,
}: IssuePhotosCardProps) {
  const [photos, setPhotos] = React.useState<SignedPhotoItem[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function loadSignedPhotos() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/issues/${issueId}/photos`, {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json()) as {
        photos?: SignedPhotoItem[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? 'Unable to load private photos.');
      }

      setPhotos(payload.photos ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load private photos.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (authorizedPhotoCount === 0) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--paper-dark)] px-4 py-3 text-[13px] text-[var(--ink-soft)]">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="text-[var(--ink)]">Photo privacy:</strong> Attached
          citizen photos stay private so faces or number plates are never exposed
          publicly. Only the original reporter and the assigned department can
          open them via short-lived links.
        </p>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] pb-3">
        <div className="flex items-center gap-2">
          <Camera
            className="h-4 w-4 text-[var(--register-green)]"
            aria-hidden="true"
          />
          <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
            Private Evidence {authorizedPhotoCount === 1 ? 'Photo' : 'Photos'} (
            {authorizedPhotoCount})
          </h2>
        </div>
        <Badge variant="outline">
          <Lock className="h-3 w-3" aria-hidden="true" />
          {viewerRole === 'admin' ||
          viewerRole === 'councilor' ||
          viewerRole === 'authority'
            ? 'Staff Access · 2m Link'
            : 'Your Upload · 2m Link'}
        </Badge>
      </div>

      {!photos ? (
        <Button
          type="button"
          variant="outline"
          onClick={loadSignedPhotos}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Opening secure link…
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              View Private {authorizedPhotoCount === 1 ? 'Photo' : 'Photos'}
            </>
          )}
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {photos.map((item) => (
              <figure
                key={item.reportId}
                className="overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--paper)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.signedUrl}
                  alt="Private citizen evidence photo"
                  className="max-h-72 w-full object-cover"
                />
                <figcaption className="flex items-center justify-between border-t border-[var(--hairline)] bg-[var(--paper-dark)] px-3 py-1.5 font-mono text-[11px] text-[var(--ink-soft)]">
                  <span>{item.isOwn ? 'Uploaded by you' : 'Citizen upload'}</span>
                  <span>
                    {new Date(item.createdAt).toLocaleString('en-PK', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={loadSignedPhotos}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh temporary links
          </Button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] px-3 py-2 text-[13px] text-[var(--signal-red)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </section>
  );
}
