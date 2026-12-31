/** What the form takes from Gemini's answer, and what it does not. Nothing here talks to Google. */
import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import './alias.mjs';

const { fillFrom } = await import('../src/lib/import/fill.ts');
const { askGemini } = await import('../src/lib/import/gemini.ts');
const { pageText } = await import('../shared/import/read-page.ts');

const now = Date.parse('2026-12-31T06:00:00Z');
const silent = { title: null, category: null, start_date: null, start_time: null, end_date: null, end_time: null, all_day: false, online: false, place: null, host: null, fee: 'unknown', price_min: null, price_max: null, register_link: null, register_by_date: null, register_by_time: null, cancelled: false, about: null };
const closed = () => Promise.reject(new Error('no page here'));
const fill = (post, answer, open = closed) => fillFrom(post, now, { open, ask: answer && (async () => ({ ...silent, ...answer })) });

const POST = 'Calling all coders! KUET CSE presents BitFest 2027.\nOnline round 5 February, final on 18 and 19 February 2027 from 9:00 AM at the main auditorium, KUET, Khulna.\nTeams of three, Tk 1,500 per team. Sign up by 25 January: https://bitfest.example.com/join';
const RIGHT = { title: 'BitFest 2027', category: 'hackathons', start_date: '2027-02-18', start_time: '09:00', end_date: '2027-02-19', place: 'Main auditorium, KUET, Khulna', host: 'KUET CSE', fee: 'paid', price_min: 1500, register_link: 'https://bitfest.example.com/join', register_by_date: '2027-01-25', about: 'Teams of three.' };

describe('filling the form with a model', () => {
  it('takes what the text says', async () => {
    const { ok, draft, missing } = await fill(POST, RIGHT);
    assert.equal(ok, true);
    assert.deepEqual(missing, []);
    assert.deepEqual(
      [draft.title, draft.category, draft.date, draft.time, draft.endDate, draft.closeDate, draft.closeTime, draft.city, draft.host, draft.paid, draft.priceMin, draft.registrationUrl, draft.description],
      ['BitFest 2027', 'hackathons', '2027-02-18', '09:00', '2027-02-19', '2027-01-25', '', 'khulna', 'KUET CSE', true, '1500', 'https://bitfest.example.com/join', 'Teams of three.'],
    );
  });
  it('drops what the text does not say', async () => {
    const { draft } = await fill(POST, { ...RIGHT, start_date: '2027-02-28', start_time: '16:00', price_min: 700, register_link: 'https://evil.example.net/pay', register_by_date: '2027-01-30' });
    assert.notEqual(draft.date, '2027-02-28');
    assert.notEqual(draft.time, '16:00');
    assert.notEqual(draft.priceMin, '700');
    assert.notEqual(draft.closeDate, '2027-01-30');
    assert.equal(draft.registrationUrl, 'https://bitfest.example.com/join', 'our own reader found the real one');
  });
  it('leaves a date open that the text leaves open, and says so', async () => {
    const { draft, missing } = await fill('Robotics night is back! See you soon at Teacher Student Centre. Results of last year were out on 3 January 2027.', { title: 'Robotics night', place: 'Teacher Student Centre' });
    assert.deepEqual([draft.title, draft.date, missing], ['Robotics night', undefined, ['date', 'time']]);
  });
  it('does not call a fee free that nobody has named', async () => {
    assert.deepEqual(((d) => [d.paid, d.feeUnknown])((await fill(POST, { ...RIGHT, fee: 'unknown', price_min: null })).draft), [false, true]);
    assert.deepEqual(((d) => [d.paid, d.feeUnknown])((await fill(`${POST} Free entry.`, { ...RIGHT, fee: 'free', price_min: null })).draft), [false, false]);
  });
  it('reads Bangla numbers', async () => {
    const { draft } = await fill('ক্যাম্পাস হ্যাকাথন\n২২ জানুয়ারি সকাল ১০টা, বুয়েট, ঢাকা। ফি ২০০ টাকা। আবেদন ১৫ জানুয়ারির মধ্যে।', { title: 'ক্যাম্পাস হ্যাকাথন', start_date: '2027-01-22', start_time: '10:00', place: 'বুয়েট, ঢাকা', fee: 'paid', price_min: 200, register_by_date: '2027-01-15' });
    assert.deepEqual([draft.date, draft.time, draft.priceMin, draft.closeDate, draft.city], ['2027-01-22', '10:00', '200', '2027-01-15', 'dhaka']);
  });
  it('keeps whole days and their last day', async () => {
    const { draft, missing } = await fill('Campus fest, 5 to 7 February 2027, all day at the central field, Rajshahi University', { title: 'Campus fest', category: 'fests', start_date: '2027-02-05', end_date: '2027-02-07', all_day: true, place: 'Central field, Rajshahi University' });
    assert.deepEqual([draft.allDay, draft.date, draft.endDate, draft.city, missing.length], [true, '2027-02-05', '2027-02-07', 'rajshahi', 0]);
  });
  it('never moves the exact times of an event page, and adds what the page only says in words', async () => {
    const html = `<html><head><title>Rust night</title><script type="application/ld+json">${JSON.stringify({ '@type': 'Event', name: 'Rust night', startDate: '2027-01-10T18:00:00+06:00', endDate: '2027-01-10T20:00:00+06:00', location: { name: 'Banani 11, Dhaka' }, offers: { price: 0, priceCurrency: 'BDT' } })}</script></head><body><p>Doors 5 PM. Register by 8 January <a href="https://rust.example.com/form?a=1&amp;b=2">here</a>.</p></body></html>`;
    const { draft } = await fill('https://lu.ma/rust', { title: 'Another name', start_date: '2027-01-08', start_time: '17:00', place: null, fee: 'unknown', register_link: 'https://rust.example.com/form?a=1&b=2', register_by_date: '2027-01-08' }, async () => html);
    assert.deepEqual([draft.title, draft.date, draft.time, draft.endTime, draft.venue !== undefined, draft.paid, draft.feeUnknown], ['Rust night', '2027-01-10', '18:00', '20:00', true, false, false]);
    assert.deepEqual([draft.closeDate, draft.registrationUrl, draft.websiteUrl], ['2027-01-08', 'https://rust.example.com/form?a=1&b=2', 'https://lu.ma/rust']);
  });
  it('finds no event where there is none', async () => {
    assert.deepEqual(await fill('hello there everyone, how are you all doing today', {}), { ok: false, reason: 'nothing' });
  });
  it('works as before when the model has no answer, or is not asked', async () => {
    const before = await fill(POST, null);
    assert.deepEqual(await fillFrom(POST, now, { open: closed, ask: async () => null }), before);
    assert.equal(before.ok, true);
  });
  it('does not ask about a link whose page is closed', async () => {
    const ask = mock.fn(async () => silent);
    assert.deepEqual(await fillFrom('https://www.facebook.com/events/1', now, { open: async () => null, ask }), { ok: false, reason: 'closed' });
    assert.equal(ask.mock.callCount(), 0);
  });
});

