'use client';

import { useEffect, useState, useTransition } from 'react';
import { addDevice, pushKey, removeDevice } from '@/app/reminder-actions';
import { Button } from '@/components/ds/button';
import { BellIcon, CheckCircleIcon } from '@/components/ds/icons';
import type { NotifyText } from '@/i18n/notify';

type State = 'checking' | 'ask' | 'on' | 'blocked' | 'iphone' | 'unsupported';

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

async function current(): Promise<PushSubscription | null> {
  const worker = await navigator.serviceWorker.getRegistration('/sw.js');
  return (await worker?.pushManager.getSubscription()) ?? null;
}

async function look(): Promise<State> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isApple() ? 'iphone' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await current()) ? 'on' : 'ask';
}

const toBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

function save(s: PushSubscription) {
  const { endpoint, keys } = s.toJSON();
  return addDevice({ endpoint: endpoint ?? '', p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' });
}

/** Forgets this browser, so the next person who uses it does not get somebody else's reminders. */
export async function forgetDevice(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const s = await current();
  if (!s) return;
  await removeDevice(s.endpoint).catch(() => undefined);
  await s.unsubscribe();
}

/** Turns notifications on for this browser. The browser's own question only appears after a tap here, never by itself. */
export function DeviceNotifications({ t, onReady, compact = false }: { t: NotifyText['device']; onReady?: (on: boolean) => void; /** Leaves out "on" and "turn off", for places where only the question matters. */ compact?: boolean }) {
  const [state, setState] = useState<State>('checking');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    let here = true;
    void look().catch((): State => 'unsupported').then((s) => {
      if (!here) return;
      setState(s);
      onReady?.(s === 'on');
    });
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- looks once, when it appears
  }, []);

  const turnOn = () =>
    start(async () => {
      setProblem(null);
      try {
        // First, while the tap still counts: some browsers refuse to ask later.
        const allowed = await Notification.requestPermission();
        if (allowed !== 'granted') return setState(allowed === 'denied' ? 'blocked' : 'ask');
        const key = await pushKey();
        if (!key) return setProblem(t.notYet);
        await navigator.serviceWorker.register('/sw.js');
        const worker = await navigator.serviceWorker.ready;
        const old = await worker.pushManager.getSubscription();
        // Made with another key, it would never ring.
        if (old && btoa(String.fromCharCode(...new Uint8Array(old.options.applicationServerKey ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== key.replace(/=+$/, '')) await old.unsubscribe();
        const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
        if ((await save(subscription)) !== 'ok') throw new Error('not saved');
        setState('on');
        onReady?.(true);
        await worker.showNotification(t.hello, { body: t.helloBody, icon: '/brand/icon-192.png', badge: '/brand/badge-96.png', tag: 'hello' });
      } catch {
        setProblem(t.failed);
      }
    });

  const turnOff = () =>
    start(async () => {
      await forgetDevice().catch(() => undefined);
      setState('ask');
      onReady?.(false);
    });

  if (state === 'checking') return <div className="min-h-11" />;
  if (state === 'on')
    return compact ? null : (
      <div className="grid justify-items-start gap-3">
        <p className="flex items-center gap-2.5 font-semibold"><CheckCircleIcon size={22} weight="fill" aria-hidden />{t.on}</p>
        <Button variant="line" size="sm" onClick={busy ? undefined : turnOff} aria-busy={busy}>{t.turnOff}</Button>
      </div>
    );
  if (state !== 'ask') return <p className="text-[16px]">{t[state]}</p>;
  return (
    <div className="grid justify-items-start gap-3">
      <p>{t.ask}</p>
      <Button size="sm" onClick={busy ? undefined : turnOn} aria-busy={busy}>
        <BellIcon size={20} weight="bold" aria-hidden />
        {busy ? t.busy : t.turnOn}
      </Button>
      <div aria-live="polite">{problem && <p className="font-semibold">{problem}</p>}</div>
    </div>
  );
}
