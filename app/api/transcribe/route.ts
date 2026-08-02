import { NextRequest, NextResponse } from 'next/server'
import { startPyannoteDiarization, transcribeAudio, transcribeWithTimestamps } from '@/lib/whisper'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData()
    const file = form.get('audio')
    if (!file || typeof file === 'string') {
      return apiError('NO_AUDIO', 400)
    }
    const blob = file as Blob

    if (form.get('diarize') === 'true') {
      const [transcribeResult, diarizeResult] = await Promise.allSettled([
        transcribeWithTimestamps(blob),
        startPyannoteDiarization(blob),
      ])

      if (transcribeResult.status === 'rejected') {
        return apiError('TRANSCRIBE_FAILED', 500, transcribeResult.reason)
      }
      if (diarizeResult.status === 'rejected') {
        return apiError('DIARIZATION_FAILED', 500, diarizeResult.reason)
      }

      return NextResponse.json({
        jobId: diarizeResult.value,
        groqSegments: transcribeResult.value.segments,
      })
    }

    const transcript = await transcribeAudio(blob)
    return NextResponse.json({ transcript })
  } catch (err) {
    return apiError('TRANSCRIBE_FAILED', 500, err)
  }
}
