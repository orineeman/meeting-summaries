import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import { headers } from 'next/headers'
import './globals.css'
import { LocaleProvider } from '@/lib/i18n/LocaleProvider'
import { DEFAULT_LOCALE, isLocale, isRTL, LOCALE_HEADER } from '@/lib/i18n/locale'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })

export const metadata: Metadata = {
  title: 'Meeting Summaries',
  description: 'Record meetings and get AI-powered summaries',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Meeting Summaries' },
}

export const viewport: Viewport = {
  themeColor: '#4f46e5',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers()
  const localeHeader = headerList.get(LOCALE_HEADER)
  const locale = isLocale(localeHeader) ? localeHeader : DEFAULT_LOCALE

  return (
    <html lang={locale} dir={isRTL(locale) ? 'rtl' : 'ltr'} className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  )
}
