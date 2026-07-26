'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { listMeetings, deleteMeeting, Meeting } from '@/lib/storage'

export default function HistoryList() {
  const [meetings, setMeetings] = useState<Meeting[]>([])

  useEffect(() => {
    setMeetings(listMeetings())
  }, [])

  function handleDelete(id: string) {
    deleteMeeting(id)
    setMeetings(listMeetings())
  }

  if (meetings.length === 0) {
    return (
      <p className="text-gray-400 text-sm text-center py-12">
        No saved meetings yet.
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {meetings.map((m) => {
        const durationMin = Math.ceil(m.durationSec / 60)
        const date = new Date(m.createdAt).toLocaleDateString()
        return (
          <li
            key={m.id}
            className="flex items-center justify-between gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4"
          >
            <Link href={`/summary/${m.id}`} className="flex-1 min-w-0 group">
              <p className="font-medium text-gray-800 truncate group-hover:text-indigo-600 transition-colors">
                {m.title}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {date} · {durationMin} min
              </p>
            </Link>
            <button
              onClick={() => handleDelete(m.id)}
              className="text-gray-300 hover:text-red-400 transition-colors text-lg shrink-0"
              aria-label="Delete"
            >
              ✕
            </button>
          </li>
        )
      })}
    </ul>
  )
}
