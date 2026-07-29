import { NextRequest, NextResponse } from 'next/server'
import { getAnalysisOptions } from '@/lib/claude'
import { apiError } from '@/lib/errors'
import { isLocale, LOCALE_HEADER } from '@/lib/i18n/locale'

export async function POST(req: NextRequest) {
  try {
    const { transcript, speakerCount } = await req.json()
    if (!transcript || typeof transcript !== 'string') {
      return apiError('NO_TRANSCRIPT', 400)
    }
    const localeHeader = req.headers.get(LOCALE_HEADER)
    const locale = isLocale(localeHeader) ? localeHeader : 'en'
    const result = await getAnalysisOptions(transcript, locale, typeof speakerCount === 'number' ? speakerCount : undefined)
    return NextResponse.json(result)
  } catch (err) {
    return apiError('ANALYZE_FAILED', 500, err)
  }
}
