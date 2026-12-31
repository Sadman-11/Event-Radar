/** Calendars and news feeds as they really arrive: folded, half broken, enormous, or not a feed at all. */
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';
import './alias.mjs';

const { DAYS_AHEAD, feedAddress, MOST, readFeed, toImport } = await import('../src/lib/sources/feed.ts');
const { openFeed } = await import('../src/lib/import/open-link.ts');
const { toMoment, dayNumber } = await import('../src/lib/sources/zone.ts');

/** Thursday 31 December 2026, noon in Dhaka. */
const NOW = Date.parse('2026-12-31T06:00:00Z');
const read = (text, now = NOW) => readFeed(Buffer.isBuffer(text) ? text : Buffer.from(text), now);
const cal = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:KUET clubs', ...events.map((lines, i) => ['BEGIN:VEVENT', ...(/^UID:/m.test(lines) ? [] : [`UID:e${i}@x`]), ...(/^SUMMARY/m.test(lines) ? [] : ['SUMMARY:Robotics night']), lines.trim(), 'END:VEVENT'].join('\r\n')), 'END:VCALENDAR', ''].join('\r\n');
const one = (lines, now) => {
  const feed = read(cal(lines), now);
  return feed.events[0] ? { ...feed.events[0], start: new Date(feed.events[0].start).toISOString(), end: new Date(feed.events[0].end).toISOString() } : feed.skipped;
};
const times = (lines, now) => {
  const e = one(lines, now);
  return [e.start, e.end];
};
const rows = (text, known = {}) => toImport(read(text), known, NOW);

describe('dates in a calendar', () => {
  it('reads UTC, a zone, and a time without a zone as Dhaka', () => {
    assert.deepEqual(times('DTSTART:20270110T030000Z\r\nDTEND:20270110T050000Z'), ['2027-01-10T03:00:00.000Z', '2027-01-10T05:00:00.000Z']);
    assert.deepEqual(times('DTSTART;TZID=Asia/Dhaka:20270110T090000\r\nDTEND;TZID=Asia/Dhaka:20270110T110000'), ['2027-01-10T03:00:00.000Z', '2027-01-10T05:00:00.000Z']);
    assert.deepEqual(times('DTSTART:20270110T090000\r\nDTEND:20270110T110000'), ['2027-01-10T03:00:00.000Z', '2027-01-10T05:00:00.000Z']);
    assert.equal(times('DTSTART;TZID="Bangladesh Standard Time":20270110T090000')[0], '2027-01-10T03:00:00.000Z');
  });
  it('follows New York across the change of clocks', () => {
    const ny = (stamp, now) => times(`DTSTART;TZID=America/New_York:${stamp}`, now)[0];
    assert.equal(ny('20270313T180000'), '2027-03-13T23:00:00.000Z');
    assert.equal(ny('20270314T180000'), '2027-03-14T22:00:00.000Z');
    // 2:30 does not exist that night. It means half an hour after the clocks went forward.
    assert.equal(ny('20270314T023000'), '2027-03-14T07:30:00.000Z');
    // 1:30 happens twice in November. The first one counts.
    assert.equal(ny('20271107T013000', Date.parse('2027-11-01T00:00:00Z')), '2027-11-07T05:30:00.000Z');
    assert.equal(ny('20271107T023000', Date.parse('2027-11-01T00:00:00Z')), '2027-11-07T07:30:00.000Z');
    assert.equal(new Date(toMoment(dayNumber(2027, 4, 4), 90, 'Australia/Lord_Howe')).toISOString(), '2027-04-03T14:30:00.000Z');
  });
  it('gives a whole day its Dhaka day, and leaves out the day after the end', () => {
    assert.deepEqual(times('DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270113'), ['2027-01-09T18:00:00.000Z', '2027-01-12T17:59:00.000Z']);
    for (const end of ['', '\r\nDTEND;VALUE=DATE:20270110', '\r\nDTEND;VALUE=DATE:20270111', '\r\nDURATION:P1D']) assert.deepEqual(times(`DTSTART;VALUE=DATE:20270110${end}`), ['2027-01-09T18:00:00.000Z', '2027-01-10T17:59:00.000Z'], end);
    const [item] = rows(cal('DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270113')).items;
    assert.deepEqual([item.row.all_day, item.row.start_time_utc, item.row.end_time_utc], [true, '2027-01-09T18:00:00.000Z', '2027-01-12T17:59:00.000Z']);
  });
  it('takes a duration, and two hours when nothing says how long it is', () => {
    assert.equal(times('DTSTART:20270110T030000Z\r\nDURATION:PT1H30M')[1], '2027-01-10T04:30:00.000Z');
    assert.equal(times('DTSTART;TZID=America/New_York:20270313T180000\r\nDURATION:P1D')[1], '2027-03-14T22:00:00.000Z');
    for (const end of ['', '\r\nDTEND:20270110T030000Z']) assert.equal(times(`DTSTART:20270110T030000Z${end}`)[1], '2027-01-10T05:00:00.000Z');
  });
  it('skips what cannot be read, and says why', () => {
    for (const bad of ['DTSTART:20270230T090000Z', 'DTSTART:20271301', 'DTSTART:soon', 'DTSTART:20270110T250000', 'DTSTART:20270110T090000Z\r\nDTEND:20270109T090000Z', 'DTSTART;VALUE=DATE:20270110\r\nDTEND:20270110T090000Z', 'DTSTART:20270110T090000Z\r\nDURATION:-PT1H', 'DTSTART:20270110T090000Z\r\nDURATION:P', 'LOCATION:Nowhere'])
      assert.deepEqual(one(bad), { dates: 1 }, bad);
    assert.deepEqual(one('DTSTART;TZID=Mars/Olympus:20270110T090000'), { zone: 1 });
    assert.deepEqual(one('DTSTART:20270110T090000Z\r\nSUMMARY: '), { title: 1 });
    assert.deepEqual(one('DTSTART:20270110T090000Z\r\nUID:'), { id: 1 });
    assert.deepEqual(one('DTSTART:20270110T090000Z\r\nSTATUS:CANCELLED'), { cancelled: 1 });
  });
});

