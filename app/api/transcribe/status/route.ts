import { NextRequest, NextResponse } from 'next/server'
import { getDiarizedTranscriptionStatus } from '@/lib/whisper'
import { apiError } from '@/lib/errors'

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return apiError('DIARIZATION_FAILED', 400)

  try {
    const result = await getDiarizedTranscriptionStatus(id)
    if (result.status === 'error') return apiError('DIARIZATION_FAILED', 500)
    return NextResponse.json(result)
  } catch (err) {
    return apiError('DIARIZATION_FAILED', 500, err)
  }
}
