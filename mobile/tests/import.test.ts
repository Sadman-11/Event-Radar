import { describe, expect, it } from 'vitest';
import { findLinks, importEvent, type ImportResult } from '../src/import';
import { readPage } from '../src/import/read-page';
import { readText } from '../src/import/read-text';

/** 31 December 2026, 10 AM in Dhaka. */
const NOW = Date.parse('2026-12-31T04:00:00Z');
const read = (text: string) => readText(text, NOW);
const when = (text: string) => {
  const { date, time } = read(text);
  return [date, time];
};

describe('dates in a post', () => {
  it.each([
    ['10 January 2027, 6:30 PM', '2027-01-10', '18:30'],
    ['10th Jan at 6pm', '2027-01-10', '18:00'],
    ['Sunday, January 10, 2027 at 6:30 PM', '2027-01-10', '18:30'],
    ['Jan. 10, 9 a.m.', '2027-01-10', '09:00'],
    ['2027-01-10 18:30', '2027-01-10', '18:30'],
    ['10/01/2027 18:30', '2027-01-10', '18:30'],
    ['10.01.2027, 10.30 AM', '2027-01-10', '10:30'],
    ['01/25/2027 noon', '2027-01-25', '12:00'],
    ['6th & 7th February, 2027 from 9 AM', '2027-02-06', '09:00'],
    ['6-7 February 2027', '2027-02-06', undefined],
    ['February 6–7, 2027', '2027-02-06', undefined],
    ['১০ জানুয়ারি ২০২৭, সন্ধ্যা ৬টা', '2027-01-10', '18:00'],
    ['১০ই জানুয়ারি বিকাল ৩:৩০', '2027-01-10', '15:30'],
    ['৫ ফেব্রুয়ারি সকাল ১০টায়', '2027-02-05', '10:00'],
    ['৫ মে দুপুর ২টা', '2027-05-05', '14:00'],
    ['৫ মে রাত ৮টা', '2027-05-05', '20:00'],
  ])('%s', (text, date, time) => expect(when(`Campus event\n${text}`)).toEqual([date, time]));

  it('reads the same Bangla letters stored either way', () => {
    const text = 'ক্যাম্পাস আয়োজন\n১০ জানুয়ারি ২০২৭';
    expect(read(text.normalize('NFC')).date).toBe('2027-01-10');
    expect(read(text.normalize('NFD')).date).toBe('2027-01-10');
  });

  it('puts a date without a year after the day the post was written', () => {
    expect(readText('Meetup\n30 December', NOW).date).toBe('2027-12-30');
    expect(readText('Meetup\n30 December', NOW, Date.parse('2026-12-20T00:00:00Z')).date).toBe('2026-12-30');
  });

  it('finds the last day to register, and nothing that only looks like it', () => {
    const closes = (line: string) => read(`Code sprint\nDate: 28 January 2027, 9 AM\n${line}`).registerBy;
    const day = (n: number) => `2027-01-${n}T17:59:00.000Z`;
    for (const line of ['Register by 12 January', 'Registration deadline: 12 January 2027', 'Registration closes on 12 January.', 'Last date of registration: 12 January', 'Registration open till 12 January', 'Deadline: 12 January', 'Apply before 12 January', 'রেজিস্ট্রেশনের শেষ তারিখ: ১২ জানুয়ারি'])
      expect(closes(line), line).toBe(day(12));
    expect(closes('Registration closes 12 January, 6 PM')).toBe('2027-01-12T12:00:00.000Z');
    for (const line of ['Early bird registration ends 12 January', 'Registration opens 12 January', 'Registration: 5 January to 12 January', 'Registration from 5 January until 12 January', 'Project submission deadline: 12 January', 'Registration fee 200', 'Register by 30 January'])
      expect(closes(line), line).toBeUndefined();
  });
  it('never takes a deadline for the event', () => {
    expect(when('Code sprint\nRegister by 3 January. The sprint is on 18 January at 9 AM.')).toEqual(['2027-01-18', '09:00']);
    expect(when('Code sprint\nRegistration deadline: 3 January 2027, 11:59 PM')).toEqual([undefined, undefined]);
    expect(when('কোড স্প্রিন্ট\nরেজিস্ট্রেশনের শেষ তারিখ: ৩ জানুয়ারি\nতারিখ: ১৮ জানুয়ারি')).toEqual(['2027-01-18', undefined]);
  });

  it('leaves impossible and vague dates empty', () => {
    expect(when('Meetup\n31 February 2027')).toEqual([undefined, undefined]);
    expect(read('Meetup tomorrow evening').date).toBeUndefined();
    expect(read('Season of music, মেলা ৫ দিন').date).toBeUndefined();
    expect(read('A party at রাত ১২টা, 5 January').time).toBeUndefined();
  });
});