describe('the text of a calendar', () => {
  it('joins folded lines, with either kind of line ending', () => {
    const text = cal('DTSTART:20270110T030000Z\r\nSUMMARY:KUET Bit\r\n Fest\\, 2027\\; day 1\r\nDESCRIPTION:Line one\\nLine\r\n\t two \\\\ three');
    for (const t of [text, text.replace(/\r\n/g, '\n'), `\ufeff${text}`]) {
      const [e] = read(t).events;
      assert.equal(e.title, 'KUET BitFest, 2027; day 1');
      assert.equal(e.note, 'Line one\nLine two \\ three');
    }
  });
  it('puts a Bangla letter back together that was folded in the middle', () => {
    const bytes = Buffer.from('SUMMARY:রোবোটিক্স কর্মশালা');
    const folded = Buffer.concat([bytes.subarray(0, 13), Buffer.from('\r\n '), bytes.subarray(13, 30), Buffer.from('\r\n '), bytes.subarray(30)]);
    const [before, behind] = cal('DTSTART:20270110T030000Z\r\nSUMMARY:@@').split('SUMMARY:@@');
    const feed = read(Buffer.concat([Buffer.from(before), folded, Buffer.from(behind)]));
    assert.equal(feed.events[0].title, 'রোবোটিক্স কর্মশালা'.normalize('NFC'));
    const [item] = toImport(feed, {}, NOW).items;
    assert.equal(item.row.category, 'workshops');
    assert.match(item.slug, /^workshop-[0-9a-f]{8}$/);
  });
  it('is not misled by an alarm, a to-do or a colon inside quotes', () => {
    const e = one('DTSTART:20270110T030000Z\r\nDESCRIPTION;ALTREP="cid:a;b:c":Bring a laptop\r\nBEGIN:VALARM\r\nDESCRIPTION:This is an event reminder\r\nTRIGGER:-PT10M\r\nEND:VALARM\r\nLOCATION:Room 402');
    assert.deepEqual([e.note, e.place], ['Bring a laptop', 'Room 402']);
    assert.equal(read(cal('DTSTART:20270110T030000Z').replaceAll('VEVENT', 'VTODO')).found, 0);
  });
  it('makes plain text of HTML, and keeps the address of a sign-up link', () => {
    const { row } = rows(cal('DTSTART:20270110T030000Z\r\nLOCATION:KUET\\, Fulbarigate\\, Khulna 9203\\, Bangladesh\r\nDESCRIPTION:<p>Hello&nbsp;<b>all</b></p><script>alert(1)</script><a href="https://forms.gle/abc">Register here</a><br>See <a href="https://kuet.ac.bd/fest">https://kuet.ac.bd/fest</a>')).items[0];
    assert.equal(row.description, 'Hello all\nRegister here https://forms.gle/abc\nSee https://kuet.ac.bd/fest');
    assert.deepEqual([row.registration_url, row.website_url], ['https://forms.gle/abc', 'https://kuet.ac.bd/fest']);
    assert.deepEqual([row.city, row.area, row.venue], ['khulna', 'Fulbarigate', 'KUET']);
  });
  it('leaves the city empty when it is not known, and drops links that are not web addresses', () => {
    const { row } = rows(cal('DTSTART:20270110T030000Z\r\nLOCATION:Main hall\r\nURL:javascript:alert(1)')).items[0];
    assert.deepEqual([row.city, row.venue, row.website_url, row.format, row.category], [null, 'Main hall', null, 'in_person', null]);
    const online = rows(cal('DTSTART:20270110T030000Z\r\nLOCATION:https://meet.google.com/abc-defg-hij')).items[0].row;
    assert.deepEqual([online.format, online.venue, online.website_url], ['virtual', null, 'https://meet.google.com/abc-defg-hij']);
  });
  it('never sends the database something it cannot store', () => {
    const long = rows(cal(`DTSTART:20270110T030000Z\r\nSUMMARY:${'😀'.repeat(300)}\r\nDESCRIPTION:a\u0000b${'😀'.repeat(6000)}\r\nLOCATION:${'x'.repeat(5000)}\r\nUID:${'u'.repeat(5000)}`)).items[0];
    assert.ok(long.row.title.length <= 200 && long.row.description.length <= 4000 && long.row.venue.length <= 160 && long.id.length === 64);
    assert.ok(JSON.stringify(long).isWellFormed() && !/\\u0000|\\ud[89a-f]/i.test(JSON.stringify(long)));
  });
});

