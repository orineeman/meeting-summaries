import { NextRequest, NextResponse } from 'next/server'
import { LOCALE_COOKIE, LOCALE_HEADER, resolveLocale } from '@/lib/i18n/locale'

export function proxy(req: NextRequest) {
  const queryLang = req.nextUrl.searchParams.get('lang')
  const cookieLocale = req.cookies.get(LOCALE_COOKIE)?.value
  const ipCountry = req.headers.get('x-vercel-ip-country')

  const locale = resolveLocale({ queryLang, cookieLocale, ipCountry })

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set(LOCALE_HEADER, locale)

  const response = NextResponse.next({ request: { headers: requestHeaders } })

  if (cookieLocale !== locale) {
    response.cookies.set(LOCALE_COOKIE, locale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    })
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
