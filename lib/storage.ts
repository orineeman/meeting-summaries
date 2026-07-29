export interface Meeting {
  id: string
  createdAt: string
  durationSec: number
  title: string
  transcript: string
  summary: string
  speakerCount?: number
}

const KEY = 'meeting-summaries'
const EMPTY: Meeting[] = []
const listeners = new Set<() => void>()

let cache: Meeting[] | null = null

function notify(): void {
  listeners.forEach((listener) => listener())
}

function readAll(): Meeting[] {
  if (typeof window === 'undefined') return EMPTY
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

function writeAll(meetings: Meeting[]): void {
  localStorage.setItem(KEY, JSON.stringify(meetings))
  cache = null
  notify()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function listMeetings(): Meeting[] {
  if (cache === null) {
    cache = readAll().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  }
  return cache
}

export function getServerMeetings(): Meeting[] {
  return EMPTY
}

export function getMeeting(id: string): Meeting | undefined {
  return listMeetings().find((m) => m.id === id)
}

export function saveMeeting(meeting: Meeting): void {
  const all = readAll().filter((m) => m.id !== meeting.id)
  writeAll([meeting, ...all])
}

export function deleteMeeting(id: string): void {
  writeAll(readAll().filter((m) => m.id !== id))
}
