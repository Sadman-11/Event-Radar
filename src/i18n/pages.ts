import type { Locale } from './config';

export interface TextPage {
  title: string;
  lead: string;
  sections: [title: string, body: string][];
  /** The link at the end, which opens the project on GitHub. */
  link: string;
}

/** Long texts live apart from the interface messages, so no other page carries them. */
export const about: Record<Locale, TextPage> = {
  en: {
    title: 'About Event Radar',
    lead: 'It keeps the events you and your teammates are taking part in, and reminds you in time.',
    sections: [
      ['Your team comes first', 'Say you are going, and your team sees it. You see who else is going to what, for the next 30 days.'],
      ['Public events too', 'You can also look through public events in Bangladesh by city, date and type. You do not need an account to look around.'],
      ['Events belong to their hosts', 'Most events are run by someone else, such as a university club. Event Radar links to the official page, and you register there.'],
      ['Reminders on your phone', 'The Android app keeps your own dates too, such as exams and quizzes, and reminds you even without a connection.'],
      ['The code is public', 'You can read it on GitHub, report a problem or suggest something.'],
    ],
    link: 'See it on GitHub',
  },
  bn: {
    title: 'ইভেন্ট রাডার সম্পর্কে',
    lead: 'আপনি ও আপনার টিম যেসব ইভেন্টে অংশ নিচ্ছেন সেগুলো এখানে থাকে, আর সময়মতো মনে করিয়ে দেওয়া হয়।',
    sections: [
      ['আগে আপনার টিম', 'আপনি যাচ্ছেন জানালে আপনার টিম তা দেখতে পায়। আগামী ৩০ দিনে কে কোথায় যাচ্ছে, আপনিও দেখতে পান।'],
      ['সবার জন্য খোলা ইভেন্টও আছে', 'শহর, তারিখ ও ধরন অনুযায়ী বাংলাদেশের ইভেন্ট দেখতে পারেন। দেখার জন্য অ্যাকাউন্ট লাগে না।'],
      ['ইভেন্ট আয়োজকের', 'বেশিরভাগ ইভেন্ট অন্য কেউ আয়োজন করে, যেমন বিশ্ববিদ্যালয়ের কোনো ক্লাব। ইভেন্ট রাডার মূল পেজের লিংক দেয়, রেজিস্ট্রেশন সেখানেই করতে হয়।'],
      ['ফোনে রিমাইন্ডার', 'অ্যান্ড্রয়েড অ্যাপে পরীক্ষা বা কুইজের মতো নিজের তারিখও রাখা যায়। ইন্টারনেট না থাকলেও সেটি মনে করিয়ে দেয়।'],
      ['কোড সবার জন্য খোলা', 'গিটহাবে কোড পড়তে পারেন, সমস্যা জানাতে পারেন বা পরামর্শ দিতে পারেন।'],
    ],
    link: 'গিটহাবে দেখুন',
  },
};

