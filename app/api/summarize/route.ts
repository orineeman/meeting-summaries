import { NextRequest, NextResponse } from 'next/server'
import { summarizeTranscript, AnalysisOption } from '@/lib/claude'
import { apiError } from '@/lib/errors'
import { DEFAULT_LOCALE, isLocale, LOCALE_HEADER } from '@/lib/i18n/locale'

export async function POST(req: NextRequest) {
  try {
    const { transcript, analysisOption } = await req.json() as {
      transcript: string
      analysisOption?: AnalysisOption
    }
    if (!transcript || typeof transcript !== 'string') {
      return apiError('NO_TRANSCRIPT', 400)
    }
    const headerLocale = req.headers.get(LOCALE_HEADER)
    const locale = isLocale(headerLocale) ? headerLocale : DEFAULT_LOCALE
    const summary = await summarizeTranscript(transcript, locale, analysisOption)
    return NextResponse.json({ summary })
  } catch (err) {
    return apiError('SUMMARIZE_FAILED', 500, err)
  }
}
