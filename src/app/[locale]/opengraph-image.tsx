import { pillParts } from '@/lib/format';
import { SHARE_SIZE, shareImage } from '@/lib/share-image';

export const size = SHARE_SIZE;
export const contentType = 'image/png';
export const alt = 'Event Radar';
export const revalidate = 86400;

export default async function Image() {
  return shareImage({
    title: 'Never miss a good thing near you',
    titleLang: 'en',
    category: 'brand',
    ...pillParts(new Date(), 'en'),
    lines: ['Events across Bangladesh'],
  });
}
