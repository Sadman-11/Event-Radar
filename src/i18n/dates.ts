import type { Locale } from './config';

/** Words for /calendar and /me. Shared words, such as "Today" and "Cancelled", come from the interface messages. */
const en = {
  calendar: {
    metaTitle: 'Event calendar for Bangladesh',
    metaBody: 'Hackathons, meetups, workshops, conferences and campus fests in Bangladesh, month by month. Choose a day to see what is on.',
    days: 'Days in {month}', skip: 'Skip to the chosen day',
    previousMonth: 'Previous month', nextMonth: 'Next month', previousWeek: 'Previous week', nextWeek: 'Next week',
    openMonth: 'Show month', openWeek: 'Show week',
    todayLabel: 'Today, {day}', none: 'no events', ownOne: '1 private date', ownMany: '{count} private dates',
    show: 'Show', everything: 'Everything', ours: 'You and your team',
    empty: 'Nothing on this day', emptyBody: 'Look at another day, or go to the next one with something on it.', emptyMonth: 'There is nothing else this month either.',
    next: 'Go to {day}',
    signIn: 'Sign in to see your team’s events and your own dates here too.',
    dayNumber: 'Day {n}',
    /** Heads a narrow column, and the full Bangla word is twice as wide as the others. */
    thursday: 'Thu',
  },
  /** Who can see it, in words, so colour is never the only sign. */
  who: { public: '{kind}, public', team: '{kind}, your team only', own: '{kind}, only you' },
  kinds: { exam: 'Exam', quiz: 'Quiz', assignment: 'Assignment', personal: 'Personal', event: 'Other event' },
  me: {
    metaTitle: 'Keep track of your dates',
    outTitle: 'Keep track of your dates', outBody: 'Sign in to see the events you are going to in one list, and add dates of your own, such as exams and quizzes.',
    weekOne: '1 date left this week', weekMany: '{count} dates left this week', weekNone: 'Nothing left this week',
    tomorrow: 'Tomorrow', week: 'This week', later: 'Later',
    saved: 'Saved', savedHint: 'You have not said you are going to these.', added: 'Events you added', past: 'Past dates',
    emptyTitle: 'Nothing coming up', emptyBody: 'Tap “I’m going” on an event, or add an exam, a quiz or anything else with a time.',
    find: 'Find events',
    /** The database gives private dates to their owner only. There is no screen for them in the admin pages. */
    private: 'The site shows your private dates to nobody else, not even to your team or the people who run it.',
    states: { draft: 'Draft, not sent for review yet', pending: 'Waiting for review', rejected: 'Not accepted', cancelled: 'Cancelled', team: 'Your team can see it', public: 'Everyone can see it' },
  },
  form: {
    add: 'Add a date', editTitle: 'Edit date', edit: 'Edit', editLabel: 'Edit {title}', close: 'Close',
    title: 'What is it?', titleHint: 'For example CSE 246 midterm', type: 'Type', date: 'Date', time: 'Time',
    more: 'Add an end or a note', moreNote: 'Add a note', endDate: 'End date', endTime: 'End time', endHint: 'Leave the date empty if it ends on the same day.',
    place: 'Room or place (optional)', note: 'Note',
    remind: 'Remind me', dayBefore: '1 day before', twoHours: '2 hours before', atStart: 'When it starts', atDue: 'When it is due',
    /** Until the website can send reminders. Then this becomes `event.remindHint`. */
    remindHint: 'The website cannot send reminders yet. Your choice is kept for when it can.',
    save: 'Save date', saving: 'Saving', saved: 'Saved',
    delete: 'Delete', deleteLabel: 'Delete {title}', deleteTitle: 'Delete this date?', deleteBody: '“{title}”, {day}, {time}. You cannot bring it back.', deleteYes: 'Delete it',
  },
  answers: {
    needTitle: 'Write a short name, such as CSE 246 midterm.', needDate: 'Choose a date.', needTime: 'Choose a time.',
    past: 'That time has passed. Choose a later one.', badEnd: 'The end has to be after the start.', tooLong: 'This is too long. Make it shorter.',
    gone: 'This date is not here any more. It may have been deleted on another device.', check: 'Some details need another look.',
    sample: 'This is a sample, so nothing is saved.', deleted: 'Deleted', failed: 'Something went wrong. Nothing you typed is lost, so please try again.', signIn: 'Sign in first.',
  },
};

export type DatesText = typeof en;

