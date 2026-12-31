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
      ['What you add', 'We keep your teams, the events you say you are going to, and the events you save.'],
      ['Who can see it', 'Your teammates see your name and the events you are going to. Everyone else sees only how many people are going. Saved events are yours alone. Nobody else sees your email address on the site.'],
      ['Where it is kept', 'The database is with Supabase in Singapore, and the website runs on Vercel. Like any web host, they keep short technical records of visits. We do not sell your details or give them to anyone else.'],
      ['On your device', 'The site uses cookies only to keep you signed in, and remembers whether you chose the dark theme. In the Android app, your own dates stay on your phone.'],
      ['Deleting it', 'You can delete your account on the account page. Your name, email address and saved events are deleted for good, and you leave your teams. Events you added for a team stay with it.'],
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
      ['আপনি যা যোগ করেন', 'আপনার টিম, যেসব ইভেন্টে যাচ্ছেন বলে জানান, আর যেসব ইভেন্ট সেভ করেন, সেগুলো আমরা রাখি।'],
      ['কে দেখতে পায়', 'টিমের সবাই আপনার নাম ও আপনি কোন ইভেন্টে যাচ্ছেন তা দেখতে পায়। অন্যরা শুধু কতজন যাচ্ছে সেই সংখ্যা দেখে। সেভ করা ইভেন্ট শুধু আপনিই দেখেন। সাইটে আর কেউ আপনার ইমেইল ঠিকানা দেখতে পায় না।'],
      ['কোথায় থাকে', 'ডেটাবেস থাকে সিঙ্গাপুরে, সুপাবেসে। ওয়েবসাইট চলে ভার্সেলে। যেকোনো ওয়েব হোস্টের মতো তারাও অল্প সময়ের জন্য ভিজিটের কারিগরি তথ্য রাখে। আমরা আপনার তথ্য বিক্রি করি না, অন্য কাউকে দিইও না।'],
      ['আপনার ডিভাইসে', 'আপনাকে সাইন ইন রাখতেই শুধু কুকি ব্যবহার হয়, আর গাঢ় থিম বেছেছেন কি না তা মনে রাখা হয়। অ্যান্ড্রয়েড অ্যাপে আপনার নিজের তারিখ আপনার ফোনেই থাকে।'],
      ['মুছে ফেলা', 'অ্যাকাউন্ট পাতা থেকে অ্যাকাউন্ট মুছতে পারেন। আপনার নাম, ইমেইল ঠিকানা ও সেভ করা ইভেন্ট একেবারে মুছে যাবে, আর আপনি সব টিম থেকে বাদ যাবেন। টিমের জন্য যোগ করা ইভেন্ট টিমেই থাকবে।'],
      ['প্রশ্ন', 'গিটহাবে জিজ্ঞাসা করুন। সেখানে সবাই পড়তে পারে, তাই ব্যক্তিগত তথ্য লিখবেন না।'],
    ],
    link: 'গিটহাবে জিজ্ঞাসা করুন',
  },
};
