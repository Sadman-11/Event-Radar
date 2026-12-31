import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dayKey, dayStart, formatDay, formatList, formatTaka, formatTime, isWeekend, pillParts } from '../src/lib/format.ts';

test('days follow the Dhaka calendar, not UTC', () => {
  assert.equal(dayKey(new Date('2027-01-01T17:59:00Z')), '2027-01-01');
  assert.equal(dayKey(new Date('2027-01-01T18:00:00Z')), '2027-01-02');
  assert.equal(dayStart('2027-01-02').toISOString(), '2027-01-01T18:00:00.000Z');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('the weekend is Friday and Saturday', () => {
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map(isWeekend), [false, true, true, false]);
});

test('money uses lakh grouping in both languages', () => {
  assert.equal(formatTaka(200, 'en'), '৳200');
  assert.equal(formatTaka(120000, 'en'), '৳1,20,000');
  assert.equal(formatTaka(120000, 'bn'), '৳১,২০,০০০');
});

test('times and dates read naturally', () => {
  const at = (iso) => new Date(iso);
  assert.equal(formatTime(at('2027-01-02T03:00:00Z'), 'en'), '9:00 AM');
  assert.equal(formatTime(at('2027-01-02T03:00:00Z'), 'bn'), 'সকাল ৯টা');
  assert.equal(formatTime(at('2027-01-02T11:30:00Z'), 'bn'), 'বিকাল ৫:৩০');
  assert.equal(formatTime(at('2027-01-02T03:05:00Z'), 'bn'), 'সকাল ৯:০৫');
  assert.equal(formatTime(at('2027-01-01T18:00:00Z'), 'bn'), 'রাত ১২টা');
  assert.equal(formatDay(at('2027-01-02T03:00:00Z'), 'en'), 'Saturday 2 January');
  assert.equal(formatDay(at('2027-01-02T03:00:00Z'), 'bn'), 'শনিবার ২ জানুয়ারি');
  assert.deepEqual(pillParts(at('2027-09-02T03:00:00Z'), 'en'), { day: '02', month: 'SEP' });
});

test('names join the way each language does', () => {
  assert.equal(formatList(['You'], 'en'), 'You');
  assert.equal(formatList(['You', 'Rafi', 'Nadia'], 'en'), 'You, Rafi and Nadia');
  assert.equal(formatList(['আপনি', 'রাফি'], 'bn'), 'আপনি এবং রাফি');
});
