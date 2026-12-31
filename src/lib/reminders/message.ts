import { fill, getMessages, href, type Locale } from '@/i18n';
import { notifyText } from '@/i18n/notify';
import type { ItemKind } from '@shared/types';
import { formatDay, formatTime } from '@/lib/format';
import { changeText, reminderText } from '@shared/reminders/text';

/** One row from claim_reminders() in the database. */
export interface Claimed {
  id: string;
  kind: 'reminder' | 'moved' | 'cancelled' | 'approved' | 'rejected' | 'new_event';
  channel: 'push' | 'email';
  offset_minutes: number;
  attempts: number;
  locale: Locale;
  email: string | null;
  unsubscribe_token: string;
  subscriptions: { id: string; endpoint: string; p256dh: string; auth: string }[];
  title: string;
  slug: string | null;
  starts_at: string | Date;
  previous_starts_at: string | Date | null;
  all_day: boolean;
  place: string | null;
  city: string | null;
  online: boolean;
  date_kind: ItemKind | null;
  /** Why an event was not accepted, or for `new_event` the name of the host. */
  note: string | null;
}

export interface Message {
  title: string;
  body: string;
  /** A path on the site. */
  path: string;
}

export function toMessage(row: Claimed, at: number): Message {
  const { locale } = row;
  const startsAt = new Date(row.starts_at).getTime();
  const path = href(locale, row.slug ? `/e/${row.slug}` : '/me');
  if (row.kind === 'approved' || row.kind === 'rejected') return { title: row.title, body: fill(notifyText[locale].review[row.kind], { reason: row.note ?? '' }), path };
  if (row.kind === 'new_event') {
    const start = new Date(startsAt);
    const when = row.all_day ? formatDay(start, locale) : `${formatDay(start, locale)}, ${formatTime(start, locale)}`;
    return { title: row.title, body: fill(notifyText[locale].newEvent, { host: row.note ?? '', when }), path };
  }
  if (row.kind !== 'reminder') {
    const before = row.previous_starts_at ? new Date(row.previous_starts_at).getTime() : undefined;
    return { ...changeText({ title: row.title, change: row.kind, startsAt, allDay: row.all_day, ...(before && before !== startsAt ? { before } : {}) }, locale), path };
  }
  const m = getMessages(locale);
  // A city that moderators added comes without its name, so its address stands in: `coxs-bazar` is "Coxs Bazar".
  const city = row.city ? ((m.cities as Record<string, string>)[row.city] ?? row.city.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) => (dash ? ' ' : '') + letter.toUpperCase())) : '';
  const place = row.online ? m.event.online : [row.place, row.place?.includes(city) ? '' : city].filter(Boolean).join(', ');
  return { ...reminderText({ kind: row.date_kind ?? 'event', title: row.title, startsAt, fireAt: at, allDay: row.all_day, ...(place ? { place } : {}) }, locale), path };
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Plain on purpose: one line of news, one button, and a way to stop. */
export function toMail(row: Claimed, at: number, site: string): Mail {
  const { title, body, path } = toMessage(row, at);
  const t = notifyText[row.locale].mail;
  const stop = `${site}${href(row.locale, `/unsubscribe?t=${row.unsubscribe_token}`)}`;
  const link = site + path;
  const why = row.kind === 'new_event' ? fill(t.whyFollow, { host: row.note ?? '' }) : t.why;
  const lang = /[\u0980-\u09ff]/.test(title) ? 'bn' : row.locale;
  return {
    to: row.email ?? '',
    subject: `${title.replace(/\s+/g, ' ')}: ${body}`.slice(0, 180),
    text: `${title}\n${body}\n\n${t.open}: ${link}\n\n${why}\n${t.stop}: ${stop}\n`,
    html: `<!doctype html><html lang="${row.locale}"><body style="margin:0;background:#e8f2fe;padding:24px 12px;font-family:Arial,'Noto Sans Bengali',sans-serif;color:#000">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:28px"><tr><td style="padding:28px">
<h1 lang="${lang}" style="margin:0 0 10px;font-size:26px;line-height:1.25">${escape(title)}</h1>
<p style="margin:0 0 24px;font-size:18px;line-height:1.5">${escape(body)}</p>
<a href="${escape(link)}" style="display:inline-block;background:#654bfe;color:#fff;text-decoration:none;font-weight:bold;font-size:16px;padding:15px 26px;border-radius:99px">${escape(t.open)}</a>
</td></tr></table><p style="max-width:520px;margin:18px auto 0;font-size:14px;line-height:1.5;color:#565b66">${escape(why)} <a href="${escape(stop)}" style="color:#565b66">${escape(t.stop)}</a></p></td></tr></table></body></html>`,
    headers: { 'List-Unsubscribe': `<${site}/api/unsubscribe?t=${row.unsubscribe_token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}
