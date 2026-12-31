import { describe, expect, it } from 'vitest';
import { byDay, daysOf, firstDay, monthDays, monthOf } from '../src/data/calendar';
import { dayIndex, dayToDate } from '../src/data/dhaka';
import { dhaka } from './fake-phone';

const day = (date: string) => dayIndex(dhaka(`${date} 12:00`));
const at = (time: string) => new Date(dhaka(time)).toISOString();

describe('calendar', () => {
  it('shows whole weeks from Saturday to Friday', () => {
    const month = monthOf(day('2027-01-15'));
    const days = monthDays(month);
    expect(firstDay(month)).toBe(day('2027-01-01'));
    expect([days[0], days.at(-1)]).toEqual([day('2026-12-26'), day('2027-01-29') + 7]);
    expect(days.length % 7).toBe(0);
    expect(dayToDate(days[0]!).getUTCDay()).toBe(6);
  });
  it('covers every month of three years without a gap', () => {
    for (let month = monthOf(day('2026-01-01')); month < monthOf(day('2029-01-01')); month++) {
      const days = monthDays(month);
      expect(days).toContain(firstDay(month));
      expect(days).toContain(firstDay(month + 1) - 1);
      expect(days.length).toBeLessThanOrEqual(42);
    }
  });
  it('keeps a late evening on one day, and a three-day event on three', () => {
    expect(daysOf({ startsAt: at('2027-01-08 20:00'), endsAt: at('2027-01-09 01:00') })).toEqual([day('2027-01-08'), day('2027-01-08')]);
    const days = byDay([{ startsAt: at('2027-01-08 09:00'), endsAt: at('2027-01-10 17:00') }]);
    expect([...days.keys()]).toEqual([day('2027-01-08'), day('2027-01-09'), day('2027-01-10')]);
  });
  it('is not filled by a wrong end date', () => {
    expect(byDay([{ startsAt: at('2027-01-08 09:00'), endsAt: at('2099-01-10 17:00') }]).size).toBe(61);
  });
});
