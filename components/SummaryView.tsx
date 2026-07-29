'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Meeting, saveMeeting } from '@/lib/storage'
import { useLocale } from '@/lib/i18n/LocaleProvider'

interface Props {
  meeting: Meeting
  onNewRecording: () => void
  saved?: boolean
}

export default function SummaryView({ meeting, onNewRecording, saved = false }: Props) {
  const { t, locale } = useLocale()
  const [copied, setCopied] = useState(false)
  const [isSaved, setIsSaved] = useState(saved)

  async function handleCopy() {
    await navigator.clipboard.writeText(meeting.summary)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({ title: meeting.title, text: meeting.summary }).catch(() => {})
    } else {
      handleCopy()
    }
  }

  function handleEmail() {
    const subject = encodeURIComponent(meeting.title)
    const body = encodeURIComponent(meeting.summary)
    window.open(`mailto:?subject=${subject}&body=${body}`)
  }

  function handleSave() {
    saveMeeting(meeting)
    setIsSaved(true)
  }

  const durationMin = Math.ceil(meeting.durationSec / 60)
  const localeTag = locale === 'he' ? 'he-IL' : 'en-US'
  const date = new Date(meeting.createdAt).toLocaleString(localeTag)

  return (
    <div className="flex flex-col gap-6 w-full max-w-2xl mx-auto">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-800">{meeting.title}</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            {date} · {durationMin} min
          </p>
        </div>
      </div>

      <div className="prose prose-sm prose-gray max-w-none bg-white rounded-2xl border border-gray-100 shadow-sm p-6 [&_*]:text-gray-900">
        <ReactMarkdown>{meeting.summary}</ReactMarkdown>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleCopy}
          className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-medium text-gray-700 transition-colors"
        >
          {copied ? t('summary.copied') : t('summary.copy')}
        </button>
        <button
          onClick={handleShare}
          className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-medium text-gray-700 transition-colors"
        >
          {t('summary.share')}
        </button>
        <button
          onClick={handleEmail}
          className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-medium text-gray-700 transition-colors"
        >
          {t('summary.email')}
        </button>
        {!saved && (
          <button
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-sm font-medium text-white transition-colors"
          >
            {isSaved ? t('summary.savedCheck') : t('summary.save')}
          </button>
        )}
      </div>

      <button
        onClick={onNewRecording}
        className="text-sm text-indigo-600 hover:underline self-start"
      >
        <span aria-hidden className="inline-block rtl:rotate-180">←</span> {t('summary.newRecording')}
      </button>
    </div>
  )
}
