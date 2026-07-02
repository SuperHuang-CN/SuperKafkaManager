export const supportedLanguages = ['en-US', 'zh-CN'] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number];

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
  return isSupportedLanguage(language) ? language : 'en-US';
}