describe('something that repeats', () => {
  const next = (lines, now) => {
    const e = one(lines, now);
    return e.start ? [e.start, e.id] : e;
  };
  const weekly = 'UID:w@x\r\nDTSTART;TZID=Asia/Dhaka:20260902T180000\r\nDTEND;TZID=Asia/Dhaka:20260902T200000';
  it('gives the next date only, named after its day', () => {
    assert.deepEqual(next(`${weekly}\r\nRRULE:FREQ=WEEKLY;BYDAY=WE`), ['2027-01-06T12:00:00.000Z', 'w@x on 2027-01-06']);
    assert.deepEqual(next(`${weekly}\r\nRRULE:FREQ=WEEKLY`), ['2027-01-06T12:00:00.000Z', 'w@x on 2027-01-06']);
    assert.deepEqual(next(`${weekly}\r\nRRULE:FREQ=DAILY`), ['2026-12-31T12:00:00.000Z', 'w@x on 2026-12-31']);
    assert.deepEqual(next(`${weekly}\r\nRRULE:FREQ=DAILY;INTERVAL=7`), ['2027-01-06T12:00:00.000Z', 'w@x on 2027-01-06']);
    // It is on right now, so today still counts.
    assert.equal(next(`${weekly}\r\nRRULE:FREQ=DAILY`, Date.parse('2026-12-31T13:59:00Z'))[1], 'w@x on 2026-12-31');
    assert.equal(next(`${weekly}\r\nRRULE:FREQ=DAILY`, Date.parse('2026-12-31T14:00:00Z'))[1], 'w@x on 2027-01-01');
  });
  it('counts, stops, and begins its weeks where the rule says', () => {
    const lines = (rule) => `UID:c@x\r\nDTSTART:20261222T090000Z\r\nRRULE:${rule}`;
    // Tuesday 22 December. TU, SU: 22, 27, 29 Dec, 3, 5 Jan.
    assert.equal(next(lines('FREQ=WEEKLY;BYDAY=TU,SU;COUNT=4'))[0], '2027-01-03T09:00:00.000Z');
    assert.deepEqual(next(lines('FREQ=WEEKLY;BYDAY=TU,SU;COUNT=3')), { over: 1 });
    // The example of RFC 5545: every other week, and the day the week begins on changes the answer.
    const wkst = (d) => next(`UID:c@x\r\nDTSTART:20261229T090000Z\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=${d}`)[0];
    assert.deepEqual([wkst('MO'), wkst('SU')], ['2027-01-03T09:00:00.000Z', '2027-01-10T09:00:00.000Z']);
    assert.deepEqual(next(lines('FREQ=DAILY;UNTIL=20261230T235959Z')), { over: 1 });
    assert.equal(next(lines('FREQ=DAILY;UNTIL=20261231'))[0], '2026-12-31T09:00:00.000Z');
    assert.equal(next(lines('FREQ=DAILY;INTERVAL=500'))[0], '2028-05-05T09:00:00.000Z');
  });
  it('keeps its local hour when the clocks change', () => {
    const ny = 'UID:n@x\r\nDTSTART;TZID=America/New_York:20270105T180000\r\nRRULE:FREQ=WEEKLY';
    assert.equal(next(ny, Date.parse('2027-03-08T00:00:00Z'))[0], '2027-03-09T23:00:00.000Z');
    assert.equal(next(ny, Date.parse('2027-03-11T00:00:00Z'))[0], '2027-03-16T22:00:00.000Z');
  });
  it('skips a date that is off, and follows one that moved, without counting it twice', () => {
    const main = `${weekly}\r\nRRULE:FREQ=WEEKLY\r\nEXDATE;TZID=Asia/Dhaka:20270106T180000`;
    const feed = read(cal(main));
    assert.deepEqual([feed.found, feed.events[0].id, feed.cancelled], [1, 'w@x on 2027-01-13', ['w@x on 2027-01-06']]);
    const moved = read(cal(`${weekly}\r\nRRULE:FREQ=WEEKLY`, 'UID:w@x\r\nRECURRENCE-ID;TZID=Asia/Dhaka:20270106T180000\r\nDTSTART;TZID=Asia/Dhaka:20270107T150000\r\nSUMMARY:Moved to Thursday'));
    assert.deepEqual([moved.found, moved.events.length, moved.events[0].id, moved.events[0].title, moved.events[0].series], [1, 1, 'w@x on 2027-01-06', 'Moved to Thursday', 'w@x']);
    const off = read(cal(`${weekly}\r\nRRULE:FREQ=WEEKLY`, 'UID:w@x\r\nRECURRENCE-ID:20270106T120000Z\r\nDTSTART:20270106T120000Z\r\nSTATUS:CANCELLED'));
    assert.deepEqual([off.events[0].id, off.cancelled], ['w@x on 2027-01-13', ['w@x on 2027-01-06']]);
  });
  it('leaves out rules that are not plain, and counts them once', () => {
    for (const rule of ['FREQ=MONTHLY;BYDAY=2TU', 'FREQ=YEARLY', 'FREQ=WEEKLY;BYDAY=1MO', 'FREQ=WEEKLY;BYSETPOS=1', 'FREQ=DAILY;INTERVAL=0', 'FREQ=WEEKLY;BYDAY=TH', 'nonsense']) assert.deepEqual(next(`${weekly}\r\nRRULE:${rule}`), { repeats: 1 }, rule);
    assert.deepEqual(next(`${weekly}\r\nRDATE:20270110T090000Z`), { repeats: 1 });
  });
  it('believes the newest version of the same event', () => {
    const feed = read(cal('UID:s@x\r\nDTSTART:20270110T030000Z\r\nSEQUENCE:2\r\nSUMMARY:New', 'UID:s@x\r\nDTSTART:20270109T030000Z\r\nSEQUENCE:1\r\nSUMMARY:Old'));
    assert.deepEqual([feed.found, feed.events.map((e) => e.title)], [1, ['New']]);
  });
});

