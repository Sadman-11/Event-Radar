import { App as NativeApp } from '@capacitor/app';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { PublicEvent } from '../data/events';
import type { SavedItem } from '../data/items';
import { whenShared } from '../native/event-import';
import { AskSheet, ExactSheet } from './components/AskSheet';
import { TabBar, type Tab } from './components/TabBar';
import { useLanguage } from './i18n';
import { changeScreen, goBack, useBack } from './lib/navigation';
import { whenReminderOpened } from './reminder-service';
import { DetailScreen } from './screens/DetailScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { FormScreen } from './screens/FormScreen';
import { MyDatesScreen } from './screens/MyDatesScreen';
import { ProblemScreen } from './screens/ProblemScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { InfoScreen } from './screens/InfoScreen';
import { eventItemId, useStore } from './store';
import { startUpdates } from './updates';

type Layer = { key: number } & (
  | { type: 'item'; id: string }
  | { type: 'event'; event: PublicEvent }
  | { type: 'form'; id?: string; shared?: string }
  | { type: 'info'; page: 'about' | 'terms' }
);

/** `Omit` on its own would merge the kinds into one. */
type WithoutKey<T> = T extends unknown ? Omit<T, 'key'> : never;

let nextKey = 1;

export function App() {
  const { t } = useLanguage();
  const { phase, items, status, settings, exactOffer, offerExact, toast, say, saveEvent } = useStore();
  const [tab, setTab] = useState<Tab>('mine');
  const [layers, setLayers] = useState<Layer[]>([]);
  const [ask, setAsk] = useState<SavedItem | null>(null);
  const [reveal, setReveal] = useState<{ id: string } | null>(null);

  const push = (layer: WithoutKey<Layer>, morphId?: string) =>
    changeScreen(
      () => setLayers((l) => [...l, { ...layer, key: nextKey++ }]),
      morphId ? { id: morphId, direction: 'open' } : undefined,
    );

  const pop = (morphId?: string) =>
    changeScreen(() => setLayers((l) => l.slice(0, -1)), morphId ? { id: morphId, direction: 'close' } : undefined);

  const openItem = (id: string) => push({ type: 'item', id }, id);
  const openForm = (id?: string) => push(id ? { type: 'form', id } : { type: 'form' });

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
    return whenShared((shared) => setLayers((open) => [...open, { type: 'form', shared, key: nextKey++ }]));
  }, [ready]);

  /** After a save: ask about notifications once, and only if this date wants them. */
  const afterSave = useCallback(
    (item: SavedItem, words: string) => {
      const wants = item.offsets.length > 0 && !item.cancelled;
      if (wants && status?.notifications === 'prompt' && !settings.askedAboutReminders) setAsk(item);
      else if (!wants || !offerExact(status)) say(words);
    },
    [status, settings.askedAboutReminders, offerExact, say],
  );

  const keepEvent = async (event: PublicEvent) => {
    try {
      afterSave(await saveEvent(event), t.toast.savedEvent);
    } catch {
      say(t.toast.failed);
    }
  };

  if (phase === 'newer' || phase === 'unreadable') return <ProblemScreen reason={phase} />;

  const covered = layers.length > 0;
  return (
    <div className="app">
      <div className="tabs" inert={covered}>
        <Pane shown={tab === 'mine'}>
          <MyDatesScreen onOpen={openItem} onAdd={() => openForm()} reveal={reveal} />
        </Pane>
        <Pane shown={tab === 'discover'}>
          <DiscoverScreen
            shown={tab === 'discover'}
            onOpen={(event) => push({ type: 'event', event }, eventItemId(event.id))}
            onSave={keepEvent}
            onMine={() => setTab('mine')}
          />
        </Pane>
        <Pane shown={tab === 'settings'}>
          <SettingsScreen onInfo={(page) => push({ type: 'info', page })} />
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
        const id = layer.type === 'item' ? layer.id : eventItemId(layer.event.id);
        return (
          <Layer key={layer.key} top={top}>
            <DetailScreen
              item={items.find((x) => x.id === id)}
              event={layer.type === 'event' ? layer.event : undefined}
              onBack={() => pop(id)}
              onEdit={() => openForm(id)}
              onSaveEvent={keepEvent}
              onGone={(words) => {
                pop();
                say(words);
              }}
            />
          </Layer>
        );
      })}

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