export const terms: Record<Locale, TextPage> = {
  en: {
    title: 'Terms of use',
    lead: 'Last changed on 31 December 2026. By using Event Radar you agree to these terms.',
    sections: [
      ['What you get', 'Event Radar is free. It comes as it is, with no promise that it always works or has no mistakes.'],
      ['Check what matters', 'Event details can be wrong or change, and a reminder can come late or not at all. For an exam, a deadline or a paid ticket, check with the host or your university too.'],
      ['Events and hosts', 'Registration, payment, refunds and entry are between you and the host. Saying you are going tells your team. It does not register you.'],
      ['Your team', 'Teammates see your name and the events you are going to. Invite only people you want to share that with.'],
      ['What you add', 'Add only what you are allowed to share. Leave out anything false, harmful or illegal, and other people’s private details. What breaks this can be removed.'],
      ['Changes and questions', 'If these terms change, the date at the top changes too. You can ask questions on GitHub. Anyone can read them there, so leave out private details.'],
    ],
    link: 'Ask on GitHub',
  },
  bn: {
    title: 'ব্যবহারের শর্ত',
    lead: 'সর্বশেষ পরিবর্তন ৩১ ডিসেম্বর ২০২৬। ইভেন্ট রাডার ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন।',
    sections: [
      ['আপনি যা পাচ্ছেন', 'ইভেন্ট রাডার বিনামূল্যের। এটি যেমন আছে তেমনই দেওয়া হচ্ছে। সবসময় কাজ করবে বা কোনো ভুল থাকবে না, এমন নিশ্চয়তা নেই।'],
      ['জরুরি বিষয় যাচাই করুন', 'ইভেন্টের তথ্য ভুল হতে পারে বা বদলাতে পারে, আর রিমাইন্ডার দেরিতে আসতে পারে বা না-ও আসতে পারে। পরীক্ষা, শেষ তারিখ বা টিকিটের ক্ষেত্রে আয়োজক বা বিশ্ববিদ্যালয়ের কাছেও জেনে নিন।'],
      ['ইভেন্ট ও আয়োজক', 'রেজিস্ট্রেশন, টাকা, ফেরত ও প্রবেশ আপনার ও আয়োজকের ব্যাপার। আপনি যাচ্ছেন জানালে আপনার টিম জানতে পারে, কিন্তু তাতে রেজিস্ট্রেশন হয় না।'],
      ['আপনার টিম', 'টিমের সবাই আপনার নাম ও আপনি কোন ইভেন্টে যাচ্ছেন তা দেখতে পায়। যাদের জানাতে চান শুধু তাদেরই আমন্ত্রণ জানান।'],
      ['আপনি যা যোগ করেন', 'যা শেয়ার করার অনুমতি আছে শুধু তা-ই যোগ করুন। মিথ্যা, ক্ষতিকর বা বেআইনি কিছু এবং অন্যের ব্যক্তিগত তথ্য দেবেন না। এমন কিছু থাকলে তা সরিয়ে দেওয়া হতে পারে।'],
      ['পরিবর্তন ও প্রশ্ন', 'শর্ত বদলালে ওপরের তারিখও বদলাবে। প্রশ্ন থাকলে গিটহাবে জিজ্ঞাসা করুন। সেখানে সবাই পড়তে পারে, তাই ব্যক্তিগত তথ্য লিখবেন না।'],
    ],
    link: 'গিটহাবে জিজ্ঞাসা করুন',
  },
};

