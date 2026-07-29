import { NextRequest, NextResponse } from 'next/server'
import { startDiarizedTranscription, transcribeAudio } from '@/lib/whisper'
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
      const jobId = await startDiarizedTranscription(blob)
      return NextResponse.json({ jobId })
    }

    const transcript = await transcribeAudio(blob)
    return NextResponse.json({ transcript })
  } catch (err) {
    return apiError('TRANSCRIBE_FAILED', 500, err)
  }
}
