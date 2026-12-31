import assert from 'node:assert/strict';
import { test } from 'node:test';
import './alias.mjs';

const rules = await import('../src/lib/date-rules.ts');
const { readDateForm } = await import('../src/lib/date-input.ts');
const { datesText } = await import('../src/i18n/dates.ts');
const { addDays, isWeekend, weekday } = await import('../src/lib/format.ts');

/** A time in Dhaka. */
const at = (day, time) => new Date(`${day}T${time}:00+06:00`).toISOString();
/** Thursday 31 December 2026, noon. The week ends the next day. */
const now = new Date(at('2026-12-31', '12:00'));
const item = (id, day, time, change = {}) => ({ id, startsAt: at(day, time), endsAt: null, ...change });
const ids = (list) => list.map((i) => i.id);

test('a date without an end stays for an hour, and an assignment is over at its deadline', () => {
  const start = Date.parse(at('2026-12-31', '11:30'));
  assert.equal(rules.overAt({ ...item('x', '2026-12-31', '11:30'), kind: 'exam' }), start + 3_600_000);
  assert.equal(rules.overAt({ ...item('x', '2026-12-31', '11:30'), kind: 'assignment' }), start);
  assert.equal(rules.overAt(item('x', '2026-12-31', '11:30', { endsAt: at('2026-12-31', '14:00') })), Date.parse(at('2026-12-31', '14:00')));
});

test('dates fall into today, tomorrow, this week, later and past', () => {
  const g = rules.groupByDay([
    item('later', '2027-01-02', '09:00'),
    item('tomorrow', '2027-01-01', '00:00'),
    item('running late', '2026-12-31', '11:30', { kind: 'quiz' }),
    item('handed in', '2026-12-31', '11:30', { kind: 'assignment' }),
    item('tonight', '2026-12-31', '23:59'),
    item('trip', '2026-12-29', '09:00', { endsAt: at('2027-01-03', '09:00') }),
    item('older', '2026-12-20', '09:00'),
  ], now);
  assert.deepEqual(ids(g.today), ['trip', 'running late', 'tonight']);
  assert.deepEqual(ids(g.tomorrow), ['tomorrow']);
  assert.deepEqual(ids(g.week), []);
  assert.deepEqual(ids(g.later), ['later']);
  assert.deepEqual(ids(g.past), ['handed in', 'older']);
  // On a Saturday the week is still ahead.
  const saturday = rules.groupByDay([item('friday', '2027-01-08', '09:00'), item('next week', '2027-01-09', '09:00')], new Date(at('2027-01-02', '08:00')));
  assert.deepEqual([ids(saturday.week), ids(saturday.later)], [['friday'], ['next week']]);
});

test('the month is whole weeks from Saturday to Friday', () => {
  for (const month of ['2026-12', '2027-01', '2027-02', '2028-02', '2027-05']) {
    const weeks = rules.monthWeeks(month);
    const days = weeks.flat();
    for (const week of weeks) {
      assert.equal(week.length, 7);
      assert.equal(weekday(week[0]), 6, month);
      assert.ok(isWeekend(week[0]) && isWeekend(week[6]) && !isWeekend(week[1]));
      assert.ok(week.some((d) => d.startsWith(month)), `${month} has no empty week`);
    }
    assert.ok(days.includes(`${month}-01`) && days.includes(addDays(`${rules.addMonths(month, 1)}-01`, -1)), month);
  }
  assert.equal(rules.weekStart('2027-01-01'), '2026-12-26');
  assert.equal(rules.weekStart('2027-01-02'), '2027-01-02');
});

test('something is on every day it lasts, but a late evening is one day', () => {
  const days = ['2027-01-01', '2027-01-02', '2027-01-03'];
  const on = rules.onDays([
    item('early', '2027-01-02', '08:00'),
    item('hackathon', '2027-01-01', '09:00', { endsAt: at('2027-01-02', '17:00') }),
    item('concert', '2027-01-02', '20:00', { endsAt: at('2027-01-03', '01:00') }),
    item('all day', '2027-01-03', '00:00', { endsAt: at('2027-01-04', '00:00') }),
    item('elsewhere', '2027-02-01', '09:00'),
  ], days);
  assert.deepEqual(days.map((d) => ids(on.get(d))), [['hackathon'], ['hackathon', 'early', 'concert'], ['all day']]);
});

