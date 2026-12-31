import { describe, expect, it } from 'vitest';
import { reminderText, testText } from '../src/reminders/text';
import type { ItemKind } from '../src/types';
import { dhaka } from './fake-phone';

function bodies(fireAt: string, startsAt: string, kind: ItemKind = 'exam', place?: string) {
  const input = { kind, title: 'Physics', place, startsAt: dhaka(startsAt), fireAt: dhaka(fireAt) };
  return [reminderText(input, 'en').body, reminderText(input, 'bn').body];
}

describe('reminder text', () => {
  it.each<[string, string, string, string, string]>([
    ['same day', '2027-01-02 07:00', '2027-01-02 09:00', 'Starts today at 9:00 AM', 'আজ সকাল ৯টায় শুরু'],
    ['next day', '2027-01-01 09:00', '2027-01-02 09:00', 'Starts tomorrow at 9:00 AM', 'আগামীকাল সকাল ৯টায় শুরু'],
    ['moved to the evening before', '2027-01-01 22:45', '2027-01-02 07:00', 'Starts tomorrow at 7:00 AM', 'আগামীকাল সকাল ৭টায় শুরু'],
    ['moved, now two days ahead', '2027-01-01 22:45', '2027-01-03 05:00', 'Starts on Sunday, 3 January at 5:00 AM', 'রবিবার, ৩ জানুয়ারি ভোর ৫টায় শুরু'],
    ['a week ahead', '2027-02-12 15:30', '2027-02-19 15:30', 'Starts on Friday, 19 February at 3:30 PM', 'শুক্রবার, ১৯ ফেব্রুয়ারি বিকেল ৩টা ৩০ মিনিটে শুরু'],
    ['across midnight in the evening', '2027-01-01 22:30', '2027-01-02 00:30', 'Starts tonight at 12:30 AM', 'আজ রাত ১২টা ৩০ মিনিটে শুরু'],
    ['a full day before, at 1 AM', '2027-01-01 01:00', '2027-01-02 01:00', 'Starts tomorrow at 1:00 AM', 'আগামীকাল রাত ১টায় শুরু'],
    ['after midnight, same day', '2027-01-02 00:30', '2027-01-02 02:30', 'Starts today at 2:30 AM', 'আজ রাত ২টা ৩০ মিনিটে শুরু'],
    ['noon', '2027-01-02 10:00', '2027-01-02 12:00', 'Starts today at 12:00 PM', 'আজ দুপুর ১২টায় শুরু'],
    ['evening', '2027-01-02 16:05', '2027-01-02 18:05', 'Starts today at 6:05 PM', 'আজ সন্ধ্যা ৬টা ৫ মিনিটে শুরু'],
    ['when it starts', '2027-01-02 09:00', '2027-01-02 09:00', 'Starting now, 9:00 AM', 'এখন শুরু হচ্ছে, সকাল ৯টা'],
  ])('%s', (_name, fireAt, startsAt, english, bangla) => {
    expect(bodies(fireAt, startsAt)).toEqual([english, bangla]);
  });

  it.each<[string, string, string, string]>([
    ['2027-01-01 22:00', '2027-01-02 00:00', 'Due tonight at 12:00 AM', 'আজ রাত ১২টার মধ্যে জমা দিতে হবে'],
    ['2027-01-01 23:59', '2027-01-02 23:59', 'Due tomorrow at 11:59 PM', 'আগামীকাল রাত ১১টা ৫৯ মিনিটের মধ্যে জমা দিতে হবে'],
    ['2027-01-02 23:59', '2027-01-02 23:59', 'Due now, 11:59 PM', 'জমা দেওয়ার সময় শেষ হচ্ছে, রাত ১১টা ৫৯ মিনিট'],
  ])('says an assignment is due: %s', (fireAt, startsAt, english, bangla) => {
    expect(bodies(fireAt, startsAt, 'assignment')).toEqual([english, bangla]);
  });

  it('adds the place and tidies stray spaces and line breaks', () => {
    expect(bodies('2027-01-01 09:00', '2027-01-02 09:00', 'exam', ' Room\n 402 ')).toEqual([
      'Starts tomorrow at 9:00 AM, Room 402',
      'আগামীকাল সকাল ৯টায় শুরু, Room 402',
    ]);
    expect(bodies('2027-01-01 09:00', '2027-01-02 09:00', 'exam', '  ')[0]).toBe('Starts tomorrow at 9:00 AM');
  });

  it('uses the item title, with a fallback when it is blank', () => {
    const input = { kind: 'quiz' as const, startsAt: dhaka('2027-01-02 09:00'), fireAt: dhaka('2027-01-02 07:00') };
    expect(reminderText({ ...input, title: 'কুইজ ৩' }, 'bn').title).toBe('কুইজ ৩');
    expect(reminderText({ ...input, title: ' ' }, 'en').title).toBe('Reminder');
  });

  it('never uses Latin digits in the Bangla sentence, or an exclamation mark', () => {
    for (let hour = 0; hour < 24; hour++) {
      const startsAt = `2027-03-14 ${String(hour).padStart(2, '0')}:47`;
      for (const fireAt of ['2027-03-14 00:00', '2027-03-13 12:00', '2027-03-01 12:00']) {
        const [english, bangla] = bodies(fireAt, startsAt);
        expect(bangla).not.toMatch(/[A-Za-z0-9!]/);
        expect(english).toMatch(/^Starts .+ at \d{1,2}:47 [AP]M$/);
      }
    }
    expect(Object.values(testText('bn')).join()).not.toMatch(/[A-Za-z0-9!]/);
  });
});
