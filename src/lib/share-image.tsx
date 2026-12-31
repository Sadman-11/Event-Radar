import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import sharp from 'sharp';
import { getMessages, type Locale } from '@/i18n';
import { PUBLIC_CATEGORIES, type CategoryKey } from '@/lib/events/types';
import { CATEGORY_COLORS, COLORS } from './brand-colors';

export const SHARE_SIZE = { width: 1200, height: 630 };

const fontFile = (file: string) => join(process.cwd(), 'fonts/share', file);

interface Picture { src: string; width: number; height: number }

const Pic = ({ src, width, height }: Picture) => (
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  <img src={src} width={width} height={height} />
);

const svg = (width: number, height: number, viewBox: string, shapes: string): Picture => ({
  src: `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${shapes}</svg>`).toString('base64')}`,
  width, height,
});

/** The card outline with a corner cut out, drawn as a path because the image renderer has no masks. */
export function notchPath(w: number, h: number, cutW: number, cutH: number, r = 44, n = 36): string {
  return [
    `M${cutW + n} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}`,
    `V${cutH + n}A${n} ${n} 0 0 1 ${n} ${cutH}H${cutW - n}A${n} ${n} 0 0 0 ${cutW} ${cutH - n}V${n}A${n} ${n} 0 0 1 ${cutW + n} 0Z`,
  ].join('');
}

/* ---------- Text ----------
 * next/og cannot join Bangla letters, so conjuncts come out broken, and it leaves gaps after Latin words
 * with kerning. Long text and everything with Bangla in it is drawn by Pango through sharp instead, which
 * gets both right, and placed in the image as a picture.
 */

type Font = 'Display' | 'Body';

/** Names inside the font files. Pango goes down the list for each letter, so Latin words and commas keep their own font. */
const FAMILY: Record<Font, string> = { Display: 'Bricolage Grotesque 96pt ExtraBold, ERBangla', Body: 'Archivo SemiBold, ERBangla' };
const isBangla = (text: string) => /[\u0980-\u09ff]/.test(text);
/** Letters that none of the font files have, such as emoji and Greek. */
const MISSING = /[^\s\u0020-\u007e\u00a1-\u00ff\u0964\u0965\u0980-\u09ff\u200c\u200d\u2010-\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u20ac\u2122]/gu;

/** As on the site: Bangla is never letter-spaced, and its lines need room for vowel signs. */
const leading = (font: Font, bangla: boolean) => (font === 'Body' ? 1.35 : bangla ? 1.2 : 0.96);
const tracking = (font: Font, bangla: boolean) => (font === 'Body' || bangla ? 0 : -0.025);

/** Drawn at twice the size and scaled down in the image, so the bar that joins Bangla letters stays smooth. */
const DENSITY = 2;

let fontsReady: Promise<unknown> | undefined;
/** sharp takes one font file per call, but the library underneath remembers every file it was given. */
function loadPangoFonts() {
  return (fontsReady ??= Promise.all(
    ['Bricolage-800.ttf', 'Archivo-600.ttf', 'AnekBangla-800.ttf'].map((f) => sharp({ text: { text: 'aক', fontfile: fontFile(f) } }).toBuffer()),
  ));
}

function span(text: string, font: Font, size: number, color: string): string {
  const bangla = isBangla(text);
  // Pango scales the font size with the density, but takes distances as they are.
  const units = (px: number) => Math.round(px * DENSITY * 1024);
  const safe = text
    // Nothing is better than an empty box. In Latin text this is only a measurement, and an emoji is about as wide as a W.
    .replace(MISSING, bangla ? '' : 'W')
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    // The Bangla font has a narrow space. On the site the space comes from the Latin font, so widen it to match.
    .replace(/[^\S\n]+/g, bangla ? `<span letter_spacing="${units(size * 0.045)}"> </span>` : ' ');
  return `<span font_family="${FAMILY[font]}" size="${size * 1024}" foreground="${color}" letter_spacing="${units(size * tracking(font, bangla))}" line_height="${units(size * leading(font, bangla))}">${safe}</span>`;
}

type Wrap = 'word' | 'word-char';
interface Size { width: number; height: number }

async function pango(text: string, width?: number, wrap: Wrap = 'word') {
  await loadPangoFonts();
  return sharp({ text: { text, wrap, width: width && Math.round(width * DENSITY), dpi: 72 * DENSITY, rgba: true } });
}

/** The size of the letters themselves, without the space around them. Nothing is drawn yet, so this is quick. */
async function measure(text: string, width?: number, wrap?: Wrap): Promise<Size> {
  const ink = await (await pango(text, width, wrap)).metadata();
  return { width: ink.width / DENSITY, height: ink.height / DENSITY };
}

const picture = (data: Buffer, { width, height }: Size, scale = 1): Picture => ({ src: `data:image/png;base64,${data.toString('base64')}`, width: width * scale, height: height * scale });

/**
 * One line of Bangla. Its height is that of the tallest letters, whatever the words are, so different
 * words sit on the same line. That comes from a tall sign drawn after the text and then cut off.
 */
async function banglaLine(line: string, size: number, maxWidth = Infinity): Promise<Picture> {
  const withSign = `${line}<span font_family="ERBangla" size="${size * 1024}">   র্ণ্ডূঁ</span>`;
  const [{ width }, { height }] = await Promise.all([measure(line), measure(withSign)]);
  const data = await (await pango(withSign)).extract({ left: 0, top: 0, width: width * DENSITY, height: height * DENSITY }).png().toBuffer();
  return picture(data, { width, height }, Math.min(1, maxWidth / width));
}

/** A word or two on one line. */
async function label(text: string, size: number, color: string): Promise<ReactElement> {
  if (isBangla(text)) return <Pic {...await banglaLine(span(text, 'Display', size, color), size)} />;
  return <div style={{ fontFamily: 'Display', fontSize: size, letterSpacing: size * tracking('Display', false), color }}>{text}</div>;
}

interface Area { width: number; height: number; min: number; max: number }

/** The biggest text that stays inside its area. A word is only broken when it is too long at every size. */
async function block(text: string, font: Font, color: string, area: Area): Promise<ReactElement> {
  const bangla = isBangla(text);
  // An emoji in Latin text is the one thing left to next/og, which sets it a hair wider than measured here.
  const viaPango = bangla || text.search(MISSING) === -1;
  const room = viaPango ? area.width : area.width * 0.95;
  const at = async (size: number, width: number, wrap: Wrap) => {
    const ink = await measure(span(text, font, size, color), width, wrap);
    return { ...ink, size, wrap, fits: ink.width <= width && ink.height <= area.height };
  };

  const largest = async (wrap: Wrap) => {
    let [low, high] = [area.min, area.max];
    let best = await at(low, room, wrap);
    while (best.fits && low < high) {
      const size = Math.ceil((low + high) / 2);
      const tried = await at(size, room, wrap);
      if (tried.fits) [best, low] = [tried, size];
      else high = size - 1;
    }
    return best;
  };
  let best = await largest('word');
  if (!best.fits) best = await largest('word-char');

  let width = room;
  if (font === 'Display') {
    // Titles get lines of about the same length, as on the site: the narrowest width that adds no line.
    // Other line ends can put taller letters at the top, which is then made up for with a slightly smaller picture.
    const oneLineMore = best.height + best.size * 0.4;
    for (let step = room / 4; step > 8; step /= 2) {
      const tried = await at(best.size, width - step, best.wrap);
      if (tried.width <= width - step && tried.height < oneLineMore) [width, best] = [width - step, tried];
    }
  }
  if (viaPango) {
    const data = await (await pango(span(text, font, best.size, color), width, best.wrap)).png().toBuffer();
    return <Pic {...picture(data, best, Math.min(1, area.height / best.height))} />;
  }

  const line = best.size * leading(font, false);
  return (
    <div
      style={{
        display: 'block', width: Math.ceil(width / 0.95), fontFamily: font, fontSize: best.size, color, lineHeight: leading(font, false), letterSpacing: best.size * tracking(font, false),
        whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineClamp: Math.max(1, Math.floor((area.height + line * 0.2) / line)),
      }}
    >
      {text}
    </div>
  );
}

/* ---------- The card ---------- */

/** Sky around the card, and card around the text. */
const EDGE = 48;
const PAD = 44;
const CUT = { width: 300, height: 128 };
const PILL = { width: 270, height: 100 };
const TILES = { width: 316, gap: 14 };

/** Like the date pill on the site: a wide number and a narrow word. Bangla has no wide or narrow letters, so size makes the difference. */
async function pillText({ day, month }: { day: string; month: string }): Promise<ReactElement> {
  if (isBangla(day + month)) {
    const [number, word] = [60, 48];
    // Pango hangs Bangla from the bar at the top of the letters, 0.644 of their size up. Lower the smaller word so both stand on one line.
    const drop = Math.round((number - word) * 0.644 * DENSITY * 1024);
    const line = `${span(`${day} `, 'Display', number, COLORS.coal)}<span rise="-${drop}">${span(month, 'Display', word, COLORS.coal)}</span>`;
    return <Pic {...await banglaLine(line, number, PILL.width - 44)} />;
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 54, color: COLORS.coal }}>
      <span style={{ fontFamily: 'Wide', letterSpacing: -2 }}>{day}</span>
      <span style={{ fontFamily: 'Narrow' }}>{month}</span>
    </div>
  );
}

/** The outline and the hard shadow in one drawing, so no hairline shows between them. */
const pillShape = (color: string, { width: w, height: h } = PILL) =>
  svg(w + 6, h + 8, `0 0 ${w + 6} ${h + 8}`, [
    `<g fill="${COLORS.coal}"><rect x="6" y="8" width="${w}" height="${h}" rx="${h / 2}"/><rect width="${w}" height="${h}" rx="${h / 2}"/></g>`,
    `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="${h / 2 - 3}" fill="${color}"/>`,
  ].join(''));

const logoMark = (size: number, card: string, dot: string) =>
  svg(size, size, '0 0 64 64', `<path fill="${card}" d="M16 4h12a6 6 0 0 1 6 6v2a18 18 0 0 0 18 18h2a6 6 0 0 1 6 6v8a16 16 0 0 1-16 16H16A16 16 0 0 1 0 44V20A16 16 0 0 1 16 4Z"/><circle cx="51" cy="13" r="12" fill="${dot}"/>`);

const Logo = ({ size, color, card = color, dot = color }: { size: number; color: string; card?: string; dot?: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.36, fontFamily: 'Display', fontSize: size, letterSpacing: size * -0.036, color }}>
    <Pic {...logoMark(Math.round(size * 1.32), card, dot)} />
    Event Radar
  </div>
);

export interface ShareImageProps {
  title: string;
  category: CategoryKey | 'brand';
  locale: Locale;
  /** The number and word in the cut corner. Without it the logo sits there. */
  pill?: { day: string; month: string };
  /** A short text at the top right. */
  tag?: string;
  /** Text under the title. */
  body?: string;
  /** Shows the five categories in a column on the right. */
  tiles?: boolean;
}

/** The template every shared link uses: the same card, pill and title as the site. */
export async function shareImage({ title, category, locale, pill, tag, body, tiles = false }: ShareImageProps): Promise<ImageResponse> {
  const colors = CATEGORY_COLORS[category];
  const ink = category === 'brand' ? COLORS.white : COLORS.coal;
  const h = SHARE_SIZE.height - 2 * EDGE;
  const w = SHARE_SIZE.width - 2 * EDGE - (tiles ? TILES.width + TILES.gap : 0);
  const inside = w - 2 * PAD;
  const names = getMessages(locale).categories;

  const [display, wide, narrow, text] = await Promise.all(
    ['Bricolage-800.ttf', 'Archivo-wide-900.ttf', 'Archivo-narrow-800.ttf', 'Archivo-600.ttf'].map((f) => readFile(fontFile(f))),
  );
  const [titleText, bodyText, tagText, inPill, tileTexts] = await Promise.all([
    block(title, 'Display', ink, { width: inside, height: body ? 206 : 250, min: 34, max: body ? 116 : 148 }),
    body ? block(body, 'Body', ink, { width: 700, height: 96, min: 26, max: 34 }) : null,
    tag ? label(tag, 42, ink) : null,
    pill ? pillText(pill) : null,
    tiles ? Promise.all(PUBLIC_CATEGORIES.map((c) => label(names[c], 40, COLORS.coal))) : [],
  ]);

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: COLORS.sky, padding: EDGE, gap: TILES.gap }}>
        <div style={{ display: 'flex', position: 'relative', width: w, height: h }}>
          <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0 }}>
            <Pic {...svg(w, h, `0 0 ${w} ${h}`, `<path fill="${colors.card}" d="${notchPath(w, h, CUT.width, CUT.height)}"/>`)} />
          </div>
          {inPill && <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0 }}><Pic {...pillShape(colors.pill)} /></div>}
          {inPill ? (
            <div style={{ position: 'absolute', left: 0, top: 0, ...PILL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{inPill}</div>
          ) : (
            <div style={{ position: 'absolute', left: 0, top: 0, ...PILL, display: 'flex', alignItems: 'center' }}>
              <Logo size={40} color={COLORS.coal} card={COLORS.violet} dot={COLORS.yellow} />
            </div>
          )}
          {tagText && <div style={{ position: 'absolute', right: PAD, top: 0, height: PILL.height, display: 'flex', alignItems: 'center' }}>{tagText}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', padding: `0 ${PAD}px 42px` }}>
            {titleText}
            {(bodyText || pill) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 30 }}>
                <div style={{ display: 'flex' }}>{bodyText}</div>
                {pill && <Logo size={36} color={ink} />}
              </div>
            )}
          </div>
        </div>
        {tiles && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: TILES.gap, width: TILES.width, height: h }}>
            {PUBLIC_CATEGORIES.map((c, i) => (
              <div key={c} style={{ display: 'flex', flex: 1, alignItems: 'center', padding: '0 28px', borderRadius: 32, background: CATEGORY_COLORS[c].card }}>{tileTexts[i]}</div>
            ))}
          </div>
        )}
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: 'Display', data: display! }, { name: 'Wide', data: wide! }, { name: 'Narrow', data: narrow! }, { name: 'Body', data: text! },
      ],
    },
  );
}