test('the calendar reads its address and ignores nonsense', () => {
  const today = '2026-12-31';
  const plain = { month: '2026-12', day: today, whole: false, ours: false };
  for (const query of [{}, { month: '2026-12' }, { month: '2027-13' }, { day: '2027-02-30' }, { day: '2399-01-01' }, { month: '1999-01' }, { day: ['2027-01-01', 'x'] }, { month: 'x', view: 'x', show: 'x' }])
    assert.deepEqual(rules.parseCalendar(query, today), plain, JSON.stringify(query));
  assert.deepEqual(rules.parseCalendar({ month: '2027-01' }, today), { ...plain, month: '2027-01', day: '2027-01-01' });
  assert.equal(rules.parseCalendar({ month: '2027-03', day: '2027-01-10' }, today).month, '2027-01', 'the day decides');
  assert.equal(rules.calendarPath(plain, today), '/calendar');
  for (const query of ['?month=2027-01&day=2027-01-10', '?month=2027-02&day=2027-02-01&view=month&show=ours', '?show=ours'])
    assert.equal(rules.calendarPath(rules.parseCalendar(Object.fromEntries(new URLSearchParams(query)), today), today), `/calendar${query}`);
  assert.ok(rules.inReach('2028-12', today) && !rules.inReach('2029-01', today) && !rules.inReach('2024-11', today), 'two years each way');
  assert.equal(rules.monthName('2027-01', 'en'), 'January 2027');
  assert.equal(rules.monthName('2027-01', 'bn'), 'জানুয়ারি ২০২৭');
});

const form = (change = {}) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ kind: 'exam', title: 'CSE 246 midterm', date: '2027-01-06', time: '09:00', ...change })) for (const one of [v].flat()) data.append(k, String(one));
  return data;
};
const mistakes = (change) => readDateForm(form(change), now).errors;

test('a private date is read as it was typed', () => {
  const { ok, values } = readDateForm(form({ title: '  CSE  246 \n midterm ', place: ' Room 402 ', note: 'One\r\nTwo', endTime: '11:00', offsets: [1440, 0, 0] }), now);
  assert.ok(ok);
  assert.deepEqual(values, { kind: 'exam', title: 'CSE 246 midterm', startsAt: at('2027-01-06', '09:00'), endsAt: at('2027-01-06', '11:00'), place: 'Room 402', note: 'One\nTwo', offsets: [1440, 0] });
  assert.deepEqual(readDateForm(form(), now).values.offsets, [], 'no reminder chosen means none');
  assert.equal(readDateForm(form({ endDate: '2027-01-08' }), now).values.endsAt, at('2027-01-08', '23:59'), 'a last day runs until night');
  assert.equal(readDateForm(form({ kind: 'assignment', endTime: '08:00' }), now).values.endsAt, null, 'a deadline has no end');
  assert.equal(readDateForm(form({ kind: 'nonsense' }), now).values.kind, 'personal');
});

test('every mistake is named next to its field', () => {
  assert.deepEqual(mistakes({ title: ' ', date: '', time: '' }), { title: 'needTitle', date: 'needDate', time: 'needTime' });
  assert.deepEqual(mistakes({ date: '2027-02-30' }), { date: 'needDate' });
  assert.deepEqual(mistakes({ time: '25:00' }), { time: 'needTime' });
  assert.deepEqual(mistakes({ date: '2026-12-30' }), { date: 'past' });
  assert.deepEqual(mistakes({ date: '2026-12-31', time: '11:00' }), { time: 'past' });
  assert.deepEqual(mistakes({ endTime: '08:00' }), { end: 'badEnd' });
  assert.deepEqual(mistakes({ endDate: '2027-01-05' }), { end: 'badEnd' });
  assert.deepEqual(mistakes({ title: 'x'.repeat(201), place: 'x'.repeat(161), note: 'x'.repeat(4001) }), { title: 'tooLong', place: 'tooLong', note: 'tooLong' });
});

test('an old date can still get a new note, but not a new time in the past', () => {
  const was = at('2026-12-20', '09:00');
  assert.ok(readDateForm(form({ date: '2026-12-20', time: '09:00', note: 'Went well', was }), now).ok);
  assert.deepEqual(mistakes({ date: '2026-12-21', time: '09:00', was }), { date: 'past' });
});

test('the form shows a saved date the way it was typed', () => {
  const base = { startsAt: at('2027-01-06', '09:00') };
  assert.deepEqual(rules.formValues({ ...base, endsAt: null }), { date: '2027-01-06', time: '09:00', endDate: '', endTime: '' });
  assert.deepEqual(rules.formValues({ ...base, endsAt: at('2027-01-06', '11:00') }), { date: '2027-01-06', time: '09:00', endDate: '', endTime: '11:00' });
  assert.deepEqual(rules.formValues({ ...base, endsAt: at('2027-01-08', '23:59') }), { date: '2027-01-06', time: '09:00', endDate: '2027-01-08', endTime: '23:59' });
});

test('both languages fill in the same blanks', () => {
  const flat = (o, path = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[`${path}${k}`, v]] : flat(v, `${path}${k}.`)));
  const blanks = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  const bn = new Map(flat(datesText.bn));
  for (const [key, text] of flat(datesText.en)) {
    assert.deepEqual(blanks(bn.get(key)), blanks(text), key);
    assert.match(bn.get(key), /[\u0980-\u09ff]/, key);
  }
});
