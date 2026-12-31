import Link from 'next/link';
import type { ReactNode } from 'react';
import { AccountLink } from '@/components/account/account-link';
import { ButtonLink } from '@/components/ds/button';
import { CalendarBlankIcon, MagnifyingGlassIcon, PlusIcon, UserIcon, UsersIcon } from '@/components/ds/icons';
import { Logo } from '@/components/ds/logo';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { GITHUB_URL } from '@/lib/site';
import { MenuSpot } from './menu-spot';
import { ThemeToggle } from './theme-toggle';

type Tab = 'discover' | 'team' | 'calendar' | 'create' | 'me';

interface ShellProps {
  locale: Locale;
  /** This page's address without a language prefix, so the language switch stays on the same page. */
  path: string;
  active?: Tab;
  /** Pages with their own bottom action bar turn the tab bar off. */
  tabBar?: boolean;
  children: ReactNode;
}

function LanguageSwitch({ locale, path, className = '' }: { locale: Locale; path: string; className?: string }) {
  const other: Locale = locale === 'en' ? 'bn' : 'en';
  return (
    <Link href={href(other, path)} hrefLang={other} lang={other} prefetch={false} aria-label={getMessages(locale).nav.switchLanguage} className={`inline-flex h-11 items-center px-2 font-semibold ${className}`}>
      {other === 'bn' ? <span className="font-switch">বাংলা</span> : 'English'}
    </Link>
  );
}

function Header({ locale, path, active }: { locale: Locale; path: string; active?: Tab }) {
  const t = getMessages(locale).nav;
  const link = (tab: Tab, to: string, label: string) => (
    <Link href={href(locale, to)} aria-current={active === tab ? 'page' : undefined} className={`relative isolate inline-flex h-11 items-center rounded-full px-4 font-semibold decoration-2 underline-offset-4 ${active === tab ? '' : 'hover:underline'}`}>
      {active === tab && <MenuSpot menu="top" className="bg-paper" />}
      {label}
    </Link>
  );
  return (
    <header className="lg:frost lg:sticky lg:top-0 lg:z-30">
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 px-4 py-2 md:gap-4 md:px-10 md:py-4 lg:py-3">
      <Link href={href(locale, '/')} aria-label={t.home} className="mr-auto inline-flex h-11 items-center lg:mr-3">
        <Logo />
      </Link>
      <nav aria-label={t.main} className="relative mr-auto hidden gap-1 lg:flex">
        {link('discover', '/', t.discover)}
        {link('team', '/team', t.team)}
        {link('calendar', '/calendar', t.calendar)}
        {link('me', '/me', t.myDates)}
      </nav>
      <ThemeToggle lightLabel={t.light} darkLabel={t.dark} />
      <LanguageSwitch locale={locale} path={path} />
      <AccountLink locale={locale} />
      <ButtonLink href={href(locale, '/create')} className="hidden! md:inline-flex!">{t.createEvent}</ButtonLink>
      </div>
    </header>
  );
}

function TabBar({ locale, active }: { locale: Locale; active?: Tab }) {
  const t = getMessages(locale).nav;
  const tabs = [
    { key: 'discover', to: '/', label: t.discover, Icon: MagnifyingGlassIcon },
    { key: 'team', to: '/team', label: t.team, Icon: UsersIcon },
    { key: 'create', to: '/create', label: t.create, Icon: PlusIcon },
    { key: 'calendar', to: '/calendar', label: t.calendar, Icon: CalendarBlankIcon },
    { key: 'me', to: '/me', label: t.myDates, Icon: UserIcon },
  ] as const;
  return (
    <nav aria-label={t.main} className="fixed inset-x-3.5 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 grid h-16.5 grid-cols-[repeat(5,auto)] items-stretch rounded-full px-2 py-1.5 text-white frost [--frost:var(--color-coal)] md:hidden dark:[--frost:var(--color-paper)]">
      {tabs.map(({ key, to, label, Icon }) => (
        <Link key={key} href={href(locale, to)} aria-current={active === key ? 'page' : undefined} className={`relative isolate grid content-center justify-items-center gap-1 rounded-full px-1 text-[12px] leading-none whitespace-nowrap font-semibold ${active === key ? '' : 'text-white/85'}`}>
          {active === key && <MenuSpot menu="tabs" className="bg-white/18" />}
          <Icon size={22} weight={active === key ? 'fill' : 'regular'} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Footer({ locale, path, clear }: { locale: Locale; path: string; clear: string }) {
  const m = getMessages(locale);
  const t = m.footer;
  const link = 'inline-flex min-h-11 items-center decoration-2 underline-offset-4 hover:underline';
  const group = (title: string, links: [string, string][]) => (
    <div>
      <p className="mb-1.5 font-bold">{title}</p>
      <ul>
        {links.map(([to, label]) => (
          <li key={to + label}>
            {to.startsWith('https:') ? (
              <a href={to} target="_blank" rel="noreferrer" className={link}>{label}</a>
            ) : (
              <Link href={href(locale, to)} className={link}>{label}</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className={`on-violet mt-18 overflow-hidden rounded-t-panel bg-violet px-5 pt-10 text-white md:px-10 md:pt-11 ${clear}`}>
      <div className="mx-auto grid max-w-[1360px] grid-cols-2 gap-8 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <p className="col-span-2 max-w-[9em] font-display text-[32px] leading-none font-extrabold tracking-[-0.03em] text-balance md:col-span-1">{t.line}</p>
        {group(t.explore, [['/', m.nav.discover], ['/team', m.nav.team], ['/?range=weekend', m.home.weekend], ['/bangladesh', fill(m.places.events, { place: m.places.bangladesh })]])}
        {group(t.about, [['/about', t.aboutPage], ['/guide', t.guide], ['/terms', t.terms], ['/privacy', t.privacy], [GITHUB_URL, t.github]])}
        <div>
          <p className="mb-1.5 font-bold">{t.language}</p>
          <LanguageSwitch locale={locale} path={path} className="px-0!" />
        </div>
      </div>
      {/* As wide as the content above it: 19.63 is 100 divided by the width of these letters in em. */}
      <div aria-hidden className="@container mx-auto mt-8 max-w-[1360px]">
        <p lang="en" className="-mb-[0.13em] -ml-[0.031em] font-display text-[19.63cqi] leading-[0.8] font-extrabold tracking-[-0.025em] whitespace-nowrap [font-variation-settings:'opsz'_96]">
          Event Radar
        </p>
      </div>
    </footer>
  );
}

export function Shell({ locale, path, active, tabBar = true, children }: ShellProps) {
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-full bg-ink px-5 py-3 font-bold text-on-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        {getMessages(locale).nav.skip}
      </a>
      <Header locale={locale} path={path} active={active} />
      <main id="main">{children}</main>
      {/* The footer sits above the fixed bar, so nothing is ever hidden behind it. */}
      <Footer locale={locale} path={path} clear="pb-24 md:pb-0" />
      {tabBar && <TabBar locale={locale} active={active} />}
    </>
  );
}
