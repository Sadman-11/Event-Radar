import type { Messages } from './en';

export const bn: Messages = {
  nav: {
    discover: 'ইভেন্ট', team: 'টিম', calendar: 'ক্যালেন্ডার', myDates: 'আমার তারিখ', create: 'নতুন', createEvent: 'ইভেন্ট দিন',
    signIn: 'সাইন ইন', search: 'খুঁজুন', main: 'মূল মেনু', skip: 'মূল অংশে যান', home: 'ইভেন্ট রাডার, প্রথম পাতা',
    switchLanguage: 'ইংরেজিতে দেখুন', light: 'হালকা থিম', dark: 'গাঢ় থিম',
  },
  home: {
    thisWeekIn: '{city} এই সপ্তাহে', allPlaces: 'সারা দেশে',
    searchPlaceholder: 'ইভেন্ট, আয়োজক বা জায়গা',
    weekChart: 'প্রতিদিনের ইভেন্ট', dayLabel: '{day}, {count}',
    nextUp: 'আগামী সাত দিন', onDay: '{day}', results: '“{q}” খুঁজে যা পাওয়া গেল',
    weekend: 'এই সপ্তাহান্তে', cities: 'অন্য শহরে', later: 'এরপর',
    clear: 'মুছুন', showAll: 'সব ইভেন্ট দেখুন',
  },
  categories: {
    all: 'সব ইভেন্ট', hackathons: 'হ্যাকাথন', meetups: 'মিটআপ', workshops: 'ওয়ার্কশপ',
    conferences: 'কনফারেন্স', fests: 'ক্যাম্পাস ফেস্ট', private: 'আমার তারিখ',
  },
  category: {
    hackathons: 'হ্যাকাথন', meetups: 'মিটআপ', workshops: 'ওয়ার্কশপ', conferences: 'কনফারেন্স', fests: 'ক্যাম্পাস ফেস্ট', private: 'আমার তারিখ',
  },
  filters: {
    open: 'ফিল্টার', title: 'ফিল্টার', date: 'তারিখ', city: 'শহর', price: 'প্রবেশমূল্য', place: 'কোথায়',
    any: 'যেকোনো', anyDate: 'আগামী সাত দিন', today: 'আজ', weekend: 'এই সপ্তাহান্তে', month: 'আগামী ৩০ দিন',
    allCities: 'সব শহর', free: 'ফ্রি', paid: 'টিকিট লাগবে', online: 'অনলাইন', inPerson: 'সরাসরি',
    apply: 'ইভেন্ট দেখুন', reset: 'আবার শুরু', close: 'বন্ধ করুন',
  },
  event: {
    countOne: '১টি ইভেন্ট', countMany: '{count}টি ইভেন্ট', cancelledShort: 'বাতিল', whatsapp: 'হোয়াটসঅ্যাপ', facebook: 'ফেসবুক', messenger: 'মেসেঞ্জার',
    free: 'ফ্রি', from: '{price} থেকে', price: '{price}', online: 'অনলাইন', going: '{count} জন যাচ্ছেন', beFirst: 'আপনিই প্রথম',
    save: '{title} সেভ করুন', saved: 'সেভ করা আছে। {title} সরান', allDay: 'সারা দিন', timeRange: '{start} থেকে {end}',
    openMaps: 'গুগল ম্যাপে দেখুন', onlineLink: 'যাঁরা যাচ্ছেন, আয়োজক তাঁদের লিংক দেবেন',
    hostedBy: 'আয়োজনে {host}', verified: 'যাচাই করা আয়োজক', about: 'ইভেন্ট সম্পর্কে', whoIsGoing: 'কারা যাচ্ছেন',
    similar: 'এগুলোও দেখতে পারেন', entry: 'প্রবেশ', payNote: 'টাকা দেবেন আয়োজকের নিজের পেজে।', register: 'রেজিস্ট্রেশন করুন', registerHint: '{site} খুলবে',
    going2: 'আপনি যাচ্ছেন', imGoing: 'আমি যাচ্ছি', cantGo: 'যেতে পারছি না', share: 'শেয়ার', copyLink: 'লিংক কপি করুন', copied: 'লিংক কপি হয়েছে',
    addToCalendar: 'ক্যালেন্ডারে যোগ করুন', google: 'গুগল ক্যালেন্ডার', outlook: 'আউটলুক', ics: 'ক্যালেন্ডার ফাইল (.ics)',
    placesLeft: 'আর {count}টি জায়গা বাকি', full: 'সব জায়গা ভরে গেছে', fullHint: 'সেভ করে রাখুন। কেউ না গেলে জায়গা খালি হতে পারে।',
    fullButton: 'জায়গা নেই',
    cancelled: 'ইভেন্টটি বাতিল হয়েছে', cancelledHint: 'আয়োজক ইভেন্টটি বাতিল করেছেন। ওই দিন কোনো আয়োজন নেই।',
    finished: 'ইভেন্টটি শেষ হয়েছে', finishedHint: 'এই আয়োজকের অন্য ইভেন্ট দেখুন।',
    changed: 'সময় বদলেছে', changedHint: 'আগে ছিল {old}। রিমাইন্ডার নতুন সময় মেনে যাবে।',
    remindMe: 'মনে করিয়ে দিন', dayBefore: '১ দিন আগে', twoHours: '২ ঘণ্টা আগে', atStart: 'শুরুর সময়',
    remindHint: 'রাত ১১টা থেকে সকাল ৭টার মধ্যে আমরা কিছু পাঠাই না।', moreDates: 'আরও ইভেন্ট দেখুন',
  },
  team: {
    title: 'আপনার টিম যেখানে যাচ্ছে', count: 'আগামী ৩০ দিনে {events}।', filter: 'টিমের কাউকে বেছে নিন', everyone: 'সবাই', you: 'আপনি',
    home: 'আপনার টিম যাচ্ছে', all: 'সব দেখুন', from: 'আপনার টিম থেকে', nobody: 'আপনার টিমের কেউ এখনো যাচ্ছেন না।', going: '{names} যাচ্ছেন', more: '+{count}',
    emptyTitle: 'এখনো কিছু ঠিক হয়নি', emptyBody: 'টিমের কেউ “আমি যাচ্ছি” চাপলে ইভেন্টটি এখানে দেখা যাবে।',
    emptyWho: '{name} এখনো কোথাও যাচ্ছেন না।', emptyYou: 'আপনি এখনো কোথাও যাচ্ছেন না।', find: 'ইভেন্ট খুঁজুন',
  },
  empty: {
    title: 'এখনো কিছু নেই', filtered: 'এই ফিল্টারে কোনো ইভেন্ট পাওয়া যায়নি।', none: 'এই কয় দিনে কোনো ইভেন্ট নেই।',
    cta: 'ইভেন্ট দিন',
  },
  footer: {
    line: 'কাছের ভালো কিছু যেন বাদ না যায়।', explore: 'ঘুরে দেখুন', hosts: 'আয়োজকদের জন্য', about: 'ইভেন্ট রাডার', aboutPage: 'পরিচিতি', terms: 'ব্যবহারের শর্ত', github: 'গিটহাব', language: 'ভাষা',
  },
  sample: 'এগুলো নমুনা ইভেন্ট ও মানুষ, শুধু ডিজাইন দেখার জন্য।',
  notFound: { title: 'পাতাটি এখানে নেই', body: 'লিংকটি পুরোনো হতে পারে, অথবা ইভেন্টটি সরিয়ে নেওয়া হয়েছে।', cta: 'এই সপ্তাহের ইভেন্ট দেখুন' },
  soon: { title: 'এখনো তৈরি হয়নি', body: 'পাতাটি নতুন ডিজাইনের পরের ধাপে আসবে।', cta: 'এই সপ্তাহে ফিরে যান' },
  cities: {
    dhaka: 'ঢাকা', chattogram: 'চট্টগ্রাম', rajshahi: 'রাজশাহী', khulna: 'খুলনা', sylhet: 'সিলেট', barishal: 'বরিশাল',
    rangpur: 'রংপুর', mymensingh: 'ময়মনসিংহ', online: 'অনলাইন',
  },
};

/** "In Dhaka" is one word in Bangla, so each city needs its own form. */
export const bnInCity: Record<string, string> = {
  dhaka: 'ঢাকায়', chattogram: 'চট্টগ্রামে', rajshahi: 'রাজশাহীতে', khulna: 'খুলনায়', sylhet: 'সিলেটে', barishal: 'বরিশালে',
  rangpur: 'রংপুরে', mymensingh: 'ময়মনসিংহে', online: 'অনলাইনে',
};

/** Neighbourhood names. Anything not listed is shown the way the host typed it. */
export const bnAreas: Record<string, string> = {
  Aftabnagar: 'আফতাবনগর', Banani: 'বনানী', Dhanmondi: 'ধানমন্ডি', Mirpur: 'মিরপুর', Uttara: 'উত্তরা', 'Old Dhaka': 'পুরান ঢাকা',
  Gulshan: 'গুলশান', Mohammadpur: 'মোহাম্মদপুর', Bashundhara: 'বসুন্ধরা', Agrabad: 'আগ্রাবাদ', Zindabazar: 'জিন্দাবাজার', Boyra: 'বয়রা',
};
