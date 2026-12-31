import { describe, expect, it } from 'vitest';
import { applyQuietHours, quietWindowAt } from '../src/reminders/quiet-hours';
import { dhaka } from './fake-phone';

const DAYTIME_START = dhaka('2027-01-05 12:00');

describe('quiet hours', () => {
  it.each([
    ['one minute before 11 PM stays', '2027-01-02 22:59', '2027-01-02 22:59'],
    ['exactly 11 PM is quiet', '2027-01-02 23:00', '2027-01-02 22:45'],
    ['midnight belongs to the evening before', '2027-01-03 00:00', '2027-01-02 22:45'],
    ['after midnight goes to the evening before', '2027-01-03 05:30', '2027-01-02 22:45'],
    ['one minute before 7 AM is quiet', '2027-01-03 06:59', '2027-01-02 22:45'],
    ['exactly 7 AM stays', '2027-01-03 07:00', '2027-01-03 07:00'],
    ['midday stays', '2027-01-03 13:00', '2027-01-03 13:00'],
    ['the evening before can be in the previous year', '2027-01-01 02:00', '2026-12-31 22:45'],
  ])('%s', (_name, due, expected) => {
    expect(applyQuietHours(dhaka(due), DAYTIME_START)).toBe(dhaka(expected));
  });

  it.each([
    ['11 PM start, when it starts', '2027-01-02 23:00', '2027-01-02 23:00', '2027-01-02 23:00'],
    ['1 AM start, 2 hours before', '2027-01-02 23:00', '2027-01-03 01:00', '2027-01-02 23:00'],
    ['6:59 AM start, 2 hours before', '2027-01-03 04:59', '2027-01-03 06:59', '2027-01-03 04:59'],
    ['7 AM start is outside the night, so it moves', '2027-01-03 05:00', '2027-01-03 07:00', '2027-01-02 22:45'],
    ['1 AM start, 1 day before is another night, so it moves', '2027-01-02 01:00', '2027-01-03 01:00', '2027-01-01 22:45'],
  ])('event during the night: %s', (_name, due, starts, expected) => {
    expect(applyQuietHours(dhaka(due), dhaka(starts))).toBe(dhaka(expected));
  });

  it('spans 11 PM to 7 AM whichever side of midnight you ask from', () => {
    const night = { start: dhaka('2027-01-02 23:00'), end: dhaka('2027-01-03 07:00') };
    expect(quietWindowAt(dhaka('2027-01-02 23:30'))).toEqual(night);
    expect(quietWindowAt(dhaka('2027-01-03 06:30'))).toEqual(night);
    expect(quietWindowAt(dhaka('2027-01-03 07:00'))).toBeNull();
  });
});
