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
