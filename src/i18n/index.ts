import { en } from './en';
import { hi } from './hi';
import { mr } from './mr';
import { LanguageMetadata, SupportedLanguage, TranslationDictionary } from './types';

export type { SupportedLanguage, TranslationDictionary, LanguageMetadata } from './types';

export const SUPPORTED_LANGUAGES: LanguageMetadata[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    speechLocale: 'en-IN',
    greetingSample: 'Hello, I am SOPAN.',
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    greetingSample: 'नमस्ते, मैं सोपान हूँ।',
  },
  {
    code: 'mr',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    speechLocale: 'mr-IN',
    greetingSample: 'नमस्कार, मी सोपान आहे.',
  },
];

const DICTIONARIES: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  hi,
  mr,
};

export function getDictionary(language: SupportedLanguage): TranslationDictionary {
  return DICTIONARIES[language] ?? DICTIONARIES.en;
}

export function getLanguageMetadata(language: SupportedLanguage): LanguageMetadata {
  return SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0]!;
}

export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = params[key];
    return value !== undefined ? String(value) : `{{${key}}}`;
  });
}

export function pickLang<T>(
  language: SupportedLanguage,
  values: Record<SupportedLanguage, T>
): T {
  return values[language] ?? values.en;
}
