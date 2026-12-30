import type { MetadataRoute } from 'next';
import { COLORS } from '@/lib/brand-colors';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Event Radar',
    short_name: 'Event Radar',
    description: 'Find events near you in Bangladesh and get reminded in time.',
    start_url: '/',
    display: 'standalone',
    background_color: COLORS.sky,
    theme_color: COLORS.sky,
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
