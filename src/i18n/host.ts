/** Words for the pages of the people who run a host. */
import type { Locale } from './config';

const en = {
  title: 'Your hosts', lead: 'A host is a club, a company or a group that runs events, with a public page of its own.', none: 'You do not look after a host yet.',
  start: 'Start a host', name: 'Name of the host', about: 'About the host', website: 'Website', startHint: 'A new host’s events are checked before everyone can see them, until the host is verified. After that they appear at once.',
  followersOne: '1 follower', followers: '{count} followers', manage: 'Open', waitingCheck: 'Not verified yet', reviewed: 'Events of this host are checked before everyone can see them, until it is verified.',
  suspendedTitle: 'This host is suspended', suspendedBody: 'Its page is off the site, and nothing can be added or changed in its name.',
  publicPage: 'See the public page', add: 'Add an event',
  events: 'Events', upcoming: 'Upcoming', waiting: 'Waiting for review', past: 'Past and not accepted', noEvents: 'No events yet.',
  live: 'On the site', pending: 'Waiting for review', draft: 'Not published', rejected: 'Not accepted', cancelled: 'Cancelled', over: 'Over', going: '{count} going',
  edit: 'Change it', copy: 'Copy', guests: 'Guest list', editOf: 'Change {title}', copyOf: 'Copy {title}', cancelOf: 'Cancel {title}', guestsOf: 'Guest list of {title}',
  details: 'Details', logo: 'Logo', logoHint: 'A picture at least 200 pixels wide and tall.', addLogo: 'Choose a picture', changeLogo: 'Change picture', removeLogo: 'Remove picture', logoBusy: 'Adding the picture', logoFailed: 'We cannot use this file. Choose a JPG, PNG or WebP picture.', newName: 'A new name removes the verification. We check the host again.', save: 'Save changes',
  people: 'People', owner: 'Owner', member: 'Member', you: 'You', unnamed: 'No name yet', addMember: 'Add a teammate', addHint: 'They can add and change events of this host, and see its guest lists.', choose: 'Choose a teammate', addButton: 'Add', noTeammates: 'You can add people from your own teams. Nobody is left to add.',
  remove: 'Remove', removeOf: 'Remove {name}', removeTitle: 'Remove {name}?', removeBody: 'They can no longer change anything in the name of this host.', leave: 'Leave', leaveTitle: 'Leave this host?', leaveBody: 'You can no longer change its events or see its guest lists.',
  guestTitle: 'Guest list', guestNone: 'Nobody with a name to show is going yet.', hiddenOne: '1 more person is going. Their name is not shown.', hidden: '{count} more people are going. Their names are not shown.', totalOne: '1 going', csv: 'Download as CSV', back: 'Back to the host', since: 'Said yes on {day}',
  csvName: 'Name', csvWhen: 'Said yes (Dhaka time)',
  asHost: 'As {name}', asVerified: 'Everyone sees it at once, under the host’s name.', asUnverified: 'Everyone can see it after we check it. It carries the host’s name.',
  answers: {
    failed: 'Something went wrong. Please try again.', tooMany: 'Too many tries. Wait a while, then try again.', saved: 'Saved', done: 'Done',
    needName: 'Write a name, up to 80 letters.', badLink: 'The website does not work. Copy it again.', longText: 'The text about the host is too long.',
    missing: 'That is not possible any more. Reload the page.', full: 'A host can have 20 people at most.', last: 'A host needs an owner, so the last one cannot leave.',
  },
};

export type HostText = Omit<typeof en, 'answers'> & { answers: typeof en.answers };

