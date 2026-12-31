import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button, chipClass } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { EventCard, EventRow, TicketCard } from '@/components/ds/event-card';
import { Field, Select, TextArea } from '@/components/ds/field';
import { Logo, LogoMark } from '@/components/ds/logo';
import { Notice } from '@/components/ds/notice';
import { SaveButton } from '@/components/ds/save-button';
import { EventPoster } from '@/components/event/poster';
import { Shell } from '@/components/site/shell';
import { ReminderDemo, SheetDemo } from '@/components/styleguide/demos';
import { getMessages, type Locale } from '@/i18n';
import type { CategoryKey, EventView, PublicCategory } from '@/lib/events/types';
import { formatTaka } from '@/lib/format';

export const metadata: Metadata = { title: 'Style guide', robots: { index: false } };

const NOW = new Date('2027-01-01T04:00:00Z');

const base: EventView = {
  id: 'demo', slug: 'demo', title: 'Photo walk workshop', titleLang: 'en', description: '', category: 'workshops',
  startsAt: '2027-01-06T09:00:00Z', endsAt: '2027-01-06T12:00:00Z', allDay: false, online: false, city: 'dhaka', area: 'Banani', venue: null,
  priceMin: 200, priceMax: 200, websiteUrl: null, registrationUrl: null, registerBy: null, going: 18, team: [], saved: false, teamOnly: false, capacity: null, host: { slug: 'demo', name: 'Demo host', verified: true },
  cancelled: false, previousStartsAt: null, featured: false, imageUrl: null, unlisted: null,
};
const demo = (change: Partial<EventView>): EventView => ({ ...base, ...change });

const TITLES: Record<Locale, Record<PublicCategory, string>> = {
  en: { hackathons: 'Intra-campus code sprint', meetups: 'Bangla on the web meetup', conferences: 'Open source night', workshops: 'Photo walk workshop', fests: 'Robotics fest' },
  bn: { hackathons: 'আন্তঃক্যাম্পাস কোড স্প্রিন্ট', meetups: 'ওয়েবে বাংলা মিটআপ', conferences: 'ওপেন সোর্স সন্ধ্যা', workshops: 'ছবি তোলার কর্মশালা', fests: 'রোবোটিক্স উৎসব' },
};

/* The three titles most likely to break a card. */
const HARD: { title: string; lang: 'en' | 'bn' }[] = [
  { title: 'Machine learning reading group for people who have never finished a whole paper before now', lang: 'en' },
  { title: 'Hackathon-Vorbereitungsgemeinschaftstreffen', lang: 'en' },
  { title: 'বিশ্ববিদ্যালয়ের শিক্ষার্থীদের জন্য কৃত্রিম বুদ্ধিমত্তা ও প্রোগ্রামিং কর্মশালা', lang: 'bn' },
];

const TYPE = ['text-[104px]', 'text-[58px]', 'text-[44px]', 'text-[32px]', 'text-[22px]', 'text-[18px]', 'text-[16px]', 'text-[14px]'];
const SWATCHES: [string, string, string][] = [
  ['sky', 'bg-sky', 'text-ink'], ['paper', 'bg-paper', 'text-ink'], ['ink', 'bg-ink', 'text-on-ink'], ['violet', 'bg-violet', 'text-white'],
  ['yellow', 'bg-yellow', 'text-coal'], ['green', 'bg-green', 'text-coal'], ['blue', 'bg-blue', 'text-coal'],
  ['pink', 'bg-pink', 'text-coal'], ['orange', 'bg-orange', 'text-coal'], ['lilac', 'bg-lilac', 'text-coal'],
];

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h3 lang="en" className="mb-4 text-[22px]">{title}</h3>
      {children}
    </section>
  );
}

