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
