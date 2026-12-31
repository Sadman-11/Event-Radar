'use client';

import { useState, useTransition } from 'react';
import { setEmailReminders } from '@/app/reminder-actions';
import { SwitchRow } from '@/components/ds/switch';
import type { NotifyText } from '@/i18n/notify';
import { DeviceNotifications } from './device';

/** How reminders reach somebody: this browser, email, or both. */
export function ReminderSettings({ t, email, emailReady }: { t: NotifyText; email: boolean; /** The site can send email. */ emailReady: boolean }) {
  const [on, setOn] = useState(email);
  const [problem, setProblem] = useState(false);
  const [, start] = useTransition();
  return (
    <div className="grid gap-5">
      <div>
        <h3 className="mb-2 text-[18px]">{t.device.label}</h3>
        <DeviceNotifications t={t.device} />
      </div>
      <div>
        {emailReady ? (
          <SwitchRow
            label={t.email}
            checked={on}
            onChange={(next) => {
              setOn(next);
              setProblem(false);
              start(async () => {
                if ((await setEmailReminders(next).catch(() => 'failed')) === 'ok') return;
                setOn(!next);
                setProblem(true);
              });
            }}
          />
        ) : (
          <p className="text-[14px] text-muted">{t.emailOff}</p>
        )}
        <div aria-live="polite">{problem && <p className="font-semibold">{t.device.failed}</p>}</div>
      </div>
    </div>
  );
}
