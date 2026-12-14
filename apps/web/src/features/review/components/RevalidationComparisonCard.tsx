import {
  ArrowLeft,
  ArrowRight,
  Check,
  XCircle,
  ArrowClockwise,
  Question,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'

export interface RevalComparisonItem {
  id: string
  signCode: string
  signName: string
  address: string
  histDate: string
  newMediaUrl: string
  newDate: string
  surveyorNote?: string
}

interface RevalidationComparisonCardProps {
  currentItem: RevalComparisonItem
  currentIndex: number
  totalItems: number
  histView: 'crop' | 'context'
  historicalSrc: string | null | undefined
  histImgError: boolean
  newImgError: boolean
  isSubmitting: boolean
  getToggleTabClass: (active: boolean) => string
  onChangeHistView: (view: 'crop' | 'context') => void
  onHistImgError: () => void
  onNewImgError: () => void
  onPrev: () => void
  onNext: () => void
  onDecision: (action: 'confirm' | 'update' | 'retire' | 'unclear') => void
}

/**
 * Side-by-side historical baseline vs. new evidence comparison card for RevalidationReviewPage.
 */
export function RevalidationComparisonCard({
  currentItem,
  currentIndex,
  totalItems,
  histView,
  historicalSrc,
  histImgError,
  newImgError,
  isSubmitting,
  getToggleTabClass,
  onChangeHistView,
  onHistImgError,
  onNewImgError,
  onPrev,
  onNext,
  onDecision,
}: RevalidationComparisonCardProps) {
  const { t } = useTranslation('common')

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] p-5 sm:p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-white/10">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-lg bg-[#007b8b]/12 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]">
            {currentItem.signCode}
          </span>
          <span className="text-base font-bold text-gray-900 dark:text-white">
            {currentItem.signName}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {currentItem.address}
          </span>
        </div>
        <span className="text-xs font-mono font-semibold text-gray-500">
          {currentIndex + 1} / {totalItems}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Historical Baseline */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              {t('reviewer.reval_hist_label')}
              {currentItem.histDate
                ? ` · ${new Date(currentItem.histDate).toLocaleDateString('vi-VN')}`
                : ''}
            </span>
            <div className="inline-flex p-0.5 rounded-lg border border-gray-200 dark:border-white/10 text-[11px]">
              <button
                type="button"
                onClick={() => onChangeHistView('crop')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${getToggleTabClass(histView === 'crop')}`}
              >
                {t('reviewer.badge_crop')}
              </button>
              <button
                type="button"
                onClick={() => onChangeHistView('context')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${getToggleTabClass(histView === 'context')}`}
              >
                {t('reviewer.badge_context')}
              </button>
            </div>
          </div>

          <div className="aspect-video rounded-xl overflow-hidden bg-gray-100 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex items-center justify-center">
            {historicalSrc && !histImgError ? (
              <img
                src={historicalSrc}
                alt={currentItem.signName}
                onError={onHistImgError}
                className="w-full h-full object-contain"
              />
            ) : (
              <TrafficSignGraphic sign={{ code: currentItem.signCode }} size={88} />
            )}
          </div>
        </div>

        {/* Right: New Submitted Evidence */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de]">
              {t('reviewer.reval_new_label')}
              {currentItem.newDate
                ? ` · ${new Date(currentItem.newDate).toLocaleDateString('vi-VN')}`
                : ''}
            </span>
          </div>

          <div className="aspect-video rounded-xl overflow-hidden bg-gray-100 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex items-center justify-center">
            {currentItem.newMediaUrl && !newImgError ? (
              <img
                src={currentItem.newMediaUrl}
                alt="Submitted evidence"
                onError={onNewImgError}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-xs text-gray-500">
                {t('reviewer.reval_no_new_photo')}
              </span>
            )}
          </div>

          {currentItem.surveyorNote && (
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {currentItem.surveyorNote}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100 dark:border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={onPrev}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-600 dark:text-gray-300 disabled:opacity-40 cursor-pointer flex items-center gap-1"
          >
            <ArrowLeft size={14} />
            <span>{t('reviewer.btn_prev')}</span>
          </button>
          <button
            type="button"
            disabled={currentIndex >= totalItems - 1}
            onClick={onNext}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-600 dark:text-gray-300 disabled:opacity-40 cursor-pointer flex items-center gap-1"
          >
            <span>{t('reviewer.btn_next')}</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onDecision('confirm')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <Check size={14} weight="bold" />
            <span>{t('reviewer.reval_btn_confirm')}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onDecision('update')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <ArrowClockwise size={14} weight="bold" />
            <span>{t('reviewer.reval_btn_update')}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onDecision('retire')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <XCircle size={14} weight="bold" />
            <span>{t('reviewer.reval_btn_retire')}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onDecision('unclear')}
            className="px-4 py-2 rounded-xl text-xs font-bold border border-gray-300 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <Question size={14} weight="bold" />
            <span>{t('reviewer.reval_btn_unclear')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
