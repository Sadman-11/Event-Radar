/** Bangladesh is UTC+6 all year, so plain sums are exact, whatever time zone the device is in. */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const DHAKA_TIME_ZONE = 'Asia/Dhaka';
export const DHAKA_OFFSET = 6 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO time to the values that date and time inputs expect. */
export function toInputs(iso: string): { date: string; time: string } {
  const d = new Date(Date.parse(iso) + DHAKA_OFFSET);
  return {
    date: `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

/** Input values to an ISO time in UTC, or null while either one is missing. */
export function fromInputs(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return null;
  const t = Date.parse(`${date}T${time.slice(0, 5)}:00+06:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}
