'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale } from '@/lib/i18n/LocaleProvider'

interface Props {
  onRecordingComplete: (blob: Blob, durationSec: number, diarize: boolean) => void
}

const MAX_PARTICIPANTS = 20

function formatTime(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0')
  const s = (sec % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export default function Recorder({ onRecordingComplete }: Props) {
  const { t } = useLocale()
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [participantCount, setParticipantCount] = useState(2)

  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef<number>(0)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  async function startRecording() {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : ''

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType })
        const dur = Math.round((Date.now() - startTimeRef.current) / 1000)
        onRecordingComplete(blob, dur, participantCount > 1)
      }

      recorder.start(1000)
      mediaRef.current = recorder
      startTimeRef.current = Date.now()
      setElapsed(0)
      setRecording(true)

      timerRef.current = setInterval(() => {
        setElapsed(Math.round((Date.now() - startTimeRef.current) / 1000))
      }, 1000)
    } catch {
      setError(t('recorder.micDenied'))
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current)
    mediaRef.current?.stop()
    setRecording(false)
  }

  return (
    <div className="flex flex-col items-center gap-6">
      {!recording && (
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-xs text-gray-400">{t('recorder.participantsLabel')}</span>
          <div className="flex items-center gap-1 rounded-full border border-gray-200 bg-white p-1">
            <button
              onClick={() => setParticipantCount((n) => Math.max(1, n - 1))}
              disabled={participantCount <= 1}
              aria-label={t('recorder.participantsDecrease')}
              className="w-8 h-8 rounded-full text-lg font-medium text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              −
            </button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums text-gray-800">
              {participantCount}
            </span>
            <button
              onClick={() => setParticipantCount((n) => Math.min(MAX_PARTICIPANTS, n + 1))}
              disabled={participantCount >= MAX_PARTICIPANTS}
              aria-label={t('recorder.participantsIncrease')}
              className="w-8 h-8 rounded-full text-lg font-medium text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              +
            </button>
          </div>
          <span className="text-[11px] text-gray-400">{t('recorder.participantsHint')}</span>
        </div>
      )}

      {recording && (
        <div className="flex items-center gap-3 text-2xl font-mono tabular-nums text-gray-700">
          <span className="inline-block w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          {formatTime(elapsed)}
        </div>
      )}

      <button
        onClick={recording ? stopRecording : startRecording}
        className={`w-24 h-24 rounded-full text-white text-sm font-semibold shadow-lg transition-all active:scale-95 ${
          recording
            ? 'bg-red-500 hover:bg-red-600'
            : 'bg-indigo-600 hover:bg-indigo-700'
        }`}
      >
        {recording ? t('recorder.stop') : t('recorder.record')}
      </button>

      {!recording && elapsed === 0 && (
        <p className="text-gray-400 text-sm text-center max-w-xs">
          {t('recorder.instructions')}
        </p>
      )}

      {error && (
        <p className="text-red-500 text-sm text-center max-w-xs">{error}</p>
      )}
    </div>
  )
}
