import { App as NativeApp } from '@capacitor/app';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { PublicEvent } from '../data/events';
import type { SavedItem } from '../data/items';
import type { Waiting } from '../data/review';
import { inviteIn } from '../data/team';
import { whenShared } from '../native/event-import';
import { loadTeam, problemOf, startAccount, tellGoing, useAccount } from './account';
import { AskSheet, ExactSheet } from './components/AskSheet';
import { SignInSheet } from './components/SignIn';
import { TabBar, type Tab } from './components/TabBar';
import { useEvents } from './use-events';
import { useLanguage } from './i18n';
import { changeScreen, goBack, useBack } from './lib/navigation';
import { whenReminderOpened } from './reminder-service';
import { CalendarScreen } from './screens/CalendarScreen';
import { DetailScreen } from './screens/DetailScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { FormScreen } from './screens/FormScreen';
import { JoinScreen } from './screens/JoinScreen';
import { MyDatesScreen } from './screens/MyDatesScreen';
import { ProblemScreen } from './screens/ProblemScreen';
import { ReviewEventScreen } from './screens/ReviewEventScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { InfoScreen } from './screens/InfoScreen';
import { TeamScreen } from './screens/TeamScreen';
import { eventItemId, useStore } from './store';
import { startUpdates } from './updates';
import { forgetReview, isStaff, loadReview, useReview } from './review';

type Layer = { key: number } & (
  | { type: 'item'; id: string }
  | { type: 'event'; event: PublicEvent }
  | { type: 'form'; id?: string; shared?: string }
  | { type: 'info'; page: 'about' | 'terms' }
  | { type: 'settings' }
  | { type: 'join'; token?: string }
  | { type: 'review' }
  | { type: 'review-event'; event: PublicEvent; /** It still waits for a decision. */ waiting?: Waiting }
);

/** `Omit` on its own would merge the kinds into one. */
type WithoutKey<T> = T extends unknown ? Omit<T, 'key'> : never;

let nextKey = 1;

