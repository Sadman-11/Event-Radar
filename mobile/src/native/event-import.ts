import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** android/app/src/main/java/app/eventradar/mobile/EventImportPlugin.java */
interface EventImport {
  addListener(event: 'shared', run: (data: { text: string }) => void): Promise<PluginListenerHandle>;
  open(options: { url: string }): Promise<{ status: number; html: string }>;
  share(options: { text: string }): Promise<void>;
}

const plugin = registerPlugin<EventImport>('EventImport');
const onAndroid = () => Capacitor.getPlatform() === 'android';

/** Calls back with text another app shared, including what was shared to open the app. */
export function whenShared(run: (text: string) => void): () => void {
  if (!onAndroid()) return () => undefined;
  const listener = plugin.addListener('shared', ({ text }) => run(text));
  return () => void listener.then((l) => l.remove());
}

/** Returns the start of the page's HTML, or null when the site refused. Throws when it could not be reached. */
export async function openPage(url: string): Promise<string | null> {
  if (onAndroid()) {
    const { status, html } = await plugin.open({ url });
    return status >= 200 && status < 300 ? html : null;
  }
  // In a browser most sites do not allow this, so it only helps while developing.
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  return r.ok ? r.text() : null;
}

/** Opens the phone's share menu. In a browser it copies the text, and says so by returning "copied". */
export async function shareText(text: string): Promise<'shared' | 'copied'> {
  if (onAndroid()) {
    await plugin.share({ text });
    return 'shared';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
