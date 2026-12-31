import type { Icon } from '@phosphor-icons/react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { OLD } from '../../data/events';
import { useLanguage } from '../i18n';
import { GearSixIcon, WarningCircleIcon, WifiSlashIcon } from '../icons';
import { useStore } from '../store';
import { Button, IconButton, NotchCard, Notice } from './basics';

/** A tab's name, and the way to the settings. */
export function PageTitle({ title, onSettings }: { title: string; onSettings: () => void }) {
  const { t } = useLanguage();
  return (
    <header className="pagetitle">
      <h1>{title}</h1>
      <IconButton icon={GearSixIcon} label={t.nav.settings} onClick={onSettings} />
    </header>
  );
}

/** A page with nothing to list still gets the brand shape, one headline and one button. */
export function State({ icon, title, text, action, children }: { icon: ReactNode; title: string; text: string; action: ReactNode; children?: ReactNode }) {
  return (
    <NotchCard as="section" className="state" pill={<span className="pill">{icon}</span>}>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        {children}
        {action}
      </div>
    </NotchCard>
  );
}

export const Ghosts = ({ label }: { label: string }) => (
  <div className="cards" role="status">
    <span className="sr">{label}</span>
    <div className="ghost" />
    <div className="ghost" />
    <div className="ghost" />
  </div>
);

/** Says how old the list is once it could not be refreshed. */
export function OldList() {
  const { t, f } = useLanguage();
  const { events, now, loadEvents } = useStore();
  if (events.at === 0 || (!events.stale && now - events.at < OLD)) return null;
  return (
    <Notice icon={WifiSlashIcon} title={t.discover.old(f.dayTime(events.at, now))} action={<Button look="line" onClick={() => void loadEvents(0)} wide>{t.common.retry}</Button>}>
      {t.discover.oldBody}
    </Notice>
  );
}

/** A labelled field with room for a hint and one mistake. */
export function TextField({ label, hint, mistake, onChange, ...input }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { label: string; hint?: string; mistake?: string | undefined; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input {...input} id={id} aria-invalid={mistake ? true : undefined} aria-describedby={`${id}-hint`} onChange={(e) => onChange(e.target.value)} />
      <div id={`${id}-hint`}>
        {hint && !mistake && <small>{hint}</small>}
        {mistake && <Mistake>{mistake}</Mistake>}
      </div>
    </div>
  );
}

/** Black text with an icon, so pink and orange never have to mean "wrong". */
export function Mistake({ children }: { children: ReactNode }) {
  return (
    <p className="mistake" role="alert">
      <WarningCircleIcon size={20} weight="fill" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** One thing to know about an event: an icon, the answer, and a word more. */
export function Fact({ icon: Glyph, title, children }: { icon: Icon; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="fact">
      <Glyph size={24} aria-hidden />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  );
}
