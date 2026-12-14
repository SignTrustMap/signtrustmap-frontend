import { ChartBar, Check, Copy } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface SurveyDetailInfoCardProps {
  isDark: boolean
  cardClass: string
  extractedCount: number
  gpsSourceLabel: string
  submissionId: string
  isVideo: boolean
  displayDate: string
  noteText: string
  coordSuffix?: string
  copiedId: boolean
  onCopyId: () => void
}

export function SurveyDetailInfoCard({
  isDark,
  cardClass,
  extractedCount,
  gpsSourceLabel,
  submissionId,
  isVideo,
  displayDate,
  noteText,
  coordSuffix,
  copiedId,
  onCopyId,
}: SurveyDetailInfoCardProps) {
  const { t } = useTranslation('common')

  return (
    <>
      {/* Detection Results Card */}
      <div className={cardClass}>
        <div className="flex items-center gap-2 mb-4">
          <ChartBar size={18} weight="duotone" className="text-[#007b8b] dark:text-[#00c4de]" />
          <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
            {t('survey.detail.recognition_title')}
          </h3>
        </div>

        <div className="grid grid-cols-2 divide-x divide-gray-200 dark:divide-white/10 text-center py-1">
          <div className="px-3">
            <div className="text-2xl font-extrabold text-[#007b8b] dark:text-[#00c4de]">
              {extractedCount}
            </div>
            <div className="text-xs font-medium text-[#007b8b] dark:text-[#00c4de] mt-1">
              {t('survey.detail.signs_extracted')}
            </div>
          </div>
          <div className="px-3">
            <div className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white">
              {gpsSourceLabel}
            </div>
            <div className="text-xs font-medium text-[#007b8b] dark:text-[#00c4de] mt-1">
              {t('survey.detail.gps_source')}
            </div>
          </div>
        </div>
      </div>

      {/* Survey Record Information Card */}
      <div className={`${cardClass} space-y-3`}>
        <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
          {t('survey.detail.info_title')}
        </h3>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
              {t('survey.detail.submission_id')}
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-gray-800 dark:text-gray-200 truncate">
                {submissionId}
              </span>
              <button
                type="button"
                onClick={onCopyId}
                className="p-1 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                {copiedId ? (
                  <Check size={14} className="text-emerald-500" weight="bold" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
              {t('survey.detail.type')}
            </span>
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {isVideo ? t('survey.detail.type_video') : t('survey.detail.type_image')}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
              {t('survey.detail.captured_at')}
            </span>
            <span className="font-medium text-gray-800 dark:text-gray-200">
              {displayDate}
            </span>
          </div>

          <div className="space-y-1.5 pt-1">
            <span className="font-medium text-[#007b8b] dark:text-[#00c4de] block">
              {t('survey.detail.surveyor_note')}
            </span>
            <div
              className={`rounded-xl p-3 text-xs leading-relaxed break-words ${
                isDark ? 'bg-white/[0.04] text-gray-300' : 'bg-gray-100/80 text-gray-700'
              }`}
            >
              <div>{noteText}</div>
              {coordSuffix && (
                <div className="font-mono text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  {coordSuffix}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
