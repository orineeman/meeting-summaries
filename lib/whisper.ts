import { nanoid } from 'nanoid'

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const form = new FormData()
  form.append('file', audioBlob, 'recording.webm')
  form.append('model', 'whisper-large-v3-turbo')

  const useGroq = !!process.env.GROQ_API_KEY

  const url = useGroq
    ? 'https://api.groq.com/openai/v1/audio/transcriptions'
    : 'https://api.openai.com/v1/audio/transcriptions'

  const apiKey = useGroq
    ? process.env.GROQ_API_KEY!
    : process.env.OPENAI_API_KEY!

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Transcription failed (${res.status}): ${text}`)
  }

  const data = await res.json()
  return data.text as string
}

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

export async function transcribeWithTimestamps(audioBlob: Blob): Promise<{ segments: TranscriptSegment[] }> {
  const form = new FormData()
  form.append('file', audioBlob, 'recording.webm')
  form.append('model', 'whisper-large-v3-turbo')
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'segment')

  const useGroq = !!process.env.GROQ_API_KEY

  const url = useGroq
    ? 'https://api.groq.com/openai/v1/audio/transcriptions'
    : 'https://api.openai.com/v1/audio/transcriptions'

  const apiKey = useGroq
    ? process.env.GROQ_API_KEY!
    : process.env.OPENAI_API_KEY!

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Transcription failed (${res.status}): ${text}`)
  }

  const data = await res.json()
  const segments = ((data.segments ?? []) as { start: number; end: number; text: string }[]).map((s) => ({
    start: s.start,
    end: s.end,
    text: s.text.trim(),
  }))
  return { segments }
}

interface PyannoteDiarizationTurn {
  speaker: string
  start: number
  end: number
}

function pyannoteHeaders() {
  return { Authorization: `Bearer ${process.env.PYANNOTE_API_KEY!}` }
}

export async function startPyannoteDiarization(audioBlob: Blob): Promise<string> {
  const mediaKey = `media://${nanoid()}`

  const inputRes = await fetch('https://api.pyannote.ai/v1/media/input', {
    method: 'POST',
    headers: { ...pyannoteHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: mediaKey }),
  })
  if (!inputRes.ok) {
    throw new Error(`Pyannote media declare failed (${inputRes.status}): ${await inputRes.text()}`)
  }
  const { url: uploadUrl } = (await inputRes.json()) as { url: string }

  // Untested assumptions, verify against a real account: (1) Content-Type here should match the
  // blob's own MIME type — if the presigned URL rejects it, try omitting the header entirely;
  // (2) the pyannoteAI auth header is NOT required on this PUT (it targets different, presigned
  // infrastructure) — add it back here if this 403s.
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': audioBlob.type || 'application/octet-stream' },
    body: audioBlob,
  })
  if (!putRes.ok) {
    throw new Error(`Pyannote media upload failed (${putRes.status}): ${await putRes.text()}`)
  }

  const diarizeRes = await fetch('https://api.pyannote.ai/v1/diarize', {
    method: 'POST',
    headers: { ...pyannoteHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: mediaKey, model: 'community-1' }),
  })
  if (!diarizeRes.ok) {
    throw new Error(`Pyannote diarize job creation failed (${diarizeRes.status}): ${await diarizeRes.text()}`)
  }
  const { jobId } = (await diarizeRes.json()) as { jobId: string }
  return jobId
}

export async function getPyannoteDiarizationStatus(jobId: string): Promise<
  | { status: 'processing' }
  | { status: 'completed'; turns: PyannoteDiarizationTurn[] }
  | { status: 'error' }
> {
  const res = await fetch(`https://api.pyannote.ai/v1/jobs/${jobId}`, { headers: pyannoteHeaders() })
  if (!res.ok) {
    throw new Error(`Pyannote status check failed (${res.status}): ${await res.text()}`)
  }
  const data = (await res.json()) as {
    status: string
    output?: { diarization: { speaker: string; start: number; end: number }[] }
  }

  if (data.status === 'failed' || data.status === 'error') return { status: 'error' }
  // Defensive: the full set of intermediate status strings wasn't confirmed in the docs, so
  // anything that isn't a known terminal state is treated as still processing rather than assumed.
  if (data.status !== 'succeeded') return { status: 'processing' }

  const turns = (data.output?.diarization ?? []).map((t) => ({ speaker: t.speaker, start: t.start, end: t.end }))
  return { status: 'completed', turns }
}

