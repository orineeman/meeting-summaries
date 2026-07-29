import Link from 'next/link'
import { headers } from 'next/headers'
import HistoryList from '@/components/HistoryList'
import LocaleToggle from '@/components/LocaleToggle'
import { translate } from '@/lib/i18n/dictionary'
import { DEFAULT_LOCALE, isLocale, LOCALE_HEADER } from '@/lib/i18n/locale'

export default async function HistoryPage() {
  const headerList = await headers()
  const localeHeader = headerList.get(LOCALE_HEADER)
  const locale = isLocale(localeHeader) ? localeHeader : DEFAULT_LOCALE
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key)

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-gray-100 bg-white">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-indigo-600 hover:underline text-sm">
            <span aria-hidden className="inline-block rtl:rotate-180">←</span> {t('history.back')}
          </Link>
          <h1 className="text-lg font-semibold text-gray-800">{t('app.history')}</h1>
        </div>
        <LocaleToggle />
      </header>

      <div className="flex-1 px-6 py-8 max-w-2xl w-full mx-auto">
        <HistoryList />
      </div>
    </main>
  )
}
