import { App } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** android/app/src/main/java/app/eventradar/mobile/AppUpdatePlugin.java */
interface AppUpdate {
  addListener(event: 'progress', run: (data: { percent: number }) => void): Promise<PluginListenerHandle>;
  download(options: { url: string; sha256: string }): Promise<void>;
  install(): Promise<{ opened: 'installer' | 'permission' }>;
}

const plugin = registerPlugin<AppUpdate>('AppUpdate');

export const canUpdate = () => Capacitor.getPlatform() === 'android';

/** "0.2.0", or null in a browser. */
export async function appVersion(): Promise<string | null> {
  return canUpdate() ? (await App.getInfo()).version : null;
}

export async function download(update: { url: string; sha256: string }, onProgress: (percent: number) => void): Promise<void> {
  const listener = await plugin.addListener('progress', ({ percent }) => onProgress(percent));
  try {
    await plugin.download({ url: update.url, sha256: update.sha256 });
  } finally {
    void listener.remove();
  }
}

export const install = () => plugin.install();
