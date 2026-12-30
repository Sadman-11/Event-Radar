import { Preferences } from '@capacitor/preferences';
import type { Locale } from '../types';

export type Theme = 'light' | 'dark';

export interface Settings {
  locale: Locale;
  theme: Theme;
  /** True once the person has answered "Remind me" or "Not now". We do not raise it again after a save. */
  askedAboutReminders: boolean;
  /** True once exact reminders were offered in a sheet. After that the offer stays on the date and in Settings. */
  askedAboutExact: boolean;
  /** Ask GitHub once a day whether there is a newer version. */
  autoUpdate: boolean;
}

const KEY = 'er.settings';
/** Copy read by index.html before the first paint. */
const THEME_MIRROR = 'er.theme';

export function defaultSettings(): Settings {
  return {
    locale: navigator.language.toLowerCase().startsWith('bn') ? 'bn' : 'en',
    theme: 'light',
    askedAboutReminders: false,
    askedAboutExact: false,
    autoUpdate: true,
  };
}

export async function loadSettings(): Promise<Settings> {
  const settings = defaultSettings();
  try {
    const { value } = await Preferences.get({ key: KEY });
    const raw: unknown = value ? JSON.parse(value) : null;
    if (typeof raw === 'object' && raw !== null) {
      const saved = raw as Partial<Record<keyof Settings, unknown>>;
      if (saved.locale === 'en' || saved.locale === 'bn') settings.locale = saved.locale;
      if (saved.theme === 'light' || saved.theme === 'dark') settings.theme = saved.theme;
      settings.askedAboutReminders = saved.askedAboutReminders === true;
      settings.askedAboutExact = saved.askedAboutExact === true;
      settings.autoUpdate = saved.autoUpdate !== false;
    }
  } catch {
    // Settings are easy to choose again, so fall back to the defaults.
  }
  return settings;
}

export async function saveSettings(settings: Settings): Promise<void> {
  try {
    localStorage.setItem(THEME_MIRROR, settings.theme);
  } catch {
    // Only affects the first frame of the next launch.
  }
  await Preferences.set({ key: KEY, value: JSON.stringify({ schema: 1, ...settings }) });
}
