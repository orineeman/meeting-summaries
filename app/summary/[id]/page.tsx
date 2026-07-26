'use client'

import { useEffect, useState } from 'react'
import { useParams, notFound } from 'next/navigation'
import Link from 'next/link'
import SummaryView from '@/components/SummaryView'
import { getMeeting, Meeting } from '@/lib/storage'

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>()
  const [meeting, setMeeting] = useState<Meeting | null | undefined>(undefined)

  useEffect(() => {
    setMeeting(getMeeting(id) ?? null)
  }, [id])

  if (meeting === undefined) return null
  if (meeting === null) return notFound()

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center gap-4 px-6 py-4 border-b border-gray-100 bg-white">
        <Link href="/history" className="text-indigo-600 hover:underline text-sm">
          ← History
        </Link>
      </header>

      <div className="flex-1 px-6 py-8 max-w-2xl w-full mx-auto">
        <SummaryView meeting={meeting} onNewRecording={() => { window.location.href = '/' }} saved />
      </div>
    </main>
  )
}
