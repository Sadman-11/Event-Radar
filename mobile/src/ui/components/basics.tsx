import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { isBangla, useLanguage } from '../i18n';
import { goBack, useBack } from '../lib/navigation';

/** Text a person or a host wrote. It may not be in the app's language, so mark which one it is. */
export function UserText({ children }: { children: string }) {
  const { locale } = useLanguage();
  const lang = isBangla(children) ? 'bn' : 'en';
  return lang === locale ? <>{children}</> : <span lang={lang}>{children}</span>;
}

type Weight = 'main' | 'ink' | 'line' | 'plain';

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  look?: Weight;
  icon?: Icon;
  type?: 'button' | 'submit';
  wide?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function Button({ children, onClick, look = 'ink', icon: Glyph, type = 'button', wide, disabled, autoFocus }: ButtonProps) {
  return (
    <button type={type} className="btn" data-look={look} data-wide={wide || undefined} onClick={onClick} disabled={disabled} autoFocus={autoFocus}>
      {Glyph && <Glyph size={20} weight="bold" aria-hidden />}
      <span>{children}</span>
    </button>
  );
}

export function LinkButton({ href, children, look = 'line', icon: Glyph, wide, full }: { href: string; children: ReactNode; look?: Weight; icon?: Icon; wide?: boolean; /** A row of its own in the action bar. */ full?: boolean }) {
  return (
    <a className="btn" data-look={look} data-wide={wide || full || undefined} data-full={full || undefined} href={href} target="_blank" rel="noopener noreferrer">
      {Glyph && <Glyph size={20} weight="bold" aria-hidden />}
      <span>{children}</span>
    </a>
  );
}

export function IconButton({ icon: Glyph, label, onClick }: { icon: Icon; label: string; onClick: () => void }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} onClick={onClick}>
      <Glyph size={24} aria-hidden />
    </button>
  );
}

/** Wide number, narrow month: the date treatment used everywhere. */
export function DatePill({ day, month, size = 'md' }: { day: string; month: string; size?: 'sm' | 'md' }) {
  return (
    <span className="pill" data-size={size}>
      <b>{day}</b>
      <i>{month}</i>
    </span>
  );
}

interface NotchProps {
  as?: 'article' | 'section' | 'div';
  className?: string;
  tone?: string;
  corner?: 'left' | 'right';
  pill: ReactNode;
  children: ReactNode;
  cardId?: string;
  size?: string;
  style?: CSSProperties;
}

/** A flat card with one corner cut out and a pill sitting in the cut. The brand shape. */
export function NotchCard({ as: Tag = 'div', className = '', tone, corner = 'left', pill, children, cardId, size, style }: NotchProps) {
  return (
    <Tag className={`notch ${className}`} data-tone={tone} data-corner={corner} data-card={cardId} data-size={size} style={style}>
      <div className="cut">{pill}</div>
      {children}
    </Tag>
  );
}

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (on: boolean) => void; label: string; hint?: string | undefined; disabled?: boolean }) {
  const hintId = useId();
  return (
    <label className="switch-row" data-disabled={disabled || undefined}>
      <span className="switch-text">
        <span>{label}</span>
        {hint && (
          <small id={hintId}>{hint}</small>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

/** A plain message with one action. Black text and an icon, never red. */
export function Notice({ icon: Glyph, title, children, action }: { icon: Icon; title?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="notice" role="status">
      <Glyph size={24} weight="fill" aria-hidden />
      <div>
        {title && <strong>{title}</strong>}
        {children && <p>{children}</p>}
        {action}
      </div>
    </div>
  );
}

/** A bottom sheet. Closes with the back button, Escape, or a tap outside. */
export function Sheet({ title, children, actions, onClose }: { title: ReactNode; children: ReactNode; actions: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useBack(true, onClose);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        goBack();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-body">
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="sheet-actions">{actions}</div>
      </div>
    </dialog>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" width="32" height="32" aria-hidden>
        <path
          className="logo-card"
          d="M16 4h12a6 6 0 0 1 6 6v2a18 18 0 0 0 18 18h2a6 6 0 0 1 6 6v8a16 16 0 0 1-16 16H16A16 16 0 0 1 0 44V20A16 16 0 0 1 16 4Z"
        />
        <circle className="logo-dot" cx="51" cy="13" r="12" />
      </svg>
      Event Radar
    </span>
  );
}
