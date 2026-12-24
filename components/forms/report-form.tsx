'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AuthContext } from '@/lib/supabase/auth';
import type { IssueRow, ReportRow } from '@/lib/types/database';
import {
  CATEGORY_META,
  DEPARTMENT_LABELS,
  KARACHI_BOUNDS,
  formatRelativeTime,
} from '@/lib/constants/issues';
import { resolveKarachiArea } from '@/lib/constants/karachi-areas';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';

const LocationPickerMap = dynamic(() => import('./location-picker-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
      <span className="text-xs">Loading Karachi location picker…</span>
    </div>
  ),
});

const LOCATION_PRESETS = [
  { label: 'Gulshan Block 5', lat: 24.9205, lng: 67.0932 },
  { label: 'PECHS Block 6', lat: 24.8722, lng: 67.0592 },
  { label: 'Saddar', lat: 24.8612, lng: 67.0283 },
  { label: 'Clifton Block 5', lat: 24.8195, lng: 67.0324 },
  { label: 'DHA Phase 6', lat: 24.8065, lng: 67.0642 },
  { label: 'North Nazimabad', lat: 24.9385, lng: 67.0442 },
  { label: 'Korangi', lat: 24.8323, lng: 67.1312 },
] as const;

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

interface SubmissionOutcome {
  reportId: string;
  triageState: 'triaged' | 'invalid' | 'pending_triage';
  linkedToExisting: boolean;
  issue: IssueRow | null;
  error: string | null;
  photoUploaded?: boolean;
}

interface ReportFormProps {
  initialAuth: AuthContext | null;
  initialReports: ReportRow[];
}

