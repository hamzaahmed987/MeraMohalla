import type { Metadata, Viewport } from 'next';
import { getServerAuthContext } from '@/lib/supabase/auth';
import { AppShell } from '@/components/layout/app-shell';
import { PwaInstallProvider } from '@/components/pwa/install-app-prompt';
import './globals.css';

export const metadata: Metadata = {
  title: 'MeraMohalla — Report it. Track it. Fix it.',
  description:
    'Report potholes, open manholes, dead streetlights, and civic problems across Karachi in Urdu, Roman Urdu, or English. Track live on the map until fixed.',
  applicationName: 'MeraMohalla',
  manifest: '/manifest.webmanifest',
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
  themeColor: '#0A4D2A',
};

// Dynamic rendering required for per-user SSR sessions (including anonymous auth)
export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const authContext = await getServerAuthContext();

  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <PwaInstallProvider>
          <AppShell authContext={authContext}>{children}</AppShell>
        </PwaInstallProvider>
      </body>
    </html>
  );
}
