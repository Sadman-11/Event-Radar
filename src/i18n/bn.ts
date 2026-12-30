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
    teamOnly: 'শুধু আপনার টিম', teamOnlyHint: 'টিমের বাইরে কেউ এই পাতা খুলতে পারে না।', placeSoon: 'জায়গা পরে জানানো হবে', eventPage: 'ইভেন্টের পেজ', goingFailed: 'কাজটি হয়নি। আবার চেষ্টা করুন।', closed: 'ইভেন্টটি আর খোলা নেই।',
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
    title: 'আপনার টিম যেখানে যাচ্ছে', count: 'আগামী ৩০ দিনে {events}।', filter: 'টিমের কাউকে বেছে নিন', everyone: 'সবাই', unnamed: 'নতুন সদস্য', manage: 'সদস্য ও আমন্ত্রণ',
    outTitle: 'আপনার টিম কোথায় যাচ্ছে দেখুন', outBody: 'সাইন ইন করে টিম শুরু করুন, তারপর সবাইকে লিংক পাঠান। তখন কে কোথায় যাচ্ছে সবাই দেখতে পাবে।', signIn: 'সাইন ইন',
    startTitle: 'আপনার টিম শুরু করুন', startBody: 'সদস্যদের ডাকার জন্য একটি লিংক পাবেন। কেউ আগেই টিম শুরু করে থাকলে তার কাছ থেকে লিংক নিন।', start: 'টিম শুরু করুন',
    teamName: 'টিমের নাম', yourName: 'আপনার নাম', yourNameHint: 'টিমের সবাই এই নামটি দেখবে।', you: 'আপনি',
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
  signIn: {
    title: 'সাইন ইন', lead: 'টিমে যোগ দিতে বা যাচ্ছেন জানাতে সাইন ইন লাগে। শুধু দেখার জন্য লাগে না।',
    email: 'ইমেইল', emailHint: 'আমরা একটি লিংক পাঠাব। কোনো পাসওয়ার্ড নেই।', send: 'লিংক পাঠান', google: 'Google দিয়ে চালিয়ে যান', or: 'অথবা',
    off: 'সাইন ইন এখনো চালু হয়নি।', terms: 'সাইন ইন করলে আপনি ব্যবহারের শর্ত মেনে নিচ্ছেন।', already: 'আপনি সাইন ইন করা আছেন',
  },
  join: {
    title: '{team} টিমে যোগ দিন', body: 'টিমের সবাই আপনার নাম ও আপনি কোন ইভেন্টে যাচ্ছেন তা দেখতে পাবে।', one: 'এই টিমে ১ জন আছেন।', many: 'এই টিমে {count} জন আছেন।',
    button: 'টিমে যোগ দিন', signIn: 'যোগ দিতে সাইন ইন করুন', already: 'আপনি এই টিমে আছেন।', open: 'টিম কোথায় যাচ্ছে দেখুন',
    badTitle: 'লিংকটি কাজ করছে না', badBody: 'এটি পুরোনো হতে পারে। টিমের কারও কাছ থেকে নতুন লিংক নিন।',
  },
  manage: {
    title: 'সদস্য ও আমন্ত্রণ', back: 'টিমে ফিরে যান', invite: 'আমন্ত্রণ লিংক', inviteBody: 'এই লিংক যার কাছে আছে সে টিমে যোগ দিতে পারবে এবং কে কোথায় যাচ্ছে দেখতে পাবে। {date} পর্যন্ত কাজ করবে।', share: 'লিংক শেয়ার করুন', copied: 'লিংক কপি হয়েছে',
    message: 'ইভেন্ট রাডারে {team} টিমে যোগ দিন', fresh: 'নতুন লিংক বানান', freshBody: 'পুরোনো লিংক আর কাজ করবে না।', stop: 'লিংক বন্ধ করুন', stopBody: 'এই লিংক দিয়ে আর কেউ যোগ দিতে পারবে না। যারা আছেন তারা থাকবেন।',
    none: 'কোনো চালু লিংক নেই। আমন্ত্রণ জানাতে একটি বানান।', askOwner: 'কোনো চালু লিংক নেই। যিনি টিম চালান তিনি একটি বানাতে পারেন।',
    people: 'সদস্য', owner: 'টিম চালান', remove: 'বাদ দিন', removeLabel: '{name}-কে বাদ দিন', removeTitle: '{name}-কে বাদ দেবেন?', removeBody: 'তিনি আর টিম বা টিমের ইভেন্ট দেখতে পাবেন না। আমন্ত্রণ লিংকটিও বন্ধ হয়ে যাবে।',
    leave: 'টিম ছাড়ুন', leaveTitle: '{team} টিম ছাড়বেন?', leaveBody: 'আপনি আর টিম বা টিমের ইভেন্ট দেখতে পাবেন না। আপনিই শেষ সদস্য হলে টিম ও এর ইভেন্ট মুছে যাবে।',
    rename: 'নাম বদলান', another: 'আরেকটি টিম শুরু করুন',
  },
  account: {
    title: 'আপনার অ্যাকাউন্ট', signedIn: '{email} দিয়ে সাইন ইন করা', save: 'নাম সেভ করুন', signOut: 'সাইন আউট', delete: 'অ্যাকাউন্ট মুছুন', deleteTitle: 'অ্যাকাউন্ট মুছে ফেলবেন?',
    deleteBody: 'আপনার নাম, ব্যক্তিগত তারিখ ও সেভ করা ইভেন্ট একেবারে মুছে যাবে, আর আপনি সব টিম থেকে বাদ যাবেন। টিমের জন্য যোগ করা ইভেন্ট টিমেই থাকবে।', deleteConfirm: 'আমার অ্যাকাউন্ট মুছুন',
  },
  answers: {
    failed: 'কাজটি হয়নি। আবার চেষ্টা করুন।', tooMany: 'অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট পরে আবার করুন।', badEmail: 'এটি ইমেইল ঠিকানা নয়।', off: 'সাইন ইন এখনো চালু হয়নি।',
    sent: 'লিংক পাঠানো হয়েছে। এই ব্রাউজারেই সেটি খুলুন।', link: 'লিংকটি পুরোনো বা আগেই ব্যবহার হয়েছে। নতুন একটি নিন।', signIn: 'আগে সাইন ইন করুন।', saved: 'সেভ হয়েছে',
    needName: 'আপনার নাম লিখুন, সর্বোচ্চ ৬০ অক্ষর।', needTeam: 'টিমের একটি নাম লিখুন, সর্বোচ্চ ৬০ অক্ষর।', oldLink: 'লিংকটি আর কাজ করছে না। টিমের কারও কাছ থেকে নতুন লিংক নিন।', full: 'এই টিমে আর জায়গা নেই।',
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
