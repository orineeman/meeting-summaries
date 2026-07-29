import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

export interface AnalysisOption {
  id: string
  label: string
  description: string
}

export interface MeetingAnalysis {
  meetingType: string
  options: AnalysisOption[]
}

const SUMMARY_SYSTEM_PROMPT = `You are a professional meeting summarizer. Given a meeting transcript, produce a concise, accurate structured summary in the SAME LANGUAGE as the transcript.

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

const ANALYZE_SYSTEM_PROMPT = `You are a meeting analysis expert. Given a meeting transcript:
1. Identify the type of meeting (e.g., team standup, strategy session, client meeting, 1-on-1, retrospective, etc.)
2. Suggest 3–4 tailored analysis options most relevant to THIS specific meeting's content.

Rules:
- Always include "quick_summary" as the FIRST option (a general structured summary)
- Make the other options specific to what you observe in this meeting — not generic categories
- Write option labels and descriptions in the SAME LANGUAGE as the transcript
- Return ONLY valid JSON, no other text

Response format:
{
  "meetingType": "...",
  "options": [
    {"id": "quick_summary", "label": "...", "description": "..."},
    {"id": "option_2", "label": "...", "description": "..."}
  ]
}`

const DEFAULT_FALLBACK: MeetingAnalysis = {
  meetingType: 'Meeting',
  options: [
    { id: 'quick_summary', label: 'סיכום מהיר', description: 'סיכום מובנה של עיקרי הפגישה' },
  ],
}

export async function getAnalysisOptions(transcript: string): Promise<MeetingAnalysis> {
  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 512,
      system: ANALYZE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Transcript:\n\n${transcript}` }],
    })

    const block = message.content[0]
    if (block.type !== 'text') return DEFAULT_FALLBACK

    const parsed = JSON.parse(block.text) as MeetingAnalysis
    if (!parsed.meetingType || !Array.isArray(parsed.options) || parsed.options.length === 0) {
      return DEFAULT_FALLBACK
    }
    return parsed
  } catch {
    return DEFAULT_FALLBACK
  }
}

export async function summarizeTranscript(
  transcript: string,
  analysisOption?: AnalysisOption,
): Promise<string> {
  const systemPrompt = analysisOption
    ? `${SUMMARY_SYSTEM_PROMPT}\n\nFocus your analysis on: ${analysisOption.label} — ${analysisOption.description}`
    : SUMMARY_SYSTEM_PROMPT

  const message = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: `Transcript:\n\n${transcript}` }],
  })

  const block = message.content[0]
  if (block.type !== 'text') throw new Error('Unexpected response from Claude')
  return block.text
}
