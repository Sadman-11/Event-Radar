import type { DraftError } from '@/lib/events/draft';
import type { Locale } from './config';

const en = {
  title: 'Add an event', editTitle: 'Change the event',
  outTitle: 'Add your next event', outBody: 'Sign in, paste a link or a post, and check what we filled in. Your team sees it at once.',
  meta: 'Add an event for your team or for everyone. Paste a link or a post, and the details are filled in for you to check.',
  paste: {
    label: 'Paste a link or a post', hint: 'From Luma, LinkedIn, Facebook or a club’s own page. Facebook often hides its events, so paste the text of the post there.', gemini: 'Google’s Gemini reads it, so leave out private details.',
    button: 'Fill it in', busy: 'Reading', filled: 'Filled in. Check every detail before you save.', missing: 'Not found: {what}.', date: 'the date', time: 'the time', place: 'the place',
    closed: 'That page shows its details only to people who are signed in there. Paste the text instead.', unreachable: 'We could not open that page. Check the link, or paste the text.',
    nothing: 'We could not find an event in that. Paste the whole post, or fill in the form.', cancelled: 'That page says the event is cancelled.', skip: 'Fill it in yourself',
  },
  steps: { basics: 'What is it?', when: 'When is it?', where: 'Where is it?', details: 'What should people know?', review: 'Does this look right?' },
  stepOf: 'Step {n} of {total}', next: 'Next', back: 'Back', preview: 'How the card looks',
  name: 'Event name', type: 'Type', audience: 'Who can see it', everyone: 'Everyone', everyoneHint: 'We check public events before everyone can see them. You can see yours right away.', teamHint: 'Only people in this team can open it.',
  noTeam: 'To keep an event inside a team, start a team first.',
  allDay: 'All day', date: 'Date', start: 'Starts', end: 'Ends', endHint: 'Leave it empty if you do not know.', moreDays: 'It ends on another day', endDate: 'Last day',
  inPerson: 'In person', online: 'Online', city: 'City', chooseCity: 'Choose a city', area: 'Area', venue: 'Place', venueHint: 'Such as “Main auditorium, second floor”.',
  host: 'Who runs it', hostHint: 'Such as a club or a company.', free: 'Free', paid: 'Costs money', feeUnknown: 'Not known yet', price: 'Price in taka', priceMax: 'Highest price', priceMaxHint: 'Only if there is more than one price.',
  register: 'Where people register', registerHint: 'The official sign-up page. It gets its own button.', closeDate: 'Last day to register', closeHint: 'People can sort by it, so nobody is too late.', closeTime: 'Until what time', closeTimeHint: 'Leave it empty for the whole day.', page: 'The event’s own page', places: 'Number of places', placesHint: 'Leave it empty if there is no limit.',
  about: 'About the event', poster: 'Poster', posterHint: 'Leave it out if you have none. The event gets a coloured poster with its name.', addPoster: 'Choose a picture', changePoster: 'Change picture', removePoster: 'Remove picture', posterBusy: 'Adding the picture',
  optional: 'Not needed',
  save: 'Add event', send: 'Send for review', change: 'Save changes', saving: 'Saving', resend: 'Changing a public event sends it back to review. Until then nobody else can see it.',
  kept: 'We kept what you typed last time.', startAgain: 'Start again', fix: 'Something is missing. Look at the marked fields.',
  errors: {
    needTitle: 'Write the name of the event.', longTitle: 'Keep the name under 200 letters.', needType: 'Choose a type.', needDate: 'Choose a date.', needTime: 'Choose a time, or turn on “All day”.',
    past: 'This date is over.', endBefore: 'The end is before the start.', tooLong: 'An event can last two months at most.', needCity: 'Choose a city, or “Online”.', badLink: 'This link does not work. Copy it again.',
    badPrice: 'Write the price as a number, such as 200.', priceOrder: 'The highest price is lower than the first one.', badPlaces: 'Write a number, or leave it empty.', longText: 'This is too long.', closeLate: 'This is after the event is over.',
  } satisfies Record<DraftError, string>,
  answers: { signIn: 'Sign in again, then save. What you typed is kept.', tooMany: 'Too many tries. Wait a while, then try again.', failed: 'That did not work. Please try again.', badImage: 'We cannot use this file. Choose a JPG, PNG or WebP picture.' },
  own: {
    title: 'Your event', teamTitle: 'Your team’s event', otherTitle: 'As a moderator', edit: 'Change it', copy: 'Add one like it', cancel: 'Cancel event', cancelTitle: 'Cancel this event?', cancelBody: 'It stays on people’s lists, marked as cancelled, so nobody turns up.', cancelConfirm: 'Cancel event', restore: 'Put it back on',
    remove: 'Delete', removeTitle: 'Delete this event?', removeBody: '“{title}” disappears for everyone, and this cannot be undone. If people are going already, cancel it instead.', removeConfirm: 'Delete event',
    pending: 'Waiting for review', pendingBody: 'Only you can see this page until we have checked the event.', draft: 'Not published yet', draftBody: 'Only you and your team can see this page.', rejected: 'Not accepted', rejectedBody: 'Only you can see this page.', reason: 'The reason: {reason}',
  },
};

