/** Asia/Dhaka is UTC+6 all year, so plain arithmetic is exact. */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DHAKA_TIME_ZONE = 'Asia/Dhaka';
const DHAKA_OFFSET = 6 * HOUR;

/** Days since 1 January 1970 on the Dhaka calendar. */
export function dhakaDay(at: number): number {
  return Math.floor((at + DHAKA_OFFSET) / DAY);
}

/** The moment that Dhaka day began. */
export function dhakaMidnight(at: number): number {
  return dhakaDay(at) * DAY - DHAKA_OFFSET;
}

export function dhakaClock(at: number): { hour: number; minute: number } {
  const minutes = Math.floor((at - dhakaMidnight(at)) / MINUTE);
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 };
}
