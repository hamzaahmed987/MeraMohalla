import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MeraMohalla — Karachi Civic Tracker',
    short_name: 'MeraMohalla',
    description:
      'Report it. Track it. Fix it. Report potholes, open manholes, dead streetlights, and civic issues in Karachi.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#F4F8F4',
    theme_color: '#0A4D2A',
    categories: ['government', 'utilities', 'social'],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Report an Issue',
        short_name: 'Report',
        description: 'Submit a Karachi civic issue in Urdu, Roman Urdu, or English',
        url: '/report',
      },
      {
        name: 'Karachi Live Map',
        short_name: 'Map',
        description: 'View live reported issues and hotspots on the Karachi map',
        url: '/',
      },
      {
        name: 'Area Scorecard',
        short_name: 'Scorecard',
        description: 'Check neighborhood open counts and fix times',
        url: '/scorecard',
      },
    ],
  };
}
