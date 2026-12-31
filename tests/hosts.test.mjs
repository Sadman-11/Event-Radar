import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import './alias.mjs';

const { guestCsv, hostAddress } = await import('../src/lib/hosts.ts');

describe('the address of a new host', () => {
  it('comes from the name', () => {
    assert.equal(hostAddress('KUET Robotics Club!', 'a1b2c3'), 'kuet-robotics-club');
    assert.equal(hostAddress('Café Dhaka', 'a1b2c3'), 'cafe-dhaka');
  });
  it('gets random letters when the name gives nothing usable', () => {
    for (const name of ['রোবটিক্স ক্লাব', 'AB', '!!!']) assert.equal(hostAddress(name, 'a1b2c3'), 'host-a1b2c3', name);
  });
  it('is always one the database takes', () => {
    for (const name of ['x'.repeat(200), 'a - b', '123']) assert.match(hostAddress(name, 'a1b2c3'), /^[a-z0-9][a-z0-9-]{1,79}$/);
  });
});

describe('the guest list as a file', () => {
  const at = '2027-01-05T20:30:00Z';
  const csv = (name) => guestCsv(['Name', 'When'], 'No name', [{ name, joined_at: at }]);

  it('opens in a spreadsheet, with Dhaka time', () => {
    assert.equal(csv('রিমা "R" Khan, Jr'), '\ufeff"Name","When"\r\n"রিমা ""R"" Khan, Jr","2027-01-06 02:30"\r\n');
    assert.match(csv(null), /"No name"/);
  });
  it('never lets a name run as a formula', () => {
    for (const name of ['=1+1', '+88017', '-2', '@SUM(A1)', '\tx', '\rx']) assert.ok(csv(name).includes(`"'${name}"`), JSON.stringify(name));
    assert.ok(csv('a=b').includes('"a=b"'));
  });
});
