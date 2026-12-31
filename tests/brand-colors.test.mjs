import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CATEGORY_COLORS, COLORS } from '../src/lib/brand-colors.ts';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
const token = (name) => css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];

test('share image colours match the tokens', () => {
  for (const [name, hex] of Object.entries(COLORS)) assert.equal(hex, token(name), name);
});

test('every category uses the same card and pill colour in CSS and in share images', () => {
  for (const [cat, { card, pill }] of Object.entries(CATEGORY_COLORS)) {
    const rule = css.match(new RegExp(`\\[data-cat="${cat}"\\] \\{ --card: var\\(--color-(\\w+)\\); --pill: var\\(--color-(\\w+)\\); \\}`));
    assert.ok(rule, cat);
    assert.deepEqual([token(rule[1]), token(rule[2])], [card, pill], cat);
  }
});

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('every text and background pair meets WCAG AA', () => {
  const pairs = [
    ...['yellow', 'green', 'blue', 'pink', 'orange', 'lilac'].map((c) => ['#000000', token(c), c]),
    ['#ffffff', token('violet'), 'white on violet'],
    [token('muted'), token('sky'), 'muted on sky'],
    [token('muted'), token('paper'), 'muted on paper'],
  ];
  const dark = css.match(/\[data-theme="dark"\] \{([^}]+)\}/)[1];
  const d = (n) => dark.match(new RegExp(`--color-${n}: (#[0-9a-f]{6})`))[1];
  pairs.push([d('muted'), d('sky'), 'dark muted on page'], [d('muted'), d('paper'), 'dark muted on panel'], [d('ink'), d('paper'), 'dark text on panel']);
  for (const [fg, bg, name] of pairs) assert.ok(contrast(fg, bg) >= 4.5, `${name}: ${contrast(fg, bg).toFixed(2)}`);
});
