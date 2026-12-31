import type { MetadataRoute } from 'next';
import { COLORS } from '@/lib/brand-colors';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Event Radar',
    short_name: 'Event Radar',
    description: 'See the events you and your teammates are going to, and find public ones across Bangladesh.',
    id: '/',
    start_url: '/',
    lang: 'en',
    categories: ['events', 'education', 'productivity'],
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
