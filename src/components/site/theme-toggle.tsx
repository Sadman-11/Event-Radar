'use client';

import { MoonIcon, SunIcon } from '@/components/ds/icons';

/** Both icons are always in the page and CSS shows the right one, so nothing flickers on load. */
export function ThemeToggle({ lightLabel, darkLabel }: { lightLabel: string; darkLabel: string }) {
  const set = (theme: 'light' | 'dark') => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('er_theme', theme);
    } catch {
      // Private browsing can refuse storage. The theme still changes for this visit.
    }
  };
  const cls = 'size-11 place-items-center rounded-full';
  return (
    <>
      <button type="button" aria-label={darkLabel} onClick={() => set('dark')} className={`${cls} grid dark:hidden`}>
        <MoonIcon size={22} weight="bold" aria-hidden />
      </button>
      <button type="button" aria-label={lightLabel} onClick={() => set('light')} className={`${cls} hidden dark:grid`}>
        <SunIcon size={22} weight="bold" aria-hidden />
      </button>
    </>
  );
}
