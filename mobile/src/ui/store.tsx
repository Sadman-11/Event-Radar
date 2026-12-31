/** Everything the screens share: saved dates, settings, reminder status and public events. */
import { App as NativeApp } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { backend, connected } from '../data/backend';
import { fetchById, fetchPublicRows, keepEvents, keptEvents, parseEvents, type PublicEvent } from '../data/events';
import { loadItems, saveItems, type LoadResult, type SavedItem } from '../data/items';
import { saveSettings, type Settings } from '../data/settings';
import { isPast } from '../data/dhaka';
import { DEFAULT_OFFSETS, type Locale, type PlannedReminder, type ReminderStatus } from '../types';
import { LanguageContext, languageFor } from './i18n';
import { ReminderSyncError } from '../reminders/service';
import { reminders } from './reminder-service';

export type EventsState = {
  /** ready: there is a list, though it may be an old one. */
  phase: 'off' | 'idle' | 'loading' | 'ready' | 'failed';
  events: PublicEvent[];
  /** When the list was read from the database. */
  at: number;
  /** The last try to get a newer list did not work. */
  stale: boolean;
};

interface Store {
  now: number;
  phase: 'loading' | 'ready' | 'newer' | 'unreadable';
  items: SavedItem[];
  damaged: boolean;
  settings: Settings;
  status: ReminderStatus | null;
  planned: PlannedReminder[];
  syncFailed: boolean;
  events: EventsState;
  /** True while the sheet about exact reminders should be open. */
  exactOffer: boolean;
  toast: { id: number; text: string } | null;

  reload(): Promise<void>;
  putItem(item: SavedItem): Promise<void>;
  removeItem(id: string): Promise<void>;
  saveEvent(event: PublicEvent): Promise<SavedItem>;
  change(patch: Partial<Settings>): void;
  resync(): Promise<void>;
  checkStatus(): Promise<void>;
  askPermission(): Promise<ReminderStatus>;
  offerExact(status: ReminderStatus | null): boolean;
  closeExactOffer(): void;
  allowExact(): Promise<void>;
  /** Asks for the list again, unless it is younger than this many milliseconds. */
  loadEvents(fresh?: number): Promise<void>;
  /** Saved copies of these events take over a new time, a new place, or that it is cancelled. */
  follow(fresh: PublicEvent[]): Promise<void>;
  say(text: string): void;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('Store is missing');
  return store;
}

export const eventItemId = (eventId: string) => `event:${eventId}`;

function fromEvent(event: PublicEvent, previous?: SavedItem): SavedItem {
  const stamp = new Date().toISOString();
  const item: SavedItem = {
    id: eventItemId(event.id),
    kind: 'event',
    title: event.title,
    startsAt: event.startsAt,
    offsets: previous?.offsets ?? [...DEFAULT_OFFSETS],
    createdAt: previous?.createdAt ?? stamp,
    updatedAt: stamp,
    category: event.category,
    sourceId: event.id,
  };
  if (event.endsAt) item.endsAt = event.endsAt;
  if (event.allDay) item.allDay = true;
  if (event.place) item.place = event.place;
  if (event.url) item.url = event.url;
  if (event.registerUrl) item.registerUrl = event.registerUrl;
  if (event.cancelled) item.cancelled = true;
  if (previous?.note) item.note = previous.note;
  return item;
}

/** What the host can change. If any of it moved, the saved copy follows, and so do its reminders. */
const hostPart = (i: SavedItem) =>
  JSON.stringify([i.title, i.startsAt, i.endsAt, i.place, i.url, i.registerUrl, i.cancelled ?? false, i.category, i.allDay ?? false]);

