import type { Icon } from '@phosphor-icons/react';
import { useLanguage } from '../i18n';
import { CalendarBlankIcon, CompassIcon, GearSixIcon, PlusIcon } from '../icons';

export type Tab = 'mine' | 'discover' | 'settings';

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
        {item('mine', CalendarBlankIcon, t.nav.mine)}
        {item('discover', CompassIcon, t.nav.discover)}
        <button type="button" className="tab-add" onClick={onAdd}>
          <PlusIcon size={24} aria-hidden />
          <span>{t.nav.add}</span>
        </button>
        {item('settings', GearSixIcon, t.nav.settings)}
      </nav>
    </div>
  );
}