export function ReportForm({ initialAuth, initialReports }: ReportFormProps) {
  const router = useRouter();
  const [auth, setAuth] = React.useState<AuthContext | null>(initialAuth);
  const [reports, setReports] = React.useState<ReportRow[]>(initialReports);

  const [signingIn, setSigningIn] = React.useState(false);
  const [rawText, setRawText] = React.useState('');
  const [coords, setCoords] = React.useState<{ lat: number; lng: number }>({
    lat: 24.9205,
    lng: 67.0932,
  });
  const [locating, setLocating] = React.useState(false);
  const [locationError, setLocationError] = React.useState<string | null>(null);

  const [photo, setPhoto] = React.useState<File | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [textFieldError, setTextFieldError] = React.useState<string | null>(
    null
  );
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [outcome, setOutcome] = React.useState<SubmissionOutcome | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);
  const errorSummaryRef = React.useRef<HTMLDivElement | null>(null);

  function validateRawText(value: string): string | null {
    const trimmed = value.trim();
    if (trimmed.length < 10) {
      return 'Please describe the issue in at least 10 characters.';
    }
    if (trimmed.length > 1000) {
      return 'Description must be 1000 characters or fewer.';
    }
    return null;
  }

  const detectedArea = React.useMemo(
    () => resolveKarachiArea(coords.lat, coords.lng, rawText),
    [coords.lat, coords.lng, rawText]
  );

  async function refreshOwnReports() {
    const supabase = createClient();
    const { data } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) {
      setReports(data);
    }
  }

  async function handleQuickAnonymousSignIn() {
    setSigningIn(true);
    setSubmitError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInAnonymously();
      if (error) {
        throw new Error(error.message);
      }
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const mePayload = (await meRes.json()) as { user: AuthContext | null };
      if (!mePayload.user) {
        throw new Error('Signed in, but could not verify session on server.');
      }
      setAuth(mePayload.user);
      await refreshOwnReports();
      router.refresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Anonymous sign-in failed.'
      );
    } finally {
      setSigningIn(false);
    }
  }

  function handleUseGps() {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const inKarachi =
          latitude >= KARACHI_BOUNDS.minLat &&
          latitude <= KARACHI_BOUNDS.maxLat &&
          longitude >= KARACHI_BOUNDS.minLng &&
          longitude <= KARACHI_BOUNDS.maxLng;

        if (!inKarachi) {
          setLocationError(
            'Your current GPS position is outside Karachi. Please tap a spot on the Karachi map or pick a neighborhood preset.'
          );
        } else {
          setCoords({
            lat: Number(latitude.toFixed(5)),
            lng: Number(longitude.toFixed(5)),
          });
        }
        setLocating(false);
      },
      (err) => {
        setLocationError(
          err.message || 'Unable to get your location. Tap the map to place a pin.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setPhoto(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setPhotoError('Please choose a JPEG, PNG, WebP, or HEIC image.');
      setPhoto(null);
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('Image must be 5 MB or smaller.');
      setPhoto(null);
      return;
    }
    setPhoto(file);
  }

  function clearPhoto() {
    setPhoto(null);
    setPhotoError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setOutcome(null);

    const trimmed = rawText.trim();
    const validationError = validateRawText(trimmed);
    if (validationError) {
      setTextFieldError(validationError);
      setSubmitError(validationError);
      setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }
    setTextFieldError(null);

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('rawText', trimmed);
      formData.append('lat', String(coords.lat));
      formData.append('lng', String(coords.lng));
      if (photo) {
        formData.append('photo', photo);
      }

      const response = await fetch('/api/reports', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json()) as Partial<SubmissionOutcome> & {
        error?: string | null;
      };

      if (!response.ok && response.status !== 202) {
        throw new Error(payload.error ?? 'Failed to submit report.');
      }

      setOutcome({
        reportId: payload.reportId ?? '',
        triageState: payload.triageState ?? 'pending_triage',
        linkedToExisting: Boolean(payload.linkedToExisting),
        issue: payload.issue ?? null,
        error: payload.error ?? null,
        photoUploaded: payload.photoUploaded,
      });

      if (payload.triageState === 'triaged') {
        setRawText('');
        clearPhoto();
      }

      await refreshOwnReports();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit report.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryTriage(reportId: string) {
    setRetryingId(reportId);
    setSubmitError(null);
    try {
      const response = await fetch(`/api/reports/${reportId}/retry`, {
        method: 'POST',
      });
      const payload = (await response.json()) as Partial<SubmissionOutcome> & {
        error?: string | null;
      };

      if (!response.ok && response.status !== 202) {
        throw new Error(payload.error ?? 'Retry failed.');
      }

      setOutcome({
        reportId,
        triageState: payload.triageState ?? 'pending_triage',
        linkedToExisting: Boolean(payload.linkedToExisting),
        issue: payload.issue ?? null,
        error: payload.error ?? null,
      });

      await refreshOwnReports();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not retry AI triage.'
      );
    } finally {
      setRetryingId(null);
    }
  }

  const charCount = rawText.trim().length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Page Title */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Report a Civic Issue
          </h1>
          <Badge variant="default">
            <Sparkles className="h-3 w-3" />
            Urdu · Roman Urdu · English
          </Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Describe what&apos;s broken or unsafe in Karachi. Our AI triage agent
          categorizes it, removes personal details, checks for nearby
          duplicates within 200 m, and puts it on the live map.
        </p>
      </div>

      {/* Inline Sign-In Gate if visitor isn't signed in yet */}
      {!auth ? (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader>
            <CardTitle className="text-base">
              Quick anonymous sign-in required
            </CardTitle>
            <CardDescription>
              Sign in anonymously in one tap — no phone number or email needed.
              This protects against spam (limit 5 reports/hour) and lets you
              track your own reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              size="lg"
              onClick={handleQuickAnonymousSignIn}
              disabled={signingIn}
              className="w-full sm:w-auto"
            >
              {signingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in anonymously…
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  Continue Anonymously to Report
                </>
              )}
            </Button>

            {submitError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>{submitError}</span>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Issue Details</CardTitle>
            <CardDescription>
              Write naturally in Urdu, Roman Urdu, or English. Never include
              anyone&apos;s personal details — we strip them automatically too.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Focusable Error Summary (ui-ux-pro-max Forms & Accessibility rule) */}
              {submitError && (
                <div
                  ref={errorSummaryRef}
                  role="alert"
                  tabIndex={-1}
                  aria-labelledby="report-error-summary-title"
                  className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-950 outline-none"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p
                        id="report-error-summary-title"
                        className="font-bold text-red-950"
                      >
                        Please review the following issue
                      </p>
                      <p className="text-xs text-red-900">
                        {textFieldError ? (
                          <a
                            href="#report-text"
                            className="font-semibold underline underline-offset-2"
                          >
                            {submitError}
                          </a>
                        ) : (
                          submitError
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Description Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="report-text">What is the problem?</Label>
                  <span
                    className={`text-xs font-semibold ${
                      charCount > 1000
                        ? 'text-red-700'
                        : charCount >= 10
                          ? 'text-emerald-800'
                          : 'text-[#475569]'
                    }`}
                  >
                    {charCount}/1000
                  </span>
                </div>
                <textarea
                  id="report-text"
                  dir="auto"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1000}
                  disabled={submitting}
                  aria-invalid={Boolean(textFieldError)}
                  aria-describedby={
                    textFieldError
                      ? 'report-text-error report-text-hint'
                      : 'report-text-hint'
                  }
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    if (textFieldError) {
                      setTextFieldError(validateRawText(e.target.value));
                    }
                  }}
                  onBlur={() => setTextFieldError(validateRawText(rawText))}
                  placeholder='e.g. "Gulshan block 5 mein street light 2 hafte se band hai" or "Yahan khula manhole hai, bachay girr sakte hain"'
                  className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#020617] placeholder:text-[#475569] disabled:opacity-50 ${
                    textFieldError ? 'border-red-600' : 'border-slate-300'
                  }`}
                />
                {textFieldError && (
                  <p
                    id="report-text-error"
                    className="text-xs font-semibold text-red-700"
                  >
                    {textFieldError}
                  </p>
                )}
                <p id="report-text-hint" className="text-xs text-[#475569]">
                  Not an emergency service — for immediate emergencies in
                  Karachi, call Police on <strong>15</strong>.
                </p>
              </div>

              {/* Location Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Pin the location in Karachi</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleUseGps}
                    disabled={locating || submitting}
                  >
                    {locating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="h-3.5 w-3.5" />
                    )}
                    Use My GPS
                  </Button>
                </div>

                {/* Quick Neighborhood Presets */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {LOCATION_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setCoords({ lat: preset.lat, lng: preset.lng });
                        setLocationError(null);
                      }}
                      className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="h-[250px] overflow-hidden rounded-xl border border-slate-200 sm:h-[280px]">
                  <LocationPickerMap
                    lat={coords.lat}
                    lng={coords.lng}
                    onChange={(next) => {
                      setCoords(next);
                      setLocationError(null);
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                    Detected area:{' '}
                    <strong className="text-slate-900">{detectedArea}</strong>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                  Tap or drag the pin. For snatching/theft reports, public map
                  coordinates are automatically rounded to ~100 m.
                </p>

                {locationError && (
                  <p className="text-xs text-amber-800">{locationError}</p>
                )}
              </div>

              {/* Optional Private Photo */}
              <div className="space-y-1.5">
                <Label htmlFor="report-photo">
                  Photo (optional, stays private)
                </Label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    id="report-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    disabled={submitting}
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={submitting}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {photo ? 'Change Photo' : 'Attach Photo'}
                  </Button>
                  {photo && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
                      <span className="max-w-[180px] truncate">
                        {photo.name}
                      </span>
                      <span className="text-slate-400">
                        ({(photo.size / (1024 * 1024)).toFixed(1)} MB)
                      </span>
                      <button
                        type="button"
                        onClick={clearPhoto}
                        aria-label="Remove photo"
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Max 5 MB image. Stored in a private bucket — never publicly
                  visible; shown only to you and authorities via short-lived
                  signed URLs.
                </p>
                {photoError && (
                  <p className="text-xs font-semibold text-red-700">
                    {photoError}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving &amp; running AI triage…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Submit Civic Report
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Triage Result Feedback Card */}
      {outcome && (
        <Card
          className={
            outcome.triageState === 'triaged'
              ? 'border-emerald-200 bg-emerald-50/40'
              : outcome.triageState === 'invalid'
                ? 'border-amber-200 bg-amber-50/40'
                : 'border-red-200 bg-red-50/40'
          }
        >
          <CardHeader>
            {outcome.triageState === 'triaged' && outcome.issue ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                  <CardTitle className="text-base text-emerald-950">
                    {outcome.linkedToExisting
                      ? `Merged with an existing nearby issue (${outcome.issue.report_count} reports)`
                      : 'Report triaged and published to the Karachi map!'}
                  </CardTitle>
                </div>
                <CardDescription className="text-emerald-900/90">
                  {outcome.issue.title}
                </CardDescription>
              </>
            ) : outcome.triageState === 'invalid' ? (
              <>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-amber-700" />
                  <CardTitle className="text-base text-amber-950">
                    Not published — not recognized as a civic issue
                  </CardTitle>
                </div>
                <CardDescription className="text-amber-900">
                  Our triage agent marked this submission as spam, non-civic, or
                  invalid instructions. No public pin was created or changed.
                </CardDescription>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-red-700" />
                  <CardTitle className="text-base text-red-950">
                    Saved privately — AI triage pending retry
                  </CardTitle>
                </div>
                <CardDescription className="text-red-900">
                  {outcome.error ??
                    'AI triage failed temporarily. Your report is safely stored and can be retried.'}
                </CardDescription>
              </>
            )}
          </CardHeader>

          {outcome.triageState === 'triaged' && outcome.issue && (
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-emerald-200/80 bg-white p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="default">
                    {CATEGORY_META[outcome.issue.category].label}
                  </Badge>
                  <Badge variant="outline">
                    Urgency {outcome.issue.urgency}/5
                  </Badge>
                  <Badge variant="secondary">
                    {DEPARTMENT_LABELS[outcome.issue.department] ??
                      outcome.issue.department}
                  </Badge>
                  <Badge variant="outline">{outcome.issue.area}</Badge>
                  {CATEGORY_META[outcome.issue.category].isCrime && (
                    <Badge variant="warning">Rounded ~100 m</Badge>
                  )}
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {outcome.issue.summary}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/issues/${outcome.issue.id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Open Issue Details
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  View on Live Map
                </Link>
              </div>
            </CardContent>
          )}

          {outcome.triageState === 'pending_triage' && outcome.reportId && (
            <CardContent>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={retryingId === outcome.reportId}
                onClick={() => handleRetryTriage(outcome.reportId)}
              >
                {retryingId === outcome.reportId ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Retry AI Triage
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      {/* Citizen's Own Reports (Private via RLS) */}
      {auth && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your Submitted Reports</CardTitle>
            <CardDescription>
              Only visible to you. Pending reports can be retried anytime.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {reports.length === 0 ? (
              <p className="text-sm text-slate-500">
                You haven&apos;t submitted any reports from this session yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <li key={report.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p
                        dir="auto"
                        className="text-sm text-slate-800 leading-relaxed flex-1 min-w-[200px]"
                      >
                        {report.raw_text}
                      </p>
                      <Badge
                        variant={
                          report.triage_state === 'triaged'
                            ? 'default'
                            : report.triage_state === 'invalid'
                              ? 'warning'
                              : 'secondary'
                        }
                      >
                        {report.triage_state === 'triaged'
                          ? 'Triaged'
                          : report.triage_state === 'invalid'
                            ? 'Not valid'
                            : 'Pending triage'}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{formatRelativeTime(report.created_at)}</span>
                      <div className="flex items-center gap-2">
                        {report.issue_id && (
                          <Link
                            href={`/issues/${report.issue_id}`}
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            View public issue →
                          </Link>
                        )}
                        {report.triage_state === 'pending_triage' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={retryingId === report.id}
                            onClick={() => handleRetryTriage(report.id)}
                          >
                            {retryingId === report.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3 w-3" />
                            )}
                            Retry Triage
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
