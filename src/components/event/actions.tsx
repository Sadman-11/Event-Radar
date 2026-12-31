'use client';

import { useState, useTransition } from 'react';
import { setGoing as store, type GoingAnswer } from '@/app/actions';
import { setReminders as storeReminders } from '@/app/reminder-actions';
import { useSignIn } from '@/components/account/use-sign-in';
import { Button, buttonClass } from '@/components/ds/button';
import { ArrowSquareOutIcon, CalendarPlusIcon, CheckCircleIcon, ShareNetworkIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import { PeopleNames } from '@/components/ds/people';
import { DEFAULT_REMINDERS, ReminderPanel } from '@/components/ds/reminder-panel';
import { Sheet } from '@/components/ds/sheet';
import { DeviceNotifications } from '@/components/reminders/device';
import type { Messages } from '@/i18n';
import { fill } from '@/i18n/config';
import type { NotifyText } from '@/i18n/notify';
import type { EventState, Teammate } from '@/lib/events/types';

interface EventActionsProps {
  eventId: string;
  t: Messages['event'];
  teamText: Messages['team'];
  /** The whole team, or empty when nobody is signed in. */
  team: Teammate[];
  /** Ids of teammates already going. */
  teamGoing: string[];
  closeLabel: string;
  state: EventState;
  title: string;
  url: string;
  registerUrl: string | null;
  /** The last day to register is over. The link stays, because some hosts give more time. */
  registerClosed: boolean;
  /** The event's own page somewhere else. */
  pageUrl: string | null;
  links: { google: string; outlook: string; ics: string };
  moreHref: string;
  /** The viewer's own choice, or null when they are not going. */
  reminders: number[] | null;
  notify: NotifyText;
  accountHref: string;
  /** Emails reach this person, so a reminder can arrive without notifications. */
  emailOn: boolean;
  /** Said next to the button on a host's events, before anyone taps it. */
  hostNote?: string | undefined;
}

const row = 'tear-x flex min-h-13 w-full items-center font-semibold';

/** RSVP, reminders, calendar and share. On phones the main button stays in a bar at the bottom. */
export function EventActions({ eventId, t, teamText, team, teamGoing, closeLabel, state, title, url, registerUrl, registerClosed, pageUrl, links, moreHref, reminders: chosen, notify, accountHref, emailOn, hostNote }: EventActionsProps) {
  const [going, setGoing] = useState(() => team.some((p) => p.me && teamGoing.includes(p.id)));
  const [reminders, setReminders] = useState(chosen ?? DEFAULT_REMINDERS);
  const [deviceOn, setDeviceOn] = useState(true);
  const [sheet, setSheet] = useState<'share' | 'calendar' | null>(null);
  const [copied, setCopied] = useState(false);
  const [answer, setAnswer] = useState<GoingAnswer | null>(null);
  const [busy, startSaving] = useTransition();
  const goToSignIn = useSignIn();
  // Sample events only change on screen.
  const sample = eventId.startsWith('sample-');
  const live = state === 'open' || state === 'full';

  const changeReminders = (next: number[]) => {
    const before = reminders;
    setReminders(next);
    if (sample) return;
    startSaving(async () => {
      const result = await storeReminders(eventId, next).catch(() => 'failed' as const);
      if (result === 'ok') return;
      setReminders(before);
      if (result === 'signIn') goToSignIn();
      else setAnswer('failed');
    });
  };

  const toggleGoing = () => {
    const next = !going;
    if (next) setReminders(DEFAULT_REMINDERS);
    setGoing(next);
    setAnswer(null);
    if (sample) return;
    startSaving(async () => {
      const result = await store(eventId, next).catch(() => 'failed' as const);
      if (result === 'signIn') goToSignIn();
      if (result !== (next ? 'on' : 'off')) {
        setGoing(!next);
        setAnswer(result);
      }
    });
  };

  const share = async () => {
    // Phones have their own share sheet, which already holds the person's apps.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closing the share sheet rejects the promise. Nothing went wrong.
      }
      return;
    }
    setCopied(false);
    setSheet('share');
  };

  const u = encodeURIComponent(url);
  const mates = team.filter((p) => (p.me ? going : teamGoing.includes(p.id)));
  return (
    <div className="grid gap-4">
      {live && registerUrl && (
        <div>
          <a href={registerUrl} target="_blank" rel="noreferrer" className={buttonClass({ size: 'lg', ...(registerClosed ? { variant: 'line' } : {}) }, 'w-full')}>
            {t.register}
            <ArrowSquareOutIcon size={20} weight="bold" aria-hidden />
          </a>
          <p className="mt-2 text-center text-[14px] text-muted [overflow-wrap:anywhere]">{fill(t.registerHint, { site: new URL(registerUrl).hostname.replace(/^www\./, '') })}</p>
        </div>
      )}
      {team.length > 0 && (
        <section className="rounded-card bg-paper p-5">
          <h2 className="mb-3 text-[22px]">{teamText.from}</h2>
          <div aria-live="polite">{mates.length > 0 ? <PeopleNames people={mates} t={teamText} /> : <p>{teamText.nobody}</p>}</div>
        </section>
      )}
      <div aria-live="polite">{answer && answer !== 'signIn' && <Notice kind="error" title={answer === 'full' ? t.full : answer === 'closed' ? t.closed : t.goingFailed} />}
      </div>
      {going && live && (
        <ReminderPanel value={reminders} onChange={changeReminders} t={t}>
          {!sample && reminders.length > 0 && (
            <div className={deviceOn ? 'hidden' : 'tear-x mt-3 grid gap-2 pt-4'}>
              {!emailOn && <p className="font-semibold">{notify.noChannel}</p>}
              <DeviceNotifications t={notify.device} compact onReady={setDeviceOn} />
              <a href={accountHref} className="inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-4">{notify.settings}</a>
            </div>
          )}
        </ReminderPanel>
      )}
      {live && (
        <button type="button" onClick={() => setSheet('calendar')} className="flex min-h-11 items-center gap-3.5 px-1 font-semibold underline-offset-4 hover:underline">
          <CalendarPlusIcon size={24} aria-hidden />
          {t.addToCalendar}
        </button>
      )}
      {pageUrl && pageUrl !== registerUrl && (
        <a href={pageUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-3.5 px-1 font-semibold underline-offset-4 hover:underline">
          <ArrowSquareOutIcon size={24} aria-hidden />
          {t.eventPage}
        </a>
      )}
      <div className={`fixed inset-x-0 bottom-0 z-30 flex flex-wrap gap-x-2.5 gap-y-1.5 rounded-t-card bg-paper px-3.5 pb-[max(14px,env(safe-area-inset-bottom))] md:static md:rounded-none md:bg-transparent md:p-0 ${hostNote ? 'pt-2' : 'pt-3.5'}`}>
        {hostNote && live && <p className="w-full text-center text-[14px] leading-[1.4] md:text-left">{hostNote}</p>}
        {state === 'open' || (state === 'full' && going) ? (
          <Button size="lg" variant={going ? 'primary' : 'brand'} aria-pressed={going} aria-busy={busy} onClick={busy ? undefined : toggleGoing} className="min-w-0 flex-1">
            {going && <CheckCircleIcon size={22} weight="fill" aria-hidden />}
            {going ? t.going2 : t.imGoing}
          </Button>
        ) : state === 'full' && !going ? (
          <Button size="lg" disabled className="flex-1">{t.fullButton}</Button>
        ) : (
          <a href={moreHref} className={buttonClass({ size: 'lg' }, 'flex-1')}>{t.moreDates}</a>
        )}
        <Button size="lg" variant="line" onClick={share}>
          <ShareNetworkIcon size={20} weight="bold" aria-hidden />
          {t.share}
        </Button>
      </div>

      <Sheet open={sheet === 'share'} onClose={() => setSheet(null)} title={t.share} closeLabel={closeLabel}>
        <a className={row} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}>{t.whatsapp}</a>
        <a className={row} target="_blank" rel="noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}>{t.facebook}</a>
        <a className={`${row} md:hidden`} href={`fb-messenger://share/?link=${u}`}>{t.messenger}</a>
        <button type="button" className={row} onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>
          <span aria-live="polite">{copied ? t.copied : t.copyLink}</span>
        </button>
      </Sheet>
      <Sheet open={sheet === 'calendar'} onClose={() => setSheet(null)} title={t.addToCalendar} closeLabel={closeLabel}>
        <a className={row} target="_blank" rel="noreferrer" href={links.google}>{t.google}</a>
        <a className={row} target="_blank" rel="noreferrer" href={links.outlook}>{t.outlook}</a>
        <a className={row} href={links.ics} download>{t.ics}</a>
      </Sheet>
    </div>
  );
}
