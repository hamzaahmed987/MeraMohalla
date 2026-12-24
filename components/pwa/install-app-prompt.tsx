'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  Download,
  PlusSquare,
  Share,
  X,
} from 'lucide-react';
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
}

const PwaInstallContext = React.createContext<PwaInstallContextValue>({
  isInstalled: false,
  isIos: false,
  canNativeInstall: false,
  triggerInstall: async () => {},
  openGuide: () => {},
});

export function usePwaInstall() {
  return React.useContext(PwaInstallContext);
}

const DISMISS_KEY = 'meramohalla-pwa-banner-dismissed';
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

  const isInstalled = isStandalone || installedOverride;
  const bannerDismissed = storedDismissed || dismissedOverride;

  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted browsing contexts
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

  function dismissBanner() {
    setDismissedOverride(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  const value = React.useMemo<PwaInstallContextValue>(
    () => ({
      isInstalled,
      isIos,
      canNativeInstall: Boolean(deferredPrompt),
      triggerInstall,
      openGuide: () => setGuideOpen(true),
    }),
    [isInstalled, isIos, deferredPrompt, triggerInstall]
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      {/* Mobile floating "Add to Home Screen" banner with official MeraMohalla Logo */}
      {!isInstalled && !bannerDismissed && (
        <div
          role="region"
          aria-label="Install MeraMohalla app"
          className="fixed inset-x-3 bottom-[68px] z-30 lg:hidden"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#275842] bg-[#06331C] px-3.5 py-2.5 text-white shadow-xl">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5">
                <Image
                  src="/logo.png"
                  alt=""
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  Add MeraMohalla to Home Screen
                </p>
                <p className="truncate text-[11px] text-[#C8DFD1]">
                  1-tap Karachi reporting from your phone
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="min-h-[36px] whitespace-nowrap rounded-lg bg-[#EA580C] px-3 text-xs font-extrabold text-white transition-colors hover:bg-[#C2410C] cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                aria-label="Dismiss install banner"
                onClick={dismissBanner}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#C8DFD1] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Installed Confirmation Toast */}
      {installedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0E8A3E] px-4 py-2 text-xs font-bold text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>MeraMohalla added to your home screen!</span>
        </div>
      )}

      {/* Accessible Add-to-Home-Screen Guide Modal */}
      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#061A12]/65 p-4 backdrop-blur-xs sm:items-center"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#D5E4DA] bg-white p-5 text-[#062E1B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D5E4DA] bg-white p-0.5">
                  <Image
                    src="/logo.png"
                    alt="MeraMohalla logo"
                    width={40}
                    height={40}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h2
                    id="pwa-guide-title"
                    className="text-base font-extrabold text-[#062E1B]"
                  >
                    Add MeraMohalla to Home Screen
                  </h2>
                  <p className="text-xs text-[#3F584A]">
                    Use MeraMohalla like a native app on your phone or desktop.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setGuideOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#3F584A] hover:bg-[#F4F8F4] hover:text-[#062E1B] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-4 space-y-3 rounded-xl border border-[#D5E4DA] bg-[#F4F8F4] p-4 text-sm text-[#062E1B]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A4D2A] text-xs font-bold text-[#FDBA74]">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-1">
                      Share <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>{' '}
                    icon in Safari&apos;s bottom toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A4D2A] text-xs font-bold text-[#FDBA74]">
                    2
                  </span>
                  <span>
                    Scroll down and tap{' '}
                    <strong className="inline-flex items-center gap-1">
                      Add to Home Screen{' '}
                      <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>
                    , then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 rounded-xl border border-[#D5E4DA] bg-[#F4F8F4] p-4 text-sm text-[#062E1B]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A4D2A] text-xs font-bold text-[#FDBA74]">
                    1
                  </span>
                  <span>
                    Open your browser menu (<strong>⋮</strong> in Chrome / Edge
                    on Android or Desktop).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0A4D2A] text-xs font-bold text-[#FDBA74]">
                    2
                  </span>
                  <span>
                    Tap <strong>Add to Home screen</strong> or{' '}
                    <strong>Install MeraMohalla</strong> to pin the logo to your
                    device.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0A4D2A] px-4 text-sm font-bold text-white transition-colors hover:bg-[#06331C] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}

export function InstallAppButton({
  className,
  variant = 'orange',
  label = 'Add to Home Screen',
}: {
  className?: string;
  variant?: 'orange' | 'outline' | 'green';
  label?: string;
}) {
  const { isInstalled, triggerInstall } = usePwaInstall();

  if (isInstalled) return null;

  return (
    <button
      type="button"
      onClick={() => void triggerInstall()}
      className={cn(
        'inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-bold transition-colors duration-150 cursor-pointer',
        variant === 'orange' &&
          'bg-[#D95B00] text-white hover:bg-[#B84A00] shadow-xs',
        variant === 'outline' &&
          'border border-white/35 bg-white/10 text-white hover:bg-white/20',
        variant === 'green' &&
          'border border-[#D5E4DA] bg-[#E6F2EA] text-[#0A4D2A] hover:bg-[#D5E9DC]',
        className
      )}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
