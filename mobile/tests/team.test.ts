import { describe, expect, it } from 'vitest';
import type { Database } from '../src/data/backend';
import { goingTo, inviteIn, inviteLink, Refused, setGoing, shapeTeam } from '../src/data/team';
import { parseEvents } from '../src/data/events';
import { goingText, splitWeek, teamPlans } from '../src/ui/events';
import { languageFor, placeText } from '../src/ui/i18n';
import { dhaka } from './fake-phone';
import { row } from './event-row';

const TOKEN = '0123456789abcdef0123456789abcdef';
const now = dhaka('2027-01-02 10:00');
const at = (time: string) => new Date(dhaka(time)).toISOString();
const rows = {
  at: now, me: 'me',
  teams: [{ id: 't1', name: 'Bit Benders' }],
  members: [{ team_id: 't1', user_id: 'rafi', role: 'owner' }, { team_id: 't1', user_id: 'me', role: 'member' }, { team_id: 't1', user_id: 'new', role: 'member' }],
  people: [{ id: 'me', display_name: 'Nadia' }, { id: 'rafi', display_name: 'রাফি' }, { id: 'new', display_name: null }],
  invites: [{ team_id: 't1', token: TOKEN, expires_at: '2999-01-01T00:00:00Z' }],
  going: [{ event_id: 'soon', user_id: 'me' }, { event_id: 'soon', user_id: 'rafi' }, { event_id: 'later', user_id: 'rafi' }, { event_id: 'far', user_id: 'me' }],
  events: [row({ id: 'private', team_id: 't1' })],
};
const events = parseEvents([
  row({ id: 'soon', starts_at: at('2027-01-05 10:00'), ends_at: at('2027-01-05 12:00') }),
  row({ id: 'nobody', starts_at: at('2027-01-05 10:00'), ends_at: at('2027-01-05 12:00') }),
  row({ id: 'later', starts_at: at('2027-01-20 10:00'), ends_at: at('2027-01-20 12:00') }),
  row({ id: 'far', starts_at: at('2027-02-20 10:00'), ends_at: at('2027-02-20 12:00') }),
]);

describe('teams', () => {
  const team = shapeTeam(rows);
  it('puts the person first and knows who runs the team', () => {
    expect(team.people.map((p) => p.id)).toEqual(['me', 'rafi', 'new']);
    expect(team.teams[0]).toMatchObject({ name: 'Bit Benders', owner: false, invite: { token: TOKEN } });
    expect(team.events[0]?.teamId).toBe('t1');
  });
  it('drops an invite link that has run out', () => {
    expect(shapeTeam({ ...rows, invites: [{ ...rows.invites[0]!, expires_at: '2020-01-01T00:00:00Z' }] }).teams[0]?.invite).toBeNull();
  });
  it('lists where the team is going in the next 30 days', () => {
    expect(teamPlans(events, team, now).map((e) => e.id)).toEqual(['soon', 'later']);
    expect(teamPlans(events, team, now, 'me').map((e) => e.id)).toEqual(['soon']);
    const { soon, later } = splitWeek(teamPlans(events, team, now), now);
    expect([soon.length, later.length]).toEqual([1, 1]);
  });
  it('says who is going, in both languages', () => {
    expect(goingText(goingTo(team, 'soon'), languageFor('en'))).toBe('You and রাফি going');
    expect(goingText(goingTo(team, 'soon'), languageFor('bn'))).toBe('আপনি এবং রাফি যাচ্ছেন');
    expect(goingText(goingTo(team, 'far'), languageFor('en'))).toBe('You are going');
    expect(goingText(goingTo(team, 'nobody'), languageFor('en'))).toBeUndefined();
    const many = ['a', 'b', 'c', 'd', 'e'].map((name) => ({ id: name, name, me: false }));
    expect(goingText(many, languageFor('en'))).toBe('a, b and 3 others going');
  });
  it('names the city in the language of the app, and leaves the venue alone', () => {
    expect(placeText('BUET, Palashi, Dhaka', languageFor('bn'))).toBe('BUET, Palashi, ঢাকা');
    expect(placeText('BUET, Palashi, Dhaka', languageFor('en'))).toBe('BUET, Palashi, Dhaka');
    expect(placeText('Hall Room', languageFor('bn'))).toBe('Hall Room');
  });
  it('finds the key in a link, in a message and on its own', () => {
    expect(inviteIn(inviteLink(TOKEN))).toBe(TOKEN);
    expect(inviteIn(`Join Bit Benders on Event Radar\nhttps://eventradar-bd.vercel.app/bn/join/${TOKEN}`)).toBe(TOKEN);
    expect(inviteIn(` ${TOKEN.toUpperCase()} `)).toBe(TOKEN);
    for (const text of ['', 'https://lu.ma/abc', `https://example.com/${TOKEN}`, `${TOKEN}0`]) expect(inviteIn(text)).toBeNull();
  });
  it('passes on what the database says about "I’m going"', async () => {
    const answers = (data: unknown, error: unknown = null) => ({ rpc: () => Promise.resolve({ data, error }) }) as unknown as Database;
    await expect(setGoing(answers('on'), 'e', true)).resolves.toBeUndefined();
    await expect(setGoing(answers('off'), 'e', false)).resolves.toBeUndefined();
    await expect(setGoing(answers('full'), 'e', true)).rejects.toMatchObject({ problem: 'full' });
    await expect(setGoing(answers('missing'), 'e', true)).rejects.toMatchObject({ problem: 'closed' });
    await expect(setGoing(answers(null, { code: 'PT429', message: '' }), 'e', true)).rejects.toMatchObject({ problem: 'tooMany' });
    await expect(setGoing(answers(null, { message: 'offline' }), 'e', true)).rejects.toBeInstanceOf(Refused);
  });
});
