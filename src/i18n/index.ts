import { en, type TranslationKey } from './en';
import { fr } from './fr';

export type Language = 'en' | 'fr';
export type { TranslationKey };

export const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, fr };

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
};

export function translate(
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  let text = dictionaries[lang]?.[key] ?? en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${name}\\}`, 'g'), String(value));
    }
  }
  return text;
}
