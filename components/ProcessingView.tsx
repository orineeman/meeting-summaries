'use client'

type Step = 'transcribing' | 'analyzing' | 'summarizing' | 'done'

interface Props {
  step: Step
}

const steps: { key: Step; label: string }[] = [
  { key: 'transcribing', label: 'Transcribing audio...' },
  { key: 'analyzing', label: 'Understanding meeting...' },
  { key: 'summarizing', label: 'Summarizing with Claude...' },
  { key: 'done', label: 'Done' },
]

export default function ProcessingView({ step }: Props) {
  const currentIndex = steps.findIndex((s) => s.key === step)

  return (
    <div className="flex flex-col items-center gap-8">
      <div className="flex flex-col gap-4 w-full max-w-sm">
        {steps.map((s, i) => {
          const done = i < currentIndex
          const active = i === currentIndex
          return (
            <div key={s.key} className="flex items-center gap-3">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                  done
                    ? 'bg-green-500 text-white'
                    : active
                    ? 'bg-indigo-600 text-white animate-pulse'
                    : 'bg-gray-200 text-gray-400'
                }`}
              >
                {done ? '✓' : i + 1}
              </div>
              <span
                className={`text-sm ${
                  active ? 'text-gray-800 font-medium' : done ? 'text-gray-500' : 'text-gray-400'
                }`}
              >
                {s.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
