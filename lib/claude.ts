import Anthropic from '@anthropic-ai/sdk'
import { Locale } from './i18n/locale'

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

Return only valid Markdown with these sections, in this order (omit any section that has no content). Write every section header in a single language only — the same language as the transcript. Do not write bilingual or slash-separated headers (e.g. do not write "Summary / סיכום"); pick one language and use it consistently for all headers:

## Summary
2–3 sentence high-level overview.

## Key Points
Bullet list of the most important points raised.

## Action Items
Checkbox list: - [ ] [person if known] — [task] — [deadline if mentioned]

## Decisions
Bullet list of decisions made.

## Open Questions
Bullet list of unresolved questions.

Be concise. Use the same language as the transcript throughout, including headers. Do not add commentary outside the Markdown.

If the transcript is empty, too short, or too garbled to summarize meaningfully, do not reply conversationally or ask clarifying questions — still return the Markdown structure above with only a "## Summary" section (translate the header too), noting briefly that the recording was too short or unclear to transcribe. Write that note in {{FALLBACK_LANGUAGE}}, since the transcript's language could not be determined.`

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

const FALLBACK_LANGUAGE_NAME: Record<Locale, string> = {
  he: 'Hebrew',
  en: 'English',
}

function getDefaultFallback(locale: Locale): MeetingAnalysis {
  return locale === 'he'
    ? {
        meetingType: 'פגישה',
        options: [
          { id: 'quick_summary', label: 'סיכום מהיר', description: 'סיכום מובנה של עיקרי הפגישה' },
        ],
      }
    : {
        meetingType: 'Meeting',
        options: [
          { id: 'quick_summary', label: 'Quick summary', description: "A structured summary of the meeting's main points" },
        ],
      }
}

export async function getAnalysisOptions(transcript: string, locale: Locale): Promise<MeetingAnalysis> {
  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 512,
      system: ANALYZE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Transcript:\n\n${transcript}` }],
    })

    const block = message.content[0]
    if (block.type !== 'text') return getDefaultFallback(locale)

    const parsed = JSON.parse(block.text) as MeetingAnalysis
    if (!parsed.meetingType || !Array.isArray(parsed.options) || parsed.options.length === 0) {
      return getDefaultFallback(locale)
    }
    return parsed
  } catch {
    return getDefaultFallback(locale)
  }
}

export async function summarizeTranscript(
  transcript: string,
  locale: Locale,
  analysisOption?: AnalysisOption,
): Promise<string> {
  let systemPrompt = SUMMARY_SYSTEM_PROMPT.replace('{{FALLBACK_LANGUAGE}}', FALLBACK_LANGUAGE_NAME[locale])
  if (analysisOption) {
    systemPrompt += `\n\nFocus your analysis on: ${analysisOption.label} — ${analysisOption.description}`
  }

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
