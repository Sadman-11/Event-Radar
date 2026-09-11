import { Event } from '@/types/event';

function formatIcsTimestamp(isoString: string): string {
  const date = new Date(isoString);
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export function generateEventIcs(event: Event): string {
  const dtStamp = formatIcsTimestamp(new Date().toISOString());
  const dtStart = formatIcsTimestamp(event.start_time_utc);
  const dtEnd = formatIcsTimestamp(event.end_time_utc);
  const location =
    event.format === 'virtual'
      ? 'Virtual Event'
      : event.location
      ? `${event.location.venue_name ? event.location.venue_name + ', ' : ''}${
          event.location.city
        }, ${event.location.country}`
      : 'TBA';

  const description = `${event.description}\n\nEvent Link: ${event.website_url}`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EventRadar//EventRadar Calendar 1.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.slug || event.id}@eventradar.dev`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `URL:${event.website_url}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function generateGoogleCalendarUrl(event: Event): string {
  const dtStart = formatIcsTimestamp(event.start_time_utc);
  const dtEnd = formatIcsTimestamp(event.end_time_utc);
  const location =
    event.format === 'virtual'
      ? 'Virtual'
      : event.location
      ? `${event.location.venue_name ? event.location.venue_name + ', ' : ''}${
          event.location.city
        }`
      : '';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${dtStart}/${dtEnd}`,
    details: `${event.description}\n\nOfficial Link: ${event.website_url}`,
    location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function generateOutlookCalendarUrl(event: Event): string {
  const location =
    event.format === 'virtual'
      ? 'Virtual'
      : event.location
      ? `${event.location.venue_name ? event.location.venue_name + ', ' : ''}${
          event.location.city
        }`
      : '';

  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt: event.start_time_utc,
    enddt: event.end_time_utc,
    body: `${event.description}\n\nLink: ${event.website_url}`,
    location,
  });

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
