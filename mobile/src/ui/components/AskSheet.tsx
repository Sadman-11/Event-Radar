import { useState } from 'react';
import type { SavedItem } from '../../data/items';
import { useLanguage } from '../i18n';
import { useStore } from '../store';
import { Button, Sheet, UserText } from './basics';

/** Shown once after a save. Android's own question appears only if the person taps "Remind me". */
export function AskSheet({ item, onClose }: { item: SavedItem; onClose: () => void }) {
  const { t } = useLanguage();
  const { askPermission, change } = useStore();
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState(false);

  const later = () => {
    change({ askedAboutReminders: true });
    onClose();
  };
  const yes = async () => {
    setBusy(true);
    const status = await askPermission();
    setBusy(false);
    if (status.notifications === 'granted') onClose();
    else setRefused(true);
  };

  if (refused) {
    return (
      <Sheet title={t.ask.refusedTitle} onClose={onClose} actions={<Button onClick={onClose} wide>{t.common.ok}</Button>}>
        <p>{t.remind.offBody}</p>
        <p>{t.remind.deniedSteps}</p>
      </Sheet>
    );
  }
  return (
    <Sheet
      title={<UserTitle make={t.ask.title} name={item.title} />}
      onClose={later}
      actions={
        <>
          <Button look="main" onClick={() => void yes()} disabled={busy} wide>
            {t.ask.yes}
          </Button>
          <Button look="line" onClick={later} disabled={busy} wide>
            {t.ask.later}
          </Button>
        </>
      }
    >
      <p>{t.ask.body}</p>
    </Sheet>
  );
}

/** The step after allowing notifications. New phones keep exact alarms off until the person allows them. */
export function ExactSheet() {
  const { t } = useLanguage();
  const { allowExact, closeExactOffer } = useStore();
  const allow = () => {
    closeExactOffer();
    void allowExact();
  };
  return (
    <Sheet
      title={t.ask.exactTitle}
      onClose={closeExactOffer}
      actions={
        <>
          <Button look="main" onClick={allow} wide>
            {t.remind.lateButton}
          </Button>
          <Button look="line" onClick={closeExactOffer} wide>
            {t.ask.later}
          </Button>
        </>
      }
    >
      <p>{t.ask.exactBody}</p>
    </Sheet>
  );
}

/** A sentence with someone's own words inside it, each marked with its own language. */
export function UserTitle({ make, name }: { make: (name: string) => string; name: string }) {
  const short = name.length > 80 ? `${name.slice(0, 80).replace(/\s+\S*$/, '')}…` : name;
  const [before = '', after = ''] = make('\u0000').split('\u0000');
  return (
    <>
      {before}
      <UserText>{short}</UserText>
      {after}
    </>
  );
}
