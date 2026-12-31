import { Capacitor, registerPlugin } from '@capacitor/core';

/** android/app/src/main/java/app/eventradar/mobile/PrivateStorePlugin.java */
interface PrivateStore {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}

const plugin = registerPlugin<PrivateStore>('PrivateStore');
const onAndroid = () => Capacitor.getPlatform() === 'android';
const PREFIX = 'er.private.';

/**
 * For the sign-in and for what only the person's team may see. Android keeps it out of backups.
 * The names are the ones the Supabase library asks for. In a browser, while developing, it is localStorage.
 */
export const privateStore = {
  async getItem(key: string): Promise<string | null> {
    // Android leaves out a value that is null.
    if (onAndroid()) return (await plugin.get({ key })).value ?? null;
    return localStorage.getItem(PREFIX + key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (onAndroid()) return plugin.set({ key, value });
    localStorage.setItem(PREFIX + key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (onAndroid()) return plugin.remove({ key });
    localStorage.removeItem(PREFIX + key);
  },
};
