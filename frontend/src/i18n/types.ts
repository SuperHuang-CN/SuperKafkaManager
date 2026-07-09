export const supportedLanguages = ['zh-CN', 'en-US'] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number];

export const defaultLanguage: SupportedLanguage = 'zh-CN';

export type LocaleShape<T> = {
  [K in keyof T]: T[K] extends string ? string : LocaleShape<T[K]>;
};

export function isSupportedLanguage(language: string | undefined): language is SupportedLanguage {
  return Boolean(language && supportedLanguages.includes(language as SupportedLanguage));
}

export function normalizeLanguage(language: string | undefined): SupportedLanguage {
  if (language?.toLowerCase().startsWith('zh')) {
    return 'zh-CN';
  }
  if (language?.toLowerCase().startsWith('en')) {
    return 'en-US';
  }
  return isSupportedLanguage(language) ? language : defaultLanguage;
}