export const privacy: Record<Locale, TextPage> = {
  en: {
    title: 'Privacy',
    lead: 'Last changed on 31 December 2026. This is what Event Radar keeps about you, and who can see it.',
    sections: [
      ['Looking around', 'You can look through public events without an account. There are no ads and no trackers on the site.'],
      ['When you sign in', 'We keep your email address and your name. If you use Google, it also gives us the address of your profile picture. We never see your Google password, and we cannot open your mail, contacts or calendar.'],
      ['What you add', 'We keep your teams, the events you add, say you are going to or save, the private dates you write down, and the hosts you follow.'],
      ['Reminders', 'If you turn on notifications, we keep an address for that browser. Reminders reach it through the browser’s own push service, such as Google’s or Apple’s, and are encrypted on the way. Emails go through our mail provider. You can turn either off on the account page.'],
      ['Who can see it', 'Your teammates see your name and the events you are going to. If you say you are going to a host’s event, the people who run that host see your name, never your email address. A host’s followers are shown only as a number. Everyone else sees only how many people are going. The site shows your saved events and private dates to nobody else, not even to your team or the people who run it. Nobody else sees your email address on the site.'],
      ['Where it is kept', 'The database is with Supabase in Singapore, and the website runs on Vercel. Like any web host, they keep short technical records of visits. We do not sell your details or give them to anyone else.'],
      ['Filling in from a post', 'When you paste a link or a post to fill in an event, Google’s Gemini may read that text, and the page behind the link, to find the date, the place and the rest. Your name and email address are not sent along. Depending on the plan, Google may use such text to improve its products, so leave out private details.'],
      ['On your device', 'The site uses cookies only to keep you signed in, and remembers whether you chose the dark theme. In the Android app, your own dates stay on your phone.'],
      ['Deleting it', 'You can delete your account on the account page. Your name, email address, private dates and saved events are deleted for good, and you leave your teams. Events you added for a team stay with it.'],
      ['Questions', 'Ask on GitHub. Anyone can read what is written there, so leave out private details.'],
    ],
    link: 'Ask on GitHub',
  },
  bn: {
    title: 'গোপনীয়তা',
    lead: 'সর্বশেষ পরিবর্তন ৩১ ডিসেম্বর ২০২৬। ইভেন্ট রাডার আপনার সম্পর্কে কী রাখে, আর কে তা দেখতে পায়, এখানে লেখা আছে।',
    sections: [
      ['শুধু দেখলে', 'অ্যাকাউন্ট ছাড়াই সবার জন্য খোলা ইভেন্ট দেখতে পারেন। সাইটে কোনো বিজ্ঞাপন বা ট্র্যাকার নেই।'],
      ['সাইন ইন করলে', 'আমরা আপনার ইমেইল ঠিকানা ও নাম রাখি। গুগল দিয়ে সাইন ইন করলে গুগল আপনার প্রোফাইল ছবির ঠিকানাও দেয়। আমরা আপনার গুগল পাসওয়ার্ড দেখতে পাই না, আর আপনার মেইল, কন্টাক্ট বা ক্যালেন্ডার খুলতে পারি না।'],
      ['আপনি যা যোগ করেন', 'আপনার টিম, যেসব ইভেন্ট যোগ করেন, যেগুলোতে যাচ্ছেন বা সেভ করেন, আপনার ব্যক্তিগত তারিখ, আর যেসব আয়োজককে অনুসরণ করেন, এগুলো আমরা রাখি।'],
      ['রিমাইন্ডার', 'নোটিফিকেশন চালু করলে আমরা ওই ব্রাউজারের একটি ঠিকানা রাখি। রিমাইন্ডার ব্রাউজারের নিজের পুশ সেবা দিয়ে যায়, যেমন গুগল বা অ্যাপলের, আর পথে তা এনক্রিপ্ট করা থাকে। ইমেইল যায় আমাদের মেইল সেবাদাতার মাধ্যমে। অ্যাকাউন্ট পাতা থেকে দুটোই বন্ধ করা যায়।'],
      ['কে দেখতে পায়', 'টিমের সবাই আপনার নাম ও আপনি কোন ইভেন্টে যাচ্ছেন তা দেখতে পায়। কোনো আয়োজকের ইভেন্টে যাবেন বললে সেই আয়োজকের লোকেরা আপনার নাম দেখতে পান, ইমেইল ঠিকানা কখনো নয়। কোন আয়োজককে কতজন অনুসরণ করছেন, শুধু সেই সংখ্যাটি দেখানো হয়। অন্যরা শুধু কতজন যাচ্ছে সেই সংখ্যা দেখে। সেভ করা ইভেন্ট ও ব্যক্তিগত তারিখ সাইট আর কাউকে দেখায় না, আপনার টিম বা যারা সাইট চালায় তাদেরও না। সাইটে আর কেউ আপনার ইমেইল ঠিকানা দেখতে পায় না।'],
      ['কোথায় থাকে', 'ডেটাবেস থাকে সিঙ্গাপুরে, সুপাবেসে। ওয়েবসাইট চলে ভার্সেলে। যেকোনো ওয়েব হোস্টের মতো তারাও অল্প সময়ের জন্য ভিজিটের কারিগরি তথ্য রাখে। আমরা আপনার তথ্য বিক্রি করি না, অন্য কাউকে দিইও না।'],
      ['পোস্ট থেকে পূরণ', 'ইভেন্ট পূরণ করতে লিংক বা পোস্ট পেস্ট করলে গুগলের জেমিনি সেই লেখা ও লিংকের পাতা পড়তে পারে, যাতে তারিখ, জায়গা ও বাকি তথ্য পাওয়া যায়। আপনার নাম বা ইমেইল ঠিকানা পাঠানো হয় না। প্ল্যান অনুযায়ী গুগল এমন লেখা নিজেদের সেবা ভালো করতে ব্যবহার করতে পারে, তাই ব্যক্তিগত তথ্য বাদ দিন।'],
      ['আপনার ডিভাইসে', 'আপনাকে সাইন ইন রাখতেই শুধু কুকি ব্যবহার হয়, আর গাঢ় থিম বেছেছেন কি না তা মনে রাখা হয়। অ্যান্ড্রয়েড অ্যাপে আপনার নিজের তারিখ আপনার ফোনেই থাকে।'],
      ['মুছে ফেলা', 'অ্যাকাউন্ট পাতা থেকে অ্যাকাউন্ট মুছতে পারেন। আপনার নাম, ইমেইল ঠিকানা, ব্যক্তিগত তারিখ ও সেভ করা ইভেন্ট একেবারে মুছে যাবে, আর আপনি সব টিম থেকে বাদ যাবেন। টিমের জন্য যোগ করা ইভেন্ট টিমেই থাকবে।'],
      ['প্রশ্ন', 'গিটহাবে জিজ্ঞাসা করুন। সেখানে সবাই পড়তে পারে, তাই ব্যক্তিগত তথ্য লিখবেন না।'],
    ],
    link: 'গিটহাবে জিজ্ঞাসা করুন',
  },
};

