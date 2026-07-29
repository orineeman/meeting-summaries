'use client'

import { useRouter } from 'next/navigation'
import { useLocale } from '@/lib/i18n/LocaleProvider'
import { LOCALE_COOKIE } from '@/lib/i18n/locale'

export default function LocaleToggle() {
  const { locale } = useLocale()
  const router = useRouter()
  const next = locale === 'he' ? 'en' : 'he'

  function handleClick() {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    router.refresh()
  }

  return (
    <button onClick={handleClick} className="text-sm text-gray-400 hover:text-indigo-600 transition-colors">
      {next === 'he' ? 'עברית' : 'EN'}
    </button>
  )
}