export function alignSegmentsToSpeakers(
  segments: TranscriptSegment[],
  turns: PyannoteDiarizationTurn[]
): { transcript: string; speakerCount: number } {
  if (turns.length === 0) {
    return { transcript: segments.map((s) => s.text).join(' '), speakerCount: 0 }
  }

  const speakerLabels = new Map<string, string>() // raw pyannote label ("SPEAKER_00") -> sequential "A"/"B"/...

  function labelFor(rawSpeaker: string): string {
    let label = speakerLabels.get(rawSpeaker)
    if (!label) {
      label = String.fromCharCode(65 + speakerLabels.size) // A, B, C, ... in order of first appearance
      speakerLabels.set(rawSpeaker, label)
    }
    return label
  }

  function speakerForSegment(seg: TranscriptSegment): string {
    let bestTurn = turns[0]
    let bestOverlap = 0
    for (const turn of turns) {
      const overlap = Math.min(seg.end, turn.end) - Math.max(seg.start, turn.start)
      if (overlap > bestOverlap) {
        bestOverlap = overlap
        bestTurn = turn
      }
    }
    if (bestOverlap > 0) return bestTurn.speaker

    // No overlapping turn (a gap) — fall back to the nearest turn by time distance.
    let nearestTurn = turns[0]
    let nearestDistance = Infinity
    for (const turn of turns) {
      const d = Math.max(0, Math.max(seg.start, turn.start) - Math.min(seg.end, turn.end))
      if (d < nearestDistance) {
        nearestDistance = d
        nearestTurn = turn
      }
    }
    return nearestTurn.speaker
  }

  const paragraphs: { speaker: string; text: string }[] = []
  for (const seg of segments) {
    const label = labelFor(speakerForSegment(seg))
    const last = paragraphs[paragraphs.length - 1]
    if (last && last.speaker === label) {
      last.text += ' ' + seg.text
    } else {
      paragraphs.push({ speaker: label, text: seg.text })
    }
  }

  const transcript = paragraphs.map((p) => `Speaker ${p.speaker}: ${p.text}`).join('\n')
  return { transcript, speakerCount: speakerLabels.size }
}

// --- AssemblyAI diarization: LEGACY FALLBACK, not on the active code path ---
// Kept temporarily as a rollback option while the Groq Whisper + pyannoteAI approach above is
// validated against real Hebrew recordings (transcription quality, alignment accuracy, cost).
// This is an explicit, temporary safety net during evaluation — not a permanent feature flag.
// Remove once the new approach is confirmed to work well, or wire back up if it doesn't.
interface AssemblyAIUtterance {
  speaker: string
  text: string
}

interface AssemblyAITranscript {
  status: 'queued' | 'processing' | 'completed' | 'error'
  error?: string
  utterances?: AssemblyAIUtterance[]
}

function assemblyAIHeaders() {
  return { Authorization: process.env.ASSEMBLYAI_API_KEY! }
}

export async function startDiarizedTranscription(audioBlob: Blob): Promise<string> {
  const uploadRes = await fetch('https://api.assemblyai.com/v2/upload', {
    method: 'POST',
    headers: assemblyAIHeaders(),
    body: audioBlob,
  })
  if (!uploadRes.ok) {
    throw new Error(`Upload failed (${uploadRes.status}): ${await uploadRes.text()}`)
  }
  const { upload_url } = await uploadRes.json()

  const transcriptRes = await fetch('https://api.assemblyai.com/v2/transcript', {
    method: 'POST',
    headers: { ...assemblyAIHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audio_url: upload_url,
      speaker_labels: true,
      speech_models: ['universal-3-5-pro', 'universal-2'], // ordered fallback: flagship, then broadly-available
    }),
  })
  if (!transcriptRes.ok) {
    throw new Error(`Transcript creation failed (${transcriptRes.status}): ${await transcriptRes.text()}`)
  }
  const { id } = await transcriptRes.json()
  return id as string
}

export async function getDiarizedTranscriptionStatus(jobId: string): Promise<
  | { status: 'processing' }
  | { status: 'completed'; transcript: string; speakerCount: number }
  | { status: 'error' }
> {
  const res = await fetch(`https://api.assemblyai.com/v2/transcript/${jobId}`, {
    headers: assemblyAIHeaders(),
  })
  if (!res.ok) {
    throw new Error(`Status check failed (${res.status}): ${await res.text()}`)
  }
  const data = (await res.json()) as AssemblyAITranscript

  if (data.status === 'error') return { status: 'error' }
  if (data.status === 'queued' || data.status === 'processing') return { status: 'processing' }

  const utterances = data.utterances ?? []
  const transcript = utterances.map((u) => `Speaker ${u.speaker}: ${u.text}`).join('\n')
  const speakerCount = new Set(utterances.map((u) => u.speaker)).size
  return { status: 'completed', transcript, speakerCount }
}
