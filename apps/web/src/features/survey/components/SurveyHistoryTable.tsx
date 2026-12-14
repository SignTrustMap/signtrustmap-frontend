import { Link } from 'react-router-dom'
import { Plus, VideoCamera, CircleNotch } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { Pagination } from '@/components/common/Pagination'
import type { SurveySubmissionItem } from '@/features/survey/types'

interface SurveyHistoryTableProps<T extends SurveySubmissionItem> {
  isDark: boolean
  isLoading: boolean
  submissionsCount: number
  filteredCount: number
  paginatedSubmissions: T[]
  currentPage: number
  pageSize: number
  hasActiveFilters: boolean
  getStatusBadge: (status: SurveySubmissionItem['status']) => { label: string }
  getStatusTextClass: (status: SurveySubmissionItem['status']) => string
  onSelectSubmission: (sub: T) => void
  onResetFilters: () => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

/**
 * Submissions data table with loading, empty, and pagination states for SurveyHistoryPage.
 */
export function SurveyHistoryTable<T extends SurveySubmissionItem>({
  isDark,
  isLoading,
  submissionsCount,
  filteredCount,
  paginatedSubmissions,
  currentPage,
  pageSize,
  hasActiveFilters,
  getStatusBadge,
  getStatusTextClass,
  onSelectSubmission,
  onResetFilters,
  onPageChange,
  onPageSizeChange,
}: SurveyHistoryTableProps<T>) {
  const { t } = useTranslation('common')

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
            <tr>
              <th className="py-3 px-4 font-semibold">{t('survey.col_id')}</th>
              <th className="py-3 px-4 font-semibold">{t('survey.col_trip')}</th>
              <th className="py-3 px-4 font-semibold">{t('survey.col_location')}</th>
              <th className="py-3 px-4 font-semibold">{t('survey.col_type')}</th>
              <th className="py-3 px-4 font-semibold">{t('survey.col_status')}</th>
              <th className="py-3 px-4 font-semibold text-center">{t('survey.col_signs')}</th>
              <th className="py-3 px-4 font-semibold text-right">{t('survey.col_credits')}</th>
              <th className="py-3 px-4 font-semibold">{t('survey.col_created_at')}</th>
              <th className="py-3 px-4 font-semibold text-center">{t('survey.col_actions')}</th>
            </tr>
          </thead>
          <tbody
            className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
              isLoading && paginatedSubmissions.length > 0 ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-gray-400 font-medium">
                  <div className="inline-flex items-center gap-2 text-neutral-500">
                    <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                    <span>{t('survey.history_loading')}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedSubmissions.length > 0 ? (
              paginatedSubmissions.map((sub) => {
                const badge = getStatusBadge(sub.status)
                const isVideo = sub.mediaType === 'video_gpx'

                return (
                  <tr
                    key={sub.id}
                    onClick={() => onSelectSubmission(sub)}
                    className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                      <span className="group-hover:underline" title={sub.id}>
                        #{sub.id.slice(0, 8)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className="font-semibold text-gray-900 dark:text-gray-100 truncate block max-w-[240px]"
                        title={sub.tripName}
                      >
                        {sub.tripName}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                      <span className="truncate block max-w-[200px]" title={sub.route}>
                        {sub.route}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-gray-600 dark:text-gray-300 font-medium">
                      {isVideo ? t('survey.media_video') : t('survey.media_photo')}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`font-medium ${getStatusTextClass(sub.status)}`}>
                        {badge.label}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-semibold whitespace-nowrap">
                      <span className="text-[#007b8b] dark:text-[#00c4de]">{sub.detectedSignsCount}</span>
                      <span className="text-gray-400 font-normal"> / </span>
                      <span className="text-emerald-700 dark:text-emerald-400">{sub.validatedSignsCount}</span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-semibold whitespace-nowrap">
                      <span className={sub.rewardCredits > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}>
                        +{sub.rewardCredits}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400 font-mono">
                      {sub.uploadDate}
                    </td>

                    <td
                      className="py-3.5 px-4 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSubmission(sub)}
                        className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                      >
                        {t('survey.btn_inspect_detail')}
                      </button>
                    </td>
                  </tr>
                )
              })
            ) : submissionsCount === 0 ? (
              <tr>
                <td colSpan={9} className="py-14 px-6 text-center">
                  <div className="space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-[#007b8b]/10 dark:bg-[#00c4de]/10 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center">
                      <VideoCamera size={24} weight="duotone" />
                    </div>
                    <div className="max-w-md mx-auto space-y-1">
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                        {t('survey.history_empty_title')}
                      </h3>
                      <p className="text-xs text-gray-500 leading-relaxed">
                        {t('survey.history_empty_desc')}
                      </p>
                    </div>
                    <Link
                      to="/survey/upload"
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-[#00c4de] text-black hover:bg-[#00c4de]/90'
                          : 'bg-[#007b8b] text-white hover:bg-[#007b8b]/90'
                      }`}
                    >
                      <Plus size={15} weight="bold" />
                      <span>{t('survey.history_create_new')}</span>
                    </Link>
                  </div>
                </td>
              </tr>
            ) : (
              <tr>
                <td colSpan={9} className="py-12 px-6 text-center text-gray-500 dark:text-gray-400 text-xs space-y-2">
                  <p>{t('survey.no_trips_found')}</p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
                    >
                      {t('survey.btn_reset_all_filters')}
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filteredCount > 0 && (
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredCount}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
            itemLabel={t('survey.unit_trips')}
          />
        </div>
      )}
    </div>
  )
}
