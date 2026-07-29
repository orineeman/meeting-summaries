import { NextRequest, NextResponse } from 'next/server'
import { summarizeTranscript, AnalysisOption } from '@/lib/claude'

export async function POST(req: NextRequest) {
  try {
    const { transcript, analysisOption } = await req.json() as {
      transcript: string
      analysisOption?: AnalysisOption
    }
    if (!transcript || typeof transcript !== 'string') {
      return NextResponse.json({ error: 'No transcript provided' }, { status: 400 })
    }
    const summary = await summarizeTranscript(transcript, analysisOption)
    return NextResponse.json({ summary })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
