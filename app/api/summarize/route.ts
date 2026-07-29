import { NextRequest, NextResponse } from 'next/server'
import { summarizeTranscript, AnalysisOption } from '@/lib/claude'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest) {
  try {
    const { transcript, analysisOption } = await req.json() as {
      transcript: string
      analysisOption?: AnalysisOption
    }
    if (!transcript || typeof transcript !== 'string') {
      return apiError('NO_TRANSCRIPT', 400)
    }
    const summary = await summarizeTranscript(transcript, analysisOption)
    return NextResponse.json({ summary })
  } catch (err) {
    return apiError('SUMMARIZE_FAILED', 500, err)
  }
}