describe('news feeds', () => {
  const rss = (...items) => `<?xml version="1.0"?><!DOCTYPE rss><rss version="2.0"><channel><title>Campus &amp; club news</title><link>https://n.example</link>${items.map((i) => `<item>${i}</item>`).join('')}</channel></rss>`;
  const written = '<pubDate>Mon, 28 Dec 2026 10:00:00 +0600</pubDate>';
  it('takes an article only when its own words name a day ahead', () => {
    const feed = read(rss(
      `<title>Robotics workshop on 9 January</title><description><![CDATA[<p>Time: 3 PM to 5 PM</p><p>Venue: BUET, Palashi, Dhaka</p>]]></description><guid isPermaLink="false">a1</guid><link>https://n.example/1</link>${written}`,
      `<title>We won!</title><description>A great day for the team.</description><guid>a2</guid>${written}`,
      `<title>Photos from 12 December 2026</title><guid>a3</guid>${written}`,
      `<title>Registration closes 5 January 2027</title><guid>a4</guid>${written}`,
    ));
    assert.deepEqual([feed.kind, feed.name, feed.found, feed.skipped], ['rss', 'Campus & club news', 4, { noDate: 3 }]);
    const { row, id } = toImport(feed, {}, NOW).items[0];
    assert.deepEqual([id, row.title, row.start_time_utc, row.end_time_utc, row.city, row.area, row.website_url, row.category], ['a1', 'Robotics workshop on 9 January', '2027-01-09T09:00:00.000Z', '2027-01-09T11:00:00.000Z', 'dhaka', 'Palashi', 'https://n.example/1', 'workshops']);
  });
  it('reads a day without a year from when the article was written', () => {
    const april = (more) => read(rss(`<title>Study group on 5 April</title><guid>b</guid>${more}`)).events.map((e) => new Date(e.start).toISOString());
    assert.deepEqual(april('<pubDate>Wed, 04 Mar 2026 10:00:00 GMT</pubDate>'), []);
    assert.deepEqual(april(written), ['2027-04-04T18:00:00.000Z']);
    // Nobody knows which April an undated article means.
    assert.deepEqual(april(''), []);
    assert.equal(read(rss('<title>Study group on 5 April 2027</title><guid>b</guid>')).events.length, 1);
  });
  it('reads Atom, in Bangla', () => {
    const feed = read(`<feed xmlns="http://www.w3.org/2005/Atom"><title>ক্লাব</title><entry><id>tag:x,1</id><title type="text">প্রোগ্রামিং প্রতিযোগিতা &lt;২০২৭></title><link rel="self" href="https://x.example/feed/1"/><link href="https://x.example/1"/><published>2026-12-20T00:00:00Z</published><content type="xhtml"><div xmlns="http://www.w3.org/1999/xhtml"><p>তারিখ: ১৫ জানুয়ারি ২০২৭</p><p>সময়: সকাল ১০টা</p></div></content></entry></feed>`);
    const [e] = feed.events;
    assert.deepEqual([feed.name, e.id, e.url, new Date(e.start).toISOString()], ['ক্লাব', 'tag:x,1', 'https://x.example/1', '2027-01-15T04:00:00.000Z']);
    assert.equal(e.title, 'প্রোগ্রামিং প্রতিযোগিতা <২০২৭>'.normalize('NFC'));
  });
  it('takes the same article once', () => {
    const item = `<title>Hackathon, 9 January 2027</title><guid>same</guid>${written}`;
    const feed = read(rss(item, item));
    assert.deepEqual([feed.found, feed.events.length], [1, 1]);
  });
});

