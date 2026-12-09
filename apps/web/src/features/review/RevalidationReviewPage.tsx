import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ShieldCheck,
  ClockCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Check,
  XCircle,
  ArrowClockwise,
  Question,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { revalidationService } from '@/api/services/revalidation.service'
import { PageHeader } from '@shared/ui'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'

type ImageViewMode = 'crop' | 'context'
type RevalDecision = 'STILL_ACTIVE' | 'CHANGED' | 'REMOVED' | 'CANNOT_VERIFY'

interface RevalQueueItem {
  id: string
  evidenceId: string
  taskId: string
  signCode: string
  signName: string
  address: string
  histCropUrl: string
  histContextUrl: string
  histDate: string
  newMediaUrl: string
  newDate: string
  surveyorNote?: string
  status: 'Pending' | 'Voted'
}

function mapQueueItem(raw: any): RevalQueueItem {
  const vs = raw.verifiedSign || {}
  const ev = raw.evidence || {}
  const task = raw.task || {}
  const signCode = vs.signCode || vs.sign_code || task.signCode || task.sign_code || 'QCVN'
  const signName = vs.nameVi || vs.name_vi || vs.nameEn || vs.name_en || signCode

  const rawCrop = vs.signCropUrl || vs.sign_crop_url
  const rawContext = vs.actualFrameUrl || vs.frameUrl || vs.bestFrameUrl || rawCrop
  const rawNew = ev.mediaUrl || ev.media_url

  const lat = ev.latitude ?? vs.latitude ?? task.latitude
  const lng = ev.longitude ?? vs.longitude ?? task.longitude
  const address =
    vs.displayAddress ||
    vs.roadName ||
    task.displayAddress ||
    task.roadName ||
    (lat != null && lng != null ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : '—')

  return {
    id: ev.id || raw.id || task.id,
    evidenceId: ev.id || raw.evidenceId || raw.id,
    taskId: task.id || ev.taskId || raw.taskId || '',
    signCode,
    signName,
    address,
    histCropUrl: resolveImageUrl(rawCrop, signCode),
    histContextUrl: resolveImageUrl(rawContext, signCode),
    histDate: vs.lastVerifiedAt || vs.createdAt || '',
    newMediaUrl: resolveImageUrl(rawNew, signCode),
    newDate: ev.capturedAt || ev.createdAt || '',
    surveyorNote: ev.note || task.reason || '',
    status: 'Pending',
  }
}

