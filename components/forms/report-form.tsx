'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  RefreshCw,
  Send,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { AuthContext } from '@/lib/supabase/auth';
import type {
  IssueCategory,
  IssueRow,
  ReportRow,
} from '@/lib/types/database';

interface NearbyIssueMatch {
  id: string;
  title: string;
  status: string;
  report_count: number;
  distance_m: number;
}
import {
  DEPARTMENT_LABELS,
  ISSUE_CATEGORIES,
  KARACHI_BOUNDS,
} from '@/lib/constants/issues';
import { resolveKarachiArea } from '@/lib/constants/karachi-areas';
import {
  formatTrackingCode,
  trackCivicEvent,
} from '@/lib/constants/tracking';
import { useI18n } from '@/lib/i18n/context';
import {
  InstallAppButton,
  usePwaInstall,
} from '@/components/pwa/install-app-prompt';
import { CategoryGlyph } from '@/components/icons/civic-glyphs';
import { StatusStamp } from '@/components/ui/status-stamp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const LocationPickerMap = dynamic(() => import('./location-picker-map'), {
  ssr: false,
  loading: () => (
    <div className="paper-skeleton flex h-full w-full items-center justify-center text-[12px] font-mono text-[var(--ink-muted)]">
      Loading Karachi map…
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

const DRAFT_KEY = 'meramohalla-report-draft-v1';
const MY_REPORTS_KEY = 'meramohalla-my-reports-v1';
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

interface StoredSlipRecord {
  code: string;
  issueId: string;
  title: string;
  area: string;
  department: string;
  createdAt: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor():
  | (new () => SpeechRecognitionLike)
  | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface ReportFormProps {
  initialAuth: AuthContext | null;
  initialReports: ReportRow[];
}

export function ReportForm({ initialAuth, initialReports }: ReportFormProps) {
  const { dict } = useI18n();
  const { markReportSubmitted } = usePwaInstall();

  const [auth, setAuth] = React.useState<AuthContext | null>(initialAuth);
  const [reports, setReports] = React.useState<ReportRow[]>(initialReports);

  // 3-step parchi state
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [category, setCategory] = React.useState<IssueCategory | null>(null);
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = React.useState<string | null>(
    null
  );
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  const [coords, setCoords] = React.useState<{ lat: number; lng: number }>({
    lat: 24.9205,
    lng: 67.0932,
  });
  const [landmark, setLandmark] = React.useState('');
  const [locating, setLocating] = React.useState(false);
  const [locationError, setLocationError] = React.useState<string | null>(null);

  // Live 200m duplicate check
  const [nearbyMatches, setNearbyMatches] = React.useState<NearbyIssueMatch[]>(
    []
  );
  const [confirmingNearbyId, setConfirmingNearbyId] = React.useState<
    string | null
  >(null);
  const [confirmedNearbyCode, setConfirmedNearbyCode] = React.useState<
    string | null
  >(null);

  // Step 3 details
  const [description, setDescription] = React.useState('');
  const [urgency, setUrgency] = React.useState<number>(3);
  const [listening, setListening] = React.useState(false);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);

  // Validation & submission
  const [stepError, setStepError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [outcome, setOutcome] = React.useState<SubmissionOutcome | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [draftNotice, setDraftNotice] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const detectedArea = React.useMemo(
    () => resolveKarachiArea(coords.lat, coords.lng),
    [coords.lat, coords.lng]
  );

  const speechSupported = React.useSyncExternalStore(
    () => () => {},
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  );

  const isCrimeCategory = category === 'snatching' || category === 'theft';

  // Fire analytics & restore saved draft safely after mount
  React.useEffect(() => {
    trackCivicEvent('report_started');
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(DRAFT_KEY);
        if (!saved) return;
        const parsed = JSON.parse(saved) as {
          category?: IssueCategory | null;
          landmark?: string;
          description?: string;
          urgency?: number;
          coords?: { lat: number; lng: number };
        };
        if (parsed.category && ISSUE_CATEGORIES.includes(parsed.category)) {
          setCategory(parsed.category);
        }
        if (parsed.landmark) setLandmark(parsed.landmark);
        if (parsed.description) setDescription(parsed.description);
        if (parsed.urgency && parsed.urgency >= 1 && parsed.urgency <= 5) {
          setUrgency(parsed.urgency);
        }
        if (parsed.coords?.lat && parsed.coords?.lng) {
          setCoords(parsed.coords);
        }
        if (parsed.category || parsed.description || parsed.landmark) {
          setDraftNotice(true);
        }
      } catch {
        // Ignore draft parse errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Autosave draft whenever fields change
  React.useEffect(() => {
    if (outcome) return;
    try {
      if (category || description.trim() || landmark.trim()) {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ category, landmark, description, urgency, coords })
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, [category, landmark, description, urgency, coords, outcome]);

  // Clean up object URL on unmount or when preview URL changes
  React.useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  // Live 200m nearby duplicate check when on Step 2
  React.useEffect(() => {
    if (step !== 2 || !category) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/issues/nearby?lat=${coords.lat}&lng=${coords.lng}&category=${category}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { nearby?: NearbyIssueMatch[] };
        if (active) {
          setNearbyMatches(data.nearby ?? []);
        }
      } catch {
        // Non-blocking duplicate lookup
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [step, category, coords.lat, coords.lng]);

  /**
   * Ensures a silent anonymous citizen session exists before hitting write APIs.
   * Zero login wall for residents.
   */
  async function ensureGuestSession(): Promise<boolean> {
    if (auth) return true;
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      return false;
    }
    setAuth({
      userId: data.user.id,
      email: null,
      isAnonymous: true,
      role: 'citizen',
      department: null,
      area: null,
      displayName: null,
    });
    return true;
  }

  function saveSlipToDevice(issue: IssueRow) {
    try {
      const code = formatTrackingCode(issue.id);
      const existingRaw = window.localStorage.getItem(MY_REPORTS_KEY);
      const existing: StoredSlipRecord[] = existingRaw
        ? (JSON.parse(existingRaw) as StoredSlipRecord[])
        : [];
      const next: StoredSlipRecord[] = [
        {
          code,
          issueId: issue.id,
          title: issue.title,
          area: issue.area,
          department: issue.department,
          createdAt: issue.created_at,
        },
        ...existing.filter((item) => item.issueId !== issue.id),
      ].slice(0, 20);
      window.localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(next));
    } catch {
      // Non-blocking
    }
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setPhoto(null);
      setPhotoPreviewUrl(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setPhotoError('Sirf JPEG, PNG, WebP, ya HEIC tasveer lagayein.');
      setPhoto(null);
      setPhotoPreviewUrl(null);
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('Photo 5 MB se kam honi chahiye.');
      setPhoto(null);
      setPhotoPreviewUrl(null);
      return;
    }
    setPhoto(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  function handleUseCurrentLocation() {
    setLocationError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Aapke browser mein location service available nahi.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setLocating(false);
        if (
          lat < KARACHI_BOUNDS.minLat ||
          lat > KARACHI_BOUNDS.maxLat ||
          lng < KARACHI_BOUNDS.minLng ||
          lng > KARACHI_BOUNDS.maxLng
        ) {
          setLocationError(
            'Aapki location Karachi se bahar dikh rahi hai — naqshay par Karachi ka ilaka chunein.'
          );
          return;
        }
        setCoords({ lat, lng });
      },
      () => {
        setLocating(false);
        setLocationError(
          'Location nahi mil saki — naqshay par tap kar ke pin set karein.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleConfirmNearby(match: NearbyIssueMatch) {
    setConfirmingNearbyId(match.id);
    setStepError(null);
    try {
      const ready = await ensureGuestSession();
      if (!ready) {
        setStepError(
          'Unable to start a guest session right now. Please sign in or try again.'
        );
        return;
      }
      const res = await fetch(`/api/issues/${match.id}/confirm`, {
        method: 'POST',
      });
      if (res.ok || res.status === 409) {
        trackCivicEvent('confirm_clicked', { source: 'nearby_dedupe' });
        setConfirmedNearbyCode(formatTrackingCode(match.id));
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {
          // Ignore
        }
      } else {
        const payload = (await res.json()) as { error?: string };
        setStepError(payload.error ?? 'Could not confirm this nearby report.');
      }
    } finally {
      setConfirmingNearbyId(null);
    }
  }

  function toggleVoiceInput() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = 'en-PK';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript.trim()) {
        setDescription((prev) =>
          prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()
        );
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function goToStep2() {
    if (!category) {
      setStepError('Pehle maslay ki qisam (category) chunein.');
      return;
    }
    setStepError(null);
    setStep(2);
  }

  function goToStep3() {
    setStepError(null);
    setStep(3);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    setStepError(null);

    if (!category) {
      setStep(1);
      setStepError('Pehle maslay ki qisam chunein.');
      return;
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 10) {
      setStepError('Kam az kam 10 haroof mein tafseel likhein.');
      return;
    }

    setSubmitting(true);
    try {
      const sessionReady = await ensureGuestSession();
      if (!sessionReady) {
        setSubmitError(
          'Guest reporting session could not start right now. Please sign in once and try again.'
        );
        return;
      }

      // Build clear bilingual report text including selected category, landmark, and urgency note
      const categoryLabel = dict.categories[category];
      const parts = [
        `[${categoryLabel} | Urgency ${urgency}/5]`,
        landmark.trim() ? `Landmark: ${landmark.trim()}.` : '',
        trimmedDesc,
      ].filter(Boolean);
      const composedText = parts.join(' ').slice(0, 1000);

      const formData = new FormData();
      formData.set('rawText', composedText);
      formData.set('lat', String(coords.lat));
      formData.set('lng', String(coords.lng));
      if (photo) {
        formData.set('photo', photo);
      }

      const response = await fetch('/api/reports', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json()) as SubmissionOutcome & {
        error?: string;
      };

      if (!response.ok && response.status !== 202) {
        setSubmitError(
          payload.error ?? 'Report darj nahi ho saki. Dobara koshish karein.'
        );
        return;
      }

      setOutcome(payload);
      markReportSubmitted();
      trackCivicEvent('report_submitted', {
        category,
        urgency,
        triageState: payload.triageState,
      });

      if (payload.issue) {
        saveSlipToDevice(payload.issue);
      }

      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }
      setDraftNotice(false);
    } catch {
      setSubmitError('Network error — internet check kar ke dobara bhejein.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryPending(reportId: string) {
    setRetryingId(reportId);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/retry`, {
        method: 'POST',
      });
      const payload = (await res.json()) as SubmissionOutcome & {
        error?: string;
      };
      if (res.ok || res.status === 202) {
        setOutcome(payload);
        if (payload.issue) {
          saveSlipToDevice(payload.issue);
        }
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? {
                  ...r,
                  triage_state: payload.triageState,
                  issue_id: payload.issue?.id ?? r.issue_id,
                }
              : r
          )
        );
      } else {
        setSubmitError(payload.error ?? 'Retry failed. Please try again.');
      }
    } finally {
      setRetryingId(null);
    }
  }

  function resetFormForAnother() {
    setOutcome(null);
    setConfirmedNearbyCode(null);
    setCategory(null);
    setPhoto(null);
    setLandmark('');
    setDescription('');
    setUrgency(3);
    setStep(1);
    setSubmitError(null);
    setStepError(null);
  }

  // Confirmed existing nearby report view
  if (confirmedNearbyCode) {
    return (
      <div className="mx-auto max-w-2xl py-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
            <div>
              <p className="font-mono text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--register-green)]">
                DUPLICATE AVOIDED · CONFIRMED
              </p>
              <h1 className="mt-1 font-display text-[26px] font-extrabold text-[var(--ink)]">
                Shukriya! Aapki tasdeeq darj ho gayi.
              </h1>
            </div>
            <StatusStamp status="confirmed" animateIn />
          </div>

          <p className="mt-4 text-[15px] text-[var(--ink-soft)]">
            Instead of creating a duplicate entry, your confirmation was added
            to the existing Karachi register slip:
          </p>

          <div className="mt-4 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-4 py-3 font-mono text-[22px] font-bold tracking-wider text-[var(--register-green)]">
            {confirmedNearbyCode}
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={`/issues/${confirmedNearbyCode}`}>
                {dict.report.trackCta}
              </Link>
            </Button>
            <Button type="button" variant="outline" onClick={resetFormForAnother}>
              {dict.report.newReportCta}
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Success Parchi Receipt
  if (outcome) {
    const trackingCode = outcome.issue
      ? formatTrackingCode(outcome.issue.id)
      : formatTrackingCode(outcome.reportId);
    const issueUrl =
      typeof window !== 'undefined' && outcome.issue
        ? `${window.location.origin}/issues/${trackingCode}`
        : `/issues/${trackingCode}`;
    const whatsappText = outcome.issue
      ? `MeraMohalla Karachi Register (${trackingCode}): ${outcome.issue.title} — ${outcome.issue.area}. Tasdeeq karein aur track karein: ${issueUrl}`
      : '';

    return (
      <div className="mx-auto max-w-2xl space-y-5 py-2">
        <motion.div
          initial={{ opacity: 0, y: 24, rotate: -0.6 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="relative rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-7"
        >
          {/* Perforated Parchi Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-dashed border-[var(--hairline)] pb-4">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
                SHIKAYAT PARCHI · KARACHI CIVIC REGISTER
              </p>
              <h1 className="mt-1 font-display text-[24px] font-extrabold text-[var(--ink)] sm:text-[28px]">
                {outcome.triageState === 'triaged'
                  ? dict.report.successTitle
                  : outcome.triageState === 'pending_triage'
                    ? 'Report mehfooz ho gayi — review pending hai'
                    : 'Yeh report civic register mein shaamil nahi ho saki'}
              </h1>
            </div>

            {outcome.triageState === 'triaged' && (
              <motion.span
                initial={{ scale: 1.6, rotate: -10, opacity: 0 }}
                animate={{ scale: 1, rotate: -3, opacity: 0.94 }}
                transition={{
                  type: 'spring',
                  stiffness: 320,
                  damping: 26,
                  delay: 0.1,
                }}
                className="inline-block rounded-lg border-2 border-[var(--register-green)] bg-[var(--register-green-tint)] px-3 py-1 font-mono text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--register-green)] shadow-[inset_0_0_0_2px_var(--paper-card)]"
              >
                {dict.report.successStamp}
              </motion.span>
            )}
          </div>

          {outcome.triageState === 'triaged' && outcome.issue ? (
            <div className="mt-5 space-y-4">
              {/* Big Mono Tracking Code Plate */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-4 py-3.5">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    TRACKING SLIP NUMBER
                  </p>
                  <p className="mt-0.5 font-mono text-[26px] font-bold tracking-[0.06em] text-[var(--register-green)]">
                    {trackingCode}
                  </p>
                </div>
                <StatusStamp status={outcome.issue.status} animateIn />
              </div>

              {/* Slip Metadata */}
              <dl className="grid gap-3 border-y border-[var(--hairline)] py-4 text-[14px] sm:grid-cols-2">
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    ISSUE
                  </dt>
                  <dd className="mt-0.5 font-bold text-[var(--ink)]">
                    {outcome.issue.title}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    AREA
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--ink)]">
                    {outcome.issue.area}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    ASSIGNED DEPARTMENT
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[var(--register-green)]">
                    {DEPARTMENT_LABELS[outcome.issue.department] ??
                      outcome.issue.department}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[var(--ink-muted)]">
                    NEXT STEP
                  </dt>
                  <dd className="mt-0.5 text-[var(--ink-soft)]">
                    Share this slip with neighbours — 3 confirmations stamp it
                    Confirmed.
                  </dd>
                </div>
              </dl>

              {/* Share & Track Actions */}
              <div className="flex flex-wrap items-center gap-2.5">
                <Button asChild>
                  <Link href={`/issues/${trackingCode}`}>
                    {dict.report.trackCta}
                  </Link>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(issueUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedLink ? dict.report.copied : dict.report.copyLink}
                </Button>

                <Button asChild variant="outline">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    {dict.report.shareWhatsapp}
                  </a>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetFormForAnother}
                >
                  {dict.report.newReportCta}
                </Button>
              </div>

              {/* Contextual Home Screen Shortcut Prompt after first report */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--paper-dark)] p-3.5">
                <p className="text-[13px] text-[var(--ink-soft)]">
                  Keep MeraMohalla on your home screen to check updates on{' '}
                  <strong className="font-mono text-[var(--ink)]">
                    {trackingCode}
                  </strong>
                  .
                </p>
                <InstallAppButton label="Add to Home Screen" />
              </div>
            </div>
          ) : outcome.triageState === 'pending_triage' ? (
            <div className="mt-4 space-y-4">
              <p className="text-[15px] text-[var(--ink-soft)]">
                Your report was safely saved, but automatic classification was
                temporarily busy. Tap retry below to publish it onto the Karachi
                map right now.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  disabled={retryingId === outcome.reportId}
                  onClick={() => void handleRetryPending(outcome.reportId)}
                >
                  {retryingId === outcome.reportId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Retry Publishing Now
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFormForAnother}
                >
                  {dict.report.newReportCta}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <p className="text-[15px] text-[var(--signal-red)]">
                {outcome.error ??
                  'Please describe a real civic or street safety issue in Karachi.'}
              </p>
              <Button type="button" onClick={resetFormForAnother}>
                Try Again
              </Button>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header Block */}
      <header className="border-b border-[var(--hairline)] pb-4">
        <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
          SHIKAYAT PARCHI · NO SIGN-UP REQUIRED
        </p>
        <h1 className="mt-1 font-display text-[28px] font-extrabold leading-tight text-[var(--ink)] sm:text-[36px]">
          {dict.report.title}
        </h1>
        <p className="mt-1.5 text-[15px] text-[var(--ink-soft)]">
          {dict.report.subtitle}
        </p>
      </header>

      {/* Draft Restored Notice */}
      {draftNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--paper-dark)] px-3.5 py-2 text-[13px] text-[var(--ink-soft)]"
        >
          <span>{dict.report.draftRestored}</span>
          <button
            type="button"
            onClick={() => {
              setDraftNotice(false);
              try {
                window.localStorage.removeItem(DRAFT_KEY);
              } catch {
                // Ignore
              }
            }}
            className="font-mono text-[12px] font-bold text-[var(--ink)] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Parchi 3-Step Progress Header */}
      <nav aria-label="Report steps" className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 1 as const, label: dict.report.step1 },
            { id: 2 as const, label: dict.report.step2 },
            { id: 3 as const, label: dict.report.step3 },
          ] as const
        ).map((item) => {
          const active = step === item.id;
          const completed = step > item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 1 || (item.id === 2 && category) || completed) {
                  setStep(item.id);
                  setStepError(null);
                }
              }}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'min-h-[44px] rounded-xl border px-3 py-2 text-start font-mono text-[12px] font-bold transition duration-200 ease-out cursor-pointer',
                active
                  ? 'border-transparent bg-[var(--register-green)] text-[var(--paper)] shadow-[var(--shadow-soft)]'
                  : completed
                    ? 'border-[var(--fixed-green)] bg-[var(--fixed-green-tint)] text-[var(--fixed-green)]'
                    : 'border-[var(--hairline)] bg-[var(--paper-card)] text-[var(--ink-muted)]'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Stamped Parchi Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] p-5 shadow-[var(--shadow-soft)] sm:p-8"
      >
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <div>
                <h2 className="font-display text-[19px] font-bold text-[var(--ink)]">
                  {dict.report.selectCategory}
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {ISSUE_CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    const isDanger = cat === 'snatching' || cat === 'theft';
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setCategory(cat);
                          setStepError(null);
                        }}
                        className={cn(
                          'flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-all cursor-pointer',
                          selected
                            ? isDanger
                              ? 'border-[var(--signal-red)] bg-[var(--signal-red)] text-[var(--paper)] shadow-[var(--shadow-soft)]'
                              : 'border-transparent bg-[var(--register-green)] text-[var(--paper)] shadow-[var(--shadow-soft)]'
                            : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--hairline)]'
                        )}
                      >
                        <CategoryGlyph
                          category={cat}
                          className="h-6 w-6 shrink-0"
                        />
                        <span className="text-[13px] font-bold leading-tight">
                          {dict.categories[cat]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Snatching / Theft Safety Screen */}
              {isCrimeCategory && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-4 text-[var(--ink)]"
                >
                  <div className="flex items-start gap-3">
                    <ShieldAlert
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--signal-red)]"
                      aria-hidden="true"
                    />
                    <div className="space-y-2">
                      <h3 className="font-display text-[16px] font-bold text-[var(--signal-red)]">
                        {dict.report.snatchingWarningTitle}
                      </h3>
                      <p className="text-[14px] leading-[1.55] text-[var(--ink)]">
                        {dict.report.snatchingWarningBody}
                      </p>
                      <a
                        href="tel:15"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--signal-red)] px-3.5 text-[13px] font-bold text-[var(--paper)] hover:opacity-90"
                      >
                        <PhoneCall className="h-4 w-4" aria-hidden="true" />
                        Call Police 15
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Evidence Photo */}
              <div className="space-y-2 border-t border-[var(--hairline)] pt-4">
                <Label htmlFor="report-photo">{dict.report.photoLabel}</Label>
                <p className="text-[12px] text-[var(--ink-soft)]">
                  {dict.report.photoPrivacy}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    id="report-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    capture="environment"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    {photo ? 'Change Photo' : 'Take / Attach Photo'}
                  </Button>

                  {photo && (
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-2.5 py-1.5 text-[12px]">
                      {photoPreviewUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={photoPreviewUrl}
                          alt="Selected evidence preview"
                          className="h-8 w-8 rounded-md object-cover"
                        />
                      )}
                      <span className="max-w-[180px] truncate font-mono">
                        {photo.name}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove attached photo"
                        onClick={() => {
                          setPhoto(null);
                          setPhotoPreviewUrl(null);
                          if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                          }
                        }}
                        className="p-1 text-[var(--signal-red)] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
                {photoError && (
                  <p className="text-[13px] font-semibold text-[var(--signal-red)]">
                    {photoError}
                  </p>
                )}
              </div>

              {stepError && (
                <p
                  role="alert"
                  className="text-[13px] font-semibold text-[var(--signal-red)]"
                >
                  {stepError}
                </p>
              )}

              <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
                <Button type="button" onClick={goToStep2}>
                  {dict.report.nextStep}
                </Button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[19px] font-bold text-[var(--ink)]">
                    {dict.report.pinLabel}
                  </h2>
                  <p className="font-mono text-[12px] text-[var(--register-green)]">
                    Detected Area: <strong>{detectedArea}</strong>
                    {isCrimeCategory && ' (~100 m privacy rounding active)'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={locating}
                  onClick={handleUseCurrentLocation}
                >
                  {locating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Crosshair className="h-4 w-4" />
                  )}
                  {dict.report.myLocation}
                </Button>
              </div>

              {/* Quick Karachi Area Presets */}
              <div className="flex flex-wrap gap-1.5">
                {LOCATION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setCoords({ lat: preset.lat, lng: preset.lng })
                    }
                    className="min-h-[34px] rounded-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--register-green)] hover:bg-[var(--paper-dark)] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="h-[min(280px,45dvh)] min-h-[220px] w-full overflow-hidden rounded-2xl border border-[var(--hairline)] shadow-[var(--shadow-soft)] sm:h-[280px]">
                <LocationPickerMap
                  lat={coords.lat}
                  lng={coords.lng}
                  onChange={(next) => setCoords(next)}
                />
              </div>

              {locationError && (
                <p className="text-[13px] font-semibold text-[var(--haldi-amber-dark)]">
                  {locationError}
                </p>
              )}

              {/* Live Nearby 200m Duplicate Check */}
              {nearbyMatches.length > 0 && (
                <div className="rounded-xl border-2 border-[var(--haldi-amber)] bg-[var(--haldi-amber-tint)] p-4">
                  <p className="font-display text-[15px] font-bold text-[var(--ink)]">
                    {dict.report.nearbyDuplicateTitle}
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {nearbyMatches.map((match) => (
                      <div
                        key={match.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--paper-card)] p-3"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-bold text-[var(--register-green)]">
                            {formatTrackingCode(match.id)} ·{' '}
                            {Math.round(match.distance_m)}m away
                          </p>
                          <p className="text-[14px] font-bold text-[var(--ink)]">
                            {match.title}
                          </p>
                          <p className="text-[12px] text-[var(--ink-soft)]">
                            {match.report_count} confirmations · {match.status}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={confirmingNearbyId === match.id}
                          onClick={() => void handleConfirmNearby(match)}
                        >
                          {confirmingNearbyId === match.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          {dict.report.nearbyDuplicateCta}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Landmark Field */}
              <div className="space-y-1.5">
                <Label htmlFor="report-landmark">
                  {dict.report.landmarkLabel}
                </Label>
                <Input
                  id="report-landmark"
                  dir="auto"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder={dict.report.landmarkPlaceholder}
                  maxLength={140}
                />
              </div>

              {stepError && (
                <p
                  role="alert"
                  className="text-[13px] font-semibold text-[var(--signal-red)]"
                >
                  {stepError}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-[var(--hairline)] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  {dict.report.prevStep}
                </Button>
                <Button type="button" onClick={goToStep3}>
                  {dict.report.nextStep}
                </Button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              {/* Description + Voice Input */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="report-description">
                    {dict.report.descriptionLabel}
                  </Label>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={cn(
                        'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-semibold cursor-pointer',
                        listening
                          ? 'border-[var(--signal-red)] bg-[var(--signal-red)] text-[var(--paper)]'
                          : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--hairline)]'
                      )}
                    >
                      {listening ? (
                        <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {listening
                          ? dict.report.voiceStop
                          : dict.report.voiceStart}
                      </span>
                    </button>
                  )}
                </div>

                <textarea
                  id="report-description"
                  dir="auto"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setStepError(null);
                  }}
                  placeholder={dict.report.descriptionPlaceholder}
                  maxLength={820}
                  className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--paper-surface)] p-4 text-[15px] leading-[1.55] text-[var(--ink)] shadow-[var(--shadow-soft)] transition duration-200 ease-out placeholder:text-[var(--ink-muted)] hover:border-[var(--ink-muted)] focus-visible:border-[var(--register-green)] focus-visible:outline-2 focus-visible:outline-[var(--register-green)]"
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--ink-muted)]">
                  <span>
                    {category ? dict.categories[category] : ''} · {detectedArea}
                  </span>
                  <span>{description.trim().length} / 820</span>
                </div>
              </div>

              {/* Urgency Picker with Plain Rubric */}
              <div className="space-y-2">
                <Label>{dict.report.urgencyLabel}</Label>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((level) => {
                    const active = urgency === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setUrgency(level)}
                        className={cn(
                          'min-h-[44px] rounded-xl border font-mono text-[15px] font-bold transition duration-200 ease-out cursor-pointer',
                          active
                            ? level >= 5
                              ? 'border-[var(--signal-red)] bg-[var(--signal-red)] text-[var(--paper)]'
                              : level >= 4
                                ? 'border-[var(--haldi-amber)] bg-[var(--haldi-amber)] text-[var(--paper)]'
                                : 'border-transparent bg-[var(--register-green)] text-[var(--paper)]'
                            : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--hairline)]'
                        )}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
                <p className="font-mono text-[12px] font-semibold text-[var(--ink-soft)]">
                  {dict.report.urgencyRubric[urgency - 1]}
                </p>
              </div>

              {stepError && (
                <p
                  role="alert"
                  className="text-[13px] font-semibold text-[var(--signal-red)]"
                >
                  {stepError}
                </p>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] p-3 text-[13px] font-semibold text-[var(--signal-red)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[var(--hairline)] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                >
                  {dict.report.prevStep}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {submitting ? dict.report.submitting : dict.report.submitCta}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* Pending Retry Queue (if user has an un-published draft from earlier) */}
      {reports.some((r) => r.triage_state === 'pending_triage') && (
        <section className="rounded-xl border border-[var(--haldi-amber)] bg-[var(--paper-card)] p-4 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-[16px] font-bold text-[var(--ink)]">
            Saved Reports Waiting to Publish
          </h2>
          <div className="mt-3 space-y-2">
            {reports
              .filter((r) => r.triage_state === 'pending_triage')
              .map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-3 text-[13px]"
                >
                  <p className="line-clamp-1 flex-1 text-[var(--ink)]">
                    {rep.raw_text}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={retryingId === rep.id}
                    onClick={() => void handleRetryPending(rep.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