describe('what is not a feed', () => {
  it('is refused: a web page, nothing, a picture, half a file', () => {
    for (const bad of ['', 'hello', '<!doctype html><html><head><title>Events</title></head><body><p>unclosed<br></body></html>', '<html><script>if (a < b) {}</script></html>', '{"items":[]}', '<rss><channel><item><title>x', '<rss><channel></rss></channel>', '<opml version="2.0"></opml>']) assert.equal(read(bad), null, bad);
    assert.equal(read(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])), null);
  });
  it('is refused when it brings entities of its own, and they never unfold', () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "ha"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;">]><rss><channel><item><title>&b;</title></item></channel></rss>`;
    assert.equal(read(bomb), null);
    assert.equal(read('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss><channel><title>&x;</title></channel></rss>'), null);
    const feed = read('<rss><channel><title>&b;&amp;lt;</title></channel></rss>');
    assert.equal(feed.name, '&b;<');
    assert.equal(read(`<rss>${'<a>'.repeat(5000)}`), null);
  });
  it('does not take long over a file made to be slow', () => {
    const began = Date.now();
    read(cal(`DTSTART:20270110T030000Z\r\nDESCRIPTION:<p>${'<a href=http:'.repeat(200_000)}`, `DTSTART:20270110T030000Z\r\nDESCRIPTION:<p>${'<'.repeat(500_000)}`, `DTSTART:20270110T030000Z\r\nDESCRIPTION:<br>${'<a href=https://x '.repeat(20)}${' '.repeat(400_000)}`));
    read(`<rss a="${'b='.repeat(8000)}"><channel><item><title>${'1 & '.repeat(100_000)}</title><guid>x</guid></item></channel></rss>`);
    assert.ok(Date.now() - began < 3000, `${Date.now() - began} ms`);
  });
});

