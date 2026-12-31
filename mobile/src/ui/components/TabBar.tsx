import type { Icon } from '@phosphor-icons/react';
import { useLayoutEffect, useRef } from 'react';
import { flow, spotOf, type Spot } from '../../../../shared/motion';
import { useLanguage } from '../i18n';
import { CalendarBlankIcon, MagnifyingGlassIcon, PlusIcon, UserIcon, UsersIcon } from '../icons';

export type Tab = 'discover' | 'team' | 'calendar' | 'mine';

/** The same five places, in the same order, as the website's menu on a phone. */
export function TabBar({ tab, onTab, onAdd }: { tab: Tab; onTab: (tab: Tab) => void; onAdd: () => void }) {
  const { t } = useLanguage();
  const spot = useRef<HTMLSpanElement>(null);
  const before = useRef<Spot | undefined>(undefined);
  // The highlight lies in the current button. It flows over from the one that was current before.
  useLayoutEffect(() => {
    const button = spot.current?.parentElement;
    if (!spot.current || !button || button.offsetWidth === 0) return;
    const to = spotOf(button);
    flow(spot.current, before.current, to);
    before.current = to;
  }, [tab]);
  const item = (id: Tab, Glyph: Icon, label: string) => (
    <button type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>
      {tab === id && <span className="tab-spot" ref={spot} aria-hidden />}
      <Glyph size={24} weight={tab === id ? 'fill' : 'regular'} aria-hidden />
      <span>{label}</span>
    </button>
  );
  return (
    <div className="tabdock">
      <nav className="tabbar" aria-label={t.nav.label}>
        {item('discover', MagnifyingGlassIcon, t.nav.discover)}
        {item('team', UsersIcon, t.nav.team)}
        <button type="button" className="tab-add" onClick={onAdd}>
          <PlusIcon size={24} aria-hidden />
          <span>{t.nav.add}</span>
        </button>
        {item('calendar', CalendarBlankIcon, t.nav.calendar)}
        {item('mine', UserIcon, t.nav.mine)}
      </nav>
    </div>
  );
}
