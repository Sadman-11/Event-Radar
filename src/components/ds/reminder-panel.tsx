'use client';

import type { Messages } from '@/i18n';
import { SwitchRow } from './switch';

export type ReminderChoice = 'dayBefore' | 'twoHours' | 'atStart';
export const DEFAULT_REMINDERS: Record<ReminderChoice, boolean> = { dayBefore: true, twoHours: true, atStart: false };

interface ReminderPanelProps {
  value: Record<ReminderChoice, boolean>;
  onChange: (next: Record<ReminderChoice, boolean>) => void;
  t: Pick<Messages['event'], 'remindMe' | 'remindHint' | ReminderChoice>;
}

export function ReminderPanel({ value, onChange, t }: ReminderPanelProps) {
  return (
    <section className="rounded-[26px] bg-paper px-5 pt-5 pb-4">
      <h2 className="mb-3 text-[22px]">{t.remindMe}</h2>
      {(['dayBefore', 'twoHours', 'atStart'] as const).map((k) => (
        <SwitchRow key={k} label={t[k]} checked={value[k]} onChange={(on) => onChange({ ...value, [k]: on })} />
      ))}
      <p className="tear-x pt-3 text-[14px] leading-snug text-muted">{t.remindHint}</p>
    </section>
  );
}
