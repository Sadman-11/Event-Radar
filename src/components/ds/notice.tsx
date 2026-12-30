import type { ReactNode } from 'react';
import { CheckCircleIcon, ClockIcon, InfoIcon, ProhibitIcon, WarningCircleIcon } from './icons';

const icons = { info: InfoIcon, error: WarningCircleIcon, success: CheckCircleIcon, cancelled: ProhibitIcon, time: ClockIcon };

interface NoticeProps {
  kind: keyof typeof icons;
  title: string;
  children?: ReactNode;
}

/** Errors are plain text with an icon, so pink and orange never have to mean "wrong". */
export function Notice({ kind, title, children }: NoticeProps) {
  const Icon = icons[kind];
  return (
    <div role={kind === 'error' ? 'alert' : undefined} className="flex gap-3.5 rounded-[18px] bg-paper p-4.5">
      <Icon size={24} weight="fill" className="mt-px flex-none" aria-hidden />
      <div>
        <p className="font-bold">{title}</p>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