describe('times', () => {
  it.each([
    ['5 January, 3 PM - 6 PM', '15:00', '2027-01-05T12:00:00.000Z'],
    ['5 January, 6–9 PM', '18:00', '2027-01-05T15:00:00.000Z'],
    ['5 January, 11 to 2 PM', '11:00', '2027-01-05T08:00:00.000Z'],
    ['5 January, 10:00 – 16:30', '10:00', '2027-01-05T10:30:00.000Z'],
    ['5 January, 9 PM to 1 AM', '21:00', '2027-01-05T19:00:00.000Z'],
    ['৫ জানুয়ারি, সকাল ১০টা থেকে বিকাল ৪টা', '10:00', '2027-01-05T10:00:00.000Z'],
    ['৫ জানুয়ারি, সকাল ১০টা - ৪টা', '10:00', '2027-01-05T10:00:00.000Z'],
  ])('%s', (text, time, endsAt) => expect(read(`Meetup\n${text}`)).toMatchObject({ time, endsAt }));

  it('finds a time on its own line, after the date or with a label', () => {
    expect(when('Workshop\nDate: 5 January 2027\nBring a laptop\nTime: 4 PM')).toEqual(['2027-01-05', '16:00']);
    expect(when('Workshop\nDate:\n5 January 2027\nTime:\n4 PM')).toEqual(['2027-01-05', '16:00']);
  });
});

describe('whole posts', () => {
  it('a LinkedIn post with styled letters and emoji labels', () => {
    const post = '🚀 𝗢𝗽𝗲𝗻 𝗛𝗮𝗿𝗱𝘄𝗮𝗿𝗲 𝗗𝗮𝘆 is here! 🚀\n\nBuild something with your team.\n\n📅 𝗗𝗮𝘁𝗲: 16 January 2027 ⏰ 9:00 AM – 5:00 PM\n📍 𝗩𝗲𝗻𝘂𝗲: Room 402, Sample University, Dhaka\n🔗 Register by 12 January: https://example.com/form\n#hardware #dhaka';
    expect(read(post)).toEqual({ title: 'Open Hardware Day is here!', date: '2027-01-16', time: '09:00', endsAt: '2027-01-16T11:00:00.000Z', place: 'Room 402, Sample University, Dhaka', registerUrl: 'https://example.com/form', registerBy: '2027-01-12T17:59:00.000Z' });
  });
  it('a Bangla post', () => {
    const post = 'ওয়েবে বাংলা মিটআপ\nসবাইকে আমন্ত্রণ।\nতারিখ: ১৫ জানুয়ারি ২০২৭, শুক্রবার\nসময়: বিকাল ৫:৩০\nস্থান: রোড ১১, বনানী, ঢাকা'.normalize('NFKC');
    expect(read(post)).toEqual({ title: 'ওয়েবে বাংলা মিটআপ'.normalize('NFKC'), date: '2027-01-15', time: '17:30', place: 'রোড ১১, বনানী, ঢাকা'.normalize('NFKC') });
  });
  it('one line split by bars', () => {
    expect(read('Photo walk | Date: 8 January | Time: 3 PM | Venue: River gate')).toEqual({ title: 'Photo walk', date: '2027-01-08', time: '15:00', place: 'River gate' });
  });
});

const page = (data: unknown, title = 'Sample meetup · Luma') =>
  `<html><head><title>${title}</title><meta property="og:title" content="${title}"/><script type="application/ld+json">${JSON.stringify(data)}</script></head></html>`;
const EVENT = {
  '@context': 'https://schema.org', '@type': 'Event', name: 'Sample &amp; friends meetup', startDate: '2027-01-10T18:30:00.000+06:00', endDate: '2027-01-10T21:00:00.000+06:00',
  eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  location: { '@type': 'Place', name: 'Road 27', address: { '@type': 'PostalAddress', streetAddress: 'Road 27', addressLocality: 'Dhaka' } }, description: 'Bring a friend.',
};

describe('pages', () => {
  it('an event block gives exact details', () => {
    expect(readPage(page(EVENT), NOW)).toEqual({ exact: true, found: { title: 'Sample & friends meetup', date: '2027-01-10', time: '18:30', endsAt: '2027-01-10T15:00:00.000Z', place: 'Road 27, Dhaka', note: 'Bring a friend.' } });
  });
  it('turns another time zone into Dhaka time, and no time zone means Dhaka', () => {
    expect(readPage(page({ ...EVENT, startDate: '2027-01-10T20:00:00Z' }), NOW)?.found).toMatchObject({ date: '2027-01-11', time: '02:00' });
    expect(readPage(page({ ...EVENT, startDate: '2027-01-10T20:00' }), NOW)?.found).toMatchObject({ date: '2027-01-10', time: '20:00' });
    expect(readPage(page({ ...EVENT, startDate: '2027-01-10' }), NOW)?.found.time).toBeUndefined();
  });
  it('online, hidden address, cancelled, and events inside a graph', () => {
    const online = readPage(page({ '@graph': [{ '@type': 'WebPage' }, { ...EVENT, '@type': ['EducationEvent'], location: { '@type': 'VirtualLocation', url: 'https://example.com' }, eventStatus: 'https://schema.org/EventCancelled' }] }), NOW);
    expect(online?.found).toMatchObject({ online: true, cancelled: true });
    expect(readPage(page({ ...EVENT, location: { '@type': 'Place', name: 'Register to See Address', address: { addressLocality: 'Dhaka' } } }), NOW)?.found.place).toBe('Dhaka');
  });
  it('a LinkedIn post is read from its full text, counted from the day it was posted', () => {
    const html = page({ '@type': 'SocialMediaPosting', datePublished: '2026-12-01T00:00:00Z', headline: 'x', articleBody: 'Code sprint\nDate: 20 December, 9 AM\nVenue: Lab 2' }, 'Someone on LinkedIn: Code sprint');
    expect(readPage(html, NOW)).toMatchObject({ exact: false, found: { title: 'Code sprint', date: '2026-12-20', time: '09:00', place: 'Lab 2' } });
  });
  it('falls back to the link preview, and gives up on a sign-in page', () => {
    expect(readPage('<title>x</title><meta content="Photo walk | Facebook" property="og:title"><meta property="og:description" content="Event on Friday, January 8 2027 at 3 PM">', NOW)?.found).toMatchObject({ title: 'Photo walk', date: '2027-01-08', time: '15:00' });
    for (const wall of ['Log in to Facebook', 'Log into Facebook', 'Facebook', 'Sign Up | LinkedIn', 'Just a moment...']) expect(readPage(`<title>${wall}</title>`, NOW)).toBeNull();
  });
  it('survives broken data', () => {
    expect(readPage('<script type="application/ld+json">{oops</script>', NOW)).toBeNull();
    expect(readPage(page({ ...EVENT, startDate: 'soon' }), NOW)?.exact).toBe(false);
  });
});