export function StoreProvider({ initial, children }: { initial: Settings; children: ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  const [phase, setPhase] = useState<Store['phase']>('loading');
  const [items, setItems] = useState<SavedItem[]>([]);
  const [damaged, setDamaged] = useState(false);
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const [planned, setPlanned] = useState<PlannedReminder[]>([]);
  const [syncFailed, setSyncFailed] = useState(false);
  const [exactOffer, setExactOffer] = useState(false);
  const [toast, setToast] = useState<Store['toast']>(null);
  const [events, setEvents] = useState<EventsState>({
    phase: connected ? 'idle' : 'off',
    events: [],
    at: 0,
    stale: false,
  });

  // Actions read the latest values from here, so none of them can work from an old render.
  const live = useRef({ items, settings, phase, events });
  live.current.settings = settings;
  live.current.events = events;

  /** Known at once, not after the next render, because sync and save both depend on it. */
  const enter = useCallback((next: Store['phase']) => {
    live.current.phase = next;
    setPhase(next);
  }, []);

  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  /** One sync at a time. Requests made meanwhile collapse into a single later run with the newest dates. */
  const syncing = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const resync = useCallback((): Promise<void> => {
    // An empty list means "cancel everything", so never sync before the saved dates are here.
    if (live.current.phase !== 'ready') return Promise.resolve();
    if (syncing.current) {
      again.current = true;
      return syncing.current;
    }
    const run = async () => {
      do {
        again.current = false;
        try {
          setPlanned(await reminders.sync(live.current.items, live.current.settings.locale));
          setSyncFailed(false);
        } catch (error) {
          // Some may still be on the phone, so show those as set.
          if (error instanceof ReminderSyncError) setPlanned([...error.scheduled]);
          setSyncFailed(true);
        }
      } while (again.current);
      syncing.current = null;
    };
    syncing.current = run();
    return syncing.current;
  }, []);

  const checkStatus = useCallback(async () => {
    try {
      setStatus(await reminders.status());
    } catch {
      setStatus(null);
    }
  }, []);

  /** Saves first, then updates the screen and the reminders. Throws if the phone could not save. */
  const commit = useCallback(
    async (make: (current: SavedItem[]) => SavedItem[]) => {
      // Saving before the old dates are loaded would replace them.
      if (live.current.phase !== 'ready') throw new Error('Saved dates are not loaded yet');
      const before = live.current.items;
      const next = make(before);
      live.current.items = next;
      try {
        await saveItems(next);
      } catch (error) {
        if (live.current.items === next) live.current.items = before;
        throw error;
      }
      setItems(live.current.items);
      setNow(Date.now());
      void resync();
    },
    [resync],
  );

  const putItem = useCallback(
    (item: SavedItem) =>
      commit((current) =>
        current.some((i) => i.id === item.id) ? current.map((i) => (i.id === item.id ? item : i)) : [...current, item],
      ),
    [commit],
  );
  const removeItem = useCallback((id: string) => commit((current) => current.filter((i) => i.id !== id)), [commit]);
  const saveEvent = useCallback(
    async (event: PublicEvent) => {
      const item = fromEvent(event, live.current.items.find((i) => i.id === eventItemId(event.id)));
      await putItem(item);
      return item;
    },
    [putItem],
  );

  const reload = useCallback(async () => {
    enter('loading');
    const result: LoadResult = await loadItems();
    if (!result.ok) {
      enter(result.reason);
      return;
    }
    live.current.items = result.items;
    setItems(result.items);
    setDamaged(result.damagedKeys.length > 0);
    enter('ready');
    void resync();
  }, [enter, resync]);

  const follow = useCallback(
    async (events: PublicEvent[]) => {
      const fresh = new Map(events.map((e) => [eventItemId(e.id), e]));
      const updated = (i: SavedItem) => {
        const event = fresh.get(i.id);
        const next = event && fromEvent(event, i);
        return next && hostPart(next) !== hostPart(i) ? next : i;
      };
      if (live.current.items.some((i) => updated(i) !== i)) await commit((list) => list.map(updated)).catch(() => undefined);
    },
    [commit],
  );

  const reading = useRef(false);
  const loadEvents = useCallback(
    async (fresh = 60_000) => {
      const current = live.current.events;
      if (current.phase === 'off' || reading.current) return;
      if (current.at > 0 && !current.stale && Math.abs(Date.now() - current.at) < fresh) return;
      reading.current = true;
      setEvents((e) => ({ ...e, phase: e.at > 0 ? 'ready' : 'loading' }));
      try {
        const at = Date.now();
        const rows = await fetchPublicRows(await backend(), at);
        const events = parseEvents(rows);
        setEvents({ phase: 'ready', events, at, stale: false });
        void keepEvents(at, rows).catch(() => undefined);
        const listed = new Set(events.map((e) => e.id));
        const missing = live.current.items.filter((i) => i.sourceId && !listed.has(i.sourceId) && !isPast(i, at)).map((i) => i.sourceId!);
        await follow([...events, ...(await fetchById(missing).catch(() => []))]);
      } catch {
        setEvents((e) => ({ ...e, phase: e.at > 0 ? 'ready' : 'failed', stale: true }));
      } finally {
        reading.current = false;
      }
    },
    [follow],
  );

  const change = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...live.current.settings, ...patch };
      const newLanguage = next.locale !== live.current.settings.locale;
      live.current.settings = next;
      setSettings(next);
      saveSettings(next).catch(() => say(languageFor(next.locale).t.toast.failed));
      // Notifications already waiting on the phone are written in the old language.
      if (newLanguage) void resync();
    },
    [resync, say],
  );

  /** Offers exact reminders once, in a sheet, the first time reminders are really in use. */
  const offerExact = useCallback((current: ReminderStatus | null) => {
    if (current?.notifications !== 'granted' || current.exactAlarms || live.current.settings.askedAboutExact) return false;
    setExactOffer(true);
    return true;
  }, []);

  const askPermission = useCallback(async (): Promise<ReminderStatus> => {
    let result: ReminderStatus;
    try {
      result = await reminders.requestPermission();
    } catch {
      // The date is already saved. If Android cannot say, treat reminders as off.
      result = { notifications: 'denied', exactAlarms: false };
    }
    setStatus(result);
    if (!live.current.settings.askedAboutReminders) change({ askedAboutReminders: true });
    void resync();
    offerExact(result);
    return result;
  }, [change, resync, offerExact]);

  const allowExact = useCallback(async () => {
    try {
      setStatus(await reminders.openExactAlarmSettings());
    } catch {
      await checkStatus();
    }
    void resync();
  }, [checkStatus, resync]);

  const closeExactOffer = useCallback(() => {
    setExactOffer(false);
    change({ askedAboutExact: true });
  }, [change]);

  // Launch
  useEffect(() => {
    void reload().then(async () => {
      // The last list is there at once, also without a connection.
      const kept = connected ? await keptEvents() : null;
      if (kept) setEvents((e) => (e.at > 0 ? e : { ...e, phase: 'ready', ...kept }));
      if (live.current.items.some((i) => i.sourceId && !isPast(i, Date.now()))) void loadEvents(0);
    });
    void checkStatus();
  }, [reload, checkStatus, loadEvents]);

  // Coming back to the app: the clock moved, and permission may have changed in the phone's settings.
  useEffect(() => {
    const resume = () => {
      setNow(Date.now());
      void checkStatus();
      void resync();
    };
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const listener = NativeApp.addListener('resume', resume);
    return () => {
      clearInterval(tick);
      void listener.then((l) => l.remove());
    };
  }, [checkStatus, resync]);

  // Page language and theme
  useEffect(() => {
    document.documentElement.lang = settings.locale;
    document.documentElement.dataset.theme = settings.theme;
    if (Capacitor.isNativePlatform()) {
      const style = settings.theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
      SystemBars.setStyle({ style }).catch(() => undefined);
    }
  }, [settings.locale, settings.theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo<Store>(
    () => ({
      now,
      phase,
      items,
      damaged,
      settings,
      status,
      planned,
      syncFailed,
      events,
      exactOffer,
      toast,
      reload,
      putItem,
      removeItem,
      saveEvent,
      change,
      resync,
      checkStatus,
      askPermission,
      offerExact,
      closeExactOffer,
      allowExact,
      loadEvents,
      follow,
      say,
    }),
    [
      now, phase, items, damaged, settings, status, planned, syncFailed, events, exactOffer, toast,
      reload, putItem, removeItem, saveEvent, change, resync, checkStatus, askPermission, offerExact, closeExactOffer,
      allowExact, loadEvents, follow, say,
    ],
  );

  return (
    <StoreContext.Provider value={value}>
      <LanguageContext.Provider value={languageFor(settings.locale as Locale)}>{children}</LanguageContext.Provider>
    </StoreContext.Provider>
  );
}
