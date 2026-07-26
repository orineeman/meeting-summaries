import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

const SYSTEM_PROMPT = `You are a professional meeting summarizer. Given a meeting transcript, produce a concise, accurate structured summary in the SAME LANGUAGE as the transcript.

Return only valid Markdown with these sections (omit any section that has no content):

## Summary / סיכום
2–3 sentence high-level overview.

## Key Points / נקודות עיקריות
Bullet list of the most important points raised.

## Action Items / אקשן איטמס
Checkbox list: - [ ] [person if known] — [task] — [deadline if mentioned]

## Decisions / החלטות
Bullet list of decisions made.

## Open Questions / נושאים פתוחים
Bullet list of unresolved questions.

Be concise. Use the same language as the transcript throughout. Do not add commentary outside the Markdown.`

export async function summarizeTranscript(transcript: string): Promise<string> {
  const message = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Transcript:\n\n${transcript}`,
      },
    ],
  })

  const block = message.content[0]
  if (block.type !== 'text') throw new Error('Unexpected response from Claude')
  return block.text
}