/** For people who want their event listed. Short, because the form explains itself. */
export const guide: Record<Locale, TextPage> = {
  en: {
    title: 'How to add an event',
    lead: 'It takes about two minutes, and most of it can be filled in from a link.',
    sections: [
      ['Start from a link or a post', 'Paste a Luma link, a public LinkedIn post or the text of a Facebook post. We fill in what we find. A wrong date is worse than an empty one, so check each detail before you save.'],
      ['Choose who can see it', 'An event for your team shows up for the team at once, and nobody else can open it. An event for everyone is checked first, usually to see that the date, the place and the links are right.'],
      ['Point to the official page', 'If people register somewhere else, add that link. It gets its own “Register” button. Saying “I’m going” here tells the team, but does not register anybody.'],
      ['A poster helps, but is not needed', 'Your poster is shown whole, never cropped. Without one, the event gets a coloured poster with its name and date.'],
      ['When something changes', 'Open the event and choose “Change it”. People see the new time next to the old one. If it is off, cancel it instead of deleting it, so nobody turns up.'],
    ],
    link: 'Ask on GitHub',
  },
  bn: {
    title: 'ইভেন্ট যোগ করার নিয়ম',
    lead: 'মিনিট দুয়েক লাগে, আর বেশির ভাগ তথ্য লিংক থেকেই পূরণ হয়ে যায়।',
    sections: [
      ['লিংক বা পোস্ট দিয়ে শুরু করুন', 'লুমার লিংক, লিংকডইনের খোলা পোস্ট বা ফেসবুক পোস্টের লেখা পেস্ট করুন। আমরা যা পাই তা পূরণ করে দিই। ভুল তারিখের চেয়ে খালি ঘর ভালো, তাই সেভ করার আগে সব দেখে নিন।'],
      ['কে দেখতে পাবে তা বেছে নিন', 'টিমের ইভেন্ট টিম সঙ্গে সঙ্গেই দেখতে পায়, বাইরের কেউ খুলতে পারে না। সবার জন্য দেওয়া ইভেন্টের তারিখ, জায়গা ও লিংক আগে দেখে নেওয়া হয়।'],
      ['মূল পেজের লিংক দিন', 'রেজিস্ট্রেশন অন্য কোথাও হলে সেই লিংক দিন। এর জন্য আলাদা বোতাম থাকবে। এখানে “আমি যাচ্ছি” জানালে টিম জানতে পারে, কিন্তু রেজিস্ট্রেশন হয় না।'],
      ['পোস্টার থাকলে ভালো, না থাকলেও চলে', 'পোস্টার পুরোটাই দেখানো হয়, কাটা হয় না। না থাকলে নাম ও তারিখ দিয়ে একটি রঙিন পোস্টার তৈরি হয়।'],
      ['কিছু বদলালে', 'ইভেন্ট খুলে “বদলান” বেছে নিন। নতুন সময়ের পাশে আগের সময়ও দেখা যাবে। ইভেন্ট না হলে মুছবেন না, বাতিল করুন, যাতে কেউ ভুল করে না যায়।'],
    ],
    link: 'গিটহাবে জিজ্ঞাসা করুন',
  },
};