export type CreateText = { [K in keyof typeof en]: (typeof en)[K] extends string ? string : { [L in keyof (typeof en)[K]]: string } };

const bn: CreateText = {
  title: 'ইভেন্ট যোগ করুন', editTitle: 'ইভেন্ট বদলান',
  outTitle: 'পরের ইভেন্ট যোগ করুন', outBody: 'সাইন ইন করে একটি লিংক বা পোস্ট পেস্ট করুন, তারপর আমরা যা পূরণ করেছি তা দেখে নিন। আপনার টিম সঙ্গে সঙ্গেই দেখতে পাবে।',
  meta: 'নিজের টিমের জন্য বা সবার জন্য ইভেন্ট যোগ করুন। লিংক বা পোস্ট পেস্ট করলে তথ্য নিজে থেকেই পূরণ হয়, আপনি শুধু দেখে নেবেন।',
  paste: {
    label: 'লিংক বা পোস্ট পেস্ট করুন', hint: 'লুমা, লিংকডইন, ফেসবুক বা ক্লাবের নিজের পেজ থেকে। ফেসবুক অনেক সময় ইভেন্ট দেখতে দেয় না, তখন পোস্টের লেখাটাই পেস্ট করুন।', gemini: 'গুগলের জেমিনি এটি পড়ে, তাই ব্যক্তিগত তথ্য বাদ দিন।',
    button: 'পূরণ করুন', busy: 'পড়া হচ্ছে', filled: 'পূরণ হয়েছে। সেভ করার আগে সব তথ্য দেখে নিন।', missing: 'পাওয়া যায়নি: {what}।', date: 'তারিখ', time: 'সময়', place: 'জায়গা',
    closed: 'ওই পাতা সাইন ইন ছাড়া তথ্য দেখায় না। লেখাটা পেস্ট করুন।', unreachable: 'পাতাটি খোলা যায়নি। লিংকটি দেখুন, অথবা লেখাটা পেস্ট করুন।',
    nothing: 'এখানে কোনো ইভেন্ট পাওয়া যায়নি। পুরো পোস্ট পেস্ট করুন, অথবা নিজে পূরণ করুন।', cancelled: 'ওই পাতায় লেখা আছে ইভেন্টটি বাতিল।', skip: 'নিজে পূরণ করুন',
  },
  steps: { basics: 'ইভেন্টটি কী?', when: 'কবে?', where: 'কোথায়?', details: 'আর কী জানা দরকার?', review: 'সব ঠিক আছে?' },
  stepOf: '{total} ধাপের {n} নম্বর', next: 'পরের ধাপ', back: 'আগের ধাপ', preview: 'কার্ডটি যেমন দেখাবে',
  name: 'ইভেন্টের নাম', type: 'ধরন', audience: 'কে দেখতে পাবে', everyone: 'সবাই', everyoneHint: 'সবার জন্য দেওয়া ইভেন্ট আমরা আগে দেখে নিই। আপনি নিজেরটা এখনই দেখতে পাবেন।', teamHint: 'শুধু এই টিমের মানুষ এটি খুলতে পারবে।',
  noTeam: 'ইভেন্ট শুধু টিমের মধ্যে রাখতে চাইলে আগে একটি টিম শুরু করুন।',
  allDay: 'সারা দিন', date: 'তারিখ', start: 'শুরু', end: 'শেষ', endHint: 'জানা না থাকলে খালি রাখুন।', moreDays: 'অন্য দিনে শেষ হবে', endDate: 'শেষ দিন',
  inPerson: 'সরাসরি', online: 'অনলাইন', city: 'শহর', chooseCity: 'শহর বেছে নিন', area: 'এলাকা', venue: 'জায়গা', venueHint: 'যেমন “মূল অডিটোরিয়াম, দোতলা”।',
  host: 'আয়োজক', hostHint: 'যেমন কোনো ক্লাব বা কোম্পানি।', free: 'ফ্রি', paid: 'টাকা লাগবে', feeUnknown: 'এখনো জানা যায়নি', price: 'প্রবেশমূল্য (টাকা)', priceMax: 'সর্বোচ্চ মূল্য', priceMaxHint: 'একাধিক মূল্য থাকলেই শুধু দিন।',
  register: 'রেজিস্ট্রেশনের লিংক', registerHint: 'অফিশিয়াল রেজিস্ট্রেশন পেজ। এর জন্য আলাদা বোতাম থাকবে।', closeDate: 'রেজিস্ট্রেশনের শেষ দিন', closeHint: 'এই তারিখ ধরে সাজানো যায়, তাই কারও দেরি হয় না।', closeTime: 'কয়টা পর্যন্ত', closeTimeHint: 'সারা দিন হলে খালি রাখুন।', page: 'ইভেন্টের নিজের পেজ', places: 'আসন সংখ্যা', placesHint: 'সীমা না থাকলে খালি রাখুন।',
  about: 'ইভেন্ট সম্পর্কে', poster: 'পোস্টার', posterHint: 'না থাকলে বাদ দিন। তখন নাম দিয়ে একটি রঙিন পোস্টার তৈরি হবে।', addPoster: 'ছবি বেছে নিন', changePoster: 'ছবি বদলান', removePoster: 'ছবি সরান', posterBusy: 'ছবি যোগ হচ্ছে',
  optional: 'না দিলেও চলবে',
  save: 'ইভেন্ট যোগ করুন', send: 'যাচাইয়ের জন্য পাঠান', change: 'পরিবর্তন সেভ করুন', saving: 'সেভ হচ্ছে', resend: 'সবার জন্য দেওয়া ইভেন্ট বদলালে সেটি আবার যাচাই করা হয়। ততক্ষণ অন্য কেউ দেখতে পাবে না।',
  kept: 'আগেরবার যা লিখেছিলেন তা রাখা আছে।', startAgain: 'নতুন করে শুরু করুন', fix: 'কিছু তথ্য বাকি আছে। চিহ্ন দেওয়া ঘরগুলো দেখুন।',
  errors: {
    needTitle: 'ইভেন্টের নাম লিখুন।', longTitle: 'নাম ২০০ অক্ষরের মধ্যে রাখুন।', needType: 'ধরন বেছে নিন।', needDate: 'তারিখ দিন।', needTime: 'সময় দিন, অথবা “সারা দিন” চালু করুন।',
    past: 'এই তারিখ পার হয়ে গেছে।', endBefore: 'শেষ হওয়ার সময় শুরুর আগে পড়ছে।', tooLong: 'একটি ইভেন্ট সর্বোচ্চ দুই মাস চলতে পারে।', needCity: 'শহর বা “অনলাইন” বেছে নিন।', badLink: 'লিংকটি কাজ করছে না। আবার কপি করুন।',
    badPrice: 'সংখ্যায় লিখুন, যেমন ২০০।', priceOrder: 'সর্বোচ্চ মূল্য প্রথম মূল্যের চেয়ে কম।', badPlaces: 'সংখ্যায় লিখুন, অথবা খালি রাখুন।', longText: 'লেখাটি বেশি বড়।', closeLate: 'এটি ইভেন্ট শেষ হওয়ার পরের সময়।',
  },
  answers: { signIn: 'আবার সাইন ইন করে সেভ করুন। আপনার লেখা রাখা আছে।', tooMany: 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার করুন।', failed: 'কাজটি হয়নি। আবার চেষ্টা করুন।', badImage: 'এই ফাইলটি ব্যবহার করা যাচ্ছে না। JPG, PNG বা WebP ছবি দিন।' },
  own: {
    title: 'আপনার ইভেন্ট', teamTitle: 'আপনার টিমের ইভেন্ট', otherTitle: 'মডারেটর হিসেবে', edit: 'বদলান', copy: 'এমন আরেকটি যোগ করুন', cancel: 'ইভেন্ট বাতিল করুন', cancelTitle: 'ইভেন্টটি বাতিল করবেন?', cancelBody: 'সবার তালিকায় এটি “বাতিল” লেখা হয়ে থাকবে, যাতে কেউ ভুল করে না যায়।', cancelConfirm: 'বাতিল করুন', restore: 'আবার চালু করুন',
    remove: 'মুছুন', removeTitle: 'ইভেন্টটি মুছবেন?', removeBody: '“{title}” সবার কাছ থেকে মুছে যাবে, আর ফেরানো যাবে না। কেউ যাচ্ছে বলে থাকলে না মুছে বাতিল করুন।', removeConfirm: 'ইভেন্ট মুছুন',
    pending: 'যাচাই চলছে', pendingBody: 'আমরা দেখে নেওয়ার আগে পর্যন্ত এই পাতা শুধু আপনিই দেখতে পাচ্ছেন।', draft: 'এখনো প্রকাশ হয়নি', draftBody: 'এই পাতা শুধু আপনি ও আপনার টিম দেখতে পাচ্ছেন।', rejected: 'গ্রহণ করা হয়নি', rejectedBody: 'এই পাতা শুধু আপনিই দেখতে পাচ্ছেন।', reason: 'কারণ: {reason}',
  },
};

export const createText: Record<Locale, CreateText> = { en, bn };