describe('what goes to the database', () => {
  const many = (n, from = '2027-01-01T03:00:00Z') => cal(...Array.from({ length: n }, (_, i) => {
    const at = new Date(Date.parse(from) + i * 30 * 60_000).toISOString().replace(/[-:]|\.\d+/g, '');
    return `UID:m${i}@x\r\nSUMMARY:Event number ${i}\r\nDTSTART:${at}\r\nLOCATION:Banani\\, Dhaka\r\nDESCRIPTION:${'Something about it. '.repeat(10)}`;
  }));
  it('handles 5,000 events, 200 at a time, soonest first', () => {
    const began = Date.now();
    const feed = read(many(5000));
    const first = toImport(feed, {}, NOW);
    assert.ok(Date.now() - began < 6000, `${Date.now() - began} ms`);
    assert.deepEqual([first.found, first.items.length, first.items[0].id, first.items[199].id], [5000, MOST, 'm0@x', 'm199@x']);
    assert.equal(first.skipped.tooMany, 4800);
    const known = Object.fromEntries(first.items.map((i) => [i.id, i.hash]));
    const second = toImport(feed, known, NOW);
    assert.deepEqual([second.items[0].id, second.skipped.tooMany], ['m200@x', 4600]);
  });
  it('takes what is still on, up to 180 days ahead', () => {
    const day = (n) => new Date(NOW + n * 86_400_000).toISOString().replace(/[-:]|\.\d+/g, '');
    const out = rows(cal(`DTSTART:${day(-1)}\r\nDTEND:${day(1)}`, `DTSTART:${day(-3)}\r\nDTEND:${day(-2)}`, `DTSTART:${day(DAYS_AHEAD - 1)}`, `DTSTART:${day(DAYS_AHEAD + 1)}`, `DTSTART:${day(1)}\r\nDTEND:${day(90)}`));
    assert.deepEqual([out.found, out.items.map((i) => i.id), out.skipped], [5, ['e0@x', 'e2@x'], { over: 1, far: 1, long: 1 }]);
  });
  it('sends nothing twice, and nothing a moderator has decided about, except that it is off', () => {
    const text = cal('UID:a\r\nDTSTART:20270110T030000Z', 'UID:b\r\nDTSTART:20270111T030000Z', 'UID:c\r\nDTSTART:20270112T030000Z\r\nSTATUS:CANCELLED', 'UID:d\r\nDTSTART:20270112T030000Z\r\nSTATUS:CANCELLED');
    const [a] = rows(text).items;
    // Google writes a new DTSTAMP every time the file is opened.
    assert.deepEqual(rows(text.replaceAll('END:VEVENT', 'DTSTAMP:20261231T000000Z\r\nEND:VEVENT'), { a: a.hash, b: 'decided' }).items, []);
    assert.deepEqual(rows(text, { a: a.hash, b: 'decided', c: 'decided' }).items, [{ id: 'c', series: 'c', cancelled: true }]);
    assert.deepEqual(rows(text, { a: 'cancelled', b: 'decided', c: 'cancelled' }).items.map((i) => [i.id, i.cancelled]), [['a', undefined]]);
    const series = cal('UID:w\r\nDTSTART:20260902T120000Z\r\nRRULE:FREQ=WEEKLY\r\nSTATUS:CANCELLED');
    assert.deepEqual(rows(series, { 'w on 2027-01-06': 'decided' }).items, [{ id: 'w on 2027-01-06', series: 'w', cancelled: true }]);
  });
});

