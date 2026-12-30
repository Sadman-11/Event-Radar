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
