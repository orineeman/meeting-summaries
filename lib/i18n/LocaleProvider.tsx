'use client'

import { createContext, useContext, useMemo } from 'react'
import { Locale, isRTL } from './locale'
import { translate, TranslationKey } from './dictionary'

interface LocaleContextValue {
  locale: Locale
  dir: 'ltr' | 'rtl'
  t: (key: TranslationKey) => string
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      dir: isRTL(locale) ? 'rtl' : 'ltr',
      t: (key: TranslationKey) => translate(locale, key),
    }),
    [locale],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used within a LocaleProvider')
  return ctx
}
