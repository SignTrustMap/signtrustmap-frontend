import { CheckCircle, Coins, VideoCamera, MapPin } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface SurveyHistoryKpiCardsProps {
  stats: {
    totalTrips: number
    totalDetected: number
    totalValidated: number
    approvalRate: number
    totalCredits: number
  }
}

/**
 * Four KPI summary cards displayed at the top of SurveyHistoryPage.
 */
export function SurveyHistoryKpiCards({ stats }: SurveyHistoryKpiCardsProps) {
  const { t } = useTranslation('common')

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
        <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {t('survey.stat_total_trips')}
          </span>
          <VideoCamera size={18} className="text-gray-400" />
        </div>
        <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
          {stats.totalTrips}
        </span>
      </div>

      <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
        <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {t('survey.stat_total_detected')}
          </span>
          <MapPin size={18} className="text-gray-400" />
        </div>
        <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
          {stats.totalDetected}
        </span>
      </div>

      <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
        <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {t('survey.stat_total_verified')}
          </span>
          <CheckCircle size={18} className="text-gray-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
            {stats.totalValidated}
          </span>
          <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
            ({stats.approvalRate}%)
          </span>
        </div>
      </div>

      <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
        <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {t('survey.stat_total_rewards')}
          </span>
          <Coins size={18} className="text-amber-500" weight="fill" />
        </div>
        <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
          +{stats.totalCredits}
        </span>
      </div>
    </div>
  )
}
