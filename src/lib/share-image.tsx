import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CategoryKey } from '@/lib/events/types';
import { CATEGORY_COLORS, COLORS } from './brand-colors';

export const SHARE_SIZE = { width: 1200, height: 630 };

const font = (file: string) => readFile(join(process.cwd(), 'fonts/share', file));

/** The card outline with a corner cut out, drawn as a path because the image renderer has no masks. */
export function notchPath(w: number, h: number, cutW: number, cutH: number, r = 44, n = 36): string {
  return [
    `M${cutW + n} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}`,
    `V${cutH + n}A${n} ${n} 0 0 1 ${n} ${cutH}H${cutW - n}A${n} ${n} 0 0 0 ${cutW} ${cutH - n}V${n}A${n} ${n} 0 0 1 ${cutW + n} 0Z`,
  ].join('');
}

interface ShareImageProps {
  title: string;
  titleLang: 'en' | 'bn';
  category: CategoryKey | 'brand';
  day: string;
  month: string;
  lines: string[];
}

/** The template every shared link uses: the same card, pill and title as the site. */
export async function shareImage({ title, titleLang, category, day, month, lines }: ShareImageProps): Promise<ImageResponse> {
  const { card, pill } = CATEGORY_COLORS[category];
  const text = category === 'brand' ? COLORS.white : COLORS.coal;
  const w = 1104;
  const h = 534;
  const path = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path fill="${card}" d="${notchPath(w, h, 300, 128)}"/></svg>`;
  const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${text}" d="M16 4h12a6 6 0 0 1 6 6v2a18 18 0 0 0 18 18h2a6 6 0 0 1 6 6v8a16 16 0 0 1-16 16H16A16 16 0 0 1 0 44V20A16 16 0 0 1 16 4Z"/><circle cx="51" cy="13" r="12" fill="${text}"/></svg>`;
  const uri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const size = title.length > 70 ? 58 : title.length > 40 ? 72 : title.length > 22 ? 92 : 116;
  const [display, wide, narrow, body, bangla] = await Promise.all(
    ['Bricolage-800.ttf', 'Archivo-wide-900.ttf', 'Archivo-narrow-800.ttf', 'Archivo-600.ttf', 'AnekBangla-800.ttf'].map(font),
  );

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: COLORS.sky, padding: 48, position: 'relative' }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={uri(path)} width={w} height={h} style={{ position: 'absolute', left: 48, top: 48 }} />
        <div style={{ position: 'absolute', left: 48, top: 48, width: 270, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, borderRadius: 60, border: `3px solid ${COLORS.coal}`, boxShadow: `6px 8px 0 ${COLORS.coal}`, background: pill, color: COLORS.coal }}>
          <span style={{ fontFamily: 'Wide', fontSize: 54, letterSpacing: -2 }}>{day}</span>
          <span style={{ fontFamily: 'Narrow', fontSize: 54 }}>{month}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', padding: '150px 44px 38px', color: text }}>
          <div style={{ display: 'flex', fontFamily: titleLang === 'bn' ? 'Bangla' : 'Display', fontSize: titleLang === 'bn' ? size * 0.86 : size, lineHeight: titleLang === 'bn' ? 1.2 : 0.96, letterSpacing: titleLang === 'bn' ? 0 : size * -0.025, wordBreak: 'break-word' }}>{title}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 28 }}>
            <div style={{ display: 'flex', flexDirection: 'column', fontFamily: 'Body', fontSize: 30, lineHeight: 1.3 }}>{lines.map((l) => <span key={l}>{l}</span>)}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: 'Display', fontSize: 34, letterSpacing: -1.2 }}>
              {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
              <img src={uri(mark)} width={46} height={46} />
              Event Radar
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: 'Display', data: display! }, { name: 'Wide', data: wide! }, { name: 'Narrow', data: narrow! },
        { name: 'Body', data: body! }, { name: 'Bangla', data: bangla! },
      ],
    },
  );
}
