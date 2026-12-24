import type { Metadata, Viewport } from 'next';
import '@fontsource/archivo/700.css';
import '@fontsource/archivo/800.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/noto-nastaliq-urdu/400.css';
import '@fontsource/noto-nastaliq-urdu/700.css';

import { getServerAuthContext } from '@/lib/supabase/auth';
import { createClient } from '@/lib/supabase/server';
import { I18nProvider } from '@/lib/i18n/context';
import { AppShell } from '@/components/layout/app-shell';
import type { TickerIssueItem } from '@/components/layout/mohalla-ticker';
import { PwaInstallProvider } from '@/components/pwa/install-app-prompt';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'MeraMohalla میرا محلہ — Karachi Public Civic Register',
    template: '%s | MeraMohalla',
  },
  description:
    'Gali ka masla, sab ke saamne. Report open manholes, dead streetlights, garbage, broken roads, and safety hazards in Karachi and track them until fixed.',
  applicationName: 'MeraMohalla',
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: 'MeraMohalla میرا محلہ — Karachi Public Civic Register',
    description:
      'Report street issues across Karachi without creating an account, let neighbours confirm them, and track department action on the public record.',
    type: 'website',
    locale: 'en_PK',
    siteName: 'MeraMohalla',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MeraMohalla',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#14532D',
};

export const dynamic = 'force-dynamic';

async function fetchTickerItems(): Promise<TickerIssueItem[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('issues')
      .select('id, area, category, urgency, created_at')
      .neq('status', 'fixed')
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(10);

    return (data ?? []) as TickerIssueItem[];
  } catch {
    return [];
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [authContext, tickerItems] = await Promise.all([
    getServerAuthContext(),
    fetchTickerItems(),
  ]);

  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <I18nProvider>
          <PwaInstallProvider>
            <AppShell authContext={authContext} tickerItems={tickerItems}>
              {children}
            </AppShell>
          </PwaInstallProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