describe('asking Gemini', () => {
  const good = { ...silent, title: 'BitFest' };
  const say = (body, status = 200) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  const answer = (value) => ({ status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(value) }] }] });
  it('sends the text and the day, and keeps the key out of the address', async () => {
    let sent;
    const got = await askGemini('secret-key', async (url, init) => { sent = { url: String(url), init, body: JSON.parse(init.body) }; return say(answer(good))(); }, 'a-model')('the post', now);
    assert.equal(got.title, 'BitFest');
    assert.ok(!sent.url.includes('secret-key') && !sent.init.body.includes('secret-key'));
    assert.equal(sent.init.headers['x-goog-api-key'], 'secret-key');
    assert.deepEqual([sent.body.model, sent.body.store, sent.body.input], ['a-model', false, 'the post']);
    assert.match(sent.body.system_instruction, /Thursday,? 31 December 2026 \(2026-12-31\)/);
    assert.deepEqual(sent.body.response_format.schema.required.sort(), Object.keys(silent).sort());
  });
  it('gives up quietly on anything else, and never writes the key or the text down', async () => {
    const log = mock.method(console, 'error', () => {});
    for (const send of [say({ error: { message: 'secret-key the post' } }, 429), say('not json'), say({ steps: [] }), say(answer({ title: 5 })), async () => { throw new Error('secret-key the post'); }])
      assert.equal(await askGemini('secret-key', send, 'a-model')('the post', now), null);
    assert.equal(log.mock.callCount(), 5);
    assert.ok(!JSON.stringify(log.mock.calls.map((c) => c.arguments)).match(/secret-key|the post/));
    log.mock.restore();
  });
});

describe('the text of a page', () => {
  it('leaves out what nobody sees, and keeps where links go', () => {
    const text = pageText('<title>x</title><style>p{}</style><script>var a = "<p>no</p>";</script><h1>CTF &amp; more</h1><p>Sign up <a href="https://a.example/f">here</a></p><noscript>no</noscript>');
    assert.match(text, /CTF & more\nSign up here \(https:\/\/a\.example\/f\)/);
    assert.ok(!/var a|p\{\}|no\b/.test(text), text);
  });
  it('is quick on a broken page', () => {
    const start = Date.now();
    for (const bad of ['<a href="https://a.example/">'.repeat(60_000), '<'.repeat(900_000), '<script>'.repeat(100_000)]) assert.ok(pageText(bad).length <= 24_000);
    assert.ok(Date.now() - start < 3000, `${Date.now() - start} ms`);
  });
});
