import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CircleNotch,
  CheckCircle,
  XCircle,
  ChartLineUp,
  Fire,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { reviewsService } from '@/api/services/reviews.service'
import type { ReviewerStatsResponse } from '@shared/types'
import { PageHeader } from '@/components/common/PageHeader'

export default function ReviewStatsPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const navigate = useNavigate()

  const [stats, setStats] = useState<ReviewerStatsResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    reviewsService
      .getMyStats()
      .then((res) => {
        if (active) setStats(res)
      })
      .catch((err) => {
        console.warn('[ReviewStatsPage] Failed to load stats:', err)
        if (active) setStats(null)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const accuracyPercent = stats ? Math.round((stats.accuracyRate ?? 0) * (stats.accuracyRate <= 1 ? 100 : 1)) : 0
  const reliabilityPercent = stats ? Math.round((stats.reliabilityScore ?? 0) * (stats.reliabilityScore <= 1 ? 100 : 1)) : 0

  const statCards = [
    {
      label: t('reviewer.stats.total_reviews'),
      value: String(stats?.totalReviews ?? 0),
      icon: <ChartLineUp size={20} weight="duotone" />,
      accent: 'text-[#007b8b] dark:text-[#00c4de] bg-[#007b8b]/12 dark:bg-[#00c4de]/15',
    },
    {
      label: t('reviewer.stats.approved'),
      value: String(stats?.approved ?? 0),
      icon: <CheckCircle size={20} weight="duotone" />,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
    },
    {
      label: t('reviewer.stats.rejected'),
      value: String(stats?.rejected ?? 0),
      icon: <XCircle size={20} weight="duotone" />,
      accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/12',
    },
    {
      label: t('reviewer.stats.current_streak'),
      value: `${stats?.currentStreak ?? 0}`,
      icon: <Fire size={20} weight="duotone" />,
      accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
    },
  ]

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/review/workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('reviewer.bounty.btn_back')}</span>
            </button>
            <span>{t('reviewer.stats.page_title')}</span>
          </span>
        }
      />

      {isLoading ? (
        <div
          className={`p-12 rounded-3xl border flex flex-col items-center justify-center gap-3 backdrop-blur-md ${
            isDark ? 'bg-[#071317]/90 border-white/10 text-gray-300' : 'bg-white/90 border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span className="text-sm font-semibold">{t('reviewer.stats.loading')}</span>
        </div>
      ) : (
        <div
          className={`rounded-3xl border p-6 sm:p-8 space-y-6 backdrop-blur-md shadow-sm ${
            isDark ? 'bg-[#071317]/90 border-white/10' : 'bg-white/90 border-[#E8E4E3]'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((card) => (
              <div
                key={card.label}
                className={`p-5 rounded-2xl border flex items-center gap-4 ${
                  isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  {card.icon}
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 block">
                    {card.label}
                  </span>
                  <span className="text-2xl font-extrabold font-mono text-gray-900 dark:text-white">
                    {card.value}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/70 border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('reviewer.stats.accuracy_rate')}
                </span>
                <span className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                  {accuracyPercent}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, accuracyPercent))}%` }}
                />
              </div>
            </div>

            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/70 border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('reviewer.stats.reliability_score')}
                </span>
                <span className="text-lg font-extrabold font-mono text-[#007b8b] dark:text-[#00c4de]">
                  {reliabilityPercent}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#007b8b] dark:bg-[#00c4de] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, reliabilityPercent))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
