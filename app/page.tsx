'use client'

import { useState } from 'react'
import { nanoid } from 'nanoid'
import Link from 'next/link'
import Recorder from '@/components/Recorder'
import ProcessingView from '@/components/ProcessingView'
import SummaryView from '@/components/SummaryView'
import { Meeting, saveMeeting } from '@/lib/storage'

type Phase = 'idle' | 'transcribing' | 'summarizing' | 'done' | 'error'

export default function Home() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleRecordingComplete(blob: Blob, durationSec: number) {
    setPhase('transcribing')
    setErrorMsg(null)

    try {
      const transcribeForm = new FormData()
      transcribeForm.append('audio', blob, 'recording.webm')
      const transcribeRes = await fetch('/api/transcribe', {
        method: 'POST',
        body: transcribeForm,
      })
      if (!transcribeRes.ok) throw new Error((await transcribeRes.json()).error)
      const { transcript } = await transcribeRes.json()

      setPhase('summarizing')

      const summarizeRes = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      })
      if (!summarizeRes.ok) throw new Error((await summarizeRes.json()).error)
      const { summary } = await summarizeRes.json()

      const firstLine = summary.split('\n').find((l: string) => l.replace(/^#+\s*/, '').trim())
      const title = firstLine?.replace(/^#+\s*/, '').trim() ?? `Meeting – ${new Date().toLocaleDateString()}`

      const newMeeting: Meeting = {
        id: nanoid(),
        createdAt: new Date().toISOString(),
        durationSec,
        title,
        transcript,
        summary,
      }

      saveMeeting(newMeeting)
      setMeeting(newMeeting)
      setPhase('done')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong')
      setPhase('error')
    }
  }

  function reset() {
    setPhase('idle')
    setMeeting(null)
    setErrorMsg(null)
  }

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
        <h1 className="text-lg font-semibold text-gray-800">Meeting Summaries</h1>
        <Link href="/history" className="text-sm text-indigo-600 hover:underline">
          History
        </Link>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {phase === 'idle' && (
          <Recorder onRecordingComplete={handleRecordingComplete} />
        )}

        {(phase === 'transcribing' || phase === 'summarizing') && (
          <ProcessingView step={phase} />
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
              Try again
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