const bn: DatesText = {
  calendar: {
    metaTitle: 'বাংলাদেশের ইভেন্ট ক্যালেন্ডার',
    metaBody: 'বাংলাদেশের হ্যাকাথন, মিটআপ, ওয়ার্কশপ, কনফারেন্স ও ক্যাম্পাস ফেস্ট, মাস ধরে সাজানো। কোন দিন কী আছে দেখতে তারিখ বেছে নিন।',
    days: '{month} মাসের দিনগুলো', skip: 'বেছে নেওয়া দিনে যান',
    previousMonth: 'আগের মাস', nextMonth: 'পরের মাস', previousWeek: 'আগের সপ্তাহ', nextWeek: 'পরের সপ্তাহ',
    openMonth: 'পুরো মাস', openWeek: 'এক সপ্তাহ',
    todayLabel: 'আজ, {day}', none: 'কোনো ইভেন্ট নেই', ownOne: '১টি ব্যক্তিগত তারিখ', ownMany: '{count}টি ব্যক্তিগত তারিখ',
    show: 'কী দেখাবে', everything: 'সবকিছু', ours: 'আপনি ও আপনার টিম',
    empty: 'এই দিনে কিছু নেই', emptyBody: 'অন্য কোনো দিন দেখুন, অথবা এরপর যেদিন কিছু আছে সেদিনে যান।', emptyMonth: 'এই মাসে এরপর আর কিছু নেই।',
    next: '{day} দেখুন',
    signIn: 'সাইন ইন করলে আপনার টিমের ইভেন্ট ও নিজের তারিখও এখানে দেখতে পাবেন।',
    dayNumber: 'দিন {n}',
    thursday: 'বৃহঃ',
  },
  who: { public: '{kind}, সবার জন্য', team: '{kind}, শুধু আপনার টিম', own: '{kind}, শুধু আপনি' },
  kinds: { exam: 'পরীক্ষা', quiz: 'কুইজ', assignment: 'অ্যাসাইনমেন্ট', personal: 'ব্যক্তিগত', event: 'অন্য ইভেন্ট' },
  me: {
    metaTitle: 'নিজের তারিখের হিসাব রাখুন',
    outTitle: 'নিজের তারিখের হিসাব রাখুন', outBody: 'সাইন ইন করলে যেসব ইভেন্টে যাচ্ছেন সেগুলো এক তালিকায় দেখতে পাবেন। পরীক্ষা বা কুইজের মতো নিজের তারিখও যোগ করতে পারবেন।',
    weekOne: 'এই সপ্তাহে আর ১টি তারিখ বাকি', weekMany: 'এই সপ্তাহে আর {count}টি তারিখ বাকি', weekNone: 'এই সপ্তাহে আর কিছু নেই',
    tomorrow: 'আগামীকাল', week: 'এই সপ্তাহে', later: 'পরে',
    saved: 'সেভ করা', savedHint: 'এগুলোতে যাচ্ছেন বলে এখনো জানাননি।', added: 'আপনার যোগ করা ইভেন্ট', past: 'পার হওয়া তারিখ',
    emptyTitle: 'সামনে কিছু নেই', emptyBody: 'কোনো ইভেন্টে “আমি যাচ্ছি” চাপুন, অথবা পরীক্ষা, কুইজ বা যেকোনো কাজের সময় যোগ করুন।',
    find: 'ইভেন্ট খুঁজুন',
    private: 'আপনার ব্যক্তিগত তারিখ সাইটে আর কেউ দেখতে পায় না। আপনার টিমও না, যাঁরা সাইট চালান তাঁরাও না।',
    states: { draft: 'খসড়া, এখনো যাচাইয়ের জন্য পাঠানো হয়নি', pending: 'যাচাইয়ের অপেক্ষায়', rejected: 'গ্রহণ করা হয়নি', cancelled: 'বাতিল', team: 'আপনার টিম দেখতে পায়', public: 'সবাই দেখতে পায়' },
  },
  form: {
    add: 'তারিখ যোগ করুন', editTitle: 'তারিখ বদলান', edit: 'বদলান', editLabel: '{title} বদলান', close: 'বন্ধ করুন',
    title: 'কী আছে?', titleHint: 'যেমন সিএসই ২৪৬ মিডটার্ম', type: 'ধরন', date: 'তারিখ', time: 'সময়',
    more: 'শেষের সময় বা নোট যোগ করুন', moreNote: 'নোট যোগ করুন', endDate: 'শেষের তারিখ', endTime: 'শেষের সময়', endHint: 'একই দিনে শেষ হলে তারিখ দিতে হবে না।',
    place: 'রুম বা জায়গা (না দিলেও চলবে)', note: 'নোট',
    remind: 'মনে করিয়ে দিন', dayBefore: '১ দিন আগে', twoHours: '২ ঘণ্টা আগে', atStart: 'শুরুর সময়', atDue: 'জমা দেওয়ার সময়',
    remindHint: 'ওয়েবসাইট এখনো রিমাইন্ডার পাঠাতে পারে না। চালু হলে আপনার পছন্দ অনুযায়ী পাঠানো হবে।',
    save: 'তারিখ সেভ করুন', saving: 'সেভ হচ্ছে', saved: 'সেভ হয়েছে',
    delete: 'মুছুন', deleteLabel: '{title} মুছুন', deleteTitle: 'তারিখটি মুছে ফেলবেন?', deleteBody: '“{title}”, {day}, {time}। পরে আর ফেরানো যাবে না।', deleteYes: 'মুছে ফেলুন',
  },
  answers: {
    needTitle: 'ছোট করে একটি নাম লিখুন, যেমন সিএসই ২৪৬ মিডটার্ম।', needDate: 'একটি তারিখ বেছে নিন।', needTime: 'একটি সময় বেছে নিন।',
    past: 'এই সময় পার হয়ে গেছে। পরের কোনো সময় বেছে নিন।', badEnd: 'শেষের সময় শুরুর পরে হতে হবে।', tooLong: 'লেখাটি বেশি বড়। একটু ছোট করুন।',
    gone: 'তারিখটি আর এখানে নেই। অন্য কোনো ডিভাইস থেকে মুছে ফেলা হয়ে থাকতে পারে।', check: 'কিছু তথ্য আবার দেখে নিন।',
    sample: 'এটি নমুনা, তাই কিছু সেভ হয় না।', deleted: 'মুছে ফেলা হয়েছে', failed: 'কাজটি হয়নি। আপনার লেখা হারায়নি, আবার চেষ্টা করুন।', signIn: 'আগে সাইন ইন করুন।',
  },
};

export const datesText: Record<Locale, DatesText> = { en, bn };
