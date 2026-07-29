'use client'

import { useState } from 'react'
import { AnalysisOption } from '@/lib/claude'
import { useLocale } from '@/lib/i18n/LocaleProvider'

interface Props {
  meetingType: string
  options: AnalysisOption[]
  onSelect: (option: AnalysisOption) => void
  onBack: () => void
}

export default function AnalysisOptionsView({ meetingType, options, onSelect, onBack }: Props) {
  const { t } = useLocale()
  const [selected, setSelected] = useState<string>(options[0]?.id ?? '')

  function handleConfirm() {
    const option = options.find((o) => o.id === selected)
    if (option) onSelect(option)
  }

  return (
    <div className="flex flex-col gap-6 w-full max-w-sm">
      <div className="text-center">
        <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">{t('analysis.detectedLabel')}</p>
        <h2 className="text-base font-semibold text-gray-800">{meetingType}</h2>
      </div>

      <p className="text-sm text-gray-500 text-center">{t('analysis.prompt')}</p>

      <div className="flex flex-col gap-3">
        {options.map((option, i) => {
          const isSelected = selected === option.id
          return (
            <button
              key={option.id}
              onClick={() => setSelected(option.id)}
              className={`text-start rounded-xl border px-4 py-3 transition-all ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                    isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-gray-300'
                  }`}
                >
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${isSelected ? 'text-indigo-700' : 'text-gray-800'}`}>
                    {option.label}
                    {i === 0 && (
                      <span className="me-2 text-xs font-normal text-indigo-400">{t('analysis.default')}</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{option.description}</p>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-2">
        <button
          onClick={handleConfirm}
          className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          {t('analysis.continue')}
        </button>
        <button
          onClick={onBack}
          className="w-full py-2 text-sm text-gray-400 hover:text-gray-600 transition-colors"
        >
          {t('analysis.back')}
        </button>
      </div>
    </div>
  )
}
