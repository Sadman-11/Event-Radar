import type { Locale } from './config';

const en = {
  follow: 'Follow', following: 'Following', followFailed: 'That did not work. Please try again.',
  oneFollower: '1 follower', followers: '{count} followers',
  upcoming: 'Coming up', none: 'No upcoming events yet.', past: 'Past events', website: 'Website', manage: 'Manage this host',
  meta: 'Events by {name} on Event Radar.',
  seesName: 'The host sees your name.',
};
export type HostPageText = typeof en;

const bn: HostPageText = {
  follow: 'অনুসরণ করুন', following: 'অনুসরণ করছেন', followFailed: 'কাজটি হয়নি। আবার চেষ্টা করুন।',
  oneFollower: '১ জন অনুসরণ করছেন', followers: '{count} জন অনুসরণ করছেন',
  upcoming: 'সামনের ইভেন্ট', none: 'সামনে এখনো কোনো ইভেন্ট নেই।', past: 'আগের ইভেন্ট', website: 'ওয়েবসাইট', manage: 'পাতাটি পরিচালনা করুন',
  meta: 'ইভেন্ট রাডারে {name}-এর ইভেন্ট।',
  seesName: 'আয়োজক আপনার নাম দেখতে পাবেন।',
};

export const hostPageText: Record<Locale, HostPageText> = { en, bn };
