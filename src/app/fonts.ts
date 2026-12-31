import localFont from 'next/font/local';

const bricolage = localFont({
  src: '../../fonts/BricolageGrotesque-var-latin.woff2',
  weight: '200 800',
  variable: '--ff-bricolage',
  display: 'swap',
});

const archivo = localFont({
  src: '../../fonts/Archivo-var-latin.woff2',
  weight: '100 900',
  variable: '--ff-archivo',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});

/* The three below are never preloaded. The browser fetches each one only when its characters appear. */
const anek = localFont({
  src: '../../fonts/AnekBangla-var-bengali.woff2',
  weight: '100 800',
  variable: '--ff-anek',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0964-0965, U+0980-09F2, U+09F4-09FE, U+200C-200D' }],
});

const taka = localFont({
  src: '../../fonts/AnekBangla-taka-only.woff2',
  weight: '100 800',
  variable: '--ff-taka',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+09F3' }],
});

/* 2 KB, holds only the word on the language switch, so English pages never load the full Bangla font. */
const languageSwitch = localFont({
  src: '../../fonts/AnekBangla-switch-only.woff2',
  weight: '100 800',
  variable: '--ff-switch',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
});

export const fontVariables = [bricolage, archivo, anek, taka, languageSwitch].map((f) => f.variable).join(' ');
