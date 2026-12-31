import type { BuiltInCity } from './types';

const NAMES: Record<BuiltInCity, [en: string, bn: string][]> = {
  dhaka: [
    ['Aftabnagar', 'আফতাবনগর'], ['Agargaon', 'আগারগাঁও'], ['Badda', 'বাড্ডা'], ['Banani', 'বনানী'], ['Bashundhara', 'বসুন্ধরা'], ['Dhanmondi', 'ধানমন্ডি'],
    ['Farmgate', 'ফার্মগেট'], ['Gulshan', 'গুলশান'], ['Mirpur', 'মিরপুর'], ['Mohakhali', 'মহাখালী'], ['Mohammadpur', 'মোহাম্মদপুর'], ['Motijheel', 'মতিঝিল'],
    ['Old Dhaka', 'পুরান ঢাকা'], ['Palashi', 'পলাশী'], ['Rampura', 'রামপুরা'], ['Savar', 'সাভার'], ['Shahbagh', 'শাহবাগ'], ['Tejgaon', 'তেজগাঁও'], ['Uttara', 'উত্তরা'],
  ],
  chattogram: [['Agrabad', 'আগ্রাবাদ'], ['GEC', 'জিইসি'], ['Halishahar', 'হালিশহর'], ['Khulshi', 'খুলশী'], ['Nasirabad', 'নাসিরাবাদ'], ['Raozan', 'রাউজান']],
  rajshahi: [['Kazla', 'কাজলা'], ['Motihar', 'মতিহার'], ['Shaheb Bazar', 'সাহেব বাজার']],
  khulna: [['Boyra', 'বয়রা'], ['Fulbarigate', 'ফুলবাড়িগেট'], ['Gollamari', 'গল্লামারী'], ['Sonadanga', 'সোনাডাঙ্গা']],
  sylhet: [['Akhalia', 'আখালিয়া'], ['Ambarkhana', 'আম্বরখানা'], ['Zindabazar', 'জিন্দাবাজার']],
  barishal: [['Nathullabad', 'নথুল্লাবাদ'], ['Sadar Road', 'সদর রোড']],
  rangpur: [['Jahaj Company More', 'জাহাজ কোম্পানি মোড়'], ['Modern More', 'মডার্ন মোড়']],
  mymensingh: [['Charpara', 'চরপাড়া'], ['Ganginarpar', 'গাঙ্গিনারপাড়']],
};

/** Parts of each city that the form suggests. People can still type any other. */
export const AREAS = Object.fromEntries(Object.entries(NAMES).map(([city, list]) => [city, list.map(([en, bn]) => ({ en, bn }))])) as Record<BuiltInCity, { en: string; bn: string }[]>;

/** Anything not listed is shown the way the host typed it. */
export const bnAreas: Record<string, string> = Object.fromEntries(Object.values(NAMES).flat());