function Everything({ locale }: { locale: Locale }) {
  const t = getMessages(locale);
  const start = new Date(base.startsAt);
  const cats = Object.keys(TITLES.en) as PublicCategory[];
  const id = (s: string) => `${locale}-${s}`;
  return (
    <>
      <Part title="Logo">
        <div className="flex flex-wrap items-center gap-8">
          <Logo />
          <Logo mono />
          <LogoMark className="size-16" />
          <LogoMark className="size-8" />
          <LogoMark className="size-4" />
        </div>
      </Part>
      <Part title="Colour">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SWATCHES.map(([name, bg, fg]) => (
            <li key={name} lang="en" className={`flex h-20 items-end rounded-field p-3 font-semibold ${bg} ${fg} ${name === 'sky' ? 'outline-1 outline-line' : ''}`}>{name}</li>
          ))}
        </ul>
      </Part>
      <Part title="Type">
        <div className="grid gap-3 overflow-hidden">
          {TYPE.slice(0, 5).map((c) => (
            <p key={c} className={`${c} max-w-full font-display leading-none font-extrabold tracking-[-0.025em] [overflow-wrap:anywhere] lang-bn:leading-[1.2] lang-bn:tracking-normal`}>{t.home.weekend}</p>
          ))}
          {TYPE.slice(5).map((c) => <p key={c} className={c}>{t.event.fullHint}</p>)}
          <p className="text-[22px] font-bold">{formatTaka(200, locale)} <span className="ml-4">{formatTaka(120000, locale)}</span></p>
        </div>
      </Part>
      <Part title="Date pill">
        <div className="flex flex-wrap items-start gap-5">
          {(['workshops', 'hackathons', 'meetups', 'private'] satisfies CategoryKey[]).map((c) => <span key={c} data-cat={c}><DatePill date={start} locale={locale} /></span>)}
          <DatePill date={start} locale={locale} size="sm" />
          <DatePill date={new Date('2027-01-01T06:00:00Z')} end={new Date('2027-01-07T06:00:00Z')} locale={locale} />
          <DatePill date={new Date('2026-12-31T06:00:00Z')} end={new Date('2027-01-06T06:00:00Z')} locale={locale} />
        </div>
      </Part>
      <Part title="Buttons, chips and save">
        <div className="flex flex-wrap items-center gap-3">
          <Button>{t.nav.createEvent}</Button>
          <Button variant="brand">{t.event.imGoing}</Button>
          <Button variant="line">{t.event.share}</Button>
          <Button variant="paper">{t.filters.reset}</Button>
          <Button disabled>{t.event.fullButton}</Button>
          <Button size="sm">{t.nav.search}</Button>
          <Button size="lg" variant="brand">{t.filters.apply}</Button>
          <SheetDemo title={t.filters.open} close={t.filters.close} body={t.event.fullHint} />
          <span className={chipClass(true)}>{t.categories.all}</span>
          <span className={chipClass(false)}>{t.categories.meetups}</span>
          <span className="flex gap-2 rounded-full bg-yellow p-2">
            <SaveButton saveLabel={t.nav.search} savedLabel={t.nav.search} />
            <SaveButton saveLabel={t.nav.search} savedLabel={t.nav.search} initial />
          </span>
        </div>
      </Part>
      <Part title="Event cards">
        <div className="grid gap-4.5 md:grid-cols-2">
          {cats.map((c) => <EventCard key={c} morph={false} event={demo({ category: c, title: TITLES[locale][c], titleLang: locale, featured: false })} locale={locale} now={NOW} big={c === 'hackathons'} />)}
          <EventCard morph={false} event={demo({ category: 'fests', title: TITLES[locale].fests, titleLang: locale, cancelled: true })} locale={locale} now={NOW} />
          <EventCard morph={false} event={demo({ category: 'meetups', title: TITLES[locale].meetups, titleLang: locale, going: 40, capacity: 40 })} locale={locale} now={NOW} />
          <EventCard morph={false} event={demo({ category: 'conferences', title: TITLES[locale].conferences, titleLang: locale, going: 0, priceMin: 0, online: true })} locale={locale} now={NOW} />
        </div>
      </Part>
      <Part title="Titles that try to break the card">
        <div className="grid gap-4.5 md:grid-cols-2">
          {HARD.map((h, i) => <EventCard key={h.title} morph={false} event={demo({ category: cats[i]!, title: h.title, titleLang: h.lang })} locale={locale} now={NOW} />)}
          {HARD.map((h, i) => <TicketCard key={h.title} morph={false} event={demo({ category: cats[i + 1]!, title: h.title, titleLang: h.lang })} locale={locale} now={NOW} />)}
        </div>
      </Part>
      <Part title="Ticket and row">
        <div className="grid gap-4.5 md:grid-cols-2">
          <TicketCard morph={false} event={demo({ category: 'fests', title: TITLES[locale].fests, titleLang: locale, allDay: true })} locale={locale} now={NOW} />
          <div className="grid content-start gap-3">
            <EventRow event={demo({ title: TITLES[locale].workshops, titleLang: locale })} locale={locale} />
            <EventRow event={demo({ category: 'hackathons', title: HARD[0]!.title })} locale={locale} />
          </div>
        </div>
      </Part>
      <Part title="Poster, for events with no image">
        <div className="grid gap-4.5 md:grid-cols-2">
          <EventPoster morph={false} heading="h3" event={demo({ title: TITLES[locale].workshops, titleLang: locale })} locale={locale} />
          <EventPoster morph={false} heading="h3" event={demo({ category: 'hackathons', title: HARD[locale === 'bn' ? 2 : 0]!.title, titleLang: locale })} locale={locale} />
        </div>
      </Part>
      <Part title="Reminder panel">
        <div className="max-w-[420px]"><ReminderDemo t={t.event} /></div>
      </Part>
      <Part title="Messages">
        <div className="grid gap-3 md:grid-cols-2">
          <Notice kind="success" title={t.event.going2} />
          <Notice kind="cancelled" title={t.event.cancelled}>{t.event.cancelledHint}</Notice>
          <Notice kind="info" title={t.event.full}>{t.event.fullHint}</Notice>
          <Notice kind="error" title={t.notFound.title}>{t.notFound.body}</Notice>
        </div>
      </Part>
      <Part title="Form fields">
        <div className="grid max-w-[560px] gap-5">
          <Field id={id('a')} label={t.filters.city} placeholder={t.cities.dhaka} hint={t.event.payNote} />
          <Field id={id('b')} label={t.event.entry} defaultValue="abc" error={t.notFound.title} />
          <Field id={id('c')} label={t.filters.place}>
            <Select id={id('c')}><option>{t.cities.dhaka}</option><option>{t.cities.sylhet}</option></Select>
          </Field>
          <Field id={id('d')} label={t.event.about}><TextArea id={id('d')} /></Field>
        </div>
      </Part>
    </>
  );
}

/** Every component in every state. Light and dark are both on the page; `/bn/styleguide` shows Bangla. Its events are made up, so the live site leaves it out. */
export default async function StyleGuide({ params }: { params: Promise<{ locale: Locale }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const { locale } = await params;
  return (
    <Shell locale={locale} path="/styleguide">
      {(['light', 'dark'] as const).map((theme) => (
        <div key={theme} data-theme={theme} className="bg-sky pb-16 text-ink">
          <div className="mx-auto max-w-[1100px] px-3.5 pt-12 md:px-10">
            <h2 lang="en" className="text-[58px]">{theme === 'light' ? 'Light' : 'Dark'}</h2>
            <Everything locale={locale} />
          </div>
        </div>
      ))}
    </Shell>
  );
}
