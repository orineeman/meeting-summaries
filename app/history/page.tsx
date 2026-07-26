import Link from 'next/link'
import HistoryList from '@/components/HistoryList'

export default function HistoryPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex items-center gap-4 px-6 py-4 border-b border-gray-100 bg-white">
        <Link href="/" className="text-indigo-600 hover:underline text-sm">
          ← Back
        </Link>
        <h1 className="text-lg font-semibold text-gray-800">History</h1>
      </header>

      <div className="flex-1 px-6 py-8 max-w-2xl w-full mx-auto">
        <HistoryList />
      </div>
    </main>
  )
}
