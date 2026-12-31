import { DAY, DHAKA_OFFSET, MINUTE } from '../time';

export { DAY, DHAKA_TIME_ZONE, HOUR, MINUTE } from '../time';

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
