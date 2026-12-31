import type { ItemKind, PlannedReminder, ReminderOffset } from '../../types';
import { MINUTE } from '../../data/dhaka';
import { useLanguage } from '../i18n';
import { BellSlashIcon, ClockCountdownIcon, WarningCircleIcon } from '../icons';
import { useStore } from '../store';
import { Button, Notice, Switch } from './basics';

const OFFSETS: readonly ReminderOffset[] = [1440, 120, 0];

interface Props {
  kind: ItemKind;
  /** Null while the form has no date and time yet. */
  startsAt: string | null;
  offsets: ReminderOffset[];
  onChange: (offsets: ReminderOffset[], turnedOn: boolean) => void;
  /** What the phone has really scheduled for this date. The form has none yet. */
  planned?: PlannedReminder[];
}

export function RemindPanel({ kind, startsAt, offsets, onChange, planned }: Props) {
  const { t, f } = useLanguage();
  const { now } = useStore();
  const label = (offset: ReminderOffset) => {
    if (offset === 1440) return t.remind.offsets.day;
    if (offset === 120) return t.remind.offsets.hours;
    return kind === 'assignment' ? t.remind.offsets.due : t.remind.offsets.start;
  };

  return (
    <section className="panel remind">
      <h2>{t.remind.title}</h2>
      {OFFSETS.map((offset) => {
        const on = offsets.includes(offset);
        const real = planned?.find((p) => p.offset === offset);
        const tooLate = startsAt !== null && Date.parse(startsAt) - offset * MINUTE <= now;
        let hint: string | undefined;
        if (tooLate) hint = t.remind.tooLate;
        else if (on && real) {
          const when = f.dayTime(real.fireAt, now);
          hint = real.movedForQuietHours ? t.remind.moved(when) : when;
        }
        return (
          <Switch
            key={offset}
            label={label(offset)}
            hint={hint}
            checked={on && !tooLate}
            disabled={tooLate}
            onChange={(checked) =>
              onChange(checked ? [...offsets, offset].sort((a, b) => b - a) : offsets.filter((o) => o !== offset), checked)
            }
          />
        );
      })}
    </section>
  );
}

/** Says in plain words why reminders may not arrive, with the one action that fixes it. */
export function ReminderHealth({ quietWhenLate }: { quietWhenLate?: boolean }) {
  const { t } = useLanguage();
  const { status, syncFailed, askPermission, allowExact, resync } = useStore();
  const syncNotice = (
    <Notice icon={WarningCircleIcon} title={t.remind.syncTitle} action={<Button onClick={() => void resync()} wide>{t.common.retry}</Button>}>
      {t.remind.syncBody}
    </Notice>
  );
  if (!status) return syncFailed ? syncNotice : null;
  if (status.notifications !== 'granted') {
    const denied = status.notifications === 'denied';
    return (
      <Notice
        icon={BellSlashIcon}
        title={t.remind.offTitle}
        action={
          <Button onClick={() => void askPermission()} wide>
            {denied ? t.common.retry : t.remind.turnOn}
          </Button>
        }
      >
        {t.remind.offBody}
        {denied && ` ${t.remind.deniedSteps}`}
      </Notice>
    );
  }
  if (syncFailed) return syncNotice;
  if (!status.exactAlarms && !quietWhenLate) {
    return (
      <Notice icon={ClockCountdownIcon} title={t.remind.lateTitle} action={<Button onClick={() => void allowExact()} wide>{t.remind.lateButton}</Button>}>
        {t.remind.lateBody}
      </Notice>
    );
  }
  return null;
}
