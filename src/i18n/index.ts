import { DEFAULT_LANGUAGE, AVAILABLE_LANGUAGES } from '../config';
import { en } from './en';
import type { TranslationKey } from './en';
import { pl } from './pl';

export type Language = (typeof AVAILABLE_LANGUAGES)[number];

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, pl };
const STORAGE_KEY = 'szopy.lang';

function isLanguage(v: string | null): v is Language {
  return !!v && (AVAILABLE_LANGUAGES as readonly string[]).includes(v);
}

let current: Language = (() => {
  const saved = localStorage.getItem(STORAGE_KEY);
  return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
})();

export function getLanguage(): Language {
  return current;
}

export function setLanguage(lang: Language): void {
  current = lang;
  localStorage.setItem(STORAGE_KEY, lang);
}

/** Translate a key; `{name}` placeholders are replaced from `params`. */
export function t(key: TranslationKey, params: Record<string, string | number> = {}): string {
  const text = dictionaries[current][key] ?? en[key];
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

/** Name of raccoon number `index` (0..RACCOON_COUNT-1). */
export function raccoonName(index: number): string {
  return t(`raccoon.${index}` as TranslationKey);
}
