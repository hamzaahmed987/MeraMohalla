'use client';

import * as React from 'react';
import { CheckCircle2, Download, PlusSquare, Share, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaInstallContextValue {
  isInstalled: boolean;
  isIos: boolean;
  canNativeInstall: boolean;
  triggerInstall: () => Promise<void>;
  openGuide: () => void;
  markReportSubmitted: () => void;
}

const PwaInstallContext = React.createContext<PwaInstallContextValue>({
  isInstalled: false,
  isIos: false,
  canNativeInstall: false,
  triggerInstall: async () => {},
  openGuide: () => {},
  markReportSubmitted: () => {},
});

export function usePwaInstall() {
  return React.useContext(PwaInstallContext);
}

const DISMISS_KEY = 'meramohalla-pwa-banner-dismissed';
const VISITS_KEY = 'meramohalla-visits';
const REPORTED_KEY = 'meramohalla-has-reported';
const subscribeNoop = () => () => {};

function getStandaloneSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    )
  );
}

function getIosSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes('Mac') && 'ontouchend' in document)
  );
}

function getInitialDismissedSnapshot(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return true;
  }
}

function getContextualEligibleSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const reported = window.localStorage.getItem(REPORTED_KEY) === '1';
    const visits = Number(window.localStorage.getItem(VISITS_KEY) ?? '0');
    return reported || visits >= 2;
  } catch {
    return false;
  }
}

export function PwaInstallProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [installedOverride, setInstalledOverride] = React.useState(false);
  const [dismissedOverride, setDismissedOverride] = React.useState(false);
  const [eligibleOverride, setEligibleOverride] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [installedToast, setInstalledToast] = React.useState(false);

  const isStandalone = React.useSyncExternalStore(
    subscribeNoop,
    getStandaloneSnapshot,
    () => false
  );
  const isIos = React.useSyncExternalStore(
    subscribeNoop,
    getIosSnapshot,
    () => false
  );
  const storedDismissed = React.useSyncExternalStore(
    subscribeNoop,
    getInitialDismissedSnapshot,
    () => true
  );
  const storedEligible = React.useSyncExternalStore(
    subscribeNoop,
    getContextualEligibleSnapshot,
    () => false
  );

  const isInstalled = isStandalone || installedOverride;
  const bannerDismissed = storedDismissed || dismissedOverride;
  const isContextualEligible = storedEligible || eligibleOverride;

  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    // Increment visit counter once per browser session for contextual second-visit prompt
    try {
      if (!window.sessionStorage.getItem('meramohalla-visit-counted')) {
        const prev = Number(window.localStorage.getItem(VISITS_KEY) ?? '0');
        window.localStorage.setItem(VISITS_KEY, String(prev + 1));
        window.sessionStorage.setItem('meramohalla-visit-counted', '1');
      }
    } catch {
      // Ignore storage restrictions
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted contexts
      });
    }

    function handleBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    function handleAppInstalled() {
      setInstalledOverride(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
      setInstalledToast(true);
      setTimeout(() => setInstalledToast(false), 4000);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = React.useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setGuideOpen(true);
  }, [deferredPrompt]);

  const markReportSubmitted = React.useCallback(() => {
    setEligibleOverride(true);
    try {
      window.localStorage.setItem(REPORTED_KEY, '1');
    } catch {
      // Ignore
    }
  }, []);

  function dismissBanner() {
    setDismissedOverride(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
  }

  const value = React.useMemo<PwaInstallContextValue>(
    () => ({
      isInstalled,
      isIos,
      canNativeInstall: Boolean(deferredPrompt),
      triggerInstall,
      openGuide: () => setGuideOpen(true),
      markReportSubmitted,
    }),
    [isInstalled, isIos, deferredPrompt, triggerInstall, markReportSubmitted]
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      {/* Contextual mobile-only install banner: appears only after first report or on 2nd visit */}
      {!isInstalled && !bannerDismissed && isContextualEligible && (
        <div
          role="region"
          aria-label="Add MeraMohalla to Home Screen"
          className="no-print fixed inset-x-3 bottom-[68px] z-30 md:hidden"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] px-3 py-2.5 text-[var(--ink)] shadow-[3px_3px_0_rgba(26,29,26,0.22)]">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-[var(--ink)]">
                Phone par MeraMohalla save karein
              </p>
              <p className="truncate text-[12px] text-[var(--ink-soft)]">
                Agli shikayat ek tap mein darj karein
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="min-h-[40px] whitespace-nowrap rounded-[4px] border border-[var(--register-green)] bg-[var(--register-green)] px-3 text-[12px] font-bold text-[var(--paper)] hover:bg-[var(--register-green-dark)] cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                aria-label="Dismiss install banner"
                onClick={dismissBanner}
                className="flex h-10 w-10 items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-[var(--paper-dark)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Installed Toast */}
      {installedToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-[4px] border border-[var(--ink)] bg-[var(--register-green)] px-4 py-2 text-[12px] font-bold text-[var(--paper)] shadow-[3px_3px_0_rgba(26,29,26,0.25)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>MeraMohalla added to your home screen.</span>
        </div>
      )}

      {/* Install Guide Dialog */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[var(--ink)]/60 p-4 sm:items-center"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] p-5 text-[var(--ink)] shadow-[4px_4px_0_rgba(26,29,26,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--register-green)]">
                  HOME SCREEN SHORTCUT
                </p>
                <h2
                  id="pwa-guide-title"
                  className="mt-0.5 font-display text-[17px] font-bold text-[var(--ink)]"
                >
                  Add MeraMohalla to Home Screen
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setGuideOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] text-[var(--ink-muted)] hover:bg-[var(--paper-dark)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-4 space-y-3 text-[15px] text-[var(--ink)]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--register-green)] font-mono text-[12px] font-bold text-[var(--paper)]">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1">
                      Share <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>{' '}
                    button in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--register-green)] font-mono text-[12px] font-bold text-[var(--paper)]">
                    2
                  </span>
                  <span>
                    Tap{' '}
                    <strong className="inline-flex items-center gap-1">
                      Add to Home Screen{' '}
                      <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>{' '}
                    and confirm.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-[15px] text-[var(--ink)]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--register-green)] font-mono text-[12px] font-bold text-[var(--paper)]">
                    1
                  </span>
                  <span>
                    Open your browser menu (<strong>⋮</strong> in Chrome or Edge).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-[var(--register-green)] font-mono text-[12px] font-bold text-[var(--paper)]">
                    2
                  </span>
                  <span>
                    Select <strong>Add to Home screen</strong> or{' '}
                    <strong>Install app</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-5 min-h-[44px] w-full rounded-[4px] border border-[var(--register-green)] bg-[var(--register-green)] px-4 text-[14px] font-bold text-[var(--paper)] hover:bg-[var(--register-green-dark)] cursor-pointer"
            >
              Samajh aa gaya / Got it
            </button>
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}

export function InstallAppButton({
  className,
  label = 'Add to Home Screen',
}: {
  className?: string;
  label?: string;
}) {
  const { isInstalled, triggerInstall } = usePwaInstall();

  if (isInstalled) return null;

  return (
    <button
      type="button"
      onClick={() => void triggerInstall()}
      className={cn(
        'inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-[4px] border border-[var(--ink)] bg-[var(--paper-card)] px-4 text-[13px] font-semibold text-[var(--ink)] shadow-[2px_2px_0_rgba(26,29,26,0.12)] transition-colors hover:bg-[var(--ink)] hover:text-[var(--paper)] cursor-pointer',
        className
      )}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
