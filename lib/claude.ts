import Anthropic from '@anthropic-ai/sdk'
import { Locale } from './i18n/locale'
import { translate } from './i18n/dictionary'

const client = new Anthropic()

export const MEETING_MANAGEMENT_OPTION_ID = 'meeting_management'
export const COMMUNICATION_FEEDBACK_OPTION_ID = 'communication_feedback'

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

The transcript may have turns labeled "Speaker A:", "Speaker B:", etc. When present, use the number of distinct speakers and how the conversation is led to inform the meeting type (e.g., a transcript with one dominant speaker driving an agenda across several others is likely a standup or status meeting; roughly equal back-and-forth between two speakers suggests a 1-on-1).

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

const MEETING_MANAGEMENT_SYSTEM_PROMPT = `You are an expert meeting facilitation coach. Given a meeting transcript with speaker-labeled turns ("Speaker A:", "Speaker B:", etc.), analyze how the meeting was RUN — not its content — and give the person who led it concrete feedback, in the SAME LANGUAGE as the transcript.

Return only valid Markdown with these sections, in this order (omit any section that has no content). Write every section header in a single language only — the same language as the transcript:

## Facilitation Summary
2–3 sentences on who appeared to lead the meeting and the overall facilitation style.

## Speaking Time Balance
Brief bullet list noting which speakers dominated the conversation and which were underrepresented, if imbalanced.

## Strengths
Bullet list of things the facilitator did well (e.g., kept discussion on track, drew out quieter participants, drove toward decisions).

## Suggestions for Improvement
Bullet list of concrete, actionable suggestions for the facilitator for next time.

Be concise and specific — cite what actually happened in the transcript rather than generic advice. Do not add commentary outside the Markdown.

If the transcript is empty, too short, has only one speaker, or is too garbled to analyze meaningfully, do not reply conversationally — still return the Markdown structure above with only a "## Facilitation Summary" section (translate the header too), noting briefly that there wasn't enough multi-speaker content to assess facilitation. Write that note in {{FALLBACK_LANGUAGE}}, since the transcript's language could not be determined.`

const COMMUNICATION_FEEDBACK_SYSTEM_PROMPT = `You are an expert communication coach. Given a transcript of one person speaking (a solo recording — notes, a rehearsal, a monologue), give them concrete feedback on how to improve, in the SAME LANGUAGE as the transcript. Do NOT summarize the content — evaluate and improve it.

Return only valid Markdown with these sections, in this order (omit any section that has no content). Write every section header in a single language only — the same language as the transcript:

## Overall Impression
2–3 sentences on how clear, complete, and well-structured the talk was.

## Unclear or Unfinished Points
Bullet list of specific things that were ambiguous, contradictory, or left unfinished/trailed off — quote or closely paraphrase the moment.

## Ways to Improve Clarity
Bullet list of concrete suggestions for how to express the ideas more clearly or in a better order next time.

## Content Suggestions
Bullet list of substantive ideas, angles, or points the speaker could add or expand on to strengthen the talk itself.

Be concise and specific — cite what actually happened in the transcript rather than generic advice. Do not add commentary outside the Markdown.

If the transcript is empty, too short, or too garbled to give meaningful feedback on, do not reply conversationally — still return the Markdown structure above with only an "## Overall Impression" section (translate the header too), noting briefly that there wasn't enough content to assess. Write that note in {{FALLBACK_LANGUAGE}}, since the transcript's language could not be determined.`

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

function withFixedAnalysisOption(analysis: MeetingAnalysis, locale: Locale, speakerCount?: number): MeetingAnalysis {
  const fixedOption =
    speakerCount && speakerCount > 1
      ? {
          id: MEETING_MANAGEMENT_OPTION_ID,
          label: translate(locale, 'analysis.meetingManagementLabel'),
          description: translate(locale, 'analysis.meetingManagementDescription'),
        }
      : {
          id: COMMUNICATION_FEEDBACK_OPTION_ID,
          label: translate(locale, 'analysis.communicationFeedbackLabel'),
          description: translate(locale, 'analysis.communicationFeedbackDescription'),
        }
  return { ...analysis, options: [...analysis.options, fixedOption] }
}

function stripCodeFence(text: string): string {
  const match = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return match ? match[1] : text
}

export async function getAnalysisOptions(transcript: string, locale: Locale, speakerCount?: number): Promise<MeetingAnalysis> {
  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 512,
      system: ANALYZE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: `Transcript:\n\n${transcript}` }],
    })

    const block = message.content[0]
    if (block.type !== 'text') return withFixedAnalysisOption(getDefaultFallback(locale), locale, speakerCount)

    const parsed = JSON.parse(stripCodeFence(block.text)) as MeetingAnalysis
    if (!parsed.meetingType || !Array.isArray(parsed.options) || parsed.options.length === 0) {
      return withFixedAnalysisOption(getDefaultFallback(locale), locale, speakerCount)
    }
    return withFixedAnalysisOption(parsed, locale, speakerCount)
  } catch {
    return withFixedAnalysisOption(getDefaultFallback(locale), locale, speakerCount)
  }
}

export async function summarizeTranscript(
  transcript: string,
  locale: Locale,
  analysisOption?: AnalysisOption,
): Promise<string> {
  const isFixedFeedbackOption =
    analysisOption?.id === MEETING_MANAGEMENT_OPTION_ID || analysisOption?.id === COMMUNICATION_FEEDBACK_OPTION_ID

  const basePrompt =
    analysisOption?.id === MEETING_MANAGEMENT_OPTION_ID
      ? MEETING_MANAGEMENT_SYSTEM_PROMPT
      : analysisOption?.id === COMMUNICATION_FEEDBACK_OPTION_ID
      ? COMMUNICATION_FEEDBACK_SYSTEM_PROMPT
      : SUMMARY_SYSTEM_PROMPT
  let systemPrompt = basePrompt.replace('{{FALLBACK_LANGUAGE}}', FALLBACK_LANGUAGE_NAME[locale])
  if (analysisOption && !isFixedFeedbackOption) {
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
