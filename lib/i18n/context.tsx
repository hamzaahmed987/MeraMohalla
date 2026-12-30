'use client';

import * as React from 'react';
import {
  DICTIONARIES,
  type Dictionary,
  type Locale,
} from '@/lib/i18n/translations';

const LOCALE_STORAGE_KEY = 'meramohalla-locale';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Dictionary;
  dict: Dictionary;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: 'roman',
  setLocale: () => {},
  t: DICTIONARIES.roman,
  dict: DICTIONARIES.roman,
});

const subscribeNoop = () => () => {};

function getStoredLocale(): Locale {
  if (typeof window === 'undefined') return 'roman';
  try {
    const val = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    // Urdu script locale was removed; a previously saved 'ur' falls back to Roman Urdu.
    if (val === 'en' || val === 'roman') return val;
  } catch {
    // Ignore storage read errors
  }
  return 'roman';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const stored = React.useSyncExternalStore(
    subscribeNoop,
    getStoredLocale,
    () => 'roman' as Locale
  );
  const [overrideLocale, setOverrideLocale] = React.useState<Locale | null>(
    null
  );

  const locale = overrideLocale ?? stored;
  const t = DICTIONARIES[locale];

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = locale === 'en' ? 'en' : 'en-PK';
  }, [locale]);

  const setLocale = React.useCallback((next: Locale) => {
    setOverrideLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const value = React.useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t, dict: t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return React.useContext(I18nContext);
}
