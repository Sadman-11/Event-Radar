import type { Locale } from './config';

const en = {
  title: 'Reminders', lead: 'Choose how we remind you. You choose when on each event and date.',
  email: 'Email', emailOff: 'Emails are not set up on this site yet.',
  device: {
    label: 'Notifications on this device', turnOn: 'Turn on notifications', busy: 'Turning on', on: 'Notifications are on for this device.', turnOff: 'Turn off on this device',
    ask: 'We can remind you here, even when the site is closed.',
    blocked: 'Your browser blocks notifications from this site. Allow them in its settings for this site, then come back.',
    iphone: 'On an iPhone or iPad, first add this site to your Home Screen: tap Share, then “Add to Home Screen”. Open it from there and turn notifications on.',
    unsupported: 'This browser cannot show notifications. Use another one, or add the event to your calendar.',
    notYet: 'Notifications are not ready on this site yet. Try again in a few minutes.', failed: 'That did not work. Please try again.',
    hello: 'Notifications are on', helloBody: 'This is how your reminders will look.',
  },
  noChannel: 'Nothing can reach you yet. Turn on notifications, or choose email on your account page.', settings: 'Reminder settings',
  unsubscribe: { title: 'Stop reminder emails?', body: 'You will get no more reminders and no news about changed events by email. Notifications on your devices stay as they are.', button: 'Stop emails', done: 'You get no more emails from us', doneBody: 'Did you press it by mistake?', undo: 'Send them again', undone: 'You get reminder emails again', bad: 'This link does not work', badBody: 'You can turn emails off on your account page.' },
  review: { approved: 'Your event is on the site now. Thank you for sending it.', rejected: 'We did not put your event on the site. The reason: {reason}' },
  newEvent: '{host} added an event. It is on {when}',
  mail: { whyFollow: 'You get this because you follow {host} on Event Radar.', open: 'Open it', why: 'You get this because of an event or a date of yours on Event Radar.', stop: 'Stop these emails' },
};
export type NotifyText = typeof en;

const bn: NotifyText = {
  title: 'রিমাইন্ডার', lead: 'কীভাবে মনে করিয়ে দেব তা বেছে নিন। কখন, তা প্রতিটি ইভেন্ট ও তারিখে আলাদা করে ঠিক করা যায়।',
  email: 'ইমেইল', emailOff: 'এই সাইটে এখনো ইমেইল চালু হয়নি।',
  device: {
    label: 'এই ডিভাইসে নোটিফিকেশন', turnOn: 'নোটিফিকেশন চালু করুন', busy: 'চালু হচ্ছে', on: 'এই ডিভাইসে নোটিফিকেশন চালু আছে।', turnOff: 'এই ডিভাইসে বন্ধ করুন',
    ask: 'সাইট বন্ধ থাকলেও আমরা এখানে মনে করিয়ে দিতে পারি।',
    blocked: 'আপনার ব্রাউজার এই সাইটের নোটিফিকেশন আটকে রেখেছে। ব্রাউজারের সেটিংস থেকে এই সাইটের জন্য অনুমতি দিয়ে ফিরে আসুন।',
    iphone: 'আইফোন বা আইপ্যাডে আগে সাইটটি হোম স্ক্রিনে যোগ করুন: শেয়ার চাপুন, তারপর “Add to Home Screen”। সেখান থেকে খুলে নোটিফিকেশন চালু করুন।',
    unsupported: 'এই ব্রাউজার নোটিফিকেশন দেখাতে পারে না। অন্য ব্রাউজার ব্যবহার করুন, অথবা ইভেন্টটি ক্যালেন্ডারে যোগ করুন।',
    notYet: 'এই সাইটে নোটিফিকেশন এখনো তৈরি হয়নি। কয়েক মিনিট পরে আবার চেষ্টা করুন।', failed: 'কাজটি হয়নি। আবার চেষ্টা করুন।',
    hello: 'নোটিফিকেশন চালু হয়েছে', helloBody: 'আপনার রিমাইন্ডার এভাবেই আসবে।',
  },
  noChannel: 'এখনো আপনাকে জানানোর কোনো উপায় চালু নেই। নোটিফিকেশন চালু করুন, অথবা অ্যাকাউন্ট পাতায় ইমেইল বেছে নিন।', settings: 'রিমাইন্ডারের সেটিংস',
  unsubscribe: { title: 'রিমাইন্ডার ইমেইল বন্ধ করবেন?', body: 'রিমাইন্ডার বা ইভেন্ট বদলের খবর আর ইমেইলে যাবে না। ডিভাইসের নোটিফিকেশন যেমন আছে তেমনই থাকবে।', button: 'ইমেইল বন্ধ করুন', done: 'আর কোনো ইমেইল যাবে না', doneBody: 'ভুল করে চেপেছেন?', undo: 'আবার চালু করুন', undone: 'রিমাইন্ডার ইমেইল আবার চালু হয়েছে', bad: 'লিংকটি কাজ করছে না', badBody: 'অ্যাকাউন্ট পাতা থেকে ইমেইল বন্ধ করতে পারেন।' },
  review: { approved: 'আপনার ইভেন্ট এখন সাইটে আছে। পাঠানোর জন্য ধন্যবাদ।', rejected: 'আপনার ইভেন্টটি সাইটে রাখা হয়নি। কারণ: {reason}' },
  newEvent: '{host} একটি নতুন ইভেন্ট যোগ করেছে। সময়: {when}',
  mail: { whyFollow: 'ইভেন্ট রাডারে আপনি {host}-কে অনুসরণ করছেন, তাই এই ইমেইল পেয়েছেন।', open: 'খুলুন', why: 'ইভেন্ট রাডারে আপনার একটি ইভেন্ট বা তারিখ আছে, তাই এই ইমেইল পেয়েছেন।', stop: 'ইমেইল বন্ধ করুন' },
};

export const notifyText: Record<Locale, NotifyText> = { en, bn };
