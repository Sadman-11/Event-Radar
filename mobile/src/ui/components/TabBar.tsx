import type { Icon } from '@phosphor-icons/react';
import { useLanguage } from '../i18n';
import { CalendarBlankIcon, MagnifyingGlassIcon, PlusIcon, UserIcon, UsersIcon } from '../icons';

export type Tab = 'discover' | 'team' | 'calendar' | 'mine';

/** The same five places, in the same order, as the website's menu on a phone. */
export function TabBar({ tab, onTab, onAdd }: { tab: Tab; onTab: (tab: Tab) => void; onAdd: () => void }) {
  const { t } = useLanguage();
  const item = (id: Tab, Glyph: Icon, label: string) => (
    <button type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>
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