export function RevalidationReviewPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()
  const [searchParams] = useSearchParams()

  const taskIdParam = searchParams.get('taskId') || undefined
  const questClaimIdParam = searchParams.get('questClaimId') || undefined

  const [items, setItems] = useState<RevalQueueItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [histView, setHistView] = useState<ImageViewMode>('crop')
  const [histImgError, setHistImgError] = useState(false)
  const [newImgError, setNewImgError] = useState(false)

  const loadQueue = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await revalidationService.getEvidenceQueue({
        page: 1,
        pageSize: 20,
        taskId: taskIdParam,
      })
      setItems((res.items || []).map(mapQueueItem))
      setCurrentIndex(0)
    } catch (err) {
      console.warn('[RevalidationReviewPage] Failed to load evidence queue:', err)
      setItems([])
    } finally {
      setIsLoading(false)
    }
  }, [taskIdParam])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  const currentItem = items[currentIndex] || null

  useEffect(() => {
    setHistImgError(false)
    setNewImgError(false)
  }, [currentItem?.id, histView])

  const getToggleTabClass = (active: boolean) => {
    if (active) {
      return isDark
        ? 'bg-[#00c4de] text-black font-black shadow-xs'
        : 'bg-[#007b8b] text-white font-black shadow-xs'
    }
    return 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
  }

  const handleRevalDecision = useCallback(
    async (action: 'confirm' | 'update' | 'retire' | 'unclear') => {
      if (!currentItem || isSubmitting) return

      const decisionMap: Record<typeof action, RevalDecision> = {
        confirm: 'STILL_ACTIVE',
        update: 'CHANGED',
        retire: 'REMOVED',
        unclear: 'CANNOT_VERIFY',
      }

      setIsSubmitting(true)
      try {
        await revalidationService.voteOnEvidence(currentItem.evidenceId, {
          decision: decisionMap[action],
          questClaimId: questClaimIdParam,
        })

        toast.success(
          t('reviewer.reval_toast_voted', {
            code: currentItem.signCode,
          })
        )

        setItems((prev) => prev.filter((item) => item.id !== currentItem.id))
        setCurrentIndex((idx) => Math.max(0, Math.min(idx, items.length - 2)))
      } catch (err: any) {
        toast.error(err?.message || t('reviewer.reval_toast_error'))
      } finally {
        setIsSubmitting(false)
      }
    },
    [currentItem, isSubmitting, questClaimIdParam, items.length, t, toast]
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return
      if (!currentItem || isSubmitting) return
      if (e.key === '1') {
        e.preventDefault()
        void handleRevalDecision('confirm')
      } else if (e.key === '2') {
        e.preventDefault()
        void handleRevalDecision('update')
      } else if (e.key === '3') {
        e.preventDefault()
        void handleRevalDecision('retire')
      } else if (e.key === '4') {
        e.preventDefault()
        void handleRevalDecision('unclear')
      } else if (e.key === 'ArrowRight' && currentIndex < items.length - 1) {
        setCurrentIndex((i) => i + 1)
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex((i) => i - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentItem, isSubmitting, currentIndex, items.length, handleRevalDecision])

  const historicalSrc = currentItem
    ? histView === 'crop'
      ? currentItem.histCropUrl
      : currentItem.histContextUrl
    : ''

  return (
    <div className="min-h-screen pb-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <Link
                to="/review/bounty?tab=claimed"
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold tracking-normal transition-colors ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-200'
                    : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-700 shadow-xs'
                }`}
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{t('reviewer.bounty.btn_back')}</span>
              </Link>
              <span>{t('reviewer.reval_page_title')}</span>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadQueue()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                    : 'bg-white hover:bg-gray-100 border-gray-200 text-gray-700 shadow-xs'
                }`}
              >
                <ClockCounterClockwise size={15} />
                <span>{t('reviewer.btn_refresh_queue')}</span>
              </button>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-16 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] flex flex-col items-center justify-center gap-3">
            <CircleNotch size={32} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-sm font-semibold text-gray-500">
              {t('reviewer.loading_reval_queue')}
            </span>
          </div>
        ) : !currentItem ? (
          <div className="p-16 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] text-center space-y-4">
            <ShieldCheck size={36} className="mx-auto text-emerald-500" weight="duotone" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {t('reviewer.reval_queue_empty')}
            </h3>
            <div className="flex justify-center gap-3">
              <Link
                to="/review/bounty"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black"
              >
                {t('reviewer.btn_back_bounty')}
              </Link>
            </div>
          </div>
        ) : (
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
                {currentIndex + 1} / {items.length}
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
                      onClick={() => setHistView('crop')}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${getToggleTabClass(histView === 'crop')}`}
                    >
                      {t('reviewer.badge_crop')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistView('context')}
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
                      onError={() => setHistImgError(true)}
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
                      onError={() => setNewImgError(true)}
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
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-600 dark:text-gray-300 disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <ArrowLeft size={14} />
                  <span>{t('reviewer.btn_prev')}</span>
                </button>
                <button
                  type="button"
                  disabled={currentIndex >= items.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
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
                  onClick={() => void handleRevalDecision('confirm')}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Check size={14} weight="bold" />
                  <span>{t('reviewer.reval_btn_confirm')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleRevalDecision('update')}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <ArrowClockwise size={14} weight="bold" />
                  <span>{t('reviewer.reval_btn_update')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleRevalDecision('retire')}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <XCircle size={14} weight="bold" />
                  <span>{t('reviewer.reval_btn_retire')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleRevalDecision('unclear')}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-gray-300 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Question size={14} weight="bold" />
                  <span>{t('reviewer.reval_btn_unclear')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
