export interface Meeting {
  id: string
  createdAt: string
  durationSec: number
  title: string
  transcript: string
  summary: string
}

const KEY = 'meeting-summaries'

function getAll(): Meeting[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

function saveAll(meetings: Meeting[]): void {
  localStorage.setItem(KEY, JSON.stringify(meetings))
}

export function listMeetings(): Meeting[] {
  return getAll().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function getMeeting(id: string): Meeting | undefined {
  return getAll().find((m) => m.id === id)
}

export function saveMeeting(meeting: Meeting): void {
  const all = getAll().filter((m) => m.id !== meeting.id)
  saveAll([meeting, ...all])
}

export function deleteMeeting(id: string): void {
  saveAll(getAll().filter((m) => m.id !== id))
}
