import { Preferences } from '@capacitor/preferences';
import { useSyncExternalStore } from 'react';
import { checkForUpdate, type Update } from '../data/updates';
import { appVersion, canUpdate, download, install } from '../native/app-update';

export interface UpdateState {
  version: string | null;
  update: Update | null;
  /** permission: Android wants the person to allow installs from this app, then to tap again. */
  step: 'idle' | 'checking' | 'current' | 'offline' | 'downloading' | 'permission' | 'ready' | 'failed';
  percent: number;
}

const LAST_CHECK = 'er.updateCheck';
const DAY = 86_400_000;

let state: UpdateState = { version: null, update: null, step: 'idle', percent: 0 };
let downloaded: string | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<UpdateState>) {
  state = { ...state, ...patch };
  for (const run of listeners) run();
}

export const useUpdates = () =>
  useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => listeners.delete(run);
    },
    () => state,
  );

const busy = () => state.step === 'checking' || state.step === 'downloading';

/** `quiet` is the check the app makes by itself, which never reports a failure. */
export async function lookForUpdate(quiet = false): Promise<void> {
  if (!canUpdate() || busy()) return;
  if (!quiet) set({ step: 'checking' });
  try {
    const version = state.version ?? (await appVersion());
    if (!version) return;
    set({ version });
    const update = await checkForUpdate(version);
    await Preferences.set({ key: LAST_CHECK, value: String(Date.now()) });
    set({ update, step: update || quiet ? 'idle' : 'current' });
  } catch {
    set({ step: quiet ? 'idle' : 'offline' });
  }
}

/** Once when the app opens, and at most once a day. */
export async function startUpdates(automatic: boolean): Promise<void> {
  if (!canUpdate()) return;
  set({ version: await appVersion() });
  if (!automatic) return;
  const last = Number((await Preferences.get({ key: LAST_CHECK })).value ?? 0);
  // A clock that was set back must not stop the checks for good.
  if (Math.abs(Date.now() - last) >= DAY) await lookForUpdate(true);
}

/** Downloads once, then opens the installer. Tapping again after giving permission goes straight to the installer. */
export async function installUpdate(): Promise<void> {
  const { update } = state;
  if (!update || busy()) return;
  try {
    if (downloaded !== update.sha256) {
      set({ step: 'downloading', percent: 0 });
      await download(update, (percent) => set({ percent }));
      downloaded = update.sha256;
    }
    const { opened } = await install();
    set({ step: opened === 'installer' ? 'ready' : 'permission' });
  } catch {
    downloaded = null;
    set({ step: 'failed' });
  }
}
