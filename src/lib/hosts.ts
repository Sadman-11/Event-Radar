import { toInputs } from '@shared/time';
import { slugWords } from './events/draft';

/** The address wished for a new host. A Bangla name has no Latin letters, so it gets `host-` and random letters. The database numbers a taken one. */
export function hostAddress(name: string, random: string): string {
  const words = slugWords(name);
  return words.length >= 3 ? words : `host-${random}`;
}

export interface Guest {
  name: string | null;
  joined_at: string;
}

/** A spreadsheet would run a cell that starts like a formula, so it gets an apostrophe in front. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

/** For spreadsheets: a byte order mark so Bangla opens right, every cell quoted, times in Dhaka. */
export function guestCsv(header: [string, string], unnamed: string, guests: Guest[]): string {
  const rows = guests.map((g) => {
    const at = toInputs(g.joined_at);
    return [g.name ?? unnamed, `${at.date} ${at.time}`];
  });
  return '\ufeff' + [header, ...rows].map((r) => r.map(cell).join(',') + '\r\n').join('');
}
