export type Locale = 'en' | 'he'

export const LOCALE_COOKIE = 'locale'
export const LOCALE_HEADER = 'x-app-locale'
export const DEFAULT_LOCALE: Locale = 'en'

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'he'
}

export function isRTL(locale: Locale): boolean {
  return locale === 'he'
}

export function resolveLocale(input: {
  queryLang?: string | null
  cookieLocale?: string | null
  ipCountry?: string | null
}): Locale {
  if (isLocale(input.queryLang)) return input.queryLang
  if (isLocale(input.cookieLocale)) return input.cookieLocale
  if (input.ipCountry === 'IL') return 'he'
  return DEFAULT_LOCALE
}
