import { NextRequest, NextResponse } from 'next/server'
import { alignSegmentsToSpeakers, getPyannoteDiarizationStatus, TranscriptSegment } from '@/lib/whisper'
import { apiError } from '@/lib/errors'

interface StatusRequestBody {
  jobId: string
  groqSegments: TranscriptSegment[]
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as Partial<StatusRequestBody>
  if (!body.jobId || !body.groqSegments) {
    return apiError('DIARIZATION_FAILED', 400)
  }

  try {
    const result = await getPyannoteDiarizationStatus(body.jobId)
    if (result.status === 'error') return apiError('DIARIZATION_FAILED', 500)
    if (result.status === 'processing') return NextResponse.json({ status: 'processing' })

    const { transcript, speakerCount } = alignSegmentsToSpeakers(body.groqSegments, result.turns)
    return NextResponse.json({ status: 'completed', transcript, speakerCount })
  } catch (err) {
    return apiError('DIARIZATION_FAILED', 500, err)
  }
}
