'use client';

import type { ReactNode } from 'react';
import type { Messages } from '@/i18n';
import { SwitchRow } from './switch';

export type ReminderChoice = 'dayBefore' | 'twoHours' | 'atStart';
const MINUTES: Record<ReminderChoice, number> = { dayBefore: 1440, twoHours: 120, atStart: 0 };
export const DEFAULT_REMINDERS = [1440, 120];

interface ReminderPanelProps {
  /** Minutes before the start. */
  value: number[];
  onChange: (next: number[]) => void;
  t: Pick<Messages['event'], 'remindMe' | 'remindHint' | ReminderChoice>;
  children?: ReactNode;
}

export function ReminderPanel({ value, onChange, t, children }: ReminderPanelProps) {
  return (
    <section className="rounded-[26px] bg-paper px-5 pt-5 pb-4">
      <h2 className="mb-3 text-[22px]">{t.remindMe}</h2>
      {(['dayBefore', 'twoHours', 'atStart'] as const).map((k) => (
        <SwitchRow key={k} label={t[k]} checked={value.includes(MINUTES[k])} onChange={(on) => onChange(on ? [...value, MINUTES[k]] : value.filter((m) => m !== MINUTES[k]))} />
      ))}
      <p className="tear-x pt-3 text-[14px] leading-snug text-muted">{t.remindHint}</p>
      {children}
    </section>
  );
}
