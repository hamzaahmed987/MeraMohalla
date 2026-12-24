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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface SignedPhotoItem {
  reportId: string;
  signedUrl: string;
  createdAt: string;
  isOwn: boolean;
}

interface IssuePhotosCardProps {
  issueId: string;
  authorizedPhotoCount: number;
  viewerRole: 'authority' | 'citizen' | 'visitor';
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
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p className="leading-relaxed">
          <strong>Photo privacy:</strong> Any photos attached to citizen reports
          are kept private (never publicly exposed to avoid showing faces) and
          are visible only to the original reporter and assigned authorities via
          short-lived signed links.
        </p>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-emerald-700" />
            <CardTitle className="text-base">
              Private Attached {authorizedPhotoCount === 1 ? 'Photo' : 'Photos'}{' '}
              ({authorizedPhotoCount})
            </CardTitle>
          </div>
          <Badge variant="outline">
            <Lock className="h-3 w-3" />
            {viewerRole === 'authority'
              ? 'Authority Access · 2m Signed URL'
              : 'Your Private Upload · 2m Signed URL'}
          </Badge>
        </div>
        <CardDescription>
          Private evidence stored in{' '}
          <code className="font-mono text-xs">report-photos</code>. Signed links
          expire automatically after 2 minutes.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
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
                Generating short-lived signed link…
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
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.signedUrl}
                    alt="Private citizen report photo"
                    className="max-h-72 w-full object-cover"
                  />
                  <figcaption className="flex items-center justify-between px-3 py-2 text-[11px] text-slate-500">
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
              className="text-xs text-slate-600"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh signed links
            </Button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