describe('importEvent', () => {
  const run = (input: string, html: string | null | Error = null): Promise<ImportResult> =>
    importEvent(input, NOW, async () => {
      if (html instanceof Error) throw html;
      return html;
    });

  it('finds the link inside shared text', () => {
    expect(findLinks('Join me: https://luma.com/abc123. See you')).toEqual(['https://luma.com/abc123']);
    expect(findLinks('luma.com/abc123')).toEqual(['https://luma.com/abc123']);
    expect(findLinks('http://example.com/a?b=1)')).toEqual(['https://example.com/a?b=1']);
    expect(findLinks('mail me at a@luma.com/x or nothing')).toEqual([]);
  });
  it('a link that opens', async () => {
    expect(await run('Check this out https://luma.com/abc123', page(EVENT))).toMatchObject({ ok: true, missing: [], found: { title: 'Sample & friends meetup', url: 'https://luma.com/abc123' } });
  });
  it('a link that is closed or does not open', async () => {
    expect(await run('https://www.facebook.com/events/1', null)).toEqual({ ok: false, reason: 'closed' });
    expect(await run('https://www.facebook.com/events/1', '<title>Log in to Facebook</title>')).toEqual({ ok: false, reason: 'closed' });
    expect(await run('Check this out https://luma.com/abc123', new Error('timeout'))).toEqual({ ok: false, reason: 'unreachable' });
  });
  it('uses the pasted text when the link does not open', async () => {
    expect(await run('Photo walk\nDate: 8 January, 3 PM\nhttps://luma.com/abc123', new Error('timeout'))).toMatchObject({ ok: true, missing: ['place'], found: { title: 'Photo walk', date: '2027-01-08', url: 'https://luma.com/abc123' } });
  });
  it('tells the registration link from the event page', async () => {
    const post = 'Campus CTF 2027\nDate: 22 January, 10 AM\nVenue: Main auditorium\nDetails: https://www.facebook.com/events/1\nRegistration link:\nhttps://ctf.example.com/register';
    expect(await run(post, null)).toMatchObject({ ok: true, missing: [], found: { title: 'Campus CTF 2027', url: 'https://www.facebook.com/events/1', registerUrl: 'https://ctf.example.com/register' } });
    const only = await run('ক্যাম্পাস হ্যাকাথন\nতারিখ: ২২ জানুয়ারি, সকাল ১০টা\nরেজিস্ট্রেশন করুন: https://hack.example.com', new Error('must not be opened'));
    expect(only).toMatchObject({ ok: true, found: { registerUrl: 'https://hack.example.com' } });
    expect(only.ok && only.found.url).toBeUndefined();
    expect(readText('Hackathon\n22 January\nhttps://forms.gle/abc', NOW).registerUrl).toBe('https://forms.gle/abc');
    expect(readText('Photo walk\n22 January\nhttps://example.com/map', NOW).registerUrl).toBeUndefined();
  });
  it('opens the registration page when there is nothing else to read', async () => {
    expect(await run('Register now! https://hack.example.com', page(EVENT))).toMatchObject({ ok: true, found: { title: 'Sample & friends meetup', date: '2027-01-10', registerUrl: 'https://hack.example.com' } });
  });
  it('says so when the text holds no event', async () => {
    expect(await run('hello there everyone')).toEqual({ ok: false, reason: 'nothing' });
    expect(await run('   ')).toEqual({ ok: false, reason: 'nothing' });
  });
  it('keeps the note short when there is a link', async () => {
    const r = await run('https://luma.com/abc123', page({ ...EVENT, description: 'word '.repeat(500) }));
    expect(r.ok && r.found.note!.length).toBeLessThanOrEqual(301);
  });
});
