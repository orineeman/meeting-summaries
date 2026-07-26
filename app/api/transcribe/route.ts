import { NextRequest, NextResponse } from 'next/server'
import { transcribeAudio } from '@/lib/whisper'

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData()
    const file = form.get('audio')
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No audio file provided' }, { status: 400 })
    }
    const blob = file as Blob
    const transcript = await transcribeAudio(blob)
    return NextResponse.json({ transcript })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
