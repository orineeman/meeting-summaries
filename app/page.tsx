'use client'

import { useState } from 'react'
import { nanoid } from 'nanoid'
import Link from 'next/link'
import Recorder from '@/components/Recorder'
import ProcessingView from '@/components/ProcessingView'
import SummaryView from '@/components/SummaryView'
import AnalysisOptionsView from '@/components/AnalysisOptionsView'
import LocaleToggle from '@/components/LocaleToggle'
import { Meeting, saveMeeting } from '@/lib/storage'
import { AnalysisOption, MeetingAnalysis } from '@/lib/claude'
import type { TranscriptSegment } from '@/lib/whisper'
import { useLocale } from '@/lib/i18n/LocaleProvider'
import { TranslationKey } from '@/lib/i18n/dictionary'

type Phase = 'idle' | 'transcribing' | 'analyzing' | 'choosing' | 'summarizing' | 'done' | 'error'

// Below this, Whisper tends to hallucinate text unrelated to what was said instead of failing outright.
const MIN_RECORDING_SEC = 2

function errorKey(code: string): TranslationKey {
  return (code === 'NO_AUDIO' ||
    code === 'TRANSCRIBE_FAILED' ||
    code === 'NO_TRANSCRIPT' ||
    code === 'ANALYZE_FAILED' ||
    code === 'SUMMARIZE_FAILED' ||
    code === 'DIARIZATION_FAILED'
    ? (`error.${code}` as const)
    : 'error.UNKNOWN')
}

const DIARIZATION_POLL_INTERVAL_MS = 3000

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function pollDiarizedTranscription(
  jobId: string,
  groqSegments: TranscriptSegment[]
): Promise<{ transcript: string; speakerCount: number }> {
  for (;;) {
    const res = await fetch('/api/transcribe/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, groqSegments }),
    })
    if (!res.ok) throw new Error((await res.json()).code)
    const data = await res.json()
    if (data.status === 'completed') return { transcript: data.transcript, speakerCount: data.speakerCount }
    await sleep(DIARIZATION_POLL_INTERVAL_MS)
  }
}

export default function Home() {
  const { t, locale } = useLocale()
  const [phase, setPhase] = useState<Phase>('idle')
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<string | null>(null)
  const [durationSec, setDurationSec] = useState<number>(0)
  const [speakerCount, setSpeakerCount] = useState<number | undefined>(undefined)
  const [analysisOptions, setAnalysisOptions] = useState<MeetingAnalysis | null>(null)

  async function handleRecordingComplete(blob: Blob, duration: number, diarize: boolean) {
    setErrorMsg(null)
    setDurationSec(duration)

    if (duration < MIN_RECORDING_SEC) {
      setErrorMsg(t('error.RECORDING_TOO_SHORT'))
      setPhase('error')
      return
    }

    setPhase('transcribing')

    try {
      const transcribeForm = new FormData()
      transcribeForm.append('audio', blob, 'recording.webm')
      if (diarize) transcribeForm.append('diarize', 'true')
      const transcribeRes = await fetch('/api/transcribe', {
        method: 'POST',
        body: transcribeForm,
      })
      if (!transcribeRes.ok) throw new Error((await transcribeRes.json()).code)
      const transcribeData = await transcribeRes.json()

      let text: string
      let speakers: number | undefined
      if (diarize) {
        const result = await pollDiarizedTranscription(transcribeData.jobId, transcribeData.groqSegments)
        text = result.transcript
        speakers = result.speakerCount
      } else {
        text = transcribeData.transcript
      }
      setTranscript(text)
      setSpeakerCount(speakers)

      setPhase('analyzing')

      const analyzeRes = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text, speakerCount: speakers }),
      })
      // analyze is best-effort — if it fails, fall through to a quick summary
      if (analyzeRes.ok) {
        const analysis: MeetingAnalysis = await analyzeRes.json()
        setAnalysisOptions(analysis)
        setPhase('choosing')
      } else {
        await runSummarize(text, duration, undefined)
      }
    } catch (err) {
      setErrorMsg(t(errorKey(err instanceof Error ? err.message : 'UNKNOWN')))
      setPhase('error')
    }
  }

  async function handleOptionSelected(option: AnalysisOption) {
    if (!transcript) return
    setPhase('summarizing')
    try {
      await runSummarize(transcript, durationSec, option)
    } catch (err) {
      setErrorMsg(t(errorKey(err instanceof Error ? err.message : 'UNKNOWN')))
      setPhase('error')
    }
  }

  async function runSummarize(text: string, duration: number, option: AnalysisOption | undefined) {
    const summarizeRes = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: text, analysisOption: option }),
    })
    if (!summarizeRes.ok) throw new Error((await summarizeRes.json()).code)
    const { summary } = await summarizeRes.json()

    const firstLine = summary.split('\n').find((l: string) => l.replace(/^#+\s*/, '').trim())
    const localeTag = locale === 'he' ? 'he-IL' : 'en-US'
    const title = firstLine?.replace(/^#+\s*/, '').trim() ?? `${t('meeting.titleFallback')} – ${new Date().toLocaleDateString(localeTag)}`

    const newMeeting: Meeting = {
      id: nanoid(),
      createdAt: new Date().toISOString(),
      durationSec: duration,
      title,
      transcript: text,
      summary,
      speakerCount,
    }

    saveMeeting(newMeeting)
    setMeeting(newMeeting)
    setPhase('done')
  }

  function reset() {
    setPhase('idle')
    setMeeting(null)
    setErrorMsg(null)
    setTranscript(null)
    setAnalysisOptions(null)
    setSpeakerCount(undefined)
  }

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
        <h1 className="text-lg font-semibold text-gray-800">{t('app.title')}</h1>
        <div className="flex items-center gap-4">
          <Link href="/history" className="text-sm text-indigo-600 hover:underline">
            {t('app.history')}
          </Link>
          <LocaleToggle />
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {phase === 'idle' && (
          <Recorder onRecordingComplete={handleRecordingComplete} />
        )}

        {(phase === 'transcribing' || phase === 'analyzing' || phase === 'summarizing') && (
          <ProcessingView step={phase} />
        )}

        {phase === 'choosing' && analysisOptions && (
          <AnalysisOptionsView
            meetingType={analysisOptions.meetingType}
            options={analysisOptions.options}
            onSelect={handleOptionSelected}
            onBack={reset}
          />
        )}

        {phase === 'done' && meeting && (
          <SummaryView meeting={meeting} onNewRecording={reset} saved />
        )}

        {phase === 'error' && (
          <div className="flex flex-col items-center gap-4 text-center max-w-sm">
            <p className="text-red-500 text-sm">{errorMsg}</p>
            <button
              onClick={reset}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              {t('error.tryAgain')}
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