export function App() {
  const { t } = useLanguage();
  const { phase, items, status, settings, exactOffer, offerExact, toast, say, saveEvent, removeItem, loadEvents, follow } = useStore();
  const account = useAccount();
  const { find } = useEvents();
  const [tab, setTab] = useState<Tab>('mine');
  const [layers, setLayers] = useState<Layer[]>([]);
  const [ask, setAsk] = useState<SavedItem | null>(null);
  const [reveal, setReveal] = useState<{ id: string } | null>(null);
  /** Somebody tapped "I'm going" while signed out. This is the event to go on with afterwards. */
  const [signIn, setSignIn] = useState<PublicEvent | null>(null);

  const push = (layer: WithoutKey<Layer>, morphId?: string) =>
    changeScreen(
      () => setLayers((l) => [...l, { ...layer, key: nextKey++ }]),
      morphId ? { id: morphId, direction: 'open' } : undefined,
    );

  const pop = (morphId?: string) =>
    changeScreen(() => setLayers((l) => l.slice(0, -1)), morphId ? { id: morphId, direction: 'close' } : undefined);

  const openItem = (id: string) => push({ type: 'item', id }, id);
  const openForm = (id?: string) => push(id ? { type: 'form', id } : { type: 'form' });
  const openEvent = (event: PublicEvent) => push({ type: 'event', event }, eventItemId(event.id));
  const openSettings = () => push({ type: 'settings' });
  const openReview = () => push({ type: 'review' });
  const openManaged = (event: PublicEvent, waiting?: Waiting) => push(waiting ? { type: 'review-event', event, waiting } : { type: 'review-event', event });
  const openJoin = (token?: string) => push(token ? { type: 'join', token } : { type: 'join' });

  useBack(tab !== 'mine', () => setTab('mine'));
  useKeyboardHeight();

  // Android's back button. When nothing is left to close, the app goes to the background.
  useEffect(() => {
    const listener = NativeApp.addListener('backButton', () => {
      if (!goBack()) void NativeApp.minimizeApp();
    });
    const onKey = (e: KeyboardEvent) => {
      // Without preventDefault, the same key press would also close a sheet that it just opened.
      if (e.key === 'Escape' && !document.querySelector('dialog[open]') && goBack()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      void listener.then((l) => l.remove());
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // A tapped notification opens its date, once the dates are loaded.
  const ready = phase === 'ready';
  const itemsNow = useRef(items);
  itemsNow.current = items;
  useEffect(() => {
    if (!ready) return;
    return whenReminderOpened((id) => {
      const exists = itemsNow.current.some((i) => i.id === id);
      const next: Layer[] = exists ? [{ type: 'item', id, key: nextKey++ }] : [];
      // Someone may be halfway through writing a date. Keep that form open underneath.
      setLayers((open) => (open.some((l) => l.type === 'form') ? [...open, ...next] : next));
      setTab('mine');
      if (!exists) say(t.toast.gone);
    });
  }, [ready, say, t]);

  const autoUpdate = useRef(settings.autoUpdate);
  useEffect(() => {
    if (ready) void startUpdates(autoUpdate.current);
  }, [ready]);

  // Something shared from another app opens a new date with it, on top of whatever is open.
  useEffect(() => {
    if (!ready) return;
    return whenShared((shared) => {
      const token = inviteIn(shared);
      setLayers((open) => [...open, token ? { type: 'join', token, key: nextKey++ } : { type: 'form', shared, key: nextKey++ }]);
    });
  }, [ready]);

  // The account starts after the dates, so nothing about it can hold them up.
  useEffect(() => {
    if (ready) void startAccount();
  }, [ready]);

  // Whether this person looks after public events is asked once they are signed in.
  const { role } = useReview();
  const who = account.phase === 'in' ? account.me?.id : undefined;
  useEffect(() => {
    if (who) void loadReview(0);
    else forgetReview();
  }, [who]);

  // Events of the team follow their host as well.
  const teamEvents = account.team?.events;
  useEffect(() => {
    if (ready && teamEvents) void follow(teamEvents);
  }, [ready, teamEvents, follow]);

  // The browser came back. If Android closed the app meanwhile, show the page where the answer is.
  const back = account.returning || account.problem === 'link' || account.problem === 'failed';
  const nothingOpen = layers.length === 0 && !signIn;
  useEffect(() => {
    if (back && nothingOpen) setTab('team');
  }, [back]); // Only when the browser comes back, not when a page closes.

  /** After a save: ask about notifications once, and only if this date wants them. */
  const afterSave = useCallback(
    (item: SavedItem, words: string) => {
      const wants = item.offsets.length > 0 && !item.cancelled;
      if (wants && status?.notifications === 'prompt' && !settings.askedAboutReminders) setAsk(item);
      else if (!wants || !offerExact(status)) say(words);
    },
    [status, settings.askedAboutReminders, offerExact, say],
  );

  const keepEvent = async (event: PublicEvent, words = t.toast.savedEvent) => {
    try {
      afterSave(await saveEvent(event), words);
    } catch {
      say(t.toast.failed);
    }
  };

  const toggleEvent = async (event: PublicEvent) => {
    const id = eventItemId(event.id);
    if (!items.some((i) => i.id === id)) return keepEvent(event);
    try {
      await removeItem(id);
      say(t.toast.removed);
    } catch {
      say(t.toast.failed);
    }
  };

  /** The team hears it first. Only then does this phone keep the date, or let it go. */
  const goTo = async (event: PublicEvent, going: boolean) => {
    if (account.phase !== 'in') return setSignIn(event);
    try {
      await tellGoing(event.id, going);
    } catch (error) {
      const problem = problemOf(error);
      if (problem === 'signedOut') setSignIn(event);
      else say(t.answers[problem]);
      if (problem === 'full' || problem === 'closed') void loadEvents(0);
      return;
    }
    void loadEvents(0);
    if (going) return keepEvent(event, t.toast.going);
    try {
      await removeItem(eventItemId(event.id));
      say(t.toast.notGoing);
    } catch {
      say(t.toast.failed);
    }
  };

  const goOn = useRef(goTo);
  goOn.current = goTo;
  const phaseBefore = useRef(account.phase);
  useEffect(() => {
    const justSignedIn = phaseBefore.current === 'out' && account.phase === 'in';
    phaseBefore.current = account.phase;
    if (!justSignedIn) return;
    if (!signIn) return say(t.signIn.done);
    setSignIn(null);
    void goOn.current(signIn, true);
  }, [account.phase, signIn, say, t]);

  const eventActions = { onOpen: openEvent, onToggle: (event: PublicEvent) => void toggleEvent(event) };

  if (phase === 'newer' || phase === 'unreadable') return <ProblemScreen reason={phase} />;

  const covered = layers.length > 0;
  return (
    <div className="app">
      <div className="tabs" inert={covered}>
        <Pane shown={tab === 'mine'}>
          <MyDatesScreen onOpen={openItem} onAdd={() => openForm()} onSettings={openSettings} reveal={reveal} />
        </Pane>
        <Pane shown={tab === 'discover'}>
          <DiscoverScreen shown={tab === 'discover'} onMine={() => setTab('mine')} onSettings={openSettings} onReview={openReview} {...eventActions} />
        </Pane>
        <Pane shown={tab === 'team'}>
          <TeamScreen shown={tab === 'team'} onDiscover={() => setTab('discover')} onMine={() => setTab('mine')} onJoin={openJoin} onSettings={openSettings} {...eventActions} />
        </Pane>
        <Pane shown={tab === 'calendar'}>
          <CalendarScreen shown={tab === 'calendar'} onOpenItem={openItem} onSettings={openSettings} {...eventActions} />
        </Pane>
        <TabBar tab={tab} onTab={setTab} onAdd={() => openForm()} />
      </div>

      {layers.map((layer, i) => {
        const top = i === layers.length - 1;
        if (layer.type === 'form') {
          const item = layer.id ? items.find((x) => x.id === layer.id) : undefined;
          return (
            <Layer key={layer.key} top={top}>
              <FormScreen
                item={item}
                shared={layer.shared}
                onClose={() => pop()}
                onSaved={(saved) => {
                  if (!item) {
                    setTab('mine');
                    setReveal({ id: saved.id });
                  }
                  pop();
                  afterSave(saved, t.toast.saved);
                }}
              />
            </Layer>
          );
        }
        if (layer.type === 'info') {
          return (
            <Layer key={layer.key} top={top}>
              <InfoScreen page={layer.page} onBack={() => pop()} />
            </Layer>
          );
        }
        if (layer.type === 'settings') {
          return (
            <Layer key={layer.key} top={top}>
              <SettingsScreen onInfo={(page) => push({ type: 'info', page })} onReview={openReview} onBack={() => pop()} />
            </Layer>
          );
        }
        if (layer.type === 'review') {
          return (
            <Layer key={layer.key} top={top}>
              <ReviewScreen onBack={() => pop()} onOpen={openManaged} />
            </Layer>
          );
        }
        if (layer.type === 'review-event') {
          const { event, waiting } = layer;
          return (
            <Layer key={layer.key} top={top}>
              <ReviewEventScreen
                event={waiting ? event : (find(event.id) ?? event)}
                waiting={waiting}
                onBack={() => pop()}
                onDone={(gone) => {
                  // An archived event has no page any more, so the one below closes as well.
                  changeScreen(() => setLayers((l) => l.filter((x) => x.key !== layer.key && !(gone && x.type === 'event' && x.event.id === event.id))));
                  void loadEvents(0);
                }}
              />
            </Layer>
          );
        }
        if (layer.type === 'join') {
          return (
            <Layer key={layer.key} top={top}>
              <JoinScreen
                token={layer.token}
                onBack={() => pop()}
                onJoin={openJoin}
                onTeam={() =>
                  changeScreen(() => {
                    setLayers((l) => l.filter((x) => x.type !== 'join'));
                    setTab('team');
                    void loadTeam();
                  })
                }
              />
            </Layer>
          );
        }
        const id = layer.type === 'item' ? layer.id : eventItemId(layer.event.id);
        const item = items.find((x) => x.id === id);
        // The newest copy, so the page follows what changed since it was opened.
        const event = layer.type === 'event' ? (find(layer.event.id) ?? layer.event) : find(item?.sourceId);
        return (
          <Layer key={layer.key} top={top}>
            <DetailScreen
              item={item}
              event={event}
              own={layer.type === 'item'}
              onBack={() => pop(id)}
              onEdit={() => openForm(id)}
              onSaveEvent={(e) => keepEvent(e)}
              onGoing={goTo}
              onManage={isStaff(role) ? (e) => openManaged(e) : undefined}
              onGone={(words) => {
                pop();
                say(words);
              }}
            />
          </Layer>
        );
      })}

      {signIn && <SignInSheet onClose={() => setSignIn(null)} />}
      {ask && <AskSheet item={ask} onClose={() => setAsk(null)} />}
      {exactOffer && !ask && <ExactSheet />}

      <div className="toast-area" role="status" aria-live="polite">
        {toast && (
          <p className="toast" key={toast.id}>
            {toast.text}
          </p>
        )}
      </div>
    </div>
  );
}

/** Tabs stay mounted, so each one keeps its scroll position. */
function Pane({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <div className="pane" hidden={!shown}>
      {children}
    </div>
  );
}

/** A screen on top of the tabs. Focus moves into it, and back to where it was when it closes. */
function Layer({ top, children }: { top: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const before = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) {
        requestAnimationFrame(() => before.focus({ preventScroll: true }));
      }
    };
  }, []);
  return (
    <div className="layer" ref={ref} tabIndex={-1} inert={!top}>
      {children}
    </div>
  );
}

/**
 * Some versions of Android's web view cover the page with the keyboard instead of shrinking it.
 * Following the visible area keeps the save button above the keyboard on all of them.
 */
function useKeyboardHeight() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      if (view.scale > 1.01) return;
      const covered = window.innerHeight - view.height > 80;
      document.documentElement.style.setProperty('--app-height', covered ? `${view.height}px` : '100%');
      const field = document.activeElement;
      if (field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && field.type === 'text')) {
        requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }));
      }
    };
    view.addEventListener('resize', fit);
    return () => view.removeEventListener('resize', fit);
  }, []);
}
