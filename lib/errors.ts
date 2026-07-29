import { NextResponse } from 'next/server'

export type AppErrorCode =
  | 'NO_AUDIO'
  | 'TRANSCRIBE_FAILED'
  | 'NO_TRANSCRIPT'
  | 'ANALYZE_FAILED'
  | 'SUMMARIZE_FAILED'
  | 'DIARIZATION_FAILED'
  | 'UNKNOWN'

export function apiError(code: AppErrorCode, status: number, debugDetail?: unknown) {
  if (debugDetail !== undefined) console.error(code, debugDetail)
  return NextResponse.json({ code }, { status })
}
