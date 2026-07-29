import { NextRequest, NextResponse } from 'next/server'
import { transcribeAudio } from '@/lib/whisper'
import { apiError } from '@/lib/errors'

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData()
    const file = form.get('audio')
    if (!file || typeof file === 'string') {
      return apiError('NO_AUDIO', 400)
    }
    const blob = file as Blob
    const transcript = await transcribeAudio(blob)
    return NextResponse.json({ transcript })
  } catch (err) {
    return apiError('TRANSCRIBE_FAILED', 500, err)
  }
}
