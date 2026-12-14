import {
  Camera,
  X,
  Check,
  CircleNotch,
  CaretDown,
  CaretUp,
  ImageBroken,
  ChatCenteredText,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { RevalidationTaskItem } from '@/api/services/revalidation.service'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { resolveImageUrl, resolveRepresentativeSignUrl } from '@/features/product/utils/signUrlHelpers'

interface RevalEvidencePreview {
  mediaUrl?: string | null
  capturedAt?: string | null
}

interface RevalSignDetailsCardProps {
  isDark: boolean
  task: RevalidationTaskItem
  taskEvidences: RevalEvidencePreview[]
  isLoadingEvidences: boolean
  isDetailExpanded: boolean
  isSubmitted: boolean
  statusChip: { label: string; cls: string }
  formatShortDate: (value?: string | null) => string
  onToggleExpand: () => void
  onClose: () => void
  onOpenSubmit: (task: RevalidationTaskItem) => void
}

/**
 * Floating bottom-center card showing selected revalidation sign details, evidence comparison, and freshness.
 */
export function RevalSignDetailsCard({
  isDark,
  task,
  taskEvidences,
  isLoadingEvidences,
  isDetailExpanded,
  isSubmitted,
  statusChip,
  formatShortDate,
  onToggleExpand,
  onClose,
  onOpenSubmit,
}: RevalSignDetailsCardProps) {
  const { t } = useTranslation('common')

  const latestEvidence = taskEvidences.length > 0 ? taskEvidences[0] : null
  const submittedPhotoUrl = resolveImageUrl(
    latestEvidence?.mediaUrl || task.historicalCropUrl,
    task.code
  )
  const standardSignUrl = resolveRepresentativeSignUrl(task.representativeUrl, task.code)
  const rawFreshness = Number(task.currentTrustScore ?? 0)
  const freshnessPercent = Math.max(
    0,
    Math.min(100, Math.round(rawFreshness <= 1 && rawFreshness > 0 ? rawFreshness * 100 : rawFreshness))
  )
  const freshnessBarColor =
    freshnessPercent >= 80 ? '#10B981' : freshnessPercent >= 50 ? '#F59E0B' : '#E11D48'

  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[460px] z-[1000] pointer-events-auto">
      <div
        className={`p-5 rounded-3xl border shadow-2xl backdrop-blur-md transition-colors ${
          isDark
            ? 'bg-[#071317]/95 border-white/15 text-white'
            : 'bg-white/95 border-[#E8E4E3] text-gray-900'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-extrabold truncate">{task.name}</h3>
              <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusChip.cls}`}>
                <WarningCircle size={12} weight="fill" />
                <span>{statusChip.label}</span>
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-1">
              {task.code} ·{' '}
              {task.displayAddress ||
                task.roadName ||
                `${task.latitude.toFixed(5)}, ${task.longitude.toFixed(5)}`}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
            >
              {isDetailExpanded ? <CaretDown size={16} weight="bold" /> : <CaretUp size={16} weight="bold" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        </div>

        {isDetailExpanded && (
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {t('survey.reval.evidence_compare_title')}
              </div>
              <div
                className={`grid grid-cols-2 rounded-2xl border overflow-hidden divide-x ${
                  isDark
                    ? 'border-white/15 divide-white/15 bg-white/[0.02]'
                    : 'border-gray-200 divide-gray-200 bg-gray-50/40'
                }`}
              >
                <div className="p-3 flex flex-col items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-gray-700 dark:text-gray-300 text-center">
                    {t('survey.reval.evidence_standard_label')}
                  </span>
                  <div className="w-20 h-20 flex items-center justify-center">
                    <TrafficSignGraphic
                      sign={{
                        code: task.code,
                        nameVi: task.name,
                        imageUrl: standardSignUrl,
                      }}
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                </div>

                <div className="p-3 flex flex-col items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#007b8b] dark:text-[#00c4de] text-center">
                    {t('survey.reval.evidence_submitted_label')}
                  </span>
                  <div className="w-full h-20 rounded-xl overflow-hidden flex items-center justify-center bg-black/5 dark:bg-white/5">
                    {submittedPhotoUrl ? (
                      <img src={submittedPhotoUrl} alt={task.name} className="w-full h-full object-cover" />
                    ) : isLoadingEvidences ? (
                      <CircleNotch size={20} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 text-gray-400 px-2 text-center">
                        <ImageBroken size={20} />
                        <span className="text-[10px] font-medium">
                          {t('survey.reval.evidence_no_photo')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs">
              <div
                className={`p-2 rounded-xl border shrink-0 ${
                  taskEvidences.length > 0
                    ? 'bg-[#007b8b]/10 border-[#007b8b]/25 text-[#007b8b] dark:bg-[#00c4de]/10 dark:border-[#00c4de]/25 dark:text-[#00c4de]'
                    : isDark
                      ? 'bg-white/5 border-white/10 text-gray-400'
                      : 'bg-gray-50 border-gray-200 text-gray-500'
                }`}
              >
                {taskEvidences.length > 0 ? (
                  <UsersThree size={16} weight="bold" />
                ) : (
                  <ChatCenteredText size={16} weight="bold" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-gray-900 dark:text-white">
                  {isLoadingEvidences
                    ? t('survey.reval.reviews_checking')
                    : taskEvidences.length > 0
                      ? t('survey.reval.reviews_count_title', { count: taskEvidences.length })
                      : t('survey.reval.reviews_empty_title')}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                  {isLoadingEvidences
                    ? t('survey.reval.reviews_checking_sub')
                    : taskEvidences.length > 0
                      ? latestEvidence?.capturedAt
                        ? t('survey.reval.reviews_latest_date', {
                            date: formatShortDate(latestEvidence.capturedAt),
                          })
                        : t('survey.reval.reviews_pending_consensus')
                      : t('survey.reval.reviews_empty_sub')}
                </p>
              </div>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-700 dark:text-gray-300">
                    {t('survey.reval.freshness_label')}
                  </span>
                  <span className="font-mono font-extrabold" style={{ color: freshnessBarColor }}>
                    {freshnessPercent}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${freshnessPercent}%`,
                      backgroundColor: freshnessBarColor,
                    }}
                  />
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[11px] text-gray-500 dark:text-gray-400">
                  {t('survey.reval.last_checked_label')}
                </div>
                <div className="text-xs font-mono font-bold text-gray-900 dark:text-white">
                  {formatShortDate(task.lastVerifiedDate)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenSubmit(task)}
              disabled={isSubmitted}
              className={`w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-extrabold transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 ${
                isSubmitted
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : isDark
                    ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20'
                    : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
              }`}
            >
              {isSubmitted ? (
                <>
                  <Check size={16} weight="bold" />
                  <span>{t('survey.reval.btn_evidence_submitted')}</span>
                </>
              ) : (
                <>
                  <Camera size={16} weight="bold" />
                  <span>{t('survey.reval.btn_field_check')}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
