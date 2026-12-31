import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import './alias.mjs';

const { isPublicAddress, openLink, safeLink } = await import('../src/lib/import/open-link.ts');
const { checkDraft, draftFromEvent, draftFromFound, draftRow, draftTimes, emptyDraft, fixLink, makeSlug } = await import('../src/lib/events/draft.ts');
const { importEvent } = await import('../shared/import/index.ts');

const now = Date.parse('2026-12-31T06:00:00Z');
const draft = (change) => ({ ...emptyDraft('public'), title: 'KUET BitFest', category: 'hackathons', date: '2027-01-10', time: '09:00', city: 'khulna', ...change });

describe('opening a pasted link', () => {
  it('never talks to a private network', () => {
    for (const a of ['10.0.0.1', '127.0.0.1', '172.20.1.1', '192.168.0.16', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::a00:1', '2002:a00:1::', '2001:db8::1', 'nonsense'])
      assert.equal(isPublicAddress(a), false, a);
    for (const a of ['1.1.1.1', '172.15.0.1', '172.32.0.1', '2606:4700::1111']) assert.equal(isPublicAddress(a), true, a);
  });
  it('only takes ordinary https addresses', () => {
    for (const a of ['http://lu.ma/x', 'https://127.0.0.1/', 'https://[::1]/', 'https://2130706433/', 'https://0x7f.1/', 'https://localhost/', 'https://printer.local/', 'https://db.internal/', 'https://lu.ma:8443/', 'https://me:pw@lu.ma/', 'file:///etc/passwd', 'https://intranet/'])
      assert.equal(safeLink(a), null, a);
    assert.equal(safeLink('https://lu.ma/x')?.href, 'https://lu.ma/x');
    assert.equal(safeLink('/y', new URL('https://lu.ma/x'))?.href, 'https://lu.ma/y');
    assert.equal(safeLink('http://169.254.169.254/latest', new URL('https://lu.ma/x')), null);
  });
  it('refuses a name that points at this computer', async () => {
    // Without a connection the name does not resolve at all, which is a refusal too.
    await assert.rejects(openLink('https://localtest.me/'), (e) => ['EPRIVATE', 'ENOTFOUND', 'EAI_AGAIN', 'ABORT_ERR', 20, 23].includes(e.code) || /abort|timeout/i.test(e.name));
  });
});

describe('checking an event', () => {
  it('asks for what is missing, and only that', () => {
    assert.deepEqual(checkDraft(emptyDraft('public'), now), { title: 'needTitle', category: 'needType', date: 'needDate', city: 'needCity' });
    assert.deepEqual(checkDraft(draft(), now), {});
    assert.deepEqual(checkDraft(draft({ time: '' }), now), { time: 'needTime' });
    assert.deepEqual(checkDraft(draft({ time: '', allDay: true }), now), {});
    assert.deepEqual(checkDraft(draft({ online: true, city: '' }), now), {});
  });
  it('catches dates that cannot be right', () => {
    assert.deepEqual(checkDraft(draft({ date: '2026-12-01' }), now), { date: 'past' });
    assert.deepEqual(checkDraft(draft({ date: '2026-12-01' }), now, true), {});
    assert.deepEqual(checkDraft(draft({ endDate: '2027-01-09', endTime: '10:00' }), now), { endDate: 'endBefore' });
    assert.deepEqual(checkDraft(draft({ endDate: '2027-01-10', endTime: '08:00' }), now), { endTime: 'endBefore' });
    assert.deepEqual(checkDraft(draft({ allDay: true, endDate: '2027-05-10' }), now), { endDate: 'tooLong' });
    assert.deepEqual(checkDraft(draft({ date: '2027-13-40' }), now), { date: 'needDate' });
  });
  it('checks links, prices and places', () => {
    assert.deepEqual(checkDraft(draft({ websiteUrl: 'javascript:alert(1)', registrationUrl: 'hello' }), now), { websiteUrl: 'badLink', registrationUrl: 'badLink' });
    assert.equal(fixLink('bitfest.kuet.ac.bd/register'), 'https://bitfest.kuet.ac.bd/register');
    assert.deepEqual(checkDraft(draft({ paid: true }), now), { priceMin: 'badPrice' });
    assert.deepEqual(checkDraft(draft({ paid: true, priceMin: '500', priceMax: '200' }), now), { priceMax: 'priceOrder' });
    assert.deepEqual(checkDraft(draft({ paid: true, priceMin: '৳১,৫০০', capacity: '১২০' }), now), {});
    assert.deepEqual(checkDraft(draft({ capacity: '0' }), now), { capacity: 'badPlaces' });
  });
  it('takes the last day to register, with or without a time', () => {
    const closes = (change) => draftRow(draft(change)).register_by;
    assert.equal(closes({}), null);
    assert.equal(closes({ closeDate: '2027-01-05' }), '2027-01-05T17:59:00.000Z', 'all of that day in Dhaka');
    assert.equal(closes({ closeDate: '2027-01-05', closeTime: '18:00' }), '2027-01-05T12:00:00.000Z');
    // On the day itself without a time: until the event is over, not until midnight after it.
    assert.equal(closes({ endTime: '17:00', closeDate: '2027-01-10' }), '2027-01-10T11:00:00.000Z');
    assert.deepEqual(checkDraft(draft({ closeDate: '2027-01-10' }), now), {});
    assert.deepEqual(checkDraft(draft({ closeDate: '2027-01-11' }), now), { closeDate: 'closeLate' });
    assert.deepEqual(checkDraft(draft({ closeTime: '18:00' }), now), { closeDate: 'needDate' });
  });
  it('shows the same last day again when the event is changed', () => {
    const event = (registerBy) => ({ title: 'X', category: 'hackathons', startsAt: '2027-01-10T03:00:00.000Z', endsAt: '2027-01-10T05:00:00.000Z', priceMin: 0, priceMax: 0, description: '', registerBy });
    const read = (at) => { const d = draftFromEvent(event(at), 'public'); return [d.closeDate, d.closeTime]; };
    assert.deepEqual(read(null), ['', '']);
    assert.deepEqual(read('2027-01-05T17:59:00.000Z'), ['2027-01-05', '']);
    assert.deepEqual(read('2027-01-05T12:00:00.000Z'), ['2027-01-05', '18:00']);
  });
  it('saves Dhaka times in UTC, and lets a night end the next day', () => {
    assert.deepEqual(draftTimes(draft({ time: '20:00', endTime: '01:00' })), { start: '2027-01-10T14:00:00.000Z', end: '2027-01-10T19:00:00.000Z' });
    assert.deepEqual(draftTimes(draft({ allDay: true, endDate: '2027-01-11' })), { start: '2027-01-09T18:00:00.000Z', end: '2027-01-11T17:59:00.000Z' });
    const row = draftRow(draft({ paid: true, priceMin: '৳১,৫০০', online: true, venue: 'left over', registrationUrl: 'forms.gle/abc' }));
    assert.deepEqual([row.price_min_cents, row.price_max_cents, row.pricing, row.format, row.venue, row.city, row.registration_url, row.website_url], [150000, 150000, 'paid', 'virtual', null, null, 'https://forms.gle/abc', null]);
  });
  it('makes a readable address, also from a Bangla title', () => {
    assert.equal(makeSlug('KUET BitFest 2027!', 'hackathons', 'x7k2'), 'kuet-bitfest-2027-x7k2');
    assert.equal(makeSlug('আন্তঃক্যাম্পাস কোড স্প্রিন্ট', 'hackathons', 'x7k2'), 'hackathon-x7k2');
  });
});

describe('filling the form from a link or a post', () => {
  it('takes the exact details of an event page', async () => {
    const page = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Event', name: 'Intro to CTF workshop', startDate: '2027-01-10T18:30:00+06:00', endDate: '2027-01-10T21:00:00+06:00', location: { '@type': 'Place', name: 'Innovation Hub', address: { streetAddress: 'Road 11, Banani', addressLocality: 'Dhaka' } }, organizer: { name: 'BUET Cyber Club' }, offers: { price: '200', priceCurrency: 'BDT' }, description: 'Bring a laptop.' })}</script>`;
    const answer = await importEvent('https://lu.ma/ctf', now, async () => page);
    assert.ok(answer.ok);
    const d = { ...emptyDraft('public'), ...draftFromFound(answer.found) };
    assert.deepEqual([d.title, d.category, d.date, d.time, d.endTime, d.city, d.area, d.host, d.paid, d.priceMin, d.priceMax, d.websiteUrl], ['Intro to CTF workshop', 'hackathons', '2027-01-10', '18:30', '21:00', 'dhaka', 'Banani', 'BUET Cyber Club', true, '200', '', 'https://lu.ma/ctf']);
    assert.equal(d.venue, 'Innovation Hub, Road 11');
    assert.deepEqual(checkDraft(d, now), {});
  });
  it('keeps a fee that is not known apart from free', () => {
    const row = draftRow(draft({ feeUnknown: true }));
    assert.deepEqual([row.price_min_cents, row.price_max_cents, row.pricing], [null, null, 'paid']);
    assert.deepEqual([draftRow(draft({})).price_min_cents, draftRow(draft({})).pricing], [0, 'free']);
  });
  it('leaves a price in another currency out', async () => {
    const page = `<script type="application/ld+json">${JSON.stringify({ '@type': 'Event', name: 'Global summit', startDate: '2027-02-01T10:00Z', offers: { price: 20, priceCurrency: 'USD' } })}</script>`;
    const answer = await importEvent('https://lu.ma/g', now, async () => page);
    assert.equal(answer.found.price, undefined);
  });
  it('takes the last day to register from a post', async () => {
    const answer = await importEvent('KUET BitFest\nDate: 18 January 2027, 9 AM\nVenue: KUET, Khulna\nRegistration deadline: 12 January 2027', now, () => Promise.reject(new Error('no link here')));
    const found = draftFromFound(answer.found);
    assert.deepEqual([found.date, found.closeDate, found.closeTime], ['2027-01-18', '2027-01-12', '']);
  });
  it('reads a Bangla post', async () => {
    const answer = await importEvent('আন্তঃবিশ্ববিদ্যালয় প্রোগ্রামিং প্রতিযোগিতা\nতারিখ: ১৫ জানুয়ারি ২০২৭\nসময়: সকাল ১০টা\nস্থান: বুয়েট অডিটোরিয়াম, পলাশী, ঢাকা', now, async () => null);
    const d = draftFromFound(answer.found);
    assert.deepEqual([d.category, d.date, d.time, d.city, d.area, d.venue], ['hackathons', '2027-01-15', '10:00', 'dhaka', 'Palashi', 'বুয়েট অডিটোরিয়াম'.normalize('NFKC')]);
  });
});
