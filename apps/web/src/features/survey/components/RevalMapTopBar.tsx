import { ArrowLeft } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

type PriorityBucket = 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'

interface RevalMapTopBarProps {
  isDark: boolean
  availableCount: number
  priorityFilter: PriorityBucket
  priorityCounts: {
    all: number
    high: number
    medium: number
    low: number
  }
  onBack: () => void
  onSelectPriority: (priority: PriorityBucket) => void
}

/**
 * Floating top bar for SurveyRevalidationPage with back button, counter, and priority filter pills.
 */
export function RevalMapTopBar({
  isDark,
  availableCount,
  priorityFilter,
  priorityCounts,
  onBack,
  onSelectPriority,
}: RevalMapTopBarProps) {
  const { t } = useTranslation('common')

  return (
    <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
      <div className="flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold shadow-lg transition-colors cursor-pointer ${
            isDark
              ? 'bg-[#071317]/95 border-white/15 text-gray-100 hover:bg-[#0d1f26]'
              : 'bg-white/95 border-[#E8E4E3] text-gray-800 hover:bg-gray-50'
          }`}
        >
          <ArrowLeft size={15} weight="bold" />
          <span>{t('survey.reval.btn_back')}</span>
        </button>

        <div
          className={`px-4 py-2 rounded-2xl border shadow-lg flex items-center gap-2.5 backdrop-blur-md ${
            isDark
              ? 'bg-[#071317]/95 border-white/15 text-white'
              : 'bg-white/95 border-[#E8E4E3] text-gray-900'
          }`}
        >
          <span className="text-xs sm:text-sm font-extrabold">{t('survey.reval.page_title')}</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
            {availableCount}
          </span>
        </div>
      </div>

      {/* Priority Filter Pill Bar (Top-Right) */}
      <div
        className={`pointer-events-auto inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl border shadow-lg backdrop-blur-md ${
          isDark ? 'bg-[#071317]/95 border-white/15' : 'bg-white/95 border-[#E8E4E3]'
        }`}
      >
        {(
          [
            { id: 'ALL', label: t('survey.reval.priority_all'), dot: '#007b8b', count: priorityCounts.all },
            { id: 'HIGH', label: t('survey.reval.priority_high'), dot: '#E11D48', count: priorityCounts.high },
            { id: 'MEDIUM', label: t('survey.reval.priority_medium'), dot: '#F59E0B', count: priorityCounts.medium },
            { id: 'LOW', label: t('survey.reval.priority_low'), dot: '#10B981', count: priorityCounts.low },
          ] as const
        ).map((opt) => {
          const active = priorityFilter === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectPriority(opt.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? isDark
                    ? 'bg-[#00c4de]/20 text-white border border-[#00c4de]/40'
                    : 'bg-teal-50 text-gray-900 border border-[#007b8b]/30'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-white/10 border border-transparent'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.dot }} />
              <span>{opt.label}</span>
              <span className="font-mono text-[11px] opacity-80">{opt.count}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