const bn: HostText = {
  title: 'আপনার আয়োজক পেজ', lead: 'যে ক্লাব, কোম্পানি বা দল ইভেন্ট আয়োজন করে, তার নিজের একটি পাবলিক পেজ থাকে।', none: 'আপনি এখনো কোনো আয়োজক পেজ দেখাশোনা করেন না।',
  start: 'আয়োজক পেজ খুলুন', name: 'আয়োজকের নাম', about: 'আয়োজক সম্পর্কে', website: 'ওয়েবসাইট', startHint: 'যাচাই না হওয়া পর্যন্ত নতুন আয়োজকের ইভেন্ট আমরা আগে দেখে নিই, তারপর সবাই দেখতে পায়। যাচাই হলে সঙ্গে সঙ্গেই দেখা যাবে।',
  followersOne: '১ জন অনুসরণ করছেন', followers: '{count} জন অনুসরণ করছেন', manage: 'খুলুন', waitingCheck: 'এখনো যাচাই হয়নি', reviewed: 'যাচাই না হওয়া পর্যন্ত এই আয়োজকের ইভেন্ট আমরা দেখে নেওয়ার পর সবাই দেখতে পায়।',
  suspendedTitle: 'এই আয়োজক পেজ স্থগিত', suspendedBody: 'পেজটি সাইটে দেখা যাচ্ছে না, আর এর নামে কিছু যোগ বা বদল করা যাবে না।',
  publicPage: 'পাবলিক পেজ দেখুন', add: 'ইভেন্ট যোগ করুন',
  events: 'ইভেন্ট', upcoming: 'সামনে আছে', waiting: 'যাচাই চলছে', past: 'শেষ হওয়া ও গ্রহণ না করা', noEvents: 'এখনো কোনো ইভেন্ট নেই।',
  live: 'সাইটে আছে', pending: 'যাচাই চলছে', draft: 'প্রকাশ হয়নি', rejected: 'গ্রহণ করা হয়নি', cancelled: 'বাতিল', over: 'শেষ', going: '{count} জন যাচ্ছেন',
  edit: 'বদলান', copy: 'কপি করুন', guests: 'অতিথি তালিকা', editOf: '{title} বদলান', copyOf: '{title} কপি করুন', cancelOf: '{title} বাতিল করুন', guestsOf: '{title}-এর অতিথি তালিকা',
  details: 'বিস্তারিত', logo: 'লোগো', logoHint: 'চওড়ায় ও উচ্চতায় অন্তত ২০০ পিক্সেলের ছবি।', addLogo: 'ছবি বেছে নিন', changeLogo: 'ছবি বদলান', removeLogo: 'ছবি সরান', logoBusy: 'ছবি যোগ হচ্ছে', logoFailed: 'এই ফাইলটি ব্যবহার করা যাচ্ছে না। JPG, PNG বা WebP ছবি দিন।', newName: 'নাম বদলালে যাচাই চিহ্ন উঠে যায়। আমরা আবার যাচাই করব।', save: 'পরিবর্তন সেভ করুন',
  people: 'দেখাশোনা করেন', owner: 'মালিক', member: 'সদস্য', you: 'আপনি', unnamed: 'নাম দেওয়া হয়নি', addMember: 'টিমের কাউকে যোগ করুন', addHint: 'তিনি এই আয়োজকের ইভেন্ট যোগ ও বদল করতে পারবেন, অতিথি তালিকাও দেখতে পাবেন।', choose: 'টিমের একজনকে বেছে নিন', addButton: 'যোগ করুন', noTeammates: 'নিজের টিমের মানুষদের যোগ করা যায়। যোগ করার মতো আর কেউ নেই।',
  remove: 'সরান', removeOf: '{name}-কে সরান', removeTitle: '{name}-কে সরাবেন?', removeBody: 'এই আয়োজকের নামে তিনি আর কিছু বদলাতে পারবেন না।', leave: 'ছেড়ে দিন', leaveTitle: 'এই আয়োজক পেজ ছাড়বেন?', leaveBody: 'আপনি আর এর ইভেন্ট বদলাতে বা অতিথি তালিকা দেখতে পারবেন না।',
  guestTitle: 'অতিথি তালিকা', guestNone: 'দেখানোর মতো নাম নিয়ে এখনো কেউ যাচ্ছেন না।', hiddenOne: 'আরও ১ জন যাচ্ছেন। তাঁর নাম দেখানো হয় না।', hidden: 'আরও {count} জন যাচ্ছেন। তাঁদের নাম দেখানো হয় না।', totalOne: '১ জন যাচ্ছেন', csv: 'CSV ডাউনলোড করুন', back: 'আয়োজক পেজে ফিরুন', since: '{day} তারিখে জানিয়েছেন',
  csvName: 'নাম', csvWhen: 'কখন জানিয়েছেন (ঢাকার সময়)',
  asHost: '{name} হিসেবে', asVerified: 'আয়োজকের নামে সবাই সঙ্গে সঙ্গেই দেখতে পাবে।', asUnverified: 'আমরা দেখে নেওয়ার পর সবাই দেখতে পাবে। আয়োজকের নাম সঙ্গে থাকবে।',
  answers: {
    failed: 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।', tooMany: 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।', saved: 'সেভ হয়েছে', done: 'হয়ে গেছে',
    needName: '৮০ অক্ষরের মধ্যে একটি নাম লিখুন।', badLink: 'ওয়েবসাইটের লিংকটি কাজ করছে না। আবার কপি করুন।', longText: 'আয়োজক সম্পর্কে লেখাটি বেশি বড়।',
    missing: 'এটি আর করা যাচ্ছে না। পেজটি আবার লোড করুন।', full: 'একটি আয়োজক পেজে সর্বোচ্চ ২০ জন থাকতে পারেন।', last: 'আয়োজক পেজের একজন মালিক থাকতে হয়, তাই শেষ মালিক ছাড়তে পারেন না।',
  },
};

export const hostText: Record<Locale, HostText> = { en, bn };