describe('opening a feed', () => {
  it('understands the ways a calendar address is shared', () => {
    for (const typed of ['webcal://x.example/a.ics', ' http://x.example/a.ics#top', 'x.example/a.ics', 'https://x.example/a.ics']) assert.equal(feedAddress(typed), 'https://x.example/a.ics', typed);
    for (const bad of ['', 'calendar', 'javascript:alert(1)', 'ftp://x.example/a.ics', 'webcal://192.168.0.1/a.ics', 'x.example:8080/a.ics']) assert.equal(feedAddress(bad), null, bad);
  });
  let server;
  const answers = {
    '/ok': (res) => { res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8' }); res.end(cal('DTSTART:20270110T030000Z')); },
    '/gz': (res) => { res.writeHead(200, { 'content-encoding': 'gzip' }); res.end(gzipSync('hello')); },
    '/bomb': (res) => { res.writeHead(200, { 'content-encoding': 'gzip' }); res.end(gzipSync(Buffer.alloc(30_000_000))); },
    '/404': (res) => { res.writeHead(404); res.end(); },
    '/403': (res) => { res.writeHead(403); res.end(); },
    '/500': (res) => { res.writeHead(502); res.end(); },
    '/loop': (res) => { res.writeHead(302, { location: '/loop' }); res.end(); },
    '/inside': (res) => { res.writeHead(302, { location: 'https://169.254.169.254/latest' }); res.end(); },
    '/slow': (res) => { res.writeHead(200); res.write('BEGIN:VCALENDAR\r\n'); },
    '/cut': (res) => { res.writeHead(200, { 'content-length': '999' }); res.write('BEGIN'); setTimeout(() => res.destroy(), 50); },
  };
  before(async () => {
    server = createServer((req, res) => answers[new URL(req.url, 'http://x').pathname](res));
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
  });
  after(() => { server.closeAllConnections(); server.close(); });
  /** The same steps as for a real address, but every connection ends up at the server above. */
  const open = (url, signal, accept) => new Promise((resolve, reject) => request({ host: '127.0.0.1', port: server.address().port, path: url.pathname, signal, headers: { accept } }, resolve).on('error', reject).end());
  const look = async (path, time = 5000) => {
    const answer = await openFeed(`https://feeds.example.com${path}`, { open, time });
    return answer.ok ? answer.bytes.toString().slice(0, 5) : answer.problem;
  };
  it('says in one word what went wrong', async () => {
    assert.deepEqual([await look('/ok'), await look('/gz')], ['BEGIN', 'hello']);
    assert.deepEqual([await look('/404'), await look('/403'), await look('/500'), await look('/loop'), await look('/inside'), await look('/bomb'), await look('/cut')], ['missing', 'refused', 'trouble', 'address', 'address', 'tooBig', 'unreachable']);
    assert.equal(await look('/slow', 300), 'timeout');
  });
  it('keeps to public https addresses', async () => {
    for (const a of ['http://feeds.example.com/ok', 'https://127.0.0.1/ok', 'https://localhost/ok', 'https://feeds.example.com:8443/ok', 'webcal://feeds.example.com/ok']) assert.deepEqual(await openFeed(a), { ok: false, problem: 'address' }, a);
    // The real connection refuses a name that leads to this computer. Without internet it does not resolve at all.
    assert.equal((await openFeed('https://localtest.me/')).ok, false);
  });
});
