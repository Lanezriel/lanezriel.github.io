import en from '../../content/content.en.json';
import fr from '../../content/content.fr.json';
import ja from '../../content/content.ja.json';
import type { Content } from '../../content/types';

// Add a locale by importing its JSON here (and naming it in LOCALE_NAMES); `satisfies` type-checks it against Content.
const dictionaries = { en, fr, ja } satisfies Record<string, Content>;

export type Locale = keyof typeof dictionaries;
export type UiKey = keyof Content['ui'];

export const DEFAULT_LOCALE: Locale = 'en';
/** Switcher order; each name in its own language (short label, full name). */
export const LOCALE_NAMES: Record<Locale, { short: string; full: string }> = {
  en: { short: 'EN', full: 'English' },
  fr: { short: 'FR', full: 'Français' },
  ja: { short: '日本語', full: '日本語' },
};
export const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

const STORAGE_KEY = 'locale';

function isLocale(value: string | null | undefined): value is Locale {
  return !!value && value in dictionaries;
}

/** `?lang=` in the URL, else the saved choice, else the browser's languages, else English. */
function initialLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (isLocale(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage blocked (privacy mode): fall through to the browser languages.
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

class I18n {
  locale = $state<Locale>(initialLocale());
  content: Content = $derived(dictionaries[this.locale]);

  /** Switches language and remembers it (a `?lang=` in the URL follows, so a reload keeps the choice). */
  set(locale: Locale): void {
    this.locale = locale;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Not persisted; the choice still holds for this visit.
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', locale);
      history.replaceState(history.state, '', url);
    }
  }
}

export const i18n = new I18n();

export function t(key: UiKey): string {
  return i18n.content.ui[key];
}
